import { NextRequest, NextResponse } from "next/server";
import { getCurrentStaffSession } from "@/lib/auth";
import {
  getPacienteByDni,
  getPacientes,
  upsertPaciente,
} from "@/lib/repository";
import {
  checkRateLimit,
  getClientIp,
  sanitizeString,
  validateDni,
} from "@/lib/security";

export const dynamic = "force-dynamic";

export async function GET(req: NextRequest) {
  const session = await getCurrentStaffSession();
  if (!session) {
    return NextResponse.json(
      { error: "No autorizado. Iniciá sesión en el panel." },
      { status: 401 }
    );
  }

  const ip = getClientIp(req);
  const rl = checkRateLimit(
    `pacientes_get:${ip}:${session.username}`,
    120,
    60 * 1000
  );
  if (!rl.allowed) {
    return NextResponse.json(
      { error: "Demasiadas consultas en poco tiempo." },
      {
        status: 429,
        headers: { "Retry-After": String(rl.retryAfterSeconds) },
      }
    );
  }

  const { searchParams } = new URL(req.url);
  const dniParam = searchParams.get("dni");
  const q = searchParams.get("q") || undefined;

  const isDoctorOrAdmin =
    session.rol === "doctor" || session.rol === "admin";

  if (dniParam) {
    const validDni = validateDni(dniParam);
    if (!validDni) {
      return NextResponse.json({ encontrado: false, paciente: null });
    }

    const paciente = await getPacienteByDni(validDni);
    const safePaciente =
      paciente && !isDoctorOrAdmin
        ? { ...paciente, alergias: null, notas_medicas: null }
        : paciente;

    return NextResponse.json({
      encontrado: Boolean(safePaciente),
      paciente: safePaciente,
    });
  }

  const pacientes = await getPacientes(q);
  const safePacientes = isDoctorOrAdmin
    ? pacientes
    : pacientes.map((p) => ({ ...p, alergias: null, notas_medicas: null }));

  return NextResponse.json({ pacientes: safePacientes });
}

export async function POST(req: NextRequest) {
  const session = await getCurrentStaffSession();
  if (!session) {
    return NextResponse.json(
      { error: "No autorizado para registrar o editar pacientes." },
      { status: 401 }
    );
  }

  const rl = checkRateLimit(
    `pacientes_post:${getClientIp(req)}:${session.username}`,
    40,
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
    const validDni = validateDni(body?.dni);
    const nombre = sanitizeString(body?.nombre, 120);

    if (!validDni || !nombre) {
      return NextResponse.json(
        { error: "El DNI válido y el nombre del paciente son obligatorios." },
        { status: 400 }
      );
    }

    const isDoctorOrAdmin =
      session.rol === "doctor" || session.rol === "admin";

    const paciente = await upsertPaciente({
      dni: validDni,
      nombre,
      telefono: sanitizeString(body?.telefono, 40),
      email: sanitizeString(body?.email, 120),
      obra_social: sanitizeString(body?.obra_social, 80) || "Particular",
      // Solo los médicos pueden escribir o modificar alergias y notas médicas
      alergias: isDoctorOrAdmin
        ? body?.alergias !== undefined
          ? sanitizeString(body.alergias, 500)
          : undefined
        : undefined,
      notas_medicas: isDoctorOrAdmin
        ? body?.notas_medicas !== undefined
          ? sanitizeString(body.notas_medicas, 1000)
          : undefined
        : undefined,
    });

    return NextResponse.json({ ok: true, paciente });
  } catch (err) {
    console.error("Error POST /api/pacientes:", err);
    return NextResponse.json(
      { error: "No se pudo guardar el paciente." },
      { status: 500 }
    );
  }
}
