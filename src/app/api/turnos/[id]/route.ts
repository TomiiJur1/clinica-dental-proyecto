import { NextRequest, NextResponse } from "next/server";
import { getCurrentStaffSession } from "@/lib/auth";
import {
  deleteTurno,
  getTurnoById,
  getTurnos,
  updateTurno,
} from "@/lib/repository";
import { validarDiaYHoraTurno } from "@/lib/horarios";
import { checkRateLimit, getClientIp, sanitizeString } from "@/lib/security";
import { doctorOwnsEspecialista } from "@/lib/session-token";
import { EstadoTurno } from "@/types/database";

export const dynamic = "force-dynamic";

const ESTADOS_VALIDOS = new Set<EstadoTurno>([
  "pendiente",
  "atendido",
  "cancelado",
  "ausente",
]);

export async function GET(
  _req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const session = await getCurrentStaffSession();
  if (!session) {
    return NextResponse.json(
      { error: "Acceso denegado. Se requiere sesión activa." },
      { status: 401 }
    );
  }

  const { id } = await context.params;
  const numericId = Number(id);
  if (!Number.isInteger(numericId) || numericId <= 0) {
    return NextResponse.json({ error: "ID inválido." }, { status: 400 });
  }

  const turno = await getTurnoById(numericId);
  if (!turno) {
    return NextResponse.json(
      { error: "Turno no encontrado." },
      { status: 404 }
    );
  }

  // Prevención de IDOR: un médico no puede consultar detalles de turnos de otro médico
  if (
    session.rol === "doctor" &&
    !doctorOwnsEspecialista(session, turno.especialista)
  ) {
    return NextResponse.json(
      { error: "No tenés permisos para consultar turnos de otro profesional." },
      { status: 403 }
    );
  }

  const safeTurno =
    session.rol === "secretaria" ? { ...turno, observaciones: null } : turno;

  return NextResponse.json({ turno: safeTurno });
}

