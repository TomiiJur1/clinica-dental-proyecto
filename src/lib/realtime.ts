import { EventEmitter } from "events";
import { getSupabaseClient } from "./supabase";

export interface RealtimePayload {
  type: "turno_creado" | "turno_actualizado" | "turno_eliminado" | "paciente_actualizado" | "db_change";
  especialista?: string;
  nombre_paciente?: string;
  timestamp: number;
}

const globalForRealtime = globalThis as unknown as {
  clinicaRealtimeEmitter?: EventEmitter;
  supabaseWsSubscribed?: boolean;
};

export function getRealtimeEmitter(): EventEmitter {
  if (!globalForRealtime.clinicaRealtimeEmitter) {
    const emitter = new EventEmitter();
    emitter.setMaxListeners(100);
    globalForRealtime.clinicaRealtimeEmitter = emitter;
  }

  // Suscribir el servidor al WebSocket de Supabase Realtime (postgres_changes)
  if (!globalForRealtime.supabaseWsSubscribed) {
    const supabase = getSupabaseClient();
    if (supabase) {
      globalForRealtime.supabaseWsSubscribed = true;
      supabase
        .channel("clinica-turnos-realtime-ws")
        .on(
          "postgres_changes",
          { event: "*", schema: "public", table: "turnos" },
          (payload) => {
            const nuevo = payload.new as {
              especialista?: string;
              nombre_paciente?: string;
            } | null;
            globalForRealtime.clinicaRealtimeEmitter?.emit("change", {
              type: "db_change",
              especialista: nuevo?.especialista,
              nombre_paciente: nuevo?.nombre_paciente,
              timestamp: Date.now(),
            } satisfies RealtimePayload);
          }
        )
        .subscribe();
    }
  }

  return globalForRealtime.clinicaRealtimeEmitter;
}

export function emitRealtimeEvent(
  event: Omit<RealtimePayload, "timestamp">
): void {
  const emitter = getRealtimeEmitter();
  emitter.emit("change", {
    ...event,
    timestamp: Date.now(),
  } satisfies RealtimePayload);
}
