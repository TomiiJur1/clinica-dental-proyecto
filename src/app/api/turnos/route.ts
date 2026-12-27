import { NextRequest, NextResponse } from "next/server";
import { getCurrentStaffSession } from "@/lib/auth";
import {
  createTurno,
  getHorariosOcupados,
  getTurnos,
} from "@/lib/repository";
import { validarDiaYHoraTurno } from "@/lib/horarios";
import {
  checkRateLimit,
  getClientIp,
  sanitizeString,
  validateDni,
} from "@/lib/security";

export const dynamic = "force-dynamic";

function getTodayIso(): string {
  const now = new Date();
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(
    2,
    "0"
  )}-${String(now.getDate()).padStart(2, "0")}`;
}

export async function GET(req: NextRequest) {
  const session = await getCurrentStaffSession();
  if (!session) {
    return NextResponse.json(
      { error: "No autorizado para consultar la agenda de turnos." },
      { status: 401 }
    );
  }

  const ip = getClientIp(req);
  const rl = checkRateLimit(`turnos_get:${ip}:${session.username}`, 120, 60 * 1000);
  if (!rl.allowed) {
    return NextResponse.json(
      { error: "Demasiadas consultas en poco tiempo. Esperá unos segundos." },
      {
        status: 429,
        headers: { "Retry-After": String(rl.retryAfterSeconds) },
      }
    );
  }

  const { searchParams } = new URL(req.url);

  if (searchParams.get("horarios_ocupados") === "1") {
    const fecha = sanitizeString(searchParams.get("fecha"), 10) || "";
    let especialista =
      sanitizeString(searchParams.get("especialista"), 80) || "";

    if (session.rol === "doctor") {
      especialista = session.nombre.includes("Lorena") ? "Lorena" : "Diego";
    }

    if (!fecha || !especialista) {
      return NextResponse.json({ ocupados: [] });
    }
    const ocupados = await getHorariosOcupados(fecha, especialista);
    return NextResponse.json({ ocupados });
  }

  // Autorización basada en rol en el servidor (CWE-285):
  // Si el usuario tiene rol "doctor" (Diego o Lorena), forzamos que cada uno vea ÚNICAMENTE sus propios pacientes
  let especialista = searchParams.get("especialista") || undefined;
  if (session.rol === "doctor") {
    especialista = session.nombre.includes("Lorena") ? "Lorena" : "Diego";
  }

  const estado = searchParams.get("estado") || undefined;
  const fecha = searchParams.get("fecha") || undefined;
  const dni = searchParams.get("dni") || undefined;
  const search = searchParams.get("search") || undefined;

  const turnos = await getTurnos({
    especialista,
    estado,
    fecha,
    dni,
    search,
  });

  // Secretaría solo gestiona agenda y horarios; ocultamos observaciones médicas
  const sanitizedTurnos =
    session.rol === "secretaria"
      ? turnos.map((t) => ({ ...t, observaciones: null }))
      : turnos;

  return NextResponse.json({ turnos: sanitizedTurnos });
}

export async function POST(req: NextRequest) {
  try {
    const session = await getCurrentStaffSession();
    if (!session) {
      return NextResponse.json(
        {
          error:
            "Solo el personal autorizado de la clínica puede cargar turnos en la agenda.",
        },
        { status: 401 }
      );
    }

    if (session.rol !== "secretaria" && session.rol !== "admin") {
      return NextResponse.json(
        { error: "Solo Secretaría puede asignar nuevos turnos en la agenda." },
        { status: 403 }
      );
    }

    const ip = getClientIp(req);
    const rl = checkRateLimit(`turnos_post:${ip}:${session.username}`, 30, 60 * 1000);
    if (!rl.allowed) {
      return NextResponse.json(
        { error: "Demasiadas solicitudes. Esperá unos segundos." },
        {
          status: 429,
          headers: { "Retry-After": String(rl.retryAfterSeconds) },
        }
      );
    }

    const body = await req.json();
    const validDni = validateDni(body?.dni_paciente);
    const nombrePaciente = sanitizeString(body?.nombre_paciente, 120);
    const especialista = sanitizeString(body?.especialista, 80);

    if (!validDni || !nombrePaciente || !especialista) {
      return NextResponse.json(
        {
          error:
            "Completá los datos requeridos con formato válido (DNI de 6 a 12 dígitos, nombre y profesional).",
        },
        { status: 400 }
      );
    }

    const rawFecha = sanitizeString(body?.fecha, 10);
    const finalFecha =
      rawFecha && /^\d{4}-\d{2}-\d{2}$/.test(rawFecha)
        ? rawFecha
        : getTodayIso();

    const rawHora = sanitizeString(body?.hora, 8);
    const finalHora =
      rawHora && /^\d{2}:\d{2}/.test(rawHora) ? rawHora.slice(0, 5) : "09:00";

    const validacionHorario = validarDiaYHoraTurno(finalFecha, finalHora);
    if (!validacionHorario.valido) {
      return NextResponse.json(
        { error: validacionHorario.error },
        { status: 400 }
      );
    }

    // Verificar que el profesional no tenga ya ocupado ese mismo día y horario
    const horariosOcupados = await getHorariosOcupados(finalFecha, especialista);
    if (horariosOcupados.includes(finalHora)) {
      const fechaAr = finalFecha.split("-").reverse().join("/");
      return NextResponse.json(
        {
          error: `${especialista} ya tiene un turno asignado el ${fechaAr} a las ${finalHora} hs. Elegí otro horario.`,
        },
        { status: 409 }
      );
    }

    const turno = await createTurno({
      dni_paciente: validDni,
      nombre_paciente: nombrePaciente,
      telefono: sanitizeString(body?.telefono, 40) || undefined,
      email: sanitizeString(body?.email, 120) || undefined,
      obra_social: sanitizeString(body?.obra_social, 80) || undefined,
      fecha: finalFecha,
      hora: finalHora,
      especialista,
      motivo: sanitizeString(body?.motivo, 120) || undefined,
    });

    return NextResponse.json({ ok: true, turno });
  } catch (err) {
    console.error("Error POST /api/turnos:", err);
    return NextResponse.json(
      { error: "No se pudo registrar el turno." },
      { status: 500 }
    );
  }
}
