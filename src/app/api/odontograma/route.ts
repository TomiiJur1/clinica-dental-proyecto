import { NextRequest, NextResponse } from "next/server";
import { getCurrentStaffSession } from "@/lib/auth";
import { getOdontograma, saveDienteOdontograma } from "@/lib/repository";
import {
  checkRateLimit,
  getClientIp,
  isValidFdiTooth,
  sanitizeString,
  validateDni,
} from "@/lib/security";
import { EstadoDiente } from "@/types/database";

export const dynamic = "force-dynamic";

function isDoctorOrAdmin(rol?: string): boolean {
  return rol === "admin" || rol === "doctor";
}

export async function GET(req: NextRequest) {
  const session = await getCurrentStaffSession();
  if (!session) {
    return NextResponse.json(
      { error: "No autorizado para consultar odontogramas." },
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
    `odontograma_get:${getClientIp(req)}:${session.username}`,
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
  const dientes = await getOdontograma(validDni);
  return NextResponse.json({ dientes });
}

export async function POST(req: NextRequest) {
  const session = await getCurrentStaffSession();
  if (!session) {
    return NextResponse.json(
      { error: "No autorizado para modificar odontogramas." },
      { status: 401 }
    );
  }
  if (!isDoctorOrAdmin(session.rol)) {
    return NextResponse.json(
      { error: "Solo los profesionales odontólogos pueden modificar el odontograma." },
      { status: 403 }
    );
  }

  const rl = checkRateLimit(
    `odontograma_post:${getClientIp(req)}:${session.username}`,
    120,
    60 * 1000
  );
  if (!rl.allowed) {
    return NextResponse.json(
      { error: "Demasiadas modificaciones en poco tiempo." },
      { status: 429, headers: { "Retry-After": String(rl.retryAfterSeconds) } }
    );
  }

  try {
    const body = await req.json();
    const validDni = validateDni(body?.dni_paciente);
    const numeroDiente = Number(body?.numero_diente);
    const estado = Number(body?.estado);

    if (
      !validDni ||
      !isValidFdiTooth(numeroDiente) ||
      !Number.isInteger(estado) ||
      estado < 0 ||
      estado > 5
    ) {
      return NextResponse.json(
        { error: "Datos inválidos para actualizar la pieza dental." },
        { status: 400 }
      );
    }

    const updated = await saveDienteOdontograma({
      dni_paciente: validDni,
      numero_diente: numeroDiente,
      estado: estado as EstadoDiente,
      nota:
        body?.nota !== undefined
          ? sanitizeString(body.nota, 255) || ""
          : undefined,
    });

    return NextResponse.json({ ok: true, diente: updated });
  } catch (err) {
    console.error("Error POST /api/odontograma:", err);
    return NextResponse.json(
      { error: "No se pudo guardar el estado de la pieza dental." },
      { status: 500 }
    );
  }
}
