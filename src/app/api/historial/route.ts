import { NextRequest, NextResponse } from "next/server";
import { getCurrentStaffSession } from "@/lib/auth";
import {
  createHistorialMedico,
  deleteHistorialMedico,
  getHistorialMedico,
  getHistorialMedicoById,
} from "@/lib/repository";
import {
  checkRateLimit,
  getClientIp,
  isValidFdiTooth,
  sanitizeString,
  validateDni,
} from "@/lib/security";
import { doctorOwnsEspecialista } from "@/lib/session-token";

export const dynamic = "force-dynamic";

function isDoctorOrAdmin(rol?: string): boolean {
  return rol === "admin" || rol === "doctor";
}

export async function GET(req: NextRequest) {
  const session = await getCurrentStaffSession();
  if (!session) {
    return NextResponse.json(
      { error: "No autorizado para consultar el historial clínico." },
      { status: 401 }
    );
  }
  if (!isDoctorOrAdmin(session.rol)) {
    return NextResponse.json(
      { error: "Acceso exclusivo para profesionales odontólogos." },
      { status: 403 }
    );
  }

  const rl = checkRateLimit(
    `historial_get:${getClientIp(req)}:${session.username}`,
    120,
    60 * 1000
  );
  if (!rl.allowed) {
    return NextResponse.json(
      { error: "Demasiadas consultas en poco tiempo." },
      { status: 429, headers: { "Retry-After": String(rl.retryAfterSeconds) } }
    );
  }

  const { searchParams } = new URL(req.url);
  const validDni = validateDni(searchParams.get("dni"));
  if (!validDni) {
    return NextResponse.json(
      { error: "Parámetro dni inválido." },
      { status: 400 }
    );
  }
  const historial = await getHistorialMedico(validDni);
  return NextResponse.json({ historial });
}

export async function POST(req: NextRequest) {
  const session = await getCurrentStaffSession();
  if (!session) {
    return NextResponse.json(
      { error: "No autorizado para registrar evoluciones clínicas." },
      { status: 401 }
    );
  }
  if (!isDoctorOrAdmin(session.rol)) {
    return NextResponse.json(
      { error: "Solo los odontólogos pueden registrar evoluciones clínicas." },
      { status: 403 }
    );
  }

  const rl = checkRateLimit(
    `historial_post:${getClientIp(req)}:${session.username}`,
    60,
    60 * 1000
  );
  if (!rl.allowed) {
    return NextResponse.json(
      { error: "Demasiadas solicitudes en poco tiempo." },
      { status: 429, headers: { "Retry-After": String(rl.retryAfterSeconds) } }
    );
  }

  try {
    const body = await req.json();
    const validDni = validateDni(body?.dni_paciente);
    const tratamiento = sanitizeString(body?.tratamiento, 150);

    if (!validDni || !tratamiento) {
      return NextResponse.json(
        { error: "El DNI válido y el tratamiento realizado son obligatorios." },
        { status: 400 }
      );
    }

    const rawDiente = body?.diente ? Number(body.diente) : null;
    const validDiente =
      rawDiente && isValidFdiTooth(rawDiente) ? rawDiente : null;

    const especialistaFinal =
      session.rol === "doctor"
        ? session.nombre
        : sanitizeString(body?.especialista, 80) || session.nombre;

    const item = await createHistorialMedico({
      dni_paciente: validDni,
      fecha_tratamiento:
        typeof body?.fecha_tratamiento === "string" &&
        /^\d{4}-\d{2}-\d{2}$/.test(body.fecha_tratamiento)
          ? body.fecha_tratamiento
          : undefined,
      especialista: especialistaFinal,
      tratamiento,
      diente: validDiente,
      observaciones: sanitizeString(body?.observaciones, 2000),
    });

    return NextResponse.json({ ok: true, item });
  } catch (err) {
    console.error("Error POST /api/historial:", err);
    return NextResponse.json(
      { error: "No se pudo guardar la evolución clínica." },
      { status: 500 }
    );
  }
}

export async function DELETE(req: NextRequest) {
  const session = await getCurrentStaffSession();
  if (!session) {
    return NextResponse.json(
      { error: "No autorizado para eliminar registros clínicos." },
      { status: 401 }
    );
  }
  if (!isDoctorOrAdmin(session.rol)) {
    return NextResponse.json(
      { error: "Solo los odontólogos pueden eliminar evoluciones clínicas." },
      { status: 403 }
    );
  }

  const rl = checkRateLimit(
    `historial_del:${getClientIp(req)}:${session.username}`,
    30,
    60 * 1000
  );
  if (!rl.allowed) {
    return NextResponse.json(
      { error: "Demasiadas solicitudes en poco tiempo." },
      { status: 429, headers: { "Retry-After": String(rl.retryAfterSeconds) } }
    );
  }

  const { searchParams } = new URL(req.url);
  const id = Number(searchParams.get("id"));
  if (!Number.isInteger(id) || id <= 0) {
    return NextResponse.json({ error: "ID inválido." }, { status: 400 });
  }

  const registro = await getHistorialMedicoById(id);
  if (!registro) {
    return NextResponse.json(
      { error: "Registro clínico no encontrado." },
      { status: 404 }
    );
  }

  if (
    session.rol === "doctor" &&
    !doctorOwnsEspecialista(session, registro.especialista)
  ) {
    return NextResponse.json(
      { error: "No tenés permisos para eliminar evoluciones de otro profesional." },
      { status: 403 }
    );
  }

  const ok = await deleteHistorialMedico(id);
  return NextResponse.json({ ok });
}
