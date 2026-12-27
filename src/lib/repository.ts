import fs from "fs";
import path from "path";
import { getSupabaseClient, isSupabaseConfigured } from "./supabase";
import { sanitizePostgrestFilter } from "./security";
import { emitRealtimeEvent } from "./realtime";
import {
  DashboardSummary,
  DienteOdontograma,
  EstadoDiente,
  EstadoTurno,
  FichaPacienteCompleta,
  HistorialMedico,
  Paciente,
  Turno,
} from "@/types/database";

interface LocalStoreData {
  pacientes: Paciente[];
  turnos: Turno[];
  odontograma: DienteOdontograma[];
  historial_medico: HistorialMedico[];
}

const LOCAL_DB_PATH = path.join(process.cwd(), "data", "local-db.json");

function getTodayIso(): string {
  const now = new Date();
  const year = now.getFullYear();
  const month = String(now.getMonth() + 1).padStart(2, "0");
  const day = String(now.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

function getInitialSeedData(): LocalStoreData {
  const today = getTodayIso();
  return {
    pacientes: [
      {
        id: 1,
        dni: "30111222",
        nombre: "Juan Pérez",
        email: "juan.perez@ejemplo.com",
        telefono: "2604001122",
        obra_social: "OSDE 210",
        alergias: "Ninguna",
        notas_medicas:
          "Paciente de demostración en control de ortodoncia.",
        created_at: "2026-01-10T10:00:00Z",
      },
      {
        id: 2,
        dni: "28333444",
        nombre: "María González",
        email: "maria.gonzalez@ejemplo.com",
        telefono: "2604003344",
        obra_social: "OSEP",
        alergias: "Penicilina (leve)",
        notas_medicas: "Control periódico semestral y profilaxis.",
        created_at: "2026-01-15T10:00:00Z",
      },
      {
        id: 3,
        dni: "35555666",
        nombre: "Lucas Gómez",
        email: "lucas.gomez@ejemplo.com",
        telefono: "2604005566",
        obra_social: "Swiss Medical",
        alergias: "Ninguna",
        notas_medicas: "Rehabilitación integral y control.",
        created_at: "2026-02-01T10:00:00Z",
      },
    ],
    turnos: [
      {
        id: 1,
        nombre_paciente: "Lucas Gómez",
        fecha: "2026-02-03",
        hora: "19:00",
        dni_paciente: "35555666",
        especialista: "Dr. Diego Miras",
        motivo: "Control general y profilaxis",
        estado: "atendido",
        asistio: true,
        observaciones:
          "Consulta y limpieza ultrasónica completada sin complicaciones.",
      },
      {
        id: 2,
        nombre_paciente: "Juan Pérez",
        fecha: today,
        hora: "18:30",
        dni_paciente: "30111222",
        especialista: "Dra. Lorena Telesca",
        motivo: "Control de Ortodoncia",
        estado: "pendiente",
        asistio: false,
        observaciones: null,
      },
      {
        id: 3,
        nombre_paciente: "María González",
        fecha: today,
        hora: "10:30",
        dni_paciente: "28333444",
        especialista: "Dr. Diego Miras",
        motivo: "Control e Implante",
        estado: "pendiente",
        asistio: false,
        observaciones: null,
      },
    ],
    odontograma: [
      {
        id: 1,
        dni_paciente: "30111222",
        numero_diente: 18,
        estado: 4,
        nota: "Extracción realizada (tercer molar superior derecho)",
      },
      {
        id: 2,
        dni_paciente: "30111222",
        numero_diente: 16,
        estado: 2,
        nota: "Obturación estética con resina compuesta",
      },
      {
        id: 3,
        dni_paciente: "30111222",
        numero_diente: 36,
        estado: 1,
        nota: "Caries oclusal incipiente - tratar en próxima sesión",
      },
    ],
    historial_medico: [
      {
        id: 1,
        dni_paciente: "30111222",
        fecha_tratamiento: "2026-01-10",
        especialista: "Dra. Lorena Telesca",
        tratamiento: "Ortodoncia",
        diente: null,
        observaciones: "Control mensual de alineación y ajuste de arco superior.",
      },
    ],
  };
}

function readLocalDb(): LocalStoreData {
  try {
    if (!fs.existsSync(LOCAL_DB_PATH)) {
      const dir = path.dirname(LOCAL_DB_PATH);
      if (!fs.existsSync(dir)) {
        fs.mkdirSync(dir, { recursive: true });
      }
      const initial = getInitialSeedData();
      fs.writeFileSync(LOCAL_DB_PATH, JSON.stringify(initial, null, 2), "utf-8");
      return initial;
    }
    const raw = fs.readFileSync(LOCAL_DB_PATH, "utf-8");
    return JSON.parse(raw) as LocalStoreData;
  } catch {
    return getInitialSeedData();
  }
}

function writeLocalDb(data: LocalStoreData): void {
  try {
    const dir = path.dirname(LOCAL_DB_PATH);
    if (!fs.existsSync(dir)) {
      fs.mkdirSync(dir, { recursive: true });
    }
    fs.writeFileSync(LOCAL_DB_PATH, JSON.stringify(data, null, 2), "utf-8");
  } catch (err) {
    console.error("Error guardando base local:", err);
  }
}

function normalizeHora(hora: string): string {
  return hora ? hora.slice(0, 5) : "09:00";
}

export function getDatabaseMode(): "supabase" | "local-fallback" {
  return isSupabaseConfigured() ? "supabase" : "local-fallback";
}

// ============================================================================
// PACIENTES
// ============================================================================

export async function getPacientes(search?: string): Promise<Paciente[]> {
  const supabase = getSupabaseClient();
  const q = search ? sanitizePostgrestFilter(search).toLowerCase() : "";

  if (supabase) {
    let query = supabase
      .from("pacientes")
      .select("*")
      .order("nombre", { ascending: true });

    if (q) {
      query = query.or(
        `dni.ilike.%${q}%,nombre.ilike.%${q}%,email.ilike.%${q}%,telefono.ilike.%${q}%`
      );
    }

    const { data, error } = await query;
    if (!error && data) {
      return data as Paciente[];
    }
    console.warn("Supabase getPacientes fallback:", error?.message);
  }

  const db = readLocalDb();
  let list = [...db.pacientes];
  if (q) {
    list = list.filter(
      (p) =>
        p.dni.toLowerCase().includes(q) ||
        p.nombre.toLowerCase().includes(q) ||
        (p.email && p.email.toLowerCase().includes(q)) ||
        (p.telefono && p.telefono.toLowerCase().includes(q))
    );
  }
  return list.sort((a, b) => a.nombre.localeCompare(b.nombre));
}

export async function getPacienteByDni(dni: string): Promise<Paciente | null> {
  const cleanDni = dni.trim();
  if (!cleanDni) return null;

  const supabase = getSupabaseClient();
  if (supabase) {
    const { data, error } = await supabase
      .from("pacientes")
      .select("*")
      .eq("dni", cleanDni)
      .maybeSingle();

    if (!error && data) {
      return data as Paciente;
    }
    if (!error && !data) {
      return null;
    }
  }

  const db = readLocalDb();
  return db.pacientes.find((p) => p.dni === cleanDni) || null;
}

export async function upsertPaciente(input: {
  dni: string;
  nombre: string;
  telefono?: string | null;
  email?: string | null;
  obra_social?: string | null;
  alergias?: string | null;
  notas_medicas?: string | null;
}): Promise<Paciente> {
  const cleanDni = input.dni.trim();
  const existing = await getPacienteByDni(cleanDni);

  const payload = {
    dni: cleanDni,
    nombre: input.nombre.trim(),
    telefono:
      input.telefono !== undefined
        ? input.telefono?.trim() || null
        : existing?.telefono ?? null,
    email:
      input.email !== undefined
        ? input.email?.trim() || null
        : existing?.email ?? null,
    obra_social:
      input.obra_social !== undefined
        ? input.obra_social?.trim() || "Particular"
        : existing?.obra_social ?? "Particular",
    alergias:
      input.alergias !== undefined
        ? input.alergias?.trim() || null
        : existing?.alergias ?? null,
    notas_medicas:
      input.notas_medicas !== undefined
        ? input.notas_medicas?.trim() || null
        : existing?.notas_medicas ?? null,
  };

  const supabase = getSupabaseClient();
  if (supabase) {
    const { data, error } = await supabase
      .from("pacientes")
      .upsert(payload, { onConflict: "dni" })
      .select("*")
      .single();

    if (!error && data) {
      emitRealtimeEvent({ type: "paciente_actualizado" });
      return data as Paciente;
    }
    console.warn("Supabase upsertPaciente fallback:", error?.message);
  }

  const db = readLocalDb();
  const existingIndex = db.pacientes.findIndex((p) => p.dni === cleanDni);
  if (existingIndex >= 0) {
    const existing = db.pacientes[existingIndex];
    const updated: Paciente = {
      ...existing,
      nombre: payload.nombre || existing.nombre,
      telefono: payload.telefono ?? existing.telefono,
      email: payload.email ?? existing.email,
      obra_social: payload.obra_social ?? existing.obra_social,
      alergias: payload.alergias ?? existing.alergias,
      notas_medicas: payload.notas_medicas ?? existing.notas_medicas,
      updated_at: new Date().toISOString(),
    };
    db.pacientes[existingIndex] = updated;
    // Also sync name in turnos
    db.turnos = db.turnos.map((t) =>
      t.dni_paciente === cleanDni ? { ...t, nombre_paciente: updated.nombre } : t
    );
    writeLocalDb(db);
    return updated;
  } else {
    const maxId = db.pacientes.reduce((max, p) => Math.max(max, p.id), 0);
    const created: Paciente = {
      id: maxId + 1,
      ...payload,
      created_at: new Date().toISOString(),
    };
    db.pacientes.push(created);
    writeLocalDb(db);
    return created;
  }
}

// ============================================================================
// TURNOS (AGENDA Y EVOLUCIONES)
// ============================================================================

export interface TurnoFilters {
  especialista?: string;
  estado?: string;
  fecha?: string;
  dni?: string;
  search?: string;
}

export async function getTurnos(filters: TurnoFilters = {}): Promise<Turno[]> {
  const supabase = getSupabaseClient();

  if (supabase) {
    let query = supabase
      .from("turnos")
      .select("*")
      .order("fecha", { ascending: true })
      .order("hora", { ascending: true });

    if (filters.especialista && filters.especialista !== "todos") {
      query = query.ilike("especialista", `%${filters.especialista}%`);
    }
    if (filters.estado && filters.estado !== "todos") {
      if (filters.estado === "pendiente") {
        query = query.eq("asistio", false).neq("estado", "cancelado");
      } else if (filters.estado === "atendido") {
        query = query.eq("asistio", true);
      } else {
        query = query.eq("estado", filters.estado);
      }
    }
    if (filters.fecha) {
      query = query.eq("fecha", filters.fecha);
    }
    if (filters.dni) {
      query = query.eq("dni_paciente", filters.dni.trim());
    }

    const { data, error } = await query;
    if (!error && data) {
      let result = (data as Turno[]).map((t) => ({
        ...t,
        hora: normalizeHora(t.hora),
        estado: t.estado || (t.asistio ? "atendido" : "pendiente"),
      }));

      if (filters.search) {
        const q = filters.search.toLowerCase();
        result = result.filter(
          (t) =>
            t.nombre_paciente.toLowerCase().includes(q) ||
            t.dni_paciente.toLowerCase().includes(q) ||
            (t.motivo && t.motivo.toLowerCase().includes(q)) ||
            (t.observaciones && t.observaciones.toLowerCase().includes(q))
        );
      }
      return result;
    }
    console.warn("Supabase getTurnos fallback:", error?.message);
  }

  const db = readLocalDb();
  let list = db.turnos.map((t) => ({
    ...t,
    hora: normalizeHora(t.hora),
    estado: (t.estado || (t.asistio ? "atendido" : "pendiente")) as EstadoTurno,
  }));

  if (filters.especialista && filters.especialista !== "todos") {
    const esp = filters.especialista.toLowerCase();
    list = list.filter((t) => t.especialista.toLowerCase().includes(esp));
  }
  if (filters.estado && filters.estado !== "todos") {
    if (filters.estado === "pendiente") {
      list = list.filter((t) => !t.asistio && t.estado !== "cancelado");
    } else if (filters.estado === "atendido") {
      list = list.filter((t) => t.asistio || t.estado === "atendido");
    } else {
      list = list.filter((t) => t.estado === filters.estado);
    }
  }
  if (filters.fecha) {
    list = list.filter((t) => t.fecha === filters.fecha);
  }
  if (filters.dni) {
    list = list.filter((t) => t.dni_paciente === filters.dni!.trim());
  }
  if (filters.search) {
    const q = filters.search.toLowerCase();
    list = list.filter(
      (t) =>
        t.nombre_paciente.toLowerCase().includes(q) ||
        t.dni_paciente.toLowerCase().includes(q) ||
        (t.motivo && t.motivo.toLowerCase().includes(q)) ||
        (t.observaciones && t.observaciones.toLowerCase().includes(q))
    );
  }

  return list.sort((a, b) => {
    const cmpDate = a.fecha.localeCompare(b.fecha);
    if (cmpDate !== 0) return cmpDate;
    return a.hora.localeCompare(b.hora);
  });
}

export async function getTurnoById(id: number): Promise<Turno | null> {
  const supabase = getSupabaseClient();
  if (supabase) {
    const { data, error } = await supabase
      .from("turnos")
      .select("*")
      .eq("id", id)
      .maybeSingle();

    if (!error && data) {
      return {
        ...(data as Turno),
        hora: normalizeHora((data as Turno).hora),
      };
    }
  }

  const db = readLocalDb();
  const found = db.turnos.find((t) => t.id === id);
  return found ? { ...found, hora: normalizeHora(found.hora) } : null;
}

export async function getHorariosOcupados(
  fecha: string,
  especialista: string
): Promise<string[]> {
  const turnos = await getTurnos({ fecha, especialista });
  return turnos
    .filter((t) => t.estado !== "cancelado")
    .map((t) => normalizeHora(t.hora));
}

export async function createTurno(input: {
  dni_paciente: string;
  nombre_paciente: string;
  telefono?: string;
  email?: string;
  obra_social?: string;
  fecha: string;
  hora: string;
  especialista: string;
  motivo?: string;
  observaciones?: string;
}): Promise<Turno> {
  const cleanDni = input.dni_paciente.trim();
  const existingPaciente = await getPacienteByDni(cleanDni);

  let finalNombre = input.nombre_paciente.trim();
  if (!existingPaciente) {
    await upsertPaciente({
      dni: cleanDni,
      nombre: finalNombre,
      telefono: input.telefono,
      email: input.email,
      obra_social: input.obra_social,
    });
  } else {
    finalNombre = existingPaciente.nombre;
    if (input.telefono || input.obra_social) {
      await upsertPaciente({
        dni: cleanDni,
        nombre: existingPaciente.nombre,
        telefono: input.telefono || existingPaciente.telefono,
        email: input.email || existingPaciente.email,
        obra_social: input.obra_social || existingPaciente.obra_social,
      });
    }
  }

  const payload = {
    dni_paciente: cleanDni,
    nombre_paciente: finalNombre,
    fecha: input.fecha,
    hora: normalizeHora(input.hora),
    especialista: input.especialista,
    motivo: input.motivo?.trim() || "Consulta odontológica",
    estado: "pendiente" as EstadoTurno,
    asistio: false,
    observaciones: input.observaciones?.trim() || null,
  };

  const supabase = getSupabaseClient();
  if (supabase) {
    const { data, error } = await supabase
      .from("turnos")
      .insert(payload)
      .select("*")
      .single();

    if (!error && data) {
      emitRealtimeEvent({
        type: "turno_creado",
        especialista: payload.especialista,
        nombre_paciente: payload.nombre_paciente,
      });
      return {
        ...(data as Turno),
        hora: normalizeHora((data as Turno).hora),
      };
    }
    console.warn("Supabase createTurno fallback:", error?.message);
  }

  const db = readLocalDb();
  const maxId = db.turnos.reduce((max, t) => Math.max(max, t.id), 0);
  const created: Turno = {
    id: maxId + 1,
    ...payload,
    created_at: new Date().toISOString(),
  };
  db.turnos.push(created);
  writeLocalDb(db);
  emitRealtimeEvent({
    type: "turno_creado",
    especialista: payload.especialista,
    nombre_paciente: payload.nombre_paciente,
  });
  return created;
}

export async function updateTurno(
  id: number,
  updates: Partial<{
    fecha: string;
    hora: string;
    especialista: string;
    motivo: string | null;
    estado: EstadoTurno;
    asistio: boolean;
    observaciones: string | null;
  }>
): Promise<Turno | null> {
  const normalizedUpdates: Record<string, unknown> = { ...updates };
  if (typeof updates.hora === "string") {
    normalizedUpdates.hora = normalizeHora(updates.hora);
  }
  if (updates.asistio === true && !updates.estado) {
    normalizedUpdates.estado = "atendido";
  } else if (updates.estado === "atendido") {
    normalizedUpdates.asistio = true;
  } else if (updates.estado === "pendiente") {
    normalizedUpdates.asistio = false;
  }

  const supabase = getSupabaseClient();
  if (supabase) {
    const { data, error } = await supabase
      .from("turnos")
      .update(normalizedUpdates)
      .eq("id", id)
      .select("*")
      .maybeSingle();

    if (!error && data) {
      emitRealtimeEvent({
        type: "turno_actualizado",
        especialista: (data as Turno).especialista,
        nombre_paciente: (data as Turno).nombre_paciente,
      });
      return {
        ...(data as Turno),
        hora: normalizeHora((data as Turno).hora),
      };
    }
    console.warn("Supabase updateTurno fallback:", error?.message);
  }

  const db = readLocalDb();
  const idx = db.turnos.findIndex((t) => t.id === id);
  if (idx < 0) return null;

  const updated: Turno = {
    ...db.turnos[idx],
    ...(normalizedUpdates as Partial<Turno>),
    updated_at: new Date().toISOString(),
  };
  db.turnos[idx] = updated;
  writeLocalDb(db);
  emitRealtimeEvent({
    type: "turno_actualizado",
    especialista: updated.especialista,
    nombre_paciente: updated.nombre_paciente,
  });
  return updated;
}

export async function deleteTurno(id: number): Promise<boolean> {
  const supabase = getSupabaseClient();
  if (supabase) {
    const { error } = await supabase.from("turnos").delete().eq("id", id);
    if (!error) {
      emitRealtimeEvent({ type: "turno_eliminado" });
      return true;
    }
    console.warn("Supabase deleteTurno fallback:", error?.message);
  }

  const db = readLocalDb();
  const prevLen = db.turnos.length;
  db.turnos = db.turnos.filter((t) => t.id !== id);
  writeLocalDb(db);
  emitRealtimeEvent({ type: "turno_eliminado" });
  return db.turnos.length < prevLen;
}

// ============================================================================
// ODONTOGRAMA INTERACTIVO
// ============================================================================

export async function getOdontograma(dni: string): Promise<DienteOdontograma[]> {
  const cleanDni = dni.trim();
  const supabase = getSupabaseClient();

  if (supabase) {
    const { data, error } = await supabase
      .from("odontograma")
      .select("*")
      .eq("dni_paciente", cleanDni)
      .order("numero_diente", { ascending: true });

    if (!error && data) {
      return data as DienteOdontograma[];
    }
    console.warn("Supabase getOdontograma fallback:", error?.message);
  }

  const db = readLocalDb();
  return db.odontograma.filter((d) => d.dni_paciente === cleanDni);
}

export async function saveDienteOdontograma(input: {
  dni_paciente: string;
  numero_diente: number;
  estado: EstadoDiente;
  nota?: string | null;
}): Promise<DienteOdontograma> {
  const cleanDni = input.dni_paciente.trim();
  const numDiente = Number(input.numero_diente);
  const estadoNum = Number(input.estado) as EstadoDiente;

  const supabase = getSupabaseClient();
  if (supabase) {
    let finalNota = input.nota !== undefined ? (input.nota?.trim() ?? "") : undefined;
    if (finalNota === undefined) {
      const { data: existing } = await supabase
        .from("odontograma")
        .select("nota")
        .eq("dni_paciente", cleanDni)
        .eq("numero_diente", numDiente)
        .maybeSingle();
      finalNota = (existing as { nota?: string | null } | null)?.nota ?? "";
    }

    const payload = {
      dni_paciente: cleanDni,
      numero_diente: numDiente,
      estado: estadoNum,
      nota: finalNota,
    };

    const { data, error } = await supabase
      .from("odontograma")
      .upsert(payload, { onConflict: "dni_paciente,numero_diente" })
      .select("*")
      .single();

    if (!error && data) {
      emitRealtimeEvent({ type: "paciente_actualizado" });
      return data as DienteOdontograma;
    }
    console.warn("Supabase saveDienteOdontograma fallback:", error?.message);
  }

  const db = readLocalDb();
  const idx = db.odontograma.findIndex(
    (d) => d.dni_paciente === cleanDni && d.numero_diente === numDiente
  );

  if (idx >= 0) {
    db.odontograma[idx] = {
      ...db.odontograma[idx],
      estado: estadoNum,
      nota:
        input.nota !== undefined
          ? input.nota?.trim() ?? ""
          : db.odontograma[idx].nota,
      updated_at: new Date().toISOString(),
    };
    writeLocalDb(db);
    emitRealtimeEvent({ type: "paciente_actualizado" });
    return db.odontograma[idx];
  } else {
    const maxId = db.odontograma.reduce((m, d) => Math.max(m, d.id || 0), 0);
    const created: DienteOdontograma = {
      id: maxId + 1,
      dni_paciente: cleanDni,
      numero_diente: numDiente,
      estado: estadoNum,
      nota: input.nota?.trim() ?? "",
      updated_at: new Date().toISOString(),
    };
    db.odontograma.push(created);
    writeLocalDb(db);
    emitRealtimeEvent({ type: "paciente_actualizado" });
    return created;
  }
}

// ============================================================================
// HISTORIAL MÉDICO Y FICHA COMPLETA
// ============================================================================

export async function getHistorialMedico(
  dni: string
): Promise<HistorialMedico[]> {
  const cleanDni = dni.trim();
  const supabase = getSupabaseClient();

  if (supabase) {
    const { data, error } = await supabase
      .from("historial_medico")
      .select("*")
      .eq("dni_paciente", cleanDni)
      .order("fecha_tratamiento", { ascending: false });

    if (!error && data) {
      return data as HistorialMedico[];
    }
    console.warn("Supabase getHistorialMedico fallback:", error?.message);
  }

  const db = readLocalDb();
  return db.historial_medico
    .filter((h) => h.dni_paciente === cleanDni)
    .sort((a, b) => b.fecha_tratamiento.localeCompare(a.fecha_tratamiento));
}

export async function createHistorialMedico(input: {
  dni_paciente: string;
  fecha_tratamiento?: string;
  especialista: string;
  tratamiento: string;
  diente?: number | null;
  observaciones?: string | null;
}): Promise<HistorialMedico> {
  const payload = {
    dni_paciente: input.dni_paciente.trim(),
    fecha_tratamiento: input.fecha_tratamiento || getTodayIso(),
    especialista: input.especialista.trim() || "Dr. Diego Miras",
    tratamiento: input.tratamiento.trim(),
    diente: input.diente ? Number(input.diente) : null,
    observaciones: input.observaciones?.trim() || null,
  };

  const supabase = getSupabaseClient();
  if (supabase) {
    const { data, error } = await supabase
      .from("historial_medico")
      .insert(payload)
      .select("*")
      .single();

    if (!error && data) {
      return data as HistorialMedico;
    }
    console.warn("Supabase createHistorialMedico fallback:", error?.message);
  }

  const db = readLocalDb();
  const maxId = db.historial_medico.reduce((m, h) => Math.max(m, h.id), 0);
  const created: HistorialMedico = {
    id: maxId + 1,
    ...payload,
    created_at: new Date().toISOString(),
  };
  db.historial_medico.push(created);
  writeLocalDb(db);
  return created;
}

export async function getHistorialMedicoById(
  id: number
): Promise<HistorialMedico | null> {
  const supabase = getSupabaseClient();
  if (supabase) {
    const { data, error } = await supabase
      .from("historial_medico")
      .select("*")
      .eq("id", id)
      .maybeSingle();

    if (!error && data) {
      return data as HistorialMedico;
    }
    if (!error && !data) {
      return null;
    }
  }

  const db = readLocalDb();
  return db.historial_medico.find((h) => h.id === id) || null;
}

export async function deleteHistorialMedico(id: number): Promise<boolean> {
  const supabase = getSupabaseClient();
  if (supabase) {
    const { error } = await supabase
      .from("historial_medico")
      .delete()
      .eq("id", id);
    if (!error) return true;
  }

  const db = readLocalDb();
  const prev = db.historial_medico.length;
  db.historial_medico = db.historial_medico.filter((h) => h.id !== id);
  writeLocalDb(db);
  return db.historial_medico.length < prev;
}

export async function getFichaPacienteCompleta(
  dni: string
): Promise<FichaPacienteCompleta | null> {
  const paciente = await getPacienteByDni(dni);
  if (!paciente) return null;

  const [turnos, odontograma, historial] = await Promise.all([
    getTurnos({ dni }),
    getOdontograma(dni),
    getHistorialMedico(dni),
  ]);

  // Ordenar turnos del paciente del más reciente al más antiguo para la ficha
  const sortedTurnos = [...turnos].sort((a, b) => {
    const cmp = b.fecha.localeCompare(a.fecha);
    if (cmp !== 0) return cmp;
    return b.hora.localeCompare(a.hora);
  });

  return {
    paciente,
    turnos: sortedTurnos,
    odontograma,
    historial,
  };
}

export async function getDashboardSummary(
  especialistaFilter?: string
): Promise<DashboardSummary> {
  const [pacientes, turnos] = await Promise.all([
    getPacientes(),
    getTurnos({ especialista: especialistaFilter }),
  ]);

  const today = getTodayIso();
  const turnosPendientes = turnos.filter(
    (t) => !t.asistio && t.estado !== "cancelado"
  ).length;
  const turnosHoy = turnos.filter(
    (t) => t.fecha === today && t.estado !== "cancelado"
  ).length;
  const turnosAtendidosMes = turnos.filter(
    (t) => t.asistio || t.estado === "atendido"
  ).length;

  return {
    totalPacientes: pacientes.length,
    turnosPendientes,
    turnosHoy,
    turnosAtendidosMes,
    dbMode: getDatabaseMode(),
  };
}

