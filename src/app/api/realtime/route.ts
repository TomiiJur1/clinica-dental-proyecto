import { NextRequest } from "next/server";
import { getCurrentStaffSession } from "@/lib/auth";
import { getRealtimeEmitter, RealtimePayload } from "@/lib/realtime";
import { doctorOwnsEspecialista } from "@/lib/session-token";

export const dynamic = "force-dynamic";

export async function GET(req: NextRequest) {
  const session = await getCurrentStaffSession();
  if (!session) {
    return new Response("No autorizado", { status: 401 });
  }

  const emitter = getRealtimeEmitter();
  const encoder = new TextEncoder();

  const stream = new ReadableStream({
    start(controller) {
      controller.enqueue(
        encoder.encode(
          `data: ${JSON.stringify({ type: "connected", timestamp: Date.now() })}\n\n`
        )
      );

      const onChange = (payload: RealtimePayload) => {
        try {
          // Aislamiento por rol en tiempo real:
          // Un médico NO debe recibir notificaciones ni nombres de pacientes de otro médico
          if (session.rol === "doctor") {
            if (payload.type === "paciente_actualizado") {
              return;
            }
            if (
              payload.especialista &&
              !doctorOwnsEspecialista(session, payload.especialista)
            ) {
              return;
            }
            if (!payload.especialista && payload.type === "turno_eliminado") {
              // Evento genérico de refresco sin filtrar datos sensibles
              controller.enqueue(
                encoder.encode(
                  `data: ${JSON.stringify({
                    type: payload.type,
                    timestamp: payload.timestamp,
                  })}\n\n`
                )
              );
              return;
            }
          }

          controller.enqueue(
            encoder.encode(`data: ${JSON.stringify(payload)}\n\n`)
          );
        } catch {
          // Stream cerrado
        }
      };

      const heartbeat = setInterval(() => {
        try {
          controller.enqueue(encoder.encode(`: ping\n\n`));
        } catch {
          clearInterval(heartbeat);
        }
      }, 20000);

      emitter.on("change", onChange);

      req.signal.addEventListener("abort", () => {
        clearInterval(heartbeat);
        emitter.off("change", onChange);
        try {
          controller.close();
        } catch {
          // Ignorar si ya cerró
        }
      });
    },
  });

  return new Response(stream, {
    headers: {
      "Content-Type": "text/event-stream; charset=utf-8",
      "Cache-Control": "no-cache, no-transform",
      Connection: "keep-alive",
    },
  });
}
