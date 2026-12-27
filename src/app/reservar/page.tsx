"use client";

import React, { Suspense, useEffect, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { AlertCircle, ArrowLeft, CalendarCheck, Clock } from "lucide-react";
import {
  getAvailableSlotsForDate,
  getScheduleForDate,
  validarDiaYHoraTurno,
} from "@/lib/horarios";

function getTodayIso(): string {
  const now = new Date();
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(
    2,
    "0"
  )}-${String(now.getDate()).padStart(2, "0")}`;
}

function ReservarStaffContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const fechaParam = searchParams.get("fecha");

  const [autorizado, setAutorizado] = useState(false);
  const [dni, setDni] = useState("");
  const [nombre, setNombre] = useState("");
  const [telefono, setTelefono] = useState("");
  const [especialista, setEspecialista] = useState("Dr. Diego Miras");
  const [fecha, setFecha] = useState(fechaParam || getTodayIso());
  const [hora, setHora] = useState("09:00");

  const [horariosOcupados, setHorariosOcupados] = useState<string[]>([]);
  const [pacienteEncontrado, setPacienteEncontrado] = useState<boolean | null>(
    null
  );
  const [mensaje, setMensaje] = useState("");
  const [esError, setEsError] = useState(false);
  const [guardando, setGuardando] = useState(false);

  useEffect(() => {
    if (fechaParam && /^\d{4}-\d{2}-\d{2}$/.test(fechaParam)) {
      setFecha(fechaParam);
    }
  }, [fechaParam]);

  useEffect(() => {
    fetch(`/api/auth?_t=${Date.now()}`, {
      cache: "no-store",
      credentials: "include",
    })
      .then((r) => r.json())
      .then((d) => {
        if (!d.authenticated) {
          router.replace("/contacto");
        } else if (d.user?.rol !== "secretaria" && d.user?.rol !== "admin") {
          router.replace("/panel");
        } else {
          setAutorizado(true);
        }
      })
      .catch(() => router.replace("/contacto"));
  }, [router]);

  // Consultar horarios ya ocupados para el profesional en la fecha elegida
  useEffect(() => {
    if (!autorizado || !fecha || !especialista) return;
    fetch(
      `/api/turnos?horarios_ocupados=1&fecha=${encodeURIComponent(
        fecha
      )}&especialista=${encodeURIComponent(especialista)}&_t=${Date.now()}`,
      { cache: "no-store" }
    )
      .then((r) => r.json())
      .then((data) => {
        if (Array.isArray(data.ocupados)) {
          setHorariosOcupados(data.ocupados);
        }
      })
      .catch(() => {});
  }, [autorizado, fecha, especialista]);

  // Autocompletar paciente por DNI
  useEffect(() => {
    if (dni.trim().length > 6) {
      const timer = setTimeout(() => {
        fetch(`/api/pacientes?dni=${encodeURIComponent(dni.trim())}`, {
          cache: "no-store",
        })
          .then((res) => res.json())
          .then((data) => {
            if (data.encontrado && data.paciente) {
              setNombre(data.paciente.nombre);
              if (data.paciente.telefono) setTelefono(data.paciente.telefono);
              setPacienteEncontrado(true);
            } else {
              setNombre("");
              setPacienteEncontrado(false);
            }
          })
          .catch(() => {});
      }, 250);
      return () => clearTimeout(timer);
    } else {
      setPacienteEncontrado(null);
    }
  }, [dni]);

  const horarioEnConflicto = horariosOcupados.includes(hora.slice(0, 5));
  const scheduleDia = getScheduleForDate(fecha);
  const slotsDelDia = getAvailableSlotsForDate(fecha);
  const validacionHorario = validarDiaYHoraTurno(fecha, hora);

  const handleFechaChange = (nuevaFecha: string) => {
    setFecha(nuevaFecha);
    const check = validarDiaYHoraTurno(nuevaFecha, hora);
    if (!check.valido) {
      const nuevosSlots = getAvailableSlotsForDate(nuevaFecha);
      if (nuevosSlots.length > 0) {
        setHora(nuevosSlots[0]);
      }
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!validacionHorario.valido) {
      setEsError(true);
      setMensaje(validacionHorario.error || "Horario fuera de atención.");
      return;
    }
    if (horarioEnConflicto) {
      setEsError(true);
      setMensaje(
        `El horario ${hora.slice(
          0,
          5
        )} hs ya se encuentra ocupado para ${especialista} en esa fecha.`
      );
      return;
    }

    setGuardando(true);
    setMensaje("");
    setEsError(false);

    try {
      const res = await fetch("/api/turnos", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          dni_paciente: dni,
          nombre_paciente: nombre,
          telefono,
          especialista,
          fecha,
          hora,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setEsError(true);
        setMensaje(data.error || "Error al guardar el turno.");
      } else {
        setEsError(false);
        setHorariosOcupados((prev) => [...prev, hora.slice(0, 5)]);
        if (typeof window !== "undefined" && "BroadcastChannel" in window) {
          const bc = new BroadcastChannel("clinica_miras_realtime");
          bc.postMessage({ updated: Date.now() });
          bc.close();
        }
        setMensaje(
          `Turno asignado correctamente para ${nombre} (${fecha
            .split("-")
            .reverse()
            .join("/")} a las ${hora} hs).`
        );
        setDni("");
        setNombre("");
        setTelefono("");
        setPacienteEncontrado(null);
      }
    } catch {
      setEsError(true);
      setMensaje("Error de conexión al guardar el turno.");
    } finally {
      setGuardando(false);
    }
  };

  if (!autorizado) {
    return null;
  }

  return (
    <div className="min-h-screen flex flex-col bg-surface-alt text-[#0f172a]">
      <header className="site-header">
        <Link href="/panel" className="logo-container">
          <img src="/logo.png" alt="Logo" className="logo-img-header" />
          <div>
            <div className="logo-text">Asignar Turno</div>
            <span className="logo-subtext">Secretaría y Gestión de Agenda</span>
          </div>
        </Link>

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

      <main className="flex-1 max-w-lg w-full mx-auto px-4 py-10">
        <div className="rounded-2xl border border-slate-200 bg-white p-6 md:p-8 card-elevated">
          <h2 className="font-heading text-xl font-bold text-[#0f172a] text-center mb-1">
            Cargar Turno en Agenda
          </h2>
          <p className="text-center text-xs text-slate-500 mb-6">
            El sistema verifica automáticamente que no se superpongan horarios
          </p>

          {mensaje && (
            <div
              className={`p-3.5 rounded-xl text-center text-sm font-semibold mb-5 ${
                esError
                  ? "bg-red-50 text-red-700 border border-red-200"
                  : "bg-green-50 text-green-700 border border-green-200"
              }`}
            >
              {mensaje}
            </div>
          )}

          <form onSubmit={handleSubmit}>
            <label>DNI del Paciente</label>
            <input
              type="number"
              required
              value={dni}
              onChange={(e) => setDni(e.target.value)}
              placeholder="Ingrese DNI..."
            />
            {pacienteEncontrado === true && (
              <small className="block -mt-2 mb-3 text-xs font-semibold text-green-600">
                ✓ Paciente encontrado
              </small>
            )}
            {pacienteEncontrado === false && (
              <small className="block -mt-2 mb-3 text-xs font-semibold text-[#0284c7]">
                Paciente nuevo · Complete nombre y teléfono
              </small>
            )}

            <label>Nombre y Apellido</label>
            <input
              type="text"
              required
              readOnly={pacienteEncontrado === true}
              value={nombre}
              onChange={(e) => setNombre(e.target.value)}
              placeholder="Se completa solo o ingrese manual"
              style={{
                backgroundColor:
                  pacienteEncontrado === true ? "#e2e8f0" : "#f4f8fb",
              }}
            />

            <label>Teléfono</label>
            <input
              type="text"
              value={telefono}
              onChange={(e) => setTelefono(e.target.value)}
              placeholder="Ej: 2604551122"
            />

            <label>Especialista</label>
            <select
              required
              value={especialista}
              onChange={(e) => setEspecialista(e.target.value)}
            >
              <option value="Dr. Diego Miras">Dr. Diego Miras</option>
              <option value="Dra. Lorena Telesca">
                Dra. Lorena Telesca (Ortodoncia)
              </option>
            </select>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-4">
              <div>
                <label>Fecha Acordada</label>
                <input
                  type="date"
                  required
                  value={fecha}
                  onChange={(e) => handleFechaChange(e.target.value)}
                />
              </div>

              <div>
                <label>Hora Acordada</label>
                <input
                  type="time"
                  required
                  value={hora}
                  onChange={(e) => setHora(e.target.value)}
                  style={{
                    borderColor:
                      horarioEnConflicto || !validacionHorario.valido
                        ? "#ef4444"
                        : undefined,
                    backgroundColor:
                      horarioEnConflicto || !validacionHorario.valido
                        ? "#fef2f2"
                        : undefined,
                  }}
                />
              </div>
            </div>

            {scheduleDia && (
              <div
                className={`mb-4 p-3 rounded-xl border text-xs ${
                  scheduleDia.cerrado
                    ? "bg-red-50 border-red-200 text-red-700 font-semibold"
                    : "bg-surface-ice border-sky-200 text-[#0369a1]"
                }`}
              >
                {scheduleDia.cerrado ? (
                  <div className="flex items-center gap-2">
                    <AlertCircle className="w-4 h-4 shrink-0" />
                    <span>
                      Los {scheduleDia.dayNamePlural} el consultorio permanece
                      cerrado. Elegí un día de lunes a viernes.
                    </span>
                  </div>
                ) : (
                  <div>
                    <div className="flex items-center gap-1.5 font-semibold mb-2">
                      <Clock className="w-3.5 h-3.5 shrink-0" />
                      <span>
                        Horario de atención ({scheduleDia.dayName}):{" "}
                        {scheduleDia.label} hs
                      </span>
                    </div>
                    <div className="flex flex-wrap gap-1.5">
                      {slotsDelDia.map((slot) => {
                        const ocupado = horariosOcupados.includes(slot);
                        const activo = hora.slice(0, 5) === slot;
                        return (
                          <button
                            key={slot}
                            type="button"
                            disabled={ocupado}
                            onClick={() => setHora(slot)}
                            className={`px-2 py-1 rounded-lg text-[11px] font-semibold border transition-colors ${
                              ocupado
                                ? "bg-amber-50 border-amber-200 text-amber-700/70 line-through cursor-not-allowed"
                                : activo
                                ? "bg-[#0284c7] border-[#0284c7] text-white cursor-pointer"
                                : "bg-white border-sky-200 text-[#0f172a] hover:bg-sky-50 cursor-pointer"
                            }`}
                          >
                            {slot}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                )}
              </div>
            )}

            {!validacionHorario.valido && !scheduleDia?.cerrado && (
              <div className="mb-4 p-3 rounded-xl bg-red-50 border border-red-200 text-red-700 text-xs font-semibold flex items-center gap-2">
                <AlertCircle className="w-4 h-4 shrink-0" />
                <span>{validacionHorario.error}</span>
              </div>
            )}

            {horarioEnConflicto && (
              <div className="mb-4 p-3 rounded-xl bg-red-50 border border-red-200 text-red-700 text-xs font-semibold flex items-center gap-2">
                <AlertCircle className="w-4 h-4 shrink-0" />
                <span>
                  Atención: {especialista} ya tiene ocupado el horario de las{" "}
                  {hora.slice(0, 5)} hs en esta fecha.
                </span>
              </div>
            )}

            {horariosOcupados.length > 0 && (
              <div className="mb-4 p-3 rounded-xl bg-surface-alt border border-slate-200 text-xs">
                <div className="flex items-center gap-1.5 font-semibold text-slate-600 mb-1.5">
                  <Clock className="w-3.5 h-3.5 text-[#0284c7]" />
                  <span>
                    Horarios ya ocupados el{" "}
                    {fecha.split("-").reverse().join("/")}:
                  </span>
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {horariosOcupados.map((h) => (
                    <span
                      key={h}
                      className="px-2.5 py-0.5 rounded-full bg-amber-50 border border-amber-200 text-amber-800 font-semibold text-[11px]"
                    >
                      {h} hs
                    </span>
                  ))}
                </div>
              </div>
            )}

            <button
              type="submit"
              disabled={
                guardando || horarioEnConflicto || !validacionHorario.valido
              }
              className="mt-2 w-full flex items-center justify-center gap-2 rounded-xl gradient-primary py-3.5 px-5 text-base font-heading font-semibold text-white shadow-md transition-transform hover:scale-[1.01] disabled:opacity-50"
            >
              <CalendarCheck className="h-5 w-5" />
              <span>{guardando ? "Guardando..." : "Confirmar Turno"}</span>
            </button>
          </form>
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

export default function ReservarStaffPage() {
  return (
    <Suspense
      fallback={
        <div className="min-h-screen flex items-center justify-center bg-surface-alt text-xs text-slate-400">
          Cargando...
        </div>
      }
    >
      <ReservarStaffContent />
    </Suspense>
  );
}
