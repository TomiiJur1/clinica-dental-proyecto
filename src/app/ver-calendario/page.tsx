"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { StaffUser, Turno } from "@/types/database";
import { getScheduleForDate } from "@/lib/horarios";
import {
  ArrowLeft,
  Calendar as CalendarIcon,
  ChevronLeft,
  ChevronRight,
  Clock,
  Plus,
  Stethoscope,
  User,
} from "lucide-react";

const DIAS_SEMANA = ["Lun", "Mar", "Mié", "Jue", "Vie", "Sáb", "Dom"];
const MESES = [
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

export default function VerCalendarioPage() {
  const router = useRouter();
  const today = new Date();
  const todayIso = toIsoDate(
    today.getFullYear(),
    today.getMonth(),
    today.getDate()
  );

  const [user, setUser] = useState<StaffUser | null>(null);
  const [currentYear, setCurrentYear] = useState(today.getFullYear());
  const [currentMonth, setCurrentMonth] = useState(today.getMonth());
  const [selectedDateIso, setSelectedDateIso] = useState(todayIso);
  const [turnos, setTurnos] = useState<Turno[]>([]);

  const cargarAgenda = useCallback(async () => {
    try {
      const res = await fetch(`/api/turnos?estado=todos&_t=${Date.now()}`, {
        cache: "no-store",
        credentials: "include",
      });
      const data = await res.json();
      if (data.turnos) setTurnos(data.turnos);
    } catch {
      // Ignorar errores de red
    }
  }, []);

  useEffect(() => {
    fetch(`/api/auth?_t=${Date.now()}`, {
      cache: "no-store",
      credentials: "include",
    })
      .then((r) => r.json())
      .then((d) => {
        if (!d.authenticated || !d.user) {
          router.replace("/admin");
        } else {
          setUser(d.user);
          cargarAgenda();
        }
      })
      .catch(() => router.replace("/admin"));

    const eventSource = new EventSource("/api/realtime");
    eventSource.onmessage = (event) => {
      try {
        const data = JSON.parse(event.data);
        if (data.type !== "connected") {
          cargarAgenda();
        }
      } catch {
        cargarAgenda();
      }
    };

    let bc: BroadcastChannel | null = null;
    if (typeof window !== "undefined" && "BroadcastChannel" in window) {
      bc = new BroadcastChannel("clinica_miras_realtime");
      bc.onmessage = () => cargarAgenda();
    }

    return () => {
      eventSource.close();
      bc?.close();
    };
  }, [router, cargarAgenda]);

  const cells = useMemo(() => {
    const firstDay = new Date(currentYear, currentMonth, 1);
    const totalDays = new Date(currentYear, currentMonth + 1, 0).getDate();
    const offset = (firstDay.getDay() + 6) % 7;

    const list: Array<{ day: number | null; iso: string | null }> = [];
    for (let i = 0; i < offset; i++) {
      list.push({ day: null, iso: null });
    }
    for (let d = 1; d <= totalDays; d++) {
      list.push({ day: d, iso: toIsoDate(currentYear, currentMonth, d) });
    }
    return list;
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

  if (!user) return null;

  return (
    <div className="min-h-screen flex flex-col bg-surface-alt text-[#0f172a]">
      <header className="site-header">
        <div className="logo-container">
          <img src="/logo.png" alt="Logo" className="logo-img-header" />
          <div>
            <div className="logo-text">Calendario Visual</div>
            <span className="logo-subtext">
              {user.rol === "secretaria"
                ? "Agenda General de la Clínica"
                : `Mi Agenda — ${user.nombre}`}
            </span>
          </div>
        </div>
        <nav>
          <Link
            href="/panel"
            className="flex items-center gap-1.5 text-sm font-medium text-[#0284c7]"
          >
            <ArrowLeft className="h-4 w-4" />
            <span>Volver al Panel</span>
          </Link>
        </nav>
      </header>

      <main className="flex-1 max-w-6xl w-full mx-auto px-4 md:px-6 py-8">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          {/* Grilla Mensual */}
          <div className="lg:col-span-8 bg-white rounded-2xl border border-slate-200 overflow-hidden shadow-xs">
            <div className="p-5 border-b border-slate-100 flex flex-wrap items-center justify-between gap-4">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-xl bg-surface-ice text-[#0284c7] flex items-center justify-center">
                  <CalendarIcon className="w-5 h-5" />
                </div>
                <div>
                  <h2 className="font-heading text-lg font-bold text-[#0f172a]">
                    {MESES[currentMonth]} {currentYear}
                  </h2>
                  <p className="text-xs text-slate-500">
                    Seleccioná un día para ver el detalle de horarios a la
                    derecha
                  </p>
                </div>
              </div>

              <div className="flex items-center gap-2">
                {user.rol === "secretaria" && (
                  <div className="hidden sm:flex items-center gap-3 mr-2 text-xs text-slate-500">
                    <span className="flex items-center gap-1.5">
                      <span className="w-2.5 h-2.5 rounded-full bg-[#0284c7]" />
                      Dr. Diego
                    </span>
                    <span className="flex items-center gap-1.5">
                      <span className="w-2.5 h-2.5 rounded-full bg-pink-600" />
                      Dra. Lorena
                    </span>
                  </div>
                )}

                <button
                  type="button"
                  onClick={goToday}
                  className="px-3 py-1.5 rounded-lg border border-slate-200 hover:bg-surface-alt text-xs font-heading font-semibold text-slate-700 cursor-pointer"
                >
                  Hoy
                </button>
                <button
                  type="button"
                  onClick={prevMonth}
                  className="p-1.5 rounded-lg border border-slate-200 hover:bg-surface-alt text-slate-700 cursor-pointer"
                  title="Mes anterior"
                >
                  <ChevronLeft className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  onClick={nextMonth}
                  className="p-1.5 rounded-lg border border-slate-200 hover:bg-surface-alt text-slate-700 cursor-pointer"
                  title="Mes siguiente"
                >
                  <ChevronRight className="w-4 h-4" />
                </button>
              </div>
            </div>

            <div className="grid grid-cols-7 bg-surface-alt border-b border-slate-200 text-center py-2.5 text-xs font-heading font-bold uppercase tracking-wider text-slate-500">
              {DIAS_SEMANA.map((dia) => (
                <div key={dia}>{dia}</div>
              ))}
            </div>

            <div className="grid grid-cols-7 auto-rows-fr">
              {cells.map((cell, idx) => {
                if (!cell.day || !cell.iso) {
                  return (
                    <div
                      key={`empty-${idx}`}
                      className="min-h-[96px] md:min-h-[112px] bg-slate-50/50 border-b border-r border-slate-100"
                    />
                  );
                }

                const dayTurnos = (turnosPorFecha.get(cell.iso) || []).sort(
                  (a, b) => a.hora.localeCompare(b.hora)
                );
                const isToday = cell.iso === todayIso;
                const isSelected = cell.iso === selectedDateIso;

                return (
                  <div
                    key={cell.iso}
                    onClick={() => setSelectedDateIso(cell.iso!)}
                    className={`min-h-[96px] md:min-h-[112px] p-1.5 md:p-2 border-b border-r border-slate-100 cursor-pointer transition-colors flex flex-col ${
                      isSelected
                        ? "bg-surface-ice/80 ring-2 ring-inset ring-[#0284c7]"
                        : "hover:bg-surface-alt"
                    }`}
                  >
                    <div className="flex items-center justify-between mb-1">
                      <span
                        className={`w-6 h-6 rounded-full text-xs font-heading font-bold flex items-center justify-center ${
                          isToday
                            ? "bg-[#0284c7] text-white"
                            : isSelected
                            ? "text-[#0284c7]"
                            : "text-slate-700"
                        }`}
                      >
                        {cell.day}
                      </span>
                      {dayTurnos.length > 0 && (
                        <span className="text-[10px] font-bold px-1.5 py-0.5 rounded-full bg-slate-100 text-slate-600">
                          {dayTurnos.length}
                        </span>
                      )}
                    </div>

                    <div className="space-y-1 overflow-y-auto max-h-20 pr-0.5">
                      {dayTurnos.slice(0, 3).map((ev) => {
                        const esLorena = ev.especialista
                          .toLowerCase()
                          .includes("lorena");
                        const chipClass = ev.asistio
                          ? "bg-emerald-100 text-emerald-900 border-emerald-200"
                          : esLorena
                          ? "bg-pink-100 text-pink-900 border-pink-200"
                          : "bg-sky-100 text-sky-900 border-sky-200";

                        return (
                          <div
                            key={ev.id}
                            className={`text-[10px] leading-tight px-1.5 py-1 rounded border truncate font-medium ${chipClass}`}
                          >
                            <span className="font-bold">
                              {ev.hora?.slice(0, 5)}
                            </span>{" "}
                            {ev.nombre_paciente}
                          </div>
                        );
                      })}
                      {dayTurnos.length > 3 && (
                        <div className="text-[10px] text-center font-semibold text-slate-500">
                          +{dayTurnos.length - 3} más
                        </div>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Agenda Lateral del Día Seleccionado */}
          <div className="lg:col-span-4 bg-white rounded-2xl border border-slate-200 shadow-xs flex flex-col">
            <div className="p-5 border-b border-slate-100 flex items-center justify-between">
              <div>
                <span className="text-[11px] font-bold uppercase tracking-wider text-[#0284c7]">
                  Agenda del Día
                </span>
                <h3 className="font-heading text-base font-bold text-[#0f172a] mt-0.5">
                  {selectedDateIso.split("-").reverse().join("/")}
                </h3>
                {(() => {
                  const diaCal = getScheduleForDate(selectedDateIso);
                  if (!diaCal) return null;
                  return (
                    <span
                      className={`inline-block mt-1 text-[11px] font-semibold ${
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

              {user.rol === "secretaria" &&
                !getScheduleForDate(selectedDateIso)?.cerrado && (
                  <Link
                    href={`/reservar?fecha=${selectedDateIso}`}
                    className="btn"
                    style={{ padding: "8px 14px", fontSize: "0.78rem" }}
                  >
                    <Plus className="w-3.5 h-3.5" />
                    <span>Agendar aquí</span>
                  </Link>
                )}
            </div>

            <div className="p-5 space-y-3 max-h-[540px] overflow-y-auto">
              {turnosDelDiaSeleccionado.length === 0 ? (
                <div className="py-12 text-center">
                  <Clock className="w-9 h-9 text-slate-300 mx-auto mb-2" />
                  <p className="text-sm font-heading font-semibold text-slate-600">
                    Sin turnos registrados
                  </p>
                  <p className="text-xs text-slate-400 mt-1">
                    No hay consultas agendadas para el{" "}
                    {selectedDateIso.split("-").reverse().join("/")}.
                  </p>
                </div>
              ) : (
                turnosDelDiaSeleccionado.map((t) => {
                  const esLorena = t.especialista
                    .toLowerCase()
                    .includes("lorena");
                  return (
                    <div
                      key={t.id}
                      className="p-4 rounded-xl border border-slate-200 bg-surface-alt/70 hover:border-sky-200 transition-colors"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="px-2.5 py-1 rounded-lg bg-[#0c2338] text-white text-xs font-heading font-bold">
                          {t.hora?.slice(0, 5)} hs
                        </span>
                        <span
                          className={`badge ${
                            esLorena ? "badge-lorena" : "badge-diego"
                          }`}
                        >
                          {t.especialista}
                        </span>
                      </div>

                      <div className="mt-3">
                        <div className="font-heading font-bold text-sm text-[#0f172a] flex items-center gap-1.5">
                          <User className="w-3.5 h-3.5 text-[#0284c7]" />
                          <span>{t.nombre_paciente}</span>
                        </div>
                        <p className="text-xs text-slate-500 mt-0.5">
                          DNI: {t.dni_paciente} ·{" "}
                          {t.asistio ? "Atendido" : "Pendiente"}
                        </p>
                      </div>

                      <div className="mt-3 pt-3 border-t border-slate-200/80 flex items-center gap-2">
                        {user.rol === "secretaria" ? (
                          <Link
                            href="/panel"
                            className="w-full text-center py-2 px-3 rounded-lg bg-[#0284c7] hover:bg-[#0369a1] text-white text-xs font-heading font-semibold"
                          >
                            Gestionar en Panel
                          </Link>
                        ) : (
                          <>
                            <Link
                              href={`/atender-turno?id=${t.id}`}
                              className="flex-1 text-center py-2 px-3 rounded-lg bg-[#22c55e] hover:bg-[#16a34a] text-white text-xs font-heading font-semibold"
                            >
                              {t.asistio ? "Editar Informe" : "Atender"}
                            </Link>
                            <Link
                              href={`/buscador-pacientes?dni=${t.dni_paciente}`}
                              className="py-2 px-3 rounded-lg bg-white border border-slate-200 hover:bg-surface-ice text-[#0284c7] text-xs font-heading font-semibold flex items-center gap-1"
                            >
                              <Stethoscope className="w-3.5 h-3.5" />
                              <span>Ficha</span>
                            </Link>
                          </>
                        )}
                      </div>
                    </div>
                  );
                })
              )}
            </div>
          </div>
        </div>
      </main>

      <footer className="site-footer" style={{ padding: "18px 5%" }}>
        <div
          className="copyright-row"
          style={{ borderTop: "none", paddingTop: 0 }}
        >
          <span>
            © {new Date().getFullYear()} Dr. Diego Martin Miras — Todos los
            derechos reservados
          </span>
        </div>
      </footer>
    </div>
  );
}
