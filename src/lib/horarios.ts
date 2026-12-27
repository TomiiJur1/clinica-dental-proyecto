export interface FranjaHoraria {
  inicio: string; // HH:mm
  fin: string; // HH:mm
}

export interface HorarioDiaClinica {
  dayIndex: number; // 0 = domingo ... 6 = sábado
  dayName: string;
  dayNamePlural: string;
  cerrado: boolean;
  franjas: FranjaHoraria[];
  label: string;
}

const HORARIO_CORTO: FranjaHoraria[] = [{ inicio: "09:00", fin: "15:00" }];
const HORARIO_DOBLE: FranjaHoraria[] = [
  { inicio: "09:00", fin: "13:00" },
  { inicio: "17:00", fin: "21:00" },
];

export const HORARIOS_SEMANALES: Record<number, HorarioDiaClinica> = {
  0: {
    dayIndex: 0,
    dayName: "domingo",
    dayNamePlural: "domingos",
    cerrado: true,
    franjas: [],
    label: "Cerrado",
  },
  1: {
    dayIndex: 1,
    dayName: "lunes",
    dayNamePlural: "lunes",
    cerrado: false,
    franjas: HORARIO_DOBLE,
    label: "09:00 - 13:00 y 17:00 - 21:00",
  },
  2: {
    dayIndex: 2,
    dayName: "martes",
    dayNamePlural: "martes",
    cerrado: false,
    franjas: HORARIO_DOBLE,
    label: "09:00 - 13:00 y 17:00 - 21:00",
  },
  3: {
    dayIndex: 3,
    dayName: "miércoles",
    dayNamePlural: "miércoles",
    cerrado: false,
    franjas: HORARIO_CORTO,
    label: "09:00 - 15:00",
  },
  4: {
    dayIndex: 4,
    dayName: "jueves",
    dayNamePlural: "jueves",
    cerrado: false,
    franjas: HORARIO_DOBLE,
    label: "09:00 - 13:00 y 17:00 - 21:00",
  },
  5: {
    dayIndex: 5,
    dayName: "viernes",
    dayNamePlural: "viernes",
    cerrado: false,
    franjas: HORARIO_CORTO,
    label: "09:00 - 15:00",
  },
  6: {
    dayIndex: 6,
    dayName: "sábado",
    dayNamePlural: "sábados",
    cerrado: true,
    franjas: [],
    label: "Cerrado",
  },
};

export const HORARIOS_RESUMEN_DETALLE = [
  { dias: "Lunes, Martes y Jueves", horario: "09:00 - 13:00 y 17:00 - 21:00 hs" },
  { dias: "Miércoles y Viernes", horario: "09:00 - 15:00 hs" },
  { dias: "Sábados y Domingos", horario: "Cerrado" },
] as const;

export const HORARIOS_RESUMEN_LINEA =
  "Lun, Mar y Jue: 09:00 a 13:00 y 17:00 a 21:00 · Mié y Vie: 09:00 a 15:00";

function parseTimeToMinutes(hhmm: string): number | null {
  const match = /^(\d{2}):(\d{2})/.exec(hhmm.trim());
  if (!match) return null;
  const h = Number(match[1]);
  const m = Number(match[2]);
  if (!Number.isInteger(h) || !Number.isInteger(m) || h > 23 || m > 59) {
    return null;
  }
  return h * 60 + m;
}

function formatMinutes(total: number): string {
  const h = Math.floor(total / 60);
  const m = total % 60;
  return `${String(h).padStart(2, "0")}:${String(m).padStart(2, "0")}`;
}

/** Obtiene el cronograma correspondiente a una fecha YYYY-MM-DD en hora local. */
export function getScheduleForDate(fechaIso: string): HorarioDiaClinica | null {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(fechaIso);
  if (!match) return null;
  const y = Number(match[1]);
  const m = Number(match[2]);
  const d = Number(match[3]);
  const localDate = new Date(y, m - 1, d);
  if (
    localDate.getFullYear() !== y ||
    localDate.getMonth() !== m - 1 ||
    localDate.getDate() !== d
  ) {
    return null;
  }
  return HORARIOS_SEMANALES[localDate.getDay()] ?? null;
}

/** Genera los intervalos disponibles cada `stepMinutes` minutos para una fecha dada. */
export function getAvailableSlotsForDate(
  fechaIso: string,
  stepMinutes = 30
): string[] {
  const dia = getScheduleForDate(fechaIso);
  if (!dia || dia.cerrado) return [];

  const slots: string[] = [];
  for (const franja of dia.franjas) {
    const start = parseTimeToMinutes(franja.inicio);
    const end = parseTimeToMinutes(franja.fin);
    if (start === null || end === null) continue;
    for (let t = start; t < end; t += stepMinutes) {
      slots.push(formatMinutes(t));
    }
  }
  return slots;
}

/** Valida si una fecha y hora caen dentro de los horarios de atención de la clínica. */
export function validarDiaYHoraTurno(
  fechaIso: string,
  horaHhMm: string
): { valido: boolean; error?: string } {
  const dia = getScheduleForDate(fechaIso);
  if (!dia) {
    return { valido: false, error: "La fecha ingresada no es válida." };
  }

  if (dia.cerrado) {
    return {
      valido: false,
      error: "El consultorio permanece cerrado los sábados y domingos.",
    };
  }

  const mins = parseTimeToMinutes(horaHhMm);
  if (mins === null) {
    return { valido: false, error: "Ingresá un horario válido (HH:MM)." };
  }

  const dentroDeFranja = dia.franjas.some((f) => {
    const start = parseTimeToMinutes(f.inicio);
    const end = parseTimeToMinutes(f.fin);
    return start !== null && end !== null && mins >= start && mins < end;
  });

  if (!dentroDeFranja) {
    return {
      valido: false,
      error: `Fuera de horario: los ${dia.dayNamePlural} el consultorio atiende de ${dia.label} hs.`,
    };
  }

  return { valido: true };
}