export async function PATCH(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const session = await getCurrentStaffSession();
  if (!session) {
    return NextResponse.json(
      { error: "No autorizado para modificar turnos." },
      { status: 401 }
    );
  }

  const rl = checkRateLimit(
    `turnos_patch:${getClientIp(req)}:${session.username}`,
    60,
    60 * 1000
  );
  if (!rl.allowed) {
    return NextResponse.json(
      { error: "Demasiadas modificaciones en poco tiempo." },
      { status: 429, headers: { "Retry-After": String(rl.retryAfterSeconds) } }
    );
  }

  try {
    const { id } = await context.params;
    const numericId = Number(id);
    if (!Number.isInteger(numericId) || numericId <= 0) {
      return NextResponse.json({ error: "ID inválido." }, { status: 400 });
    }

    const actual = await getTurnoById(numericId);
    if (!actual) {
      return NextResponse.json(
        { error: "Turno no encontrado." },
        { status: 404 }
      );
    }

    // Prevención de IDOR por rol: un médico solo puede modificar evoluciones de SUS propios turnos
    if (
      session.rol === "doctor" &&
      !doctorOwnsEspecialista(session, actual.especialista)
    ) {
      return NextResponse.json(
        { error: "No tenés permisos para modificar turnos de otro profesional." },
        { status: 403 }
      );
    }

    const body = await req.json();

    const allowedUpdates: Partial<{
      fecha: string;
      hora: string;
      especialista: string;
      motivo: string | null;
      estado: EstadoTurno;
      asistio: boolean;
      observaciones: string | null;
    }> = {};

    // Secretaría y Admin pueden reprogramar fecha, hora, profesional o motivo
    if (session.rol === "secretaria" || session.rol === "admin") {
      if (
        typeof body?.fecha === "string" &&
        /^\d{4}-\d{2}-\d{2}$/.test(body.fecha)
      ) {
        allowedUpdates.fecha = body.fecha;
      }
      if (typeof body?.hora === "string" && /^\d{2}:\d{2}/.test(body.hora)) {
        allowedUpdates.hora = body.hora.slice(0, 5);
      }
      if (body?.especialista !== undefined) {
        const esp = sanitizeString(body.especialista, 80);
        if (esp) allowedUpdates.especialista = esp;
      }
      if (body?.motivo !== undefined) {
        allowedUpdates.motivo = sanitizeString(body.motivo, 120);
      }
    }

    // Solo los doctores (Diego y Lore) o Admin pueden registrar evoluciones médicas y asistencia
    if (session.rol === "doctor" || session.rol === "admin") {
      if (
        typeof body?.estado === "string" &&
        ESTADOS_VALIDOS.has(body.estado as EstadoTurno)
      ) {
        allowedUpdates.estado = body.estado as EstadoTurno;
      }
      if (typeof body?.asistio === "boolean") {
        allowedUpdates.asistio = body.asistio;
      }
      if (body?.observaciones !== undefined) {
        allowedUpdates.observaciones = sanitizeString(body.observaciones, 2000);
      }
    }

    if (Object.keys(allowedUpdates).length === 0) {
      return NextResponse.json(
        { error: "No tenés permisos para realizar esta modificación." },
        { status: 403 }
      );
    }

    // Si se está cambiando fecha, hora o especialista, verificar que no exista superposición con otro turno
    if (
      allowedUpdates.fecha ||
      allowedUpdates.hora ||
      allowedUpdates.especialista
    ) {
      const targetFecha = allowedUpdates.fecha || actual.fecha;
      const targetHora = (allowedUpdates.hora || actual.hora).slice(0, 5);
      const targetEsp = allowedUpdates.especialista || actual.especialista;

      if (allowedUpdates.fecha || allowedUpdates.hora) {
        const validacionHorario = validarDiaYHoraTurno(targetFecha, targetHora);
        if (!validacionHorario.valido) {
          return NextResponse.json(
            { error: validacionHorario.error },
            { status: 400 }
          );
        }
      }

      const turnosMismoDia = await getTurnos({
        fecha: targetFecha,
        especialista: targetEsp,
      });
      const enConflicto = turnosMismoDia.find(
        (t) =>
          t.id !== numericId &&
          t.estado !== "cancelado" &&
          t.hora.slice(0, 5) === targetHora
      );

      if (enConflicto) {
        const fechaAr = targetFecha.split("-").reverse().join("/");
        return NextResponse.json(
          {
            error: `Horario ocupado: ${targetEsp} ya tiene agendado a ${enConflicto.nombre_paciente} el ${fechaAr} a las ${targetHora} hs.`,
          },
          { status: 409 }
        );
      }
    }

    const updated = await updateTurno(numericId, allowedUpdates);
    if (!updated) {
      return NextResponse.json(
        { error: "Turno no encontrado." },
        { status: 404 }
      );
    }
    return NextResponse.json({ ok: true, turno: updated });
  } catch (err) {
    console.error("Error PATCH /api/turnos/[id]:", err);
    return NextResponse.json(
      { error: "No se pudo actualizar el turno." },
      { status: 500 }
    );
  }
}

export async function DELETE(
  _req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const session = await getCurrentStaffSession();
  if (!session) {
    return NextResponse.json(
      { error: "No autorizado para eliminar turnos." },
      { status: 401 }
    );
  }

  // Solo Secretaría (o Admin) puede cancelar/borrar turnos de la agenda
  if (session.rol !== "secretaria" && session.rol !== "admin") {
    return NextResponse.json(
      { error: "Solo Secretaría puede cancelar o eliminar turnos de la agenda." },
      { status: 403 }
    );
  }

  const { id } = await context.params;
  const numericId = Number(id);
  if (!Number.isInteger(numericId) || numericId <= 0) {
    return NextResponse.json({ error: "ID inválido." }, { status: 400 });
  }

  const ok = await deleteTurno(numericId);
  return NextResponse.json({ ok });
}
