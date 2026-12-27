export type StaffRole = "admin" | "secretaria" | "doctor";

export interface StaffUser {
  username: string;
  nombre: string;
  rol: StaffRole;
  especialidad?: string;
  avatarColor: string;
}

export interface Paciente {
  id: number;
  dni: string;
  nombre: string;
  telefono: string | null;
  email: string | null;
  obra_social: string | null;
  alergias: string | null;
  notas_medicas: string | null;
  created_at?: string;
  updated_at?: string;
}

export type EstadoTurno = "pendiente" | "atendido" | "cancelado" | "ausente";

export interface Turno {
  id: number;
  dni_paciente: string;
  nombre_paciente: string;
  fecha: string; // YYYY-MM-DD
  hora: string; // HH:mm or HH:mm:ss
  especialista: string;
  motivo: string | null;
  estado: EstadoTurno;
  asistio: boolean;
  observaciones: string | null;
  created_at?: string;
  updated_at?: string;
}

export type EstadoDiente = 0 | 1 | 2 | 3 | 4 | 5;

export interface DienteOdontograma {
  id?: number;
  dni_paciente: string;
  numero_diente: number;
  estado: EstadoDiente;
  nota: string | null;
  updated_at?: string;
}

export interface HistorialMedico {
  id: number;
  dni_paciente: string;
  fecha_tratamiento: string; // YYYY-MM-DD
  especialista: string;
  tratamiento: string;
  diente: number | null;
  observaciones: string | null;
  costo?: number | null;
  created_at?: string;
}

export interface FichaPacienteCompleta {
  paciente: Paciente;
  turnos: Turno[];
  odontograma: DienteOdontograma[];
  historial: HistorialMedico[];
}

export interface DashboardSummary {
  totalPacientes: number;
  turnosPendientes: number;
  turnosHoy: number;
  turnosAtendidosMes: number;
  dbMode: "supabase" | "local-fallback";
}

export const ESPECIALISTAS = [
  {
    id: "diego",
    nombre: "Dr. Diego Miras",
    especialidad: "Odontología General, Implantes y Rehabilitación",
    color: "#0284c7",
    badgeBg: "bg-sky-100 text-sky-800 border-sky-200",
  },
  {
    id: "lorena",
    nombre: "Dra. Lorena Telesca",
    especialidad: "Ortodoncia y Ortopedia Maxilar",
    color: "#db2777",
    badgeBg: "bg-pink-100 text-pink-800 border-pink-200",
  },
] as const;

export const HORARIOS_DISPONIBLES = [
  "09:00",
  "09:30",
  "10:00",
  "10:30",
  "11:00",
  "11:30",
  "12:00",
  "12:30",
  "13:00",
  "13:30",
  "14:00",
  "14:30",
  "17:00",
  "17:30",
  "18:00",
  "18:30",
  "19:00",
  "19:30",
  "20:00",
  "20:30",
] as const;

export const ESTADOS_DIENTE_INFO: Record<
  EstadoDiente,
  {
    label: string;
    shortLabel: string;
    fill: string;
    stroke: string;
    badgeClass: string;
    dotColor: string;
  }
> = {
  0: {
    label: "Sano / Normal",
    shortLabel: "Sano",
    fill: "#ffffff",
    stroke: "#475569",
    badgeClass: "bg-slate-100 text-slate-700 border-slate-300",
    dotColor: "#ffffff",
  },
  1: {
    label: "Caries / Pendiente a tratar",
    shortLabel: "Pendiente",
    fill: "#f87171",
    stroke: "#b91c1c",
    badgeClass: "bg-red-100 text-red-800 border-red-300",
    dotColor: "#ef4444",
  },
  2: {
    label: "Tratamiento Realizado / Obturación",
    shortLabel: "Realizado",
    fill: "#34d399",
    stroke: "#047857",
    badgeClass: "bg-emerald-100 text-emerald-800 border-emerald-300",
    dotColor: "#10b981",
  },
  3: {
    label: "Corona / Prótesis / Implante",
    shortLabel: "Corona/Implante",
    fill: "#60a5fa",
    stroke: "#1d4ed8",
    badgeClass: "bg-blue-100 text-blue-800 border-blue-300",
    dotColor: "#3b82f6",
  },
  4: {
    label: "Extracción / Pieza Ausente",
    shortLabel: "Ausente",
    fill: "#94a3b8",
    stroke: "#334155",
    badgeClass: "bg-slate-200 text-slate-800 border-slate-400",
    dotColor: "#64748b",
  },
  5: {
    label: "Endodoncia / Conducto",
    shortLabel: "Endodoncia",
    fill: "#fbbf24",
    stroke: "#b45309",
    badgeClass: "bg-amber-100 text-amber-800 border-amber-300",
    dotColor: "#f59e0b",
  },
};

export const CLINICA_INFO = {
  nombre: "Clínica Dental Dr. Diego Martin Miras",
  nombreCorto: "Dr. Diego Martin Miras",
  direccion: "Cardonato 969, San Rafael, Mendoza",
  telefonoCelularDisplay: "0260-154365111",
  telefonoCelularLink: "+5492604365111",
  telefonoFijoDisplay: "0260-4420892",
  telefonoFijoLink: "02604420892",
  whatsappNumber: "5492604365111",
  whatsappUrl: "https://wa.me/5492604365111",
  horarios: "Lun, Mar y Jue: 09:00 a 13:00 y 17:00 a 21:00 · Mié y Vie: 09:00 a 15:00",
};

