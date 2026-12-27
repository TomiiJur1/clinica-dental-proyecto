"use client";

import React, { useCallback, useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { Paciente, StaffUser, Turno } from "@/types/database";
import { getScheduleForDate, validarDiaYHoraTurno } from "@/lib/horarios";
import {
  BellRing,
  Calendar,
  CalendarClock,
  ClipboardList,
  DoorOpen,
  MessageCircle,
  Pencil,
  Plus,
  Stethoscope,
  Trash2,
  UserPlus,
  Users,
  X,
} from "lucide-react";

const EN_SALA_TAG = "[EN SALA]";

function isTurnoEnSala(t: Turno): boolean {
  return (
    !t.asistio &&
    t.estado !== "cancelado" &&
    Boolean(t.motivo && t.motivo.includes(EN_SALA_TAG))
  );
}

function formatFechaAr(iso: string): string {
  if (!iso) return "-";
  const parts = iso.slice(0, 10).split("-");
  if (parts.length !== 3) return iso;
  return `${parts[2]}/${parts[1]}/${parts[0]}`;
}

function getTodayIso(): string {
  const now = new Date();
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(
    2,
    "0"
  )}-${String(now.getDate()).padStart(2, "0")}`;
}

function getTomorrowIso(): string {
  const tomorrow = new Date();
  tomorrow.setDate(tomorrow.getDate() + 1);
  return `${tomorrow.getFullYear()}-${String(tomorrow.getMonth() + 1).padStart(
    2,
    "0"
  )}-${String(tomorrow.getDate()).padStart(2, "0")}`;
}

export default function PanelStaffPage() {
  const router = useRouter();
  const [user, setUser] = useState<StaffUser | null>(null);
  const [turnos, setTurnos] = useState<Turno[]>([]);
  const [pacientes, setPacientes] = useState<Paciente[]>([]);
  const [loading, setLoading] = useState(true);
  const [avisoRealtime, setAvisoRealtime] = useState<string | null>(null);

  // Filtros
  const [estadoFiltro, setEstadoFiltro] = useState<
    "pendiente" | "atendido" | "todos"
  >("pendiente");
  const [especialistaFiltro, setEspecialistaFiltro] = useState<string>("todos");
  const [fechaFiltro, setFechaFiltro] = useState<string>("");
  const [busqueda, setBusqueda] = useState("");

  // Pestaña activa en el Panel de Secretaría (Eve)
  const [tabSecretaria, setTabSecretaria] = useState<"turnos" | "pacientes">(
    "turnos"
  );
  const [busquedaPacienteSec, setBusquedaPacienteSec] = useState("");

  // Modal de Secretaría: Reprogramar Turno
  const [turnoReprogramando, setTurnoReprogramando] = useState<Turno | null>(
    null
  );
  const [formReprogramar, setFormReprogramar] = useState({
    fecha: "",
    hora: "",
    especialista: "",
  });
  const [errorReprog, setErrorReprog] = useState("");
  const [guardandoReprog, setGuardandoReprog] = useState(false);

  // Modal de Secretaría: Alta / Edición Administrativa de Paciente
  const [modalPacienteSec, setModalPacienteSec] = useState(false);
  const [formPacienteSec, setFormPacienteSec] = useState({
    dni: "",
    nombre: "",
    telefono: "",
    email: "",
    obra_social: "Particular",
  });

  // Refs para que el listener de tiempo real siempre tenga el estado más reciente
  const estadoFiltroRef = useRef(estadoFiltro);
  const especialistaFiltroRef = useRef(especialistaFiltro);
  const userRef = useRef<StaffUser | null>(null);

  useEffect(() => {
    estadoFiltroRef.current = estadoFiltro;
  }, [estadoFiltro]);

  useEffect(() => {
    especialistaFiltroRef.current = especialistaFiltro;
  }, [especialistaFiltro]);

  useEffect(() => {
    userRef.current = user;
  }, [user]);

  const cargarPacientes = useCallback(async () => {
    try {
      const res = await fetch(`/api/pacientes?_t=${Date.now()}`, {
        cache: "no-store",
        credentials: "include",
      });
      const data = await res.json();
      if (data.pacientes) {
        setPacientes(data.pacientes);
      }
    } catch {
      // Ignorar errores de red
    }
  }, []);

  const cargarTurnos = useCallback(
    async (
      loggedUser: StaffUser,
      estado: string,
      espSeleccionado: string,
      silencioso = false
    ) => {
      if (!silencioso) setLoading(true);
      try {
        const espQuery =
          loggedUser.rol === "secretaria"
            ? espSeleccionado
            : loggedUser.nombre.includes("Lorena")
            ? "Lorena"
            : "Diego";

        const res = await fetch(
          `/api/turnos?estado=${encodeURIComponent(
            estado
          )}&especialista=${encodeURIComponent(espQuery)}&_t=${Date.now()}`,
          {
            cache: "no-store",
            credentials: "include",
          }
        );
        const data = await res.json();
        if (data.turnos) {
          setTurnos(data.turnos);
        }
      } finally {
        if (!silencioso) setLoading(false);
      }
    },
    []
  );

  // 1. Verificar sesión al entrar a la página
  useEffect(() => {
    fetch(`/api/auth?_t=${Date.now()}`, {
      cache: "no-store",
      credentials: "include",
    })
      .then((r) => r.json())
      .then((data) => {
        if (!data.authenticated || !data.user) {
          router.replace("/admin");
          return;
        }
        const u: StaffUser = data.user;
        setUser(u);
      })
      .catch(() => router.replace("/admin"));
  }, [router]);

  // 1b. Cargar turnos y pacientes inmediatamente apenas tenemos el usuario o cambian los filtros
  useEffect(() => {
    if (!user) return;
    cargarTurnos(user, estadoFiltro, especialistaFiltro);
    cargarPacientes();
  }, [user, estadoFiltro, especialistaFiltro, cargarTurnos, cargarPacientes]);

  // 2. Conexión en Tiempo Real (WebSockets de Supabase + Stream /api/realtime + BroadcastChannel)
  useEffect(() => {
    if (!user) return;

    const refrescarEnVivo = (mensajeAviso?: string) => {
      const currentUser = userRef.current;
      if (!currentUser) return;
      cargarTurnos(
        currentUser,
        estadoFiltroRef.current,
        especialistaFiltroRef.current,
        true
      );
      cargarPacientes();
      if (mensajeAviso) {
        setAvisoRealtime(mensajeAviso);
        setTimeout(() => setAvisoRealtime(null), 4000);
      }
    };

    const eventSource = new EventSource("/api/realtime");
    eventSource.onmessage = (event) => {
      try {
        const data = JSON.parse(event.data);
        if (data.type === "connected") {
          return;
        }
        if (data.type === "turno_creado") {
          refrescarEnVivo(
            `Nuevo turno asignado${
              data.nombre_paciente ? `: ${data.nombre_paciente}` : ""
            }`
          );
        } else {
          refrescarEnVivo("Agenda actualizada en tiempo real");
        }
      } catch {
        refrescarEnVivo();
      }
    };

    // BroadcastChannel para sincronización instantánea entre pestañas del mismo navegador
    let bc: BroadcastChannel | null = null;
    if (typeof window !== "undefined" && "BroadcastChannel" in window) {
      bc = new BroadcastChannel("clinica_miras_realtime");
      bc.onmessage = () => refrescarEnVivo("Agenda actualizada en tiempo real");
    }

    return () => {
      eventSource.close();
      bc?.close();
    };
  }, [user, cargarTurnos, cargarPacientes]);

  const notificarBroadcast = () => {
    if (typeof window !== "undefined" && "BroadcastChannel" in window) {
      const bc = new BroadcastChannel("clinica_miras_realtime");
      bc.postMessage({ updated: Date.now() });
      bc.close();
    }
  };

  const handleLogout = async () => {
    await fetch("/api/auth", { method: "DELETE" });
    router.replace("/admin");
  };

  const handleBorrarTurno = async (id: number) => {
    if (!window.confirm("¿Confirmás cancelar y eliminar este turno?")) return;
    await fetch(`/api/turnos/${id}`, { method: "DELETE" });
    notificarBroadcast();
    if (user) cargarTurnos(user, estadoFiltro, especialistaFiltro, true);
  };

  const handleToggleEnSala = async (fila: Turno) => {
    if (!user) return;
    const yaEnSala = isTurnoEnSala(fila);
    const motivoBase = (fila.motivo || "Consulta general")
      .replace(EN_SALA_TAG, "")
      .trim();
    const nuevoMotivo = yaEnSala
      ? motivoBase || "Consulta general"
      : `${EN_SALA_TAG} ${motivoBase}`;

    setTurnos((prev) =>
      prev.map((t) => (t.id === fila.id ? { ...t, motivo: nuevoMotivo } : t))
    );

    await fetch(`/api/turnos/${fila.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ motivo: nuevoMotivo }),
    });
    notificarBroadcast();
    cargarTurnos(user, estadoFiltro, especialistaFiltro, true);
  };

  const handleGuardarReprogramacion = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!turnoReprogramando || !user) return;
    const validacion = validarDiaYHoraTurno(
      formReprogramar.fecha,
      formReprogramar.hora
    );
    if (!validacion.valido) {
      setErrorReprog(validacion.error || "Horario fuera de atención.");
      return;
    }
    setGuardandoReprog(true);
    setErrorReprog("");
    try {
      const res = await fetch(`/api/turnos/${turnoReprogramando.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          fecha: formReprogramar.fecha,
          hora: formReprogramar.hora,
          especialista: formReprogramar.especialista,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setErrorReprog(
          data.error || "No se pudo reprogramar el turno en ese horario."
        );
      } else {
        setTurnoReprogramando(null);
        notificarBroadcast();
        await cargarTurnos(user, estadoFiltro, especialistaFiltro, true);
      }
    } finally {
      setGuardandoReprog(false);
    }
  };

  const handleGuardarPacienteAdministrativo = async (e: React.FormEvent) => {
    e.preventDefault();
    const res = await fetch("/api/pacientes", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(formPacienteSec),
    });
    if (res.ok) {
      setModalPacienteSec(false);
      notificarBroadcast();
      await cargarPacientes();
    }
  };

  if (!user) {
    return null;
  }

  const mapaPacientes = new Map<string, Paciente>();
  pacientes.forEach((p) => mapaPacientes.set(p.dni, p));

  const turnosFiltrados = turnos.filter((t) => {
    if (fechaFiltro && t.fecha !== fechaFiltro) return false;
    if (!busqueda.trim()) return true;
    const q = busqueda.toLowerCase();
    return (
      t.nombre_paciente.toLowerCase().includes(q) ||
      t.dni_paciente.toLowerCase().includes(q) ||
      t.especialista.toLowerCase().includes(q)
    );
  });

  const pacientesFiltradosSec = pacientes.filter((p) => {
    if (!busquedaPacienteSec.trim()) return true;
    const q = busquedaPacienteSec.toLowerCase();
    return (
      p.nombre.toLowerCase().includes(q) ||
      p.dni.toLowerCase().includes(q) ||
      (p.telefono && p.telefono.toLowerCase().includes(q)) ||
      (p.obra_social && p.obra_social.toLowerCase().includes(q))
    );
  });

  const enviarRecordatorioWhatsApp = (t: Turno) => {
    const pac = mapaPacientes.get(t.dni_paciente);
    const telLimpio = pac?.telefono ? pac.telefono.replace(/\D/g, "") : "";
    const numeroDestino = telLimpio
      ? telLimpio.startsWith("54")
        ? telLimpio
        : `549${telLimpio}`
      : "";

    const texto = `Hola ${t.nombre_paciente}! Te escribimos de la Clínica Dental Dr. Diego Miras para recordarte tu turno con ${
      t.especialista
    } el día ${formatFechaAr(t.fecha)} a las ${t.hora?.slice(
      0,
      5
    )} hs en Cardonato 969, San Rafael. ¿Confirmás tu asistencia?`;

    const url = numeroDestino
      ? `https://wa.me/${numeroDestino}?text=${encodeURIComponent(texto)}`
      : `https://wa.me/?text=${encodeURIComponent(texto)}`;

    window.open(url, "_blank", "noopener,noreferrer");
  };

  // =========================================================================
  // 1. PANEL EXCLUSIVO DE SECRETARÍA (EVE — Ve todos los turnos)
  // =========================================================================
  if (user.rol === "secretaria") {
    return (
      <div className="min-h-screen flex flex-col bg-surface-alt">
        <header className="site-header">
          <div className="logo-container">
            <img src="/logo.png" alt="Logo" className="logo-img-header" />
            <div>
              <div className="logo-text">Panel de Secretaría</div>
              <span className="logo-subtext">
                Recepción, Turnos y Padrón de Pacientes
              </span>
            </div>
          </div>

          <nav>
            <span className="mr-3 text-xs md:text-sm font-semibold text-slate-600">
              {user.nombre}
            </span>
            <button
              type="button"
              onClick={handleLogout}
              className="px-3.5 py-1.5 rounded-lg bg-red-50 hover:bg-red-100 text-red-600 border border-red-200 text-xs font-semibold cursor-pointer transition-colors"
            >
              Cerrar Sesión
            </button>
          </nav>
        </header>

        {avisoRealtime && (
          <div className="fixed top-20 right-6 z-50 bg-[#0c2338] text-white px-4 py-2.5 rounded-xl shadow-lg text-xs font-semibold flex items-center gap-2">
            <span className="w-2 h-2 rounded-full bg-emerald-400 animate-ping" />
            <span>{avisoRealtime}</span>
          </div>
        )}

        <div className="panel-central" style={{ flex: 1 }}>
          <div className="staff-header-row">
            <div className="flex items-center gap-2 bg-slate-100 p-1.5 rounded-xl">
              <button
                type="button"
                onClick={() => setTabSecretaria("turnos")}
                className={`px-4 py-2 rounded-lg text-xs md:text-sm font-heading font-semibold flex items-center gap-2 transition-all cursor-pointer ${
                  tabSecretaria === "turnos"
                    ? "bg-white text-[#0284c7] shadow-xs"
                    : "text-slate-600 hover:text-slate-900"
                }`}
              >
                <ClipboardList className="w-4 h-4" />
                <span>Gestión de Turnos</span>
              </button>

              <button
                type="button"
                onClick={() => setTabSecretaria("pacientes")}
                className={`px-4 py-2 rounded-lg text-xs md:text-sm font-heading font-semibold flex items-center gap-2 transition-all cursor-pointer ${
                  tabSecretaria === "pacientes"
                    ? "bg-white text-[#0284c7] shadow-xs"
                    : "text-slate-600 hover:text-slate-900"
                }`}
              >
                <Users className="w-4 h-4" />
                <span>Padrón de Pacientes ({pacientes.length})</span>
              </button>
            </div>

            <div className="staff-buttons-group">
              <Link
                href="/ver-calendario"
                className="btn"
                style={{ background: "#6f42c1", fontSize: "0.88rem" }}
              >
                <Calendar className="w-4 h-4" />
                <span>Ver Calendario</span>
              </Link>
              <Link
                href="/reservar"
                className="btn"
                style={{ background: "#22c55e", fontSize: "0.88rem" }}
              >
                <Plus className="w-4 h-4" />
                <span>Nuevo Turno</span>
              </Link>
            </div>
          </div>

          {tabSecretaria === "turnos" ? (
            <>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-12 gap-3 mb-4 p-4 rounded-xl bg-surface-alt border border-slate-200/80">
                <div className="lg:col-span-3">
                  <input
                    type="text"
                    value={busqueda}
                    onChange={(e) => setBusqueda(e.target.value)}
                    placeholder="Buscar paciente o DNI..."
                    style={{ margin: 0, background: "white" }}
                  />
                </div>

                <div className="lg:col-span-3">
                  <select
                    value={especialistaFiltro}
                    onChange={(e) => setEspecialistaFiltro(e.target.value)}
                    style={{ margin: 0, background: "white" }}
                  >
                    <option value="todos">Todos los Profesionales</option>
                    <option value="Diego">Dr. Diego Miras</option>
                    <option value="Lorena">Dra. Lorena Telesca</option>
                  </select>
                </div>

                <div className="lg:col-span-2">
                  <select
                    value={estadoFiltro}
                    onChange={(e) =>
                      setEstadoFiltro(
                        e.target.value as "pendiente" | "atendido" | "todos"
                      )
                    }
                    style={{ margin: 0, background: "white" }}
                  >
                    <option value="pendiente">Pendientes</option>
                    <option value="atendido">Ya Atendidos</option>
                    <option value="todos">Todos</option>
                  </select>
                </div>

                <div className="lg:col-span-4 flex items-center gap-1.5">
                  <input
                    type="date"
                    value={fechaFiltro}
                    onChange={(e) => setFechaFiltro(e.target.value)}
                    style={{ margin: 0, background: "white" }}
                  />
                  <button
                    type="button"
                    onClick={() => setFechaFiltro(getTodayIso())}
                    className={`px-2.5 py-2.5 rounded-lg border text-xs font-semibold shrink-0 cursor-pointer transition-colors ${
                      fechaFiltro === getTodayIso()
                        ? "bg-[#0284c7] text-white border-[#0284c7]"
                        : "bg-white border-slate-200 text-[#0284c7] hover:bg-sky-50"
                    }`}
                  >
                    Hoy
                  </button>
                  <button
                    type="button"
                    onClick={() => setFechaFiltro(getTomorrowIso())}
                    className={`px-2.5 py-2.5 rounded-lg border text-xs font-semibold shrink-0 cursor-pointer transition-colors ${
                      fechaFiltro === getTomorrowIso()
                        ? "bg-[#0284c7] text-white border-[#0284c7]"
                        : "bg-white border-slate-200 text-[#0284c7] hover:bg-sky-50"
                    }`}
                    title="Filtrar los turnos de mañana para enviar recordatorios por WhatsApp"
                  >
                    Mañana
                  </button>
                  {fechaFiltro && (
                    <button
                      type="button"
                      onClick={() => setFechaFiltro("")}
                      className="p-2.5 rounded-lg bg-white border border-slate-200 text-slate-500 hover:bg-slate-100 shrink-0 cursor-pointer"
                      title="Ver todas las fechas"
                    >
                      <X className="w-4 h-4" />
                    </button>
                  )}
                </div>
              </div>

              <div className="table-responsive">
                <table className="staff-table">
                  <thead>
                    <tr>
                      <th>Fecha</th>
                      <th>Hora</th>
                      <th>Paciente</th>
                      <th>Teléfono / Obra Social</th>
                      <th>Profesional</th>
                      <th style={{ textAlign: "center" }}>
                        Gestión de Secretaría
                      </th>
                    </tr>
                  </thead>
                  <tbody>
                    {loading ? (
                      <tr>
                        <td
                          colSpan={6}
                          style={{
                            textAlign: "center",
                            padding: "30px",
                            color: "#777",
                          }}
                        >
                          Cargando agenda...
                        </td>
                      </tr>
                    ) : turnosFiltrados.length > 0 ? (
                      turnosFiltrados.map((fila) => {
                        const badgeClass = fila.especialista
                          .toLowerCase()
                          .includes("lorena")
                          ? "badge-lorena"
                          : "badge-diego";
                        const datosPac = mapaPacientes.get(fila.dni_paciente);

                        return (
                          <tr key={fila.id}>
                            <td className="font-semibold">
                              {formatFechaAr(fila.fecha)}
                            </td>
                            <td className="font-bold text-[#0284c7]">
                              {fila.hora?.slice(0, 5)} hs
                            </td>
                            <td>
                              <div className="flex flex-wrap items-center gap-1.5">
                                <strong className="text-[#0f172a]">
                                  {fila.nombre_paciente}
                                </strong>
                                {isTurnoEnSala(fila) && (
                                  <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-800 border border-emerald-300 text-[10px] font-heading font-bold">
                                    <span className="w-1.5 h-1.5 rounded-full bg-emerald-600 animate-ping" />
                                    EN SALA DE ESPERA
                                  </span>
                                )}
                              </div>
                              <span className="text-xs text-slate-400 block">
                                DNI: {fila.dni_paciente}
                              </span>
                            </td>
                            <td>
                              <span className="block text-xs font-medium text-slate-700">
                                {datosPac?.telefono || "Sin teléfono"}
                              </span>
                              <span className="inline-block text-[11px] px-2 py-0.5 rounded bg-slate-100 text-slate-600 font-medium mt-0.5">
                                {datosPac?.obra_social || "Particular"}
                              </span>
                            </td>
                            <td>
                              <span className={`badge ${badgeClass}`}>
                                {fila.especialista}
                              </span>
                            </td>
                            <td
                              style={{
                                textAlign: "center",
                                whiteSpace: "nowrap",
                              }}
                            >
                              {!fila.asistio && (
                                <button
                                  type="button"
                                  onClick={() => handleToggleEnSala(fila)}
                                  className="btn-action"
                                  style={{
                                    backgroundColor: isTurnoEnSala(fila)
                                      ? "#059669"
                                      : "#4f46e5",
                                    color: "white",
                                  }}
                                  title="Avisar en vivo al odontólogo que el paciente llegó a la sala de espera"
                                >
                                  <DoorOpen className="w-3.5 h-3.5" />
                                  <span>
                                    {isTurnoEnSala(fila)
                                      ? "En Sala ✓"
                                      : "En Sala"}
                                  </span>
                                </button>
                              )}

                              <button
                                type="button"
                                onClick={() => enviarRecordatorioWhatsApp(fila)}
                                className="btn-action"
                                style={{
                                  backgroundColor: "#22c55e",
                                  color: "white",
                                }}
                                title="Enviar recordatorio de turno por WhatsApp"
                              >
                                <MessageCircle className="w-3.5 h-3.5" />
                                <span>Recordar</span>
                              </button>

                              <button
                                type="button"
                                onClick={() => {
                                  setErrorReprog("");
                                  setTurnoReprogramando(fila);
                                  setFormReprogramar({
                                    fecha: fila.fecha,
                                    hora: fila.hora?.slice(0, 5) || "09:00",
                                    especialista: fila.especialista,
                                  });
                                }}
                                className="btn-action"
                                style={{
                                  backgroundColor: "#0284c7",
                                  color: "white",
                                }}
                                title="Cambiar fecha u horario del turno"
                              >
                                <CalendarClock className="w-3.5 h-3.5" />
                                <span>Reprogramar</span>
                              </button>

                              <button
                                type="button"
                                onClick={() => handleBorrarTurno(fila.id)}
                                className="btn-action btn-borrar"
                                title="Cancelar turno"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                                <span>Cancelar</span>
                              </button>
                            </td>
                          </tr>
                        );
                      })
                    ) : (
                      <tr>
                        <td
                          colSpan={6}
                          style={{
                            textAlign: "center",
                            padding: "30px",
                            color: "#777",
                          }}
                        >
                          No hay turnos registrados para este filtro.
                        </td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </div>
            </>
          ) : (
            <div>
              <div className="flex flex-wrap items-center justify-between gap-3 mb-4 p-4 rounded-xl bg-surface-alt border border-slate-200/80">
                <input
                  type="text"
                  value={busquedaPacienteSec}
                  onChange={(e) => setBusquedaPacienteSec(e.target.value)}
                  placeholder="Buscar paciente por nombre, DNI, teléfono u obra social..."
                  style={{ maxWidth: "420px", margin: 0, background: "white" }}
                />

                <button
                  type="button"
                  onClick={() => {
                    setFormPacienteSec({
                      dni: "",
                      nombre: "",
                      telefono: "",
                      email: "",
                      obra_social: "Particular",
                    });
                    setModalPacienteSec(true);
                  }}
                  className="btn"
                  style={{ fontSize: "0.88rem" }}
                >
                  <UserPlus className="w-4 h-4" />
                  <span>Registrar Paciente</span>
                </button>
              </div>

              <div className="table-responsive">
                <table className="staff-table">
                  <thead>
                    <tr>
                      <th>Nombre y Apellido</th>
                      <th>DNI</th>
                      <th>Teléfono / WhatsApp</th>
                      <th>Email</th>
                      <th>Obra Social</th>
                      <th style={{ textAlign: "center" }}>Acciones</th>
                    </tr>
                  </thead>
                  <tbody>
                    {pacientesFiltradosSec.map((p) => (
                      <tr key={p.dni}>
                        <td>
                          <strong className="text-[#0f172a]">{p.nombre}</strong>
                        </td>
                        <td>{p.dni}</td>
                        <td>{p.telefono || "-"}</td>
                        <td>{p.email || "-"}</td>
                        <td>
                          <span className="px-2.5 py-1 rounded-full bg-surface-ice text-[#0284c7] text-xs font-semibold">
                            {p.obra_social || "Particular"}
                          </span>
                        </td>
                        <td
                          style={{
                            textAlign: "center",
                            whiteSpace: "nowrap",
                          }}
                        >
                          <button
                            type="button"
                            onClick={() => {
                              setFormPacienteSec({
                                dni: p.dni,
                                nombre: p.nombre,
                                telefono: p.telefono || "",
                                email: p.email || "",
                                obra_social: p.obra_social || "Particular",
                              });
                              setModalPacienteSec(true);
                            }}
                            className="btn-action"
                            style={{
                              backgroundColor: "#0284c7",
                              color: "white",
                            }}
                          >
                            <Pencil className="w-3.5 h-3.5" />
                            <span>Editar Datos</span>
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </div>

        {/* Modal de Secretaría: Reprogramar Turno */}
        {turnoReprogramando && (
          <div className="fixed inset-0 z-50 bg-slate-900/45 backdrop-blur-xs flex items-center justify-center p-4">
            <div className="card max-w-md w-full">
              <div className="flex items-center justify-between pb-3 border-b border-slate-100 mb-4">
                <h3 className="font-heading text-lg font-bold text-[#0f172a]">
                  Reprogramar Turno
                </h3>
                <button
                  type="button"
                  onClick={() => setTurnoReprogramando(null)}
                  className="text-slate-400 hover:text-slate-700"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>

              <p className="text-xs text-slate-500 mb-4">
                Paciente:{" "}
                <strong className="text-slate-800">
                  {turnoReprogramando.nombre_paciente}
                </strong>{" "}
                (DNI {turnoReprogramando.dni_paciente})
              </p>

              {errorReprog && (
                <div className="mb-4 p-3 rounded-xl bg-red-50 border border-red-200 text-red-700 text-xs font-semibold">
                  {errorReprog}
                </div>
              )}

              <form onSubmit={handleGuardarReprogramacion}>
                <label>Profesional</label>
                <select
                  value={formReprogramar.especialista}
                  onChange={(e) =>
                    setFormReprogramar({
                      ...formReprogramar,
                      especialista: e.target.value,
                    })
                  }
                >
                  <option value="Dr. Diego Miras">Dr. Diego Miras</option>
                  <option value="Dra. Lorena Telesca">
                    Dra. Lorena Telesca (Ortodoncia)
                  </option>
                </select>

                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label>Nueva Fecha</label>
                    <input
                      type="date"
                      required
                      value={formReprogramar.fecha}
                      onChange={(e) =>
                        setFormReprogramar({
                          ...formReprogramar,
                          fecha: e.target.value,
                        })
                      }
                    />
                  </div>
                  <div>
                    <label>Nueva Hora</label>
                    <input
                      type="time"
                      required
                      value={formReprogramar.hora}
                      onChange={(e) =>
                        setFormReprogramar({
                          ...formReprogramar,
                          hora: e.target.value,
                        })
                      }
                    />
                  </div>
                </div>

                {(() => {
                  const diaReprog = getScheduleForDate(formReprogramar.fecha);
                  if (!diaReprog) return null;
                  return (
                    <div
                      className={`mt-2 mb-3 p-2.5 rounded-lg border text-[11px] font-medium ${
                        diaReprog.cerrado
                          ? "bg-red-50 border-red-200 text-red-700"
                          : "bg-surface-ice border-sky-200 text-[#0369a1]"
                      }`}
                    >
                      {diaReprog.cerrado
                        ? `Los ${diaReprog.dayNamePlural} el consultorio permanece cerrado.`
                        : `Atención ${diaReprog.dayName}: ${diaReprog.label} hs`}
                    </div>
                  );
                })()}

                <div className="flex justify-end gap-2 mt-2">
                  <button
                    type="button"
                    onClick={() => setTurnoReprogramando(null)}
                    className="px-4 py-2 rounded-lg border border-slate-200 text-xs font-semibold text-slate-600"
                  >
                    Cancelar
                  </button>
                  <button
                    type="submit"
                    disabled={guardandoReprog}
                    className="btn"
                    style={{ padding: "8px 18px", fontSize: "0.85rem" }}
                  >
                    {guardandoReprog ? "Guardando..." : "Guardar Cambio"}
                  </button>
                </div>
              </form>
            </div>
          </div>
        )}

        {/* Modal de Secretaría: Registrar / Editar Datos Administrativos */}
        {modalPacienteSec && (
          <div className="fixed inset-0 z-50 bg-slate-900/45 backdrop-blur-xs flex items-center justify-center p-4">
            <div className="card max-w-md w-full">
              <div className="flex items-center justify-between pb-3 border-b border-slate-100 mb-4">
                <h3 className="font-heading text-lg font-bold text-[#0f172a]">
                  Datos Administrativos del Paciente
                </h3>
                <button
                  type="button"
                  onClick={() => setModalPacienteSec(false)}
                  className="text-slate-400 hover:text-slate-700"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>

              <form onSubmit={handleGuardarPacienteAdministrativo}>
                <label>DNI</label>
                <input
                  type="text"
                  required
                  value={formPacienteSec.dni}
                  onChange={(e) =>
                    setFormPacienteSec({
                      ...formPacienteSec,
                      dni: e.target.value,
                    })
                  }
                />

                <label>Nombre y Apellido</label>
                <input
                  type="text"
                  required
                  value={formPacienteSec.nombre}
                  onChange={(e) =>
                    setFormPacienteSec({
                      ...formPacienteSec,
                      nombre: e.target.value,
                    })
                  }
                />

                <label>Teléfono / WhatsApp</label>
                <input
                  type="text"
                  value={formPacienteSec.telefono}
                  onChange={(e) =>
                    setFormPacienteSec({
                      ...formPacienteSec,
                      telefono: e.target.value,
                    })
                  }
                />

                <label>Email</label>
                <input
                  type="email"
                  value={formPacienteSec.email}
                  onChange={(e) =>
                    setFormPacienteSec({
                      ...formPacienteSec,
                      email: e.target.value,
                    })
                  }
                />

                <label>Obra Social / Prepaga</label>
                <input
                  type="text"
                  value={formPacienteSec.obra_social}
                  onChange={(e) =>
                    setFormPacienteSec({
                      ...formPacienteSec,
                      obra_social: e.target.value,
                    })
                  }
                />

                <div className="flex justify-end gap-2 mt-2">
                  <button
                    type="button"
                    onClick={() => setModalPacienteSec(false)}
                    className="px-4 py-2 rounded-lg border border-slate-200 text-xs font-semibold text-slate-600"
                  >
                    Cancelar
                  </button>
                  <button
                    type="submit"
                    className="btn"
                    style={{ padding: "8px 18px", fontSize: "0.85rem" }}
                  >
                    Guardar Paciente
                  </button>
                </div>
              </form>
            </div>
          </div>
        )}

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

  // =========================================================================
  // 2. PANEL MÉDICO / CONSULTORIO (DR. DIEGO Y DRA. LORE — Cada uno ve SOLO sus pacientes)
  // =========================================================================
  return (
    <div className="min-h-screen flex flex-col bg-surface-alt">
      <header className="site-header">
        <div className="logo-container">
          <img src="/logo.png" alt="Logo" className="logo-img-header" />
          <div>
            <div className="logo-text">Panel Médico — Consultorio</div>
            <span className="logo-subtext">
              Atención Clínica, Evoluciones y Odontograma
            </span>
          </div>
        </div>
        <nav>
          <span className="mr-3 text-xs md:text-sm font-semibold text-slate-600">
            Hola, {user.nombre}
          </span>
          <button
            type="button"
            onClick={handleLogout}
            className="px-3.5 py-1.5 rounded-lg bg-red-50 hover:bg-red-100 text-red-600 border border-red-200 text-xs font-semibold cursor-pointer transition-colors"
          >
            Cerrar Sesión
          </button>
        </nav>
      </header>

      {avisoRealtime && (
        <div className="fixed top-20 right-6 z-50 bg-[#0c2338] text-white px-4 py-2.5 rounded-xl shadow-lg text-xs font-semibold flex items-center gap-2">
          <span className="w-2 h-2 rounded-full bg-emerald-400 animate-ping" />
          <span>{avisoRealtime}</span>
        </div>
      )}

      <div className="panel-central" style={{ flex: 1 }}>
        <div className="staff-header-row">
          <div>
            <h2 className="font-heading text-xl md:text-2xl font-bold text-[#0f172a]">
              Mis Pacientes — {user.nombre}
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              La lista se actualiza automáticamente en tiempo real cuando
              Secretaría asigna un nuevo turno
            </p>
          </div>

          <div className="staff-buttons-group">
            <Link
              href="/buscador-pacientes"
              className="btn"
              style={{ background: "#e67e22", fontSize: "0.88rem" }}
            >
              <Stethoscope className="w-4 h-4" />
              <span>Fichas y Odontograma</span>
            </Link>
            <Link
              href="/ver-calendario"
              className="btn"
              style={{ background: "#6f42c1", fontSize: "0.88rem" }}
            >
              <Calendar className="w-4 h-4" />
              <span>Mi Calendario</span>
            </Link>
          </div>
        </div>

        {/* Aviso en Vivo de Pacientes en Sala de Espera */}
        {(() => {
          const enSala = turnos.filter((t) => isTurnoEnSala(t));
          if (enSala.length === 0) return null;
          return (
            <div className="mb-5 p-4 rounded-xl bg-emerald-50 border border-emerald-300 flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-xl bg-emerald-600 text-white flex items-center justify-center shrink-0">
                  <BellRing className="w-5 h-5" />
                </div>
                <div>
                  <span className="text-[11px] font-heading font-bold uppercase tracking-wider text-emerald-700 block">
                    Recepción en Vivo · Paciente Esperando Afuera
                  </span>
                  <div className="text-sm font-heading font-bold text-[#0f172a] flex flex-wrap items-center gap-2 mt-0.5">
                    {enSala.map((t) => (
                      <span
                        key={t.id}
                        className="inline-flex items-center gap-1.5 bg-white px-2.5 py-1 rounded-lg border border-emerald-200 text-xs"
                      >
                        <span className="w-2 h-2 rounded-full bg-emerald-500 animate-ping" />
                        <strong>{t.nombre_paciente}</strong> ({t.hora?.slice(0, 5)}{" "}
                        hs)
                      </span>
                    ))}
                  </div>
                </div>
              </div>
              <Link
                href={`/atender-turno?id=${enSala[0].id}`}
                className="btn"
                style={{
                  background: "#059669",
                  padding: "8px 16px",
                  fontSize: "0.82rem",
                }}
              >
                Atender Ahora
              </Link>
            </div>
          );
        })()}

        {/* Filtros del Doctor (Igual para Diego y Lore) */}
        <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
          <div className="flex flex-wrap items-center gap-2">
            {(
              [
                { id: "pendiente", label: "Pendientes de Atender" },
                { id: "atendido", label: "Pacientes Atendidos" },
                { id: "todos", label: "Todos Mis Turnos" },
              ] as const
            ).map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setEstadoFiltro(tab.id)}
                className={`px-3.5 py-1.5 rounded-lg text-xs font-heading font-semibold border cursor-pointer transition-colors ${
                  estadoFiltro === tab.id
                    ? "bg-[#0c2338] text-white border-[#0c2338]"
                    : "bg-white text-slate-600 border-slate-200 hover:bg-slate-50"
                }`}
              >
                {tab.label}
              </button>
            ))}

            <button
              type="button"
              onClick={() =>
                setFechaFiltro(
                  fechaFiltro === getTodayIso() ? "" : getTodayIso()
                )
              }
              className={`px-3 py-1.5 rounded-lg text-xs font-heading font-semibold border cursor-pointer transition-colors ${
                fechaFiltro === getTodayIso()
                  ? "bg-[#0284c7] text-white border-[#0284c7]"
                  : "bg-white text-[#0284c7] border-slate-200 hover:bg-sky-50"
              }`}
            >
              Hoy
            </button>
            <button
              type="button"
              onClick={() =>
                setFechaFiltro(
                  fechaFiltro === getTomorrowIso() ? "" : getTomorrowIso()
                )
              }
              className={`px-3 py-1.5 rounded-lg text-xs font-heading font-semibold border cursor-pointer transition-colors ${
                fechaFiltro === getTomorrowIso()
                  ? "bg-[#0284c7] text-white border-[#0284c7]"
                  : "bg-white text-[#0284c7] border-slate-200 hover:bg-sky-50"
              }`}
            >
              Mañana
            </button>
            {fechaFiltro && (
              <button
                type="button"
                onClick={() => setFechaFiltro("")}
                className="px-2.5 py-1.5 rounded-lg text-xs font-semibold bg-white border border-slate-200 text-slate-500 hover:bg-slate-100 cursor-pointer"
              >
                Ver Todas
              </button>
            )}
          </div>

          <input
            type="text"
            value={busqueda}
            onChange={(e) => setBusqueda(e.target.value)}
            placeholder="Filtrar entre mis pacientes..."
            style={{
              maxWidth: "260px",
              margin: 0,
              padding: "8px 12px",
              fontSize: "0.86rem",
              background: "white",
            }}
          />
        </div>

        <div className="table-responsive">
          <table className="staff-table">
            <thead>
              <tr>
                <th>Fecha</th>
                <th>Hora</th>
                <th>Paciente</th>
                <th>DNI</th>
                <th>Evolución</th>
                <th style={{ textAlign: "center" }}>Acciones Médicas</th>
              </tr>
            </thead>
            <tbody>
              {loading ? (
                <tr>
                  <td
                    colSpan={6}
                    style={{
                      textAlign: "center",
                      padding: "30px",
                      color: "#777",
                    }}
                  >
                    Cargando mis pacientes...
                  </td>
                </tr>
              ) : turnosFiltrados.length > 0 ? (
                turnosFiltrados.map((fila) => (
                  <tr
                    key={fila.id}
                    style={
                      isTurnoEnSala(fila)
                        ? { backgroundColor: "#ecfdf5" }
                        : undefined
                    }
                  >
                    <td>{formatFechaAr(fila.fecha)}</td>
                    <td className="font-bold text-[#0284c7]">
                      {fila.hora?.slice(0, 5)} hs
                    </td>
                    <td>
                      <div className="flex flex-wrap items-center gap-2">
                        <strong className="text-[#0f172a]">
                          {fila.nombre_paciente}
                        </strong>
                        {isTurnoEnSala(fila) && (
                          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-800 border border-emerald-300 text-[10px] font-heading font-bold">
                            <span className="w-1.5 h-1.5 rounded-full bg-emerald-600 animate-ping" />
                            EN SALA DE ESPERA
                          </span>
                        )}
                      </div>
                    </td>
                    <td>{fila.dni_paciente}</td>
                    <td className="text-xs text-slate-500 max-w-xs truncate">
                      {fila.observaciones || "Pendiente de atención"}
                    </td>
                    <td
                      style={{
                        textAlign: "center",
                        whiteSpace: "nowrap",
                      }}
                    >
                      <Link
                        href={`/atender-turno?id=${fila.id}`}
                        className="btn-action"
                        style={{
                          background: fila.asistio ? "#f59e0b" : "#22c55e",
                          color: "white",
                        }}
                      >
                        {fila.asistio ? "Editar Informe" : "Atender Paciente"}
                      </Link>
                      <Link
                        href={`/buscador-pacientes?dni=${fila.dni_paciente}`}
                        className="btn-action btn-ver"
                      >
                        Ficha y Odontograma
                      </Link>
                    </td>
                  </tr>
                ))
              ) : (
                <tr>
                  <td
                    colSpan={6}
                    style={{
                      textAlign: "center",
                      padding: "30px",
                      color: "#777",
                    }}
                  >
                    No tenés pacientes pendientes en esta vista.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>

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
