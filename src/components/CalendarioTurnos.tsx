"use client";

import React, { useMemo, useState } from "react";
import { Turno } from "@/types/database";
import { getScheduleForDate } from "@/lib/horarios";
import {
  ChevronLeft,
  ChevronRight,
  Clock,
  Plus,
} from "lucide-react";

interface CalendarioTurnosProps {
  turnos: Turno[];
  onSelectTurno: (turno: Turno) => void;
  onVerFicha: (dni: string) => void;
  onNuevoTurnoEnFecha: (fechaIso: string) => void;
}

const DIAS_SEMANA = ["Lun", "Mar", "Mié", "Jue", "Vie", "Sáb", "Dom"];
const MESES_NOMBRES = [
  "Enero",
  "Febrero",
  "Marzo",
  "Abril",
  "Mayo",
  "Junio",
  "Julio",
  "Agosto",
  "Septiembre",
  "Octubre",
  "Noviembre",
  "Diciembre",
];

function toIsoDate(year: number, monthIndex: number, day: number): string {
  return `${year}-${String(monthIndex + 1).padStart(2, "0")}-${String(
    day
  ).padStart(2, "0")}`;
}

export default function CalendarioTurnos({
  turnos,
  onSelectTurno,
  onVerFicha,
  onNuevoTurnoEnFecha,
}: CalendarioTurnosProps) {
  const today = new Date();
  const todayIso = toIsoDate(
    today.getFullYear(),
    today.getMonth(),
    today.getDate()
  );

  const [currentYear, setCurrentYear] = useState<number>(today.getFullYear());
  const [currentMonth, setCurrentMonth] = useState<number>(today.getMonth());
  const [selectedDateIso, setSelectedDateIso] = useState<string>(todayIso);

  const prevMonth = () => {
    if (currentMonth === 0) {
      setCurrentMonth(11);
      setCurrentYear((y) => y - 1);
    } else {
      setCurrentMonth((m) => m - 1);
    }
  };

  const nextMonth = () => {
    if (currentMonth === 11) {
      setCurrentMonth(0);
      setCurrentYear((y) => y + 1);
    } else {
      setCurrentMonth((m) => m + 1);
    }
  };

  const goToday = () => {
    const now = new Date();
    setCurrentYear(now.getFullYear());
    setCurrentMonth(now.getMonth());
    setSelectedDateIso(
      toIsoDate(now.getFullYear(), now.getMonth(), now.getDate())
    );
  };

  const calendarCells = useMemo(() => {
    const firstDayOfMonth = new Date(currentYear, currentMonth, 1);
    const daysInMonth = new Date(currentYear, currentMonth + 1, 0).getDate();
    const startOffset = (firstDayOfMonth.getDay() + 6) % 7;

    const cells: Array<{ day: number | null; iso: string | null }> = [];
    for (let i = 0; i < startOffset; i++) {
      cells.push({ day: null, iso: null });
    }
    for (let d = 1; d <= daysInMonth; d++) {
      cells.push({
        day: d,
        iso: toIsoDate(currentYear, currentMonth, d),
      });
    }
    return cells;
  }, [currentYear, currentMonth]);

  const turnosPorFecha = useMemo(() => {
    const map = new Map<string, Turno[]>();
    turnos.forEach((t) => {
      if (t.estado === "cancelado") return;
      const list = map.get(t.fecha) || [];
      list.push(t);
      map.set(t.fecha, list);
    });
    return map;
  }, [turnos]);

  const turnosDelDiaSeleccionado = useMemo(() => {
    return (turnosPorFecha.get(selectedDateIso) || []).sort((a, b) =>
      a.hora.localeCompare(b.hora)
    );
  }, [turnosPorFecha, selectedDateIso]);

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
      {/* Grilla Mensual (En Tablet ocupa todo el ancho arriba, en Desktop 8 columnas) */}
      <div className="lg:col-span-8 bg-white rounded-2xl border border-slate-200/90 overflow-hidden">
        <div className="p-5 border-b border-slate-100 flex flex-wrap items-center justify-between gap-4 bg-[#F4F9FD]/60">
          <div>
            <h3 className="text-base font-semibold text-slate-900">
              {MESES_NOMBRES[currentMonth]} {currentYear}
            </h3>
            <p className="text-xs text-slate-500">
              Seleccioná un día para consultar o agregar turnos
            </p>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={goToday}
              className="btn-clean-secondary py-1.5 px-3 text-xs"
            >
              Hoy
            </button>
            <button
              type="button"
              onClick={prevMonth}
              className="btn-clean-secondary p-2"
              title="Mes anterior"
            >
              <ChevronLeft className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={nextMonth}
              className="btn-clean-secondary p-2"
              title="Mes siguiente"
            >
              <ChevronRight className="w-4 h-4" />
            </button>
          </div>
        </div>

        <div className="grid grid-cols-7 bg-white border-b border-slate-100 text-center py-2.5 text-[11px] font-medium uppercase tracking-wider text-slate-400">
          {DIAS_SEMANA.map((dia) => (
            <div key={dia}>{dia}</div>
          ))}
        </div>

        <div className="grid grid-cols-7 auto-rows-fr">
          {calendarCells.map((cell, index) => {
            if (!cell.day || !cell.iso) {
              return (
                <div
                  key={`empty-${index}`}
                  className="min-h-[88px] md:min-h-[104px] bg-slate-50/40 border-b border-r border-slate-100"
                />
              );
            }

            const dayTurnos = turnosPorFecha.get(cell.iso) || [];
            const isToday = cell.iso === todayIso;
            const isSelected = cell.iso === selectedDateIso;

            return (
              <div
                key={cell.iso}
                onClick={() => setSelectedDateIso(cell.iso!)}
                className={`min-h-[88px] md:min-h-[104px] p-1.5 md:p-2 border-b border-r border-slate-100 cursor-pointer transition-colors flex flex-col ${
                  isSelected
                    ? "bg-sky-50/70 ring-1 ring-inset ring-sky-400"
                    : "hover:bg-slate-50/80"
                }`}
              >
                <div className="flex items-center justify-between mb-1">
                  <span
                    className={`w-6 h-6 rounded-full text-xs font-medium flex items-center justify-center ${
                      isToday
                        ? "bg-sky-500 text-white"
                        : isSelected
                        ? "text-sky-700 font-semibold"
                        : "text-slate-700"
                    }`}
                  >
                    {cell.day}
                  </span>
                  {dayTurnos.length > 0 && (
                    <span className="text-[10px] font-medium px-1.5 py-0.5 rounded bg-sky-50 text-sky-700">
                      {dayTurnos.length}
                    </span>
                  )}
                </div>

                <div className="space-y-1 overflow-y-auto max-h-16 pr-0.5">
                  {dayTurnos.slice(0, 3).map((t) => {
                    return (
                      <div
                        key={t.id}
                        onClick={(e) => {
                          e.stopPropagation();
                          setSelectedDateIso(cell.iso!);
                          onSelectTurno(t);
                        }}
                        className={`text-[10px] leading-tight px-1.5 py-1 rounded truncate font-medium ${
                          t.asistio
                            ? "bg-slate-100 text-slate-600"
                            : "bg-sky-100/80 text-sky-900"
                        }`}
                      >
                        {t.nombre_paciente}
                      </div>
                    );
                  })}
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* Agenda del Día Seleccionado */}
      <div className="lg:col-span-4 bg-white rounded-2xl border border-slate-200/90 flex flex-col">
        <div className="p-5 border-b border-slate-100 flex items-center justify-between bg-[#F4F9FD]/60">
          <div>
            <span className="text-[11px] font-medium text-sky-600 uppercase tracking-wider">
              Turnos del Día
            </span>
            <h4 className="text-base font-semibold text-slate-900 mt-0.5">
              {selectedDateIso.split("-").reverse().join("/")}
            </h4>
            {(() => {
              const diaCal = getScheduleForDate(selectedDateIso);
              if (!diaCal) return null;
              return (
                <span
                  className={`inline-block mt-1 text-[11px] font-medium ${
                    diaCal.cerrado ? "text-red-600" : "text-slate-500"
                  }`}
                >
                  {diaCal.cerrado
                    ? "Cerrado (sábados y domingos)"
                    : `${diaCal.dayName}: ${diaCal.label} hs`}
                </span>
              );
            })()}
          </div>

          {!getScheduleForDate(selectedDateIso)?.cerrado && (
            <button
              type="button"
              onClick={() => onNuevoTurnoEnFecha(selectedDateIso)}
              className="btn-clean-primary py-2 px-3 text-xs"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>Agendar</span>
            </button>
          )}
        </div>

        <div className="p-5 flex-1 overflow-y-auto space-y-3">
          {turnosDelDiaSeleccionado.length === 0 ? (
            <div className="py-10 text-center">
              <Clock className="w-8 h-8 text-slate-300 mx-auto mb-2" />
              <p className="text-xs font-medium text-slate-500">
                No hay turnos registrados para esta fecha.
              </p>
            </div>
          ) : (
            turnosDelDiaSeleccionado.map((t) => (
              <div
                key={t.id}
                className="p-4 rounded-xl border border-slate-200/80 bg-white hover:border-sky-200 transition-colors"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-medium text-sky-700 bg-sky-50 px-2.5 py-0.5 rounded-md">
                    {t.especialista}
                  </span>
                  <span
                    className={`text-[11px] font-medium px-2 py-0.5 rounded-md ${
                      t.asistio
                        ? "bg-emerald-50 text-emerald-700"
                        : "bg-slate-100 text-slate-600"
                    }`}
                  >
                    {t.asistio ? "Atendido" : "Pendiente"}
                  </span>
                </div>

                <div className="mt-2.5">
                  <div className="font-semibold text-sm text-slate-900">
                    {t.nombre_paciente}
                  </div>
                  <p className="text-xs text-slate-500 mt-0.5">
                    DNI: {t.dni_paciente} · {t.motivo || "Consulta"}
                  </p>
                </div>

                <div className="mt-3 pt-3 border-t border-slate-100 flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => onSelectTurno(t)}
                    className="btn-clean-primary flex-1 py-1.5 px-3 text-xs"
                  >
                    {t.asistio ? "Editar Evolución" : "Atender"}
                  </button>
                  <button
                    type="button"
                    onClick={() => onVerFicha(t.dni_paciente)}
                    className="btn-clean-secondary py-1.5 px-3 text-xs"
                  >
                    Ficha
                  </button>
                </div>
              </div>
            ))
          )}
        </div>
      </div>
    </div>
  );
}
