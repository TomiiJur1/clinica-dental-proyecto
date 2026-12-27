import { NextRequest, NextResponse } from "next/server";
import { getCurrentStaffSession } from "@/lib/auth";
import { getFichaPacienteCompleta, upsertPaciente } from "@/lib/repository";
import {
  checkRateLimit,
  getClientIp,
  sanitizeString,
  validateDni,
} from "@/lib/security";

export const dynamic = "force-dynamic";

export async function GET(
  req: NextRequest,
  context: { params: Promise<{ dni: string }> }
) {
  const session = await getCurrentStaffSession();
  if (!session) {
    return NextResponse.json(
      { error: "Acceso denegado. Se requiere sesión de personal autorizado." },
      { status: 401 }
    );
  }

  // La ficha clínica completa (con odontograma e historial médico) es exclusiva para los doctores
  if (session.rol !== "admin" && session.rol !== "doctor") {
    return NextResponse.json(
      { error: "La historia clínica médica es de acceso exclusivo para los profesionales odontólogos." },
      { status: 403 }
    );
  }

  const rl = checkRateLimit(
    `paciente_ficha_get:${getClientIp(req)}:${session.username}`,
    120,
    60 * 1000
  );
  if (!rl.allowed) {
    return NextResponse.json(
      { error: "Demasiadas consultas en poco tiempo." },
      { status: 429, headers: { "Retry-After": String(rl.retryAfterSeconds) } }
    );
  }

  const { dni } = await context.params;
  const validDni = validateDni(dni);
  if (!validDni) {
    return NextResponse.json(
      { error: "Formato de DNI inválido." },
      { status: 400 }
    );
  }

  const ficha = await getFichaPacienteCompleta(validDni);
  if (!ficha) {
    return NextResponse.json(
      { error: "Paciente no encontrado." },
      { status: 404 }
    );
  }
  return NextResponse.json(ficha);
}

export async function PATCH(
  req: NextRequest,
  context: { params: Promise<{ dni: string }> }
) {
  const session = await getCurrentStaffSession();
  if (!session) {
    return NextResponse.json(
      { error: "Acceso denegado. Se requiere sesión de personal autorizado." },
      { status: 401 }
    );
  }

  try {
    const { dni } = await context.params;
    const validDni = validateDni(dni);
    if (!validDni) {
      return NextResponse.json(
        { error: "Formato de DNI inválido." },
        { status: 400 }
      );
    }

    const body = await req.json();
    const nombre = sanitizeString(body?.nombre, 120);
    if (!nombre) {
      return NextResponse.json(
        { error: "El nombre del paciente es obligatorio." },
        { status: 400 }
      );
    }

    const updated = await upsertPaciente({
      dni: validDni,
      nombre,
      telefono: sanitizeString(body?.telefono, 40),
      email: sanitizeString(body?.email, 120),
      obra_social: sanitizeString(body?.obra_social, 80),
      alergias:
        session.rol === "admin" || session.rol === "doctor"
          ? sanitizeString(body?.alergias, 500)
          : undefined,
      notas_medicas:
        session.rol === "admin" || session.rol === "doctor"
          ? sanitizeString(body?.notas_medicas, 1000)
          : undefined,
    });
    return NextResponse.json({ ok: true, paciente: updated });
  } catch {
    return NextResponse.json(
      { error: "Error al actualizar datos del paciente." },
      { status: 500 }
    );
  }
}
