"use client";

import React, { Suspense, useCallback, useEffect, useState } from "react";
import { useSearchParams, useRouter } from "next/navigation";
import Link from "next/link";
import {
  DienteOdontograma,
  EstadoDiente,
  FichaPacienteCompleta,
  Paciente,
} from "@/types/database";
import {
  ODONTOGRAMA_TOOTH_BOXES,
  ODONTOGRAMA_TOOTH_PATHS,
  ODONTOGRAMA_VIEWBOX,
} from "@/lib/odontograma-paths";
import {
  AlertTriangle,
  ArrowLeft,
  Check,
  FileText,
  Pencil,
  Printer,
  RotateCcw,
  Search,
  ShieldAlert,
  UserPlus,
  X,
} from "lucide-react";

const TODOS_LOS_DIENTES = [
  18, 17, 16, 15, 14, 13, 12, 11, 21, 22, 23, 24, 25, 26, 27, 28,
  48, 47, 46, 45, 44, 43, 42, 41, 31, 32, 33, 34, 35, 36, 37, 38,
] as const;

const COLORES_ESTADO: Record<
  EstadoDiente,
  {
    label: string;
    shortLabel: string;
    fill: string;
    headerTint: string;
    dot: string;
    badgeClass: string;
  }
> = {
  0: {
    label: "Sano",
    shortLabel: "Sano",
    fill: "#ffffff",
    headerTint: "transparent",
    dot: "#ffffff",
    badgeClass: "bg-slate-100 text-slate-700 border-slate-300",
  },
  1: {
    label: "Pendiente (Caries / Tratar)",
    shortLabel: "Pendiente",
    fill: "#ff6b6b",
    headerTint: "rgba(255, 107, 107, 0.24)",
    dot: "#ff6b6b",
    badgeClass: "bg-red-50 text-red-700 border-red-200",
  },
  2: {
    label: "Realizado (Obturación)",
    shortLabel: "Realizado",
    fill: "#20bf6b",
    headerTint: "rgba(32, 191, 107, 0.24)",
    dot: "#20bf6b",
    badgeClass: "bg-emerald-50 text-emerald-700 border-emerald-200",
  },
  3: {
    label: "Corona / Implante",
    shortLabel: "Corona/Implante",
    fill: "#38bdf8",
    headerTint: "rgba(56, 189, 248, 0.25)",
    dot: "#38bdf8",
    badgeClass: "bg-sky-50 text-sky-800 border-sky-200",
  },
  4: {
    label: "Ausente / Extracción",
    shortLabel: "Ausente (X)",
    fill: "#cbd5e1",
    headerTint: "rgba(148, 163, 184, 0.3)",
    dot: "#64748b",
    badgeClass: "bg-slate-200 text-slate-800 border-slate-300",
  },
  5: {
    label: "Endodoncia (Conducto)",
    shortLabel: "Endodoncia",
    fill: "#fbbf24",
    headerTint: "rgba(251, 191, 36, 0.26)",
    dot: "#fbbf24",
    badgeClass: "bg-amber-50 text-amber-800 border-amber-200",
  },
};

function getNombreAnatomicoDiente(numero: number): string {
  const unidad = numero % 10;
  const cuadrante = Math.floor(numero / 10);
  const sector =
    cuadrante === 1
      ? "Superior Derecho"
      : cuadrante === 2
      ? "Superior Izquierdo"
      : cuadrante === 3
      ? "Inferior Izquierdo"
      : "Inferior Derecho";

  const pieza =
    unidad === 1
      ? "Incisivo Central"
      : unidad === 2
      ? "Incisivo Lateral"
      : unidad === 3
      ? "Canino"
      : unidad === 4
      ? "Primer Premolar"
      : unidad === 5
      ? "Segundo Premolar"
      : unidad === 6
      ? "Primer Molar"
      : unidad === 7
      ? "Segundo Molar"
      : "Tercer Molar";

  return `${pieza} (${sector})`;
}

function tieneAlergiaCritica(alergias?: string | null): boolean {
  if (!alergias) return false;
  const limpia = alergias.trim().toLowerCase();
  if (!limpia) return false;
  return !["ninguna", "no", "sin alergias", "s/a", "-"].includes(limpia);
}

function formatFechaAr(iso: string): string {
  if (!iso) return "-";
  const parts = iso.slice(0, 10).split("-");
  if (parts.length !== 3) return iso;
  return `${parts[2]}/${parts[1]}/${parts[0]}`;
}

function BuscadorPacientesContent() {
  const searchParams = useSearchParams();
  const router = useRouter();
  const initialDni = searchParams.get("dni") || "";

  const [dniInput, setDniInput] = useState(initialDni);
  const [dniBuscado, setDniBuscado] = useState(initialDni);
  const [ficha, setFicha] = useState<FichaPacienteCompleta | null>(null);
  const [pacientes, setPacientes] = useState<Paciente[]>([]);
  const [noEncontrado, setNoEncontrado] = useState(false);

  const [mostrarFormPaciente, setMostrarFormPaciente] = useState(false);
  const [formPaciente, setFormPaciente] = useState({
    dni: "",
    nombre: "",
    telefono: "",
    email: "",
    obra_social: "Particular",
    alergias: "",
    notas_medicas: "",
  });

  const [hoveredTooth, setHoveredTooth] = useState<number | null>(null);
  const [modoColor, setModoColor] = useState<"ciclo" | EstadoDiente>("ciclo");
  const [dienteSeleccionado, setDienteSeleccionado] = useState<number | null>(
    null
  );
  const [notaDienteInput, setNotaDienteInput] = useState("");
  const [guardandoNota, setGuardandoNota] = useState(false);

  const cargarPacientes = useCallback(async () => {
    const res = await fetch(`/api/pacientes?_t=${Date.now()}`, {
      cache: "no-store",
      credentials: "include",
    });
    const data = await res.json();
    if (data.pacientes) setPacientes(data.pacientes);
  }, []);

  const cargarFicha = useCallback(async (dni: string) => {
    if (!dni.trim()) {
      setFicha(null);
      setNoEncontrado(false);
      return;
    }
    const res = await fetch(
      `/api/pacientes/${encodeURIComponent(dni.trim())}?_t=${Date.now()}`,
      { cache: "no-store", credentials: "include" }
    );
    if (!res.ok) {
      setFicha(null);
      setNoEncontrado(true);
    } else {
      const data: FichaPacienteCompleta = await res.json();
      setFicha(data);
      setNoEncontrado(false);
    }
  }, []);

  useEffect(() => {
    fetch(`/api/auth?_t=${Date.now()}`, {
      cache: "no-store",
      credentials: "include",
    })
      .then((r) => r.json())
      .then((d) => {
        if (!d.authenticated) {
          router.replace("/admin");
        } else if (d.user?.rol === "secretaria") {
          router.replace("/panel");
        }
      })
      .catch(() => router.replace("/admin"));
    cargarPacientes();
  }, [router, cargarPacientes]);

  useEffect(() => {
    if (initialDni) {
      setDniInput(initialDni);
      setDniBuscado(initialDni);
      cargarFicha(initialDni);
    }
  }, [initialDni, cargarFicha]);

  const seleccionarPaciente = (dni: string) => {
    setDniInput(dni);
    setDniBuscado(dni);
    setDienteSeleccionado(null);
    setNotaDienteInput("");
    router.push(`/buscador-pacientes?dni=${encodeURIComponent(dni)}`);
    cargarFicha(dni);
  };

  const handleBuscar = (e: React.FormEvent) => {
    e.preventDefault();
    seleccionarPaciente(dniInput);
  };

  const abrirModalEdicionPaciente = (p: Paciente) => {
    setFormPaciente({
      dni: p.dni,
      nombre: p.nombre,
      telefono: p.telefono || "",
      email: p.email || "",
      obra_social: p.obra_social || "Particular",
      alergias: p.alergias || "",
      notas_medicas: p.notas_medicas || "",
    });
    setMostrarFormPaciente(true);
  };

  const handleGuardarPaciente = async (e: React.FormEvent) => {
    e.preventDefault();
    const res = await fetch("/api/pacientes", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(formPaciente),
    });
    if (res.ok) {
      setMostrarFormPaciente(false);
      await cargarPacientes();
      seleccionarPaciente(formPaciente.dni);
    }
  };

  const mapaDientes = new Map<number, DienteOdontograma>();
  ficha?.odontograma.forEach((d) => mapaDientes.set(Number(d.numero_diente), d));

  const aplicarEstadoDiente = async (
    numero: number,
    nuevoEstado: EstadoDiente,
    notaExplicita?: string
  ) => {
    if (!ficha) return;
    const actual = mapaDientes.get(numero);
    const notaFinal =
      notaExplicita !== undefined ? notaExplicita : actual?.nota ?? "";

    // Actualización optimista inmediata (0ms)
    setFicha((prev) => {
      if (!prev) return prev;
      const existe = prev.odontograma.some(
        (d) => Number(d.numero_diente) === numero
      );
      const nuevoOdontograma = existe
        ? prev.odontograma.map((d) =>
            Number(d.numero_diente) === numero
              ? { ...d, estado: nuevoEstado, nota: notaFinal }
              : d
          )
        : [
            ...prev.odontograma,
            {
              dni_paciente: prev.paciente.dni,
              numero_diente: numero,
              estado: nuevoEstado,
              nota: notaFinal,
            },
          ];
      return { ...prev, odontograma: nuevoOdontograma };
    });

    await fetch("/api/odontograma", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        dni_paciente: ficha.paciente.dni,
        numero_diente: numero,
        estado: nuevoEstado,
        nota: notaFinal,
      }),
    });

    cargarFicha(ficha.paciente.dni);
  };

  const cambiarEstadoDiente = async (numero: number) => {
    if (!ficha) return;
    const actual = mapaDientes.get(numero);
    const estadoActual = (actual?.estado ?? 0) as EstadoDiente;
    const nuevoEstado = (
      modoColor === "ciclo"
        ? (estadoActual + 1) % 3
        : estadoActual === modoColor
        ? 0
        : modoColor
    ) as EstadoDiente;

    setDienteSeleccionado(numero);
    setNotaDienteInput(actual?.nota || "");
    await aplicarEstadoDiente(numero, nuevoEstado);
  };

  const handleGuardarNotaDiente = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!ficha || !dienteSeleccionado) return;
    const actual = mapaDientes.get(dienteSeleccionado);
    const estadoActual = (actual?.estado ?? 0) as EstadoDiente;
    setGuardandoNota(true);
    try {
      await aplicarEstadoDiente(
        dienteSeleccionado,
        estadoActual,
        notaDienteInput
      );
    } finally {
      setGuardandoNota(false);
    }
  };

  const piezasConHallazgos = (ficha?.odontograma || [])
    .filter((d) => d.estado !== 0 || (d.nota && d.nota.trim().length > 0))
    .sort((a, b) => Number(a.numero_diente) - Number(b.numero_diente));

  return (
    <div className="min-h-screen flex flex-col bg-surface-alt text-[#0f172a]">
      <header className="site-header no-print">
        <div className="logo-container">
          <img src="/logo.png" alt="Logo" className="logo-img-header" />
          <div>
            <div className="logo-text">Sistema Odontológico</div>
            <span className="logo-subtext">Ficha Clínica y Odontograma</span>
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
        {/* Buscador y Selector Rápido de Pacientes (Oculto al imprimir) */}
        <div className="rounded-2xl border border-slate-200 bg-white p-5 mb-6 shadow-xs no-print">
          <form
            onSubmit={handleBuscar}
            className="flex flex-wrap items-center gap-2.5"
          >
            <div className="relative flex-1 min-w-[220px]">
              <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-3.5" />
              <input
                type="number"
                required
                value={dniInput}
                onChange={(e) => setDniInput(e.target.value)}
                placeholder="Ingrese DNI del paciente..."
                style={{
                  margin: 0,
                  paddingLeft: "2.4rem",
                  background: "white",
                }}
              />
            </div>
            <button type="submit" className="btn">
              Buscar Ficha
            </button>
            <button
              type="button"
              onClick={() => {
                setFormPaciente({
                  dni: dniInput || "",
                  nombre: "",
                  telefono: "",
                  email: "",
                  obra_social: "Particular",
                  alergias: "",
                  notas_medicas: "",
                });
                setMostrarFormPaciente(true);
              }}
              className="btn"
              style={{ background: "#22c55e" }}
            >
              <UserPlus className="w-4 h-4" />
              <span>Nuevo Paciente</span>
            </button>
          </form>

          {pacientes.length > 0 && (
            <div className="flex items-center gap-2 flex-wrap mt-4 pt-3.5 border-t border-slate-100">
              <span className="text-xs font-semibold text-slate-400">
                Pacientes registrados:
              </span>
              {pacientes.map((p) => (
                <button
                  key={p.dni}
                  type="button"
                  onClick={() => seleccionarPaciente(p.dni)}
                  className={`px-3 py-1 rounded-full text-xs font-heading font-semibold border transition-colors cursor-pointer ${
                    dniBuscado === p.dni
                      ? "bg-[#0284c7] text-white border-[#0284c7]"
                      : "bg-surface-alt text-slate-700 border-slate-200 hover:bg-surface-ice"
                  }`}
                >
                  {p.nombre} ({p.dni})
                </button>
              ))}
            </div>
          )}
        </div>

        {ficha && (
          <>
            {/* Membrete Clínico Exclusivo para Impresión A4 / PDF */}
            <div className="only-print mb-5 pb-4 border-b-2 border-slate-800">
              <div className="flex items-center justify-between">
                <div>
                  <h1 className="font-heading text-xl font-bold text-slate-900">
                    Clínica Dental Dr. Diego Martin Miras
                  </h1>
                  <p className="text-xs text-slate-600">
                    Odontología Integral, Implantes, Ortodoncia y Rehabilitación
                    · Cardonato 969, San Rafael, Mendoza
                  </p>
                  <p className="text-xs text-slate-600">
                    Tel: 0260-154365111 / Fijo: 0260-4420892
                  </p>
                </div>
                <div className="text-right text-xs text-slate-600">
                  <div className="font-bold text-slate-900">
                    HISTORIA CLÍNICA Y ODONTOGRAMA
                  </div>
                  <div>
                    Fecha de emisión:{" "}
                    {new Date().toLocaleDateString("es-AR")}
                  </div>
                </div>
              </div>
            </div>

            <div className="ficha-header">
              <div>
                <div className="flex flex-wrap items-center gap-2.5">
                  <h2 className="font-heading text-2xl font-bold text-[#0f172a]">
                    {ficha.paciente.nombre}
                  </h2>
                  <span className="px-2.5 py-0.5 rounded-full bg-surface-ice text-[#0284c7] text-xs font-bold">
                    {ficha.paciente.obra_social || "Particular"}
                  </span>
                </div>
                <p className="text-xs text-slate-500 mt-1">
                  DNI: <strong>{ficha.paciente.dni}</strong> · Tel:{" "}
                  <strong>{ficha.paciente.telefono || "No registrado"}</strong>
                  {ficha.paciente.email
                    ? ` · Email: ${ficha.paciente.email}`
                    : ""}
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-2 no-print">
                <button
                  type="button"
                  onClick={() => window.print()}
                  className="px-3.5 py-2 rounded-xl border border-slate-200 bg-white hover:bg-surface-alt text-xs font-heading font-semibold text-slate-700 flex items-center gap-1.5 cursor-pointer"
                  title="Imprimir o guardar Historia Clínica y Odontograma en PDF"
                >
                  <Printer className="w-3.5 h-3.5 text-[#0284c7]" />
                  <span>Imprimir / PDF</span>
                </button>
                <button
                  type="button"
                  onClick={() => abrirModalEdicionPaciente(ficha.paciente)}
                  className="px-3.5 py-2 rounded-xl border border-slate-200 bg-white hover:bg-surface-alt text-xs font-heading font-semibold text-slate-700 flex items-center gap-1.5 cursor-pointer"
                >
                  <Pencil className="w-3.5 h-3.5" />
                  <span>Editar Ficha y Alergias</span>
                </button>
              </div>
            </div>

            {/* Panel de Alerta Médica: Alergias y Antecedentes Clínicos */}
            <div className="grid grid-cols-1 md:grid-cols-12 gap-4 mb-6">
              <div
                className={`md:col-span-5 rounded-xl border p-4 flex items-start justify-between gap-3 ${
                  tieneAlergiaCritica(ficha.paciente.alergias)
                    ? "bg-red-50 border-red-300 text-red-900"
                    : "bg-white border-slate-200 text-slate-700"
                }`}
              >
                <div className="flex items-start gap-3">
                  <div
                    className={`w-9 h-9 rounded-lg flex items-center justify-center shrink-0 ${
                      tieneAlergiaCritica(ficha.paciente.alergias)
                        ? "bg-red-600 text-white"
                        : "bg-emerald-50 text-emerald-600"
                    }`}
                  >
                    {tieneAlergiaCritica(ficha.paciente.alergias) ? (
                      <AlertTriangle className="w-5 h-5" />
                    ) : (
                      <ShieldAlert className="w-5 h-5" />
                    )}
                  </div>
                  <div>
                    <span
                      className={`text-[11px] font-heading font-bold uppercase tracking-wider block ${
                        tieneAlergiaCritica(ficha.paciente.alergias)
                          ? "text-red-700"
                          : "text-slate-400"
                      }`}
                    >
                      {tieneAlergiaCritica(ficha.paciente.alergias)
                        ? "Alerta de Alergia Médica"
                        : "Alergias Registradas"}
                    </span>
                    <p className="text-sm font-heading font-bold mt-0.5">
                      {ficha.paciente.alergias?.trim() || "Ninguna declarada"}
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => abrirModalEdicionPaciente(ficha.paciente)}
                  className="text-xs font-semibold underline shrink-0 opacity-80 hover:opacity-100 cursor-pointer no-print"
                >
                  Editar
                </button>
              </div>

              <div className="md:col-span-7 rounded-xl border border-slate-200 bg-white p-4 flex items-start justify-between gap-3">
                <div className="flex items-start gap-3">
                  <div className="w-9 h-9 rounded-lg bg-surface-ice text-[#0284c7] flex items-center justify-center shrink-0">
                    <FileText className="w-5 h-5" />
                  </div>
                  <div>
                    <span className="text-[11px] font-heading font-bold uppercase tracking-wider text-slate-400 block">
                      Antecedentes y Notas Médicas del Paciente
                    </span>
                    <p className="text-xs md:text-sm text-slate-700 mt-0.5 leading-relaxed">
                      {ficha.paciente.notas_medicas?.trim() ||
                        "Sin antecedentes patológicos ni observaciones sistemáticas registradas."}
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => abrirModalEdicionPaciente(ficha.paciente)}
                  className="text-xs font-semibold text-[#0284c7] underline shrink-0 cursor-pointer no-print"
                >
                  Editar
                </button>
              </div>
            </div>

            <div className="odontograma-card">
              <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-3 mb-5 pb-4 border-b border-slate-100 text-left">
                <div>
                  <h3 className="font-heading text-xl font-bold text-[#0f172a]">
                    Odontograma Anatómico Interactivo
                  </h3>
                  <p className="text-xs text-slate-500 mt-0.5">
                    Hacé clic sobre cualquier pieza dental para cambiar su
                    estado clínico o agregar una observación puntual abajo.
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-1.5 no-print">
                  <button
                    type="button"
                    onClick={() => setModoColor("ciclo")}
                    className={`px-3 py-1.5 rounded-xl text-xs font-heading font-semibold border transition-colors flex items-center gap-1.5 cursor-pointer ${
                      modoColor === "ciclo"
                        ? "bg-[#0284c7] text-white border-[#0284c7]"
                        : "bg-surface-alt text-slate-700 border-slate-200 hover:bg-surface-ice"
                    }`}
                  >
                    <RotateCcw className="w-3.5 h-3.5" />
                    <span>Alternar al clic</span>
                  </button>

                  {([0, 1, 2, 3, 4, 5] as EstadoDiente[]).map((est) => {
                    const cfg = COLORES_ESTADO[est];
                    const activo = modoColor === est;
                    return (
                      <button
                        key={est}
                        type="button"
                        onClick={() => setModoColor(est)}
                        className={`px-2.5 py-1.5 rounded-xl text-xs font-heading font-semibold border transition-colors flex items-center gap-1.5 cursor-pointer ${
                          activo
                            ? "bg-[#0f172a] text-white border-[#0f172a]"
                            : "bg-white text-slate-700 border-slate-200 hover:bg-surface-alt"
                        }`}
                      >
                        <span
                          className="w-3 h-3 rounded-full border border-slate-400 shrink-0"
                          style={{ background: cfg.dot }}
                        />
                        <span>{cfg.shortLabel}</span>
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="overflow-x-auto pb-2">
                <div className="min-w-[720px] max-w-[980px] mx-auto bg-white overflow-hidden">
                  <svg
                    viewBox={`0 0 ${ODONTOGRAMA_VIEWBOX.width} ${ODONTOGRAMA_VIEWBOX.height}`}
                    className="w-full h-auto block select-none"
                  >
                    <rect
                      x={0}
                      y={0}
                      width={ODONTOGRAMA_VIEWBOX.width}
                      height={ODONTOGRAMA_VIEWBOX.height}
                      fill="#ffffff"
                    />

                    {/* Capa 1: Relleno anatómico por pieza y resaltado de celda numérica */}
                    {TODOS_LOS_DIENTES.map((numero) => {
                      const reg = mapaDientes.get(numero);
                      const rawEstado = reg?.estado ?? 0;
                      const estado = (
                        rawEstado >= 0 && rawEstado <= 5 ? rawEstado : 0
                      ) as EstadoDiente;
                      const cfg = COLORES_ESTADO[estado];
                      const box = ODONTOGRAMA_TOOTH_BOXES[numero];
                      const pathD = ODONTOGRAMA_TOOTH_PATHS[numero];
                      const isHovered = hoveredTooth === numero;
                      const isSelected = dienteSeleccionado === numero;
                      const tieneNota = Boolean(reg?.nota && reg.nota.trim());

                      const fillDiente =
                        estado === 0
                          ? isHovered || isSelected
                            ? "#e0f2fe"
                            : "#ffffff"
                          : cfg.fill;

                      return (
                        <g key={`fill-${numero}`}>
                          {(estado !== 0 || isHovered || isSelected) && (
                            <rect
                              x={box.x0}
                              y={box.isUpper ? 0 : 753}
                              width={box.x1 - box.x0}
                              height={33}
                              fill={
                                estado !== 0
                                  ? cfg.headerTint
                                  : "rgba(2, 132, 199, 0.14)"
                              }
                            />
                          )}

                          <path
                            d={pathD}
                            fill={fillDiente}
                            style={{
                              transition: "fill 0.12s ease",
                              filter:
                                (isHovered || isSelected) && estado !== 0
                                  ? "brightness(0.93)"
                                  : undefined,
                            }}
                          />

                          {/* Punto indicador si la pieza tiene una nota clínica escrita */}
                          {tieneNota && (
                            <circle
                              cx={box.x1 - 8}
                              cy={box.isUpper ? 10 : 763}
                              r={4}
                              fill="#0284c7"
                            />
                          )}
                        </g>
                      );
                    })}

                    {/* Capa 2: Trazos anatómicos originales de alta definición */}
                    <image
                      href="/odontograma-lineas.png"
                      x={0}
                      y={0}
                      width={ODONTOGRAMA_VIEWBOX.width}
                      height={ODONTOGRAMA_VIEWBOX.height}
                      style={{ pointerEvents: "none" }}
                    />

                    {/* Capa 2b: Cruz clínica (X) sobre piezas ausentes / extraídas (estado === 4) */}
                    {TODOS_LOS_DIENTES.map((numero) => {
                      const estado = mapaDientes.get(numero)?.estado ?? 0;
                      if (estado !== 4) return null;
                      const box = ODONTOGRAMA_TOOTH_BOXES[numero];
                      const padX = 10;
                      const yStart = box.isUpper ? 55 : 425;
                      const yEnd = box.isUpper ? 375 : 730;
                      return (
                        <g
                          key={`cross-${numero}`}
                          stroke="#b91c1c"
                          strokeWidth={4}
                          strokeLinecap="round"
                          style={{ pointerEvents: "none" }}
                        >
                          <line
                            x1={box.x0 + padX}
                            y1={yStart}
                            x2={box.x1 - padX}
                            y2={yEnd}
                          />
                          <line
                            x1={box.x1 - padX}
                            y1={yStart}
                            x2={box.x0 + padX}
                            y2={yEnd}
                          />
                        </g>
                      );
                    })}

                    {/* Capa 3: Áreas interactivas por columna y contorno exacto de cada diente */}
                    {TODOS_LOS_DIENTES.map((numero) => {
                      const reg = mapaDientes.get(numero);
                      const rawEstado = reg?.estado ?? 0;
                      const estado = (
                        rawEstado >= 0 && rawEstado <= 5 ? rawEstado : 0
                      ) as EstadoDiente;
                      const cfg = COLORES_ESTADO[estado];
                      const box = ODONTOGRAMA_TOOTH_BOXES[numero];
                      const notaTxt = reg?.nota ? ` — Nota: ${reg.nota}` : "";

                      return (
                        <rect
                          key={`hit-col-${numero}`}
                          x={box.x0}
                          y={box.isUpper ? 0 : 401}
                          width={box.x1 - box.x0}
                          height={box.isUpper ? 401 : 386}
                          fill="transparent"
                          className="cursor-pointer"
                          onMouseEnter={() => setHoveredTooth(numero)}
                          onMouseLeave={() =>
                            setHoveredTooth((prev) =>
                              prev === numero ? null : prev
                            )
                          }
                          onClick={() => cambiarEstadoDiente(numero)}
                        >
                          <title>{`Pieza ${numero} (${getNombreAnatomicoDiente(
                            numero
                          )}) — ${cfg.label}${notaTxt}`}</title>
                        </rect>
                      );
                    })}
                    {TODOS_LOS_DIENTES.map((numero) => {
                      const reg = mapaDientes.get(numero);
                      const rawEstado = reg?.estado ?? 0;
                      const estado = (
                        rawEstado >= 0 && rawEstado <= 5 ? rawEstado : 0
                      ) as EstadoDiente;
                      const cfg = COLORES_ESTADO[estado];
                      const pathD = ODONTOGRAMA_TOOTH_PATHS[numero];
                      const notaTxt = reg?.nota ? ` — Nota: ${reg.nota}` : "";

                      return (
                        <path
                          key={`hit-path-${numero}`}
                          d={pathD}
                          fill="transparent"
                          className="cursor-pointer"
                          onMouseEnter={() => setHoveredTooth(numero)}
                          onMouseLeave={() =>
                            setHoveredTooth((prev) =>
                              prev === numero ? null : prev
                            )
                          }
                          onClick={() => cambiarEstadoDiente(numero)}
                        >
                          <title>{`Pieza ${numero} (${getNombreAnatomicoDiente(
                            numero
                          )}) — ${cfg.label}${notaTxt}`}</title>
                        </path>
                      );
                    })}
                  </svg>
                </div>
              </div>

              {/* Panel Inferior del Odontograma: Edición de Nota por Pieza y Resumen de Hallazgos */}
              <div className="mt-5 pt-5 border-t border-slate-200 grid grid-cols-1 lg:grid-cols-12 gap-5 text-left">
                <div className="lg:col-span-6 rounded-xl bg-surface-alt border border-slate-200 p-4 no-print">
                  {dienteSeleccionado ? (
                    <div>
                      <div className="flex items-center justify-between gap-2 mb-3">
                        <div>
                          <span className="text-[11px] font-heading font-bold uppercase tracking-wider text-[#0284c7]">
                            Pieza Seleccionada #{dienteSeleccionado}
                          </span>
                          <h4 className="font-heading text-sm font-bold text-[#0f172a]">
                            {getNombreAnatomicoDiente(dienteSeleccionado)}
                          </h4>
                        </div>
                        <span
                          className={`text-xs px-2.5 py-0.5 rounded-full font-semibold border ${
                            COLORES_ESTADO[
                              (mapaDientes.get(dienteSeleccionado)?.estado ??
                                0) as EstadoDiente
                            ].badgeClass
                          }`}
                        >
                          {
                            COLORES_ESTADO[
                              (mapaDientes.get(dienteSeleccionado)?.estado ??
                                0) as EstadoDiente
                            ].shortLabel
                          }
                        </span>
                      </div>

                      <div className="grid grid-cols-3 gap-1.5 mb-3">
                        {([0, 1, 2, 3, 4, 5] as EstadoDiente[]).map((est) => {
                          const cfg = COLORES_ESTADO[est];
                          const activo =
                            (mapaDientes.get(dienteSeleccionado)?.estado ??
                              0) === est;
                          return (
                            <button
                              key={est}
                              type="button"
                              onClick={() =>
                                aplicarEstadoDiente(
                                  dienteSeleccionado,
                                  est,
                                  notaDienteInput
                                )
                              }
                              className={`px-2.5 py-1.5 rounded-lg text-xs font-semibold border flex items-center gap-1.5 cursor-pointer transition-colors ${
                                activo
                                  ? "bg-[#0c2338] text-white border-[#0c2338]"
                                  : "bg-white text-slate-700 border-slate-200 hover:bg-slate-50"
                              }`}
                            >
                              <span
                                className="w-2.5 h-2.5 rounded-full border border-slate-400 shrink-0"
                                style={{ background: cfg.dot }}
                              />
                              <span className="truncate">{cfg.shortLabel}</span>
                            </button>
                          );
                        })}
                      </div>

                      <form
                        onSubmit={handleGuardarNotaDiente}
                        className="flex items-center gap-2"
                      >
                        <input
                          type="text"
                          value={notaDienteInput}
                          onChange={(e) => setNotaDienteInput(e.target.value)}
                          placeholder={`Nota clínica en pieza ${dienteSeleccionado} (ej: perno y corona, caries mesial)...`}
                          style={{
                            margin: 0,
                            background: "white",
                            padding: "8px 12px",
                            fontSize: "0.82rem",
                          }}
                        />
                        <button
                          type="submit"
                          disabled={guardandoNota}
                          className="btn shrink-0"
                          style={{ padding: "8px 14px", fontSize: "0.8rem" }}
                        >
                          <Check className="w-3.5 h-3.5" />
                          <span>
                            {guardandoNota ? "Guardando..." : "Guardar Nota"}
                          </span>
                        </button>
                      </form>
                    </div>
                  ) : (
                    <div className="h-full flex flex-col justify-center py-4 text-xs text-slate-500">
                      <strong className="text-[#0f172a] mb-1">
                        Detalle y Notas por Pieza Dental
                      </strong>
                      <span>
                        Hacé clic sobre cualquier diente del odontograma para
                        asignarle un tratamiento específico (Corona, Implante,
                        Extracción, Endodoncia) o dejar una nota clínica en esa
                        pieza.
                      </span>
                    </div>
                  )}
                </div>

                <div className="lg:col-span-6 rounded-xl bg-white border border-slate-200 p-4">
                  <div className="text-xs font-heading font-bold uppercase tracking-wider text-slate-500 mb-2.5">
                    Resumen de Piezas con Hallazgos o Notas (
                    {piezasConHallazgos.length})
                  </div>
                  {piezasConHallazgos.length === 0 ? (
                    <p className="text-xs text-slate-400 py-4">
                      Todas las piezas figuran sanas y sin observaciones
                      puntuales.
                    </p>
                  ) : (
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 max-h-36 overflow-y-auto pr-1">
                      {piezasConHallazgos.map((item) => {
                        const est = (
                          item.estado >= 0 && item.estado <= 5 ? item.estado : 0
                        ) as EstadoDiente;
                        const cfg = COLORES_ESTADO[est];
                        return (
                          <div
                            key={item.numero_diente}
                            onClick={() => {
                              setDienteSeleccionado(Number(item.numero_diente));
                              setNotaDienteInput(item.nota || "");
                            }}
                            className="p-2 rounded-lg border border-slate-200 bg-surface-alt/60 hover:border-sky-300 cursor-pointer flex items-start justify-between gap-2 text-xs"
                          >
                            <div>
                              <span className="font-heading font-bold text-[#0f172a]">
                                Pieza {item.numero_diente}
                              </span>
                              {item.nota && (
                                <p className="text-[11px] text-slate-600 mt-0.5">
                                  {item.nota}
                                </p>
                              )}
                            </div>
                            <span
                              className={`text-[10px] px-2 py-0.5 rounded-full font-semibold border shrink-0 ${cfg.badgeClass}`}
                            >
                              {cfg.shortLabel}
                            </span>
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>
              </div>
            </div>

            <div className="card-historial">
              <div className="p-4 border-b border-slate-100 font-heading font-bold text-[#0f172a]">
                Historial de Tratamientos y Evoluciones
              </div>
              <div className="table-responsive">
                <table className="historia-table">
                  <thead>
                    <tr>
                      <th>Fecha</th>
                      <th>Profesional</th>
                      <th>Tratamiento / Evolución</th>
                      <th className="no-print" style={{ textAlign: "center" }}>
                        Acciones
                      </th>
                    </tr>
                  </thead>
                  <tbody>
                    {ficha.turnos.length > 0 ? (
                      ficha.turnos.map((h) => (
                        <tr key={h.id}>
                          <td className="font-semibold">
                            {formatFechaAr(h.fecha)}
                          </td>
                          <td>{h.especialista}</td>
                          <td>
                            {h.observaciones ? (
                              h.observaciones
                            ) : (
                              <span className="text-slate-400">
                                Turno pendiente de evolución
                              </span>
                            )}
                          </td>
                          <td
                            className="no-print"
                            style={{ textAlign: "center" }}
                          >
                            <Link
                              href={`/editar-historial?id=${h.id}`}
                              className="w-8 h-8 rounded-lg inline-flex items-center justify-center text-white bg-amber-500 hover:bg-amber-600"
                              title="Editar evolución"
                            >
                              <Pencil className="w-4 h-4" />
                            </Link>
                          </td>
                        </tr>
                      ))
                    ) : (
                      <tr>
                        <td
                          colSpan={4}
                          className="text-center py-8 text-slate-400"
                        >
                          Sin historial registrado.
                        </td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </div>
            </div>

            {/* Pie de Firma Profesional Exclusivo para Impresión A4 / PDF */}
            <div className="only-print mt-12 pt-8">
              <div className="flex justify-end">
                <div className="w-64 border-t border-slate-400 pt-2 text-center text-xs text-slate-600">
                  Firma y Sello del Profesional Odontólogo
                </div>
              </div>
            </div>
          </>
        )}

        {noEncontrado && dniBuscado && (
          <div className="text-center p-12 bg-white rounded-2xl border border-slate-200">
            <h3 className="font-heading text-lg font-bold text-red-600 mb-3">
              Paciente no encontrado (DNI {dniBuscado})
            </h3>
            <button
              type="button"
              onClick={() => {
                setFormPaciente({
                  dni: dniBuscado,
                  nombre: "",
                  telefono: "",
                  email: "",
                  obra_social: "Particular",
                  alergias: "",
                  notas_medicas: "",
                });
                setMostrarFormPaciente(true);
              }}
              className="btn"
            >
              Registrar Paciente con DNI {dniBuscado}
            </button>
          </div>
        )}
      </main>

      {mostrarFormPaciente && (
        <div className="fixed inset-0 z-50 bg-slate-900/45 backdrop-blur-xs flex items-center justify-center p-4 no-print">
          <div className="card max-w-lg w-full max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between pb-3 border-b border-slate-100 mb-4">
              <h3 className="font-heading text-lg font-bold text-[#0f172a]">
                Ficha y Antecedentes del Paciente
              </h3>
              <button
                type="button"
                onClick={() => setMostrarFormPaciente(false)}
                className="text-slate-400 hover:text-slate-700"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <form onSubmit={handleGuardarPaciente}>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-3">
                <div>
                  <label>DNI</label>
                  <input
                    type="text"
                    required
                    value={formPaciente.dni}
                    onChange={(e) =>
                      setFormPaciente({ ...formPaciente, dni: e.target.value })
                    }
                  />
                </div>
                <div>
                  <label>Obra Social / Prepaga</label>
                  <input
                    type="text"
                    value={formPaciente.obra_social}
                    onChange={(e) =>
                      setFormPaciente({
                        ...formPaciente,
                        obra_social: e.target.value,
                      })
                    }
                  />
                </div>
              </div>

              <label>Nombre y Apellido</label>
              <input
                type="text"
                required
                value={formPaciente.nombre}
                onChange={(e) =>
                  setFormPaciente({ ...formPaciente, nombre: e.target.value })
                }
              />

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-3">
                <div>
                  <label>Teléfono / WhatsApp</label>
                  <input
                    type="text"
                    value={formPaciente.telefono}
                    onChange={(e) =>
                      setFormPaciente({
                        ...formPaciente,
                        telefono: e.target.value,
                      })
                    }
                  />
                </div>
                <div>
                  <label>Email</label>
                  <input
                    type="email"
                    value={formPaciente.email}
                    onChange={(e) =>
                      setFormPaciente({
                        ...formPaciente,
                        email: e.target.value,
                      })
                    }
                  />
                </div>
              </div>

              <label className="text-red-700">
                Alergias Medicamentosas / Anestesia
              </label>
              <input
                type="text"
                value={formPaciente.alergias}
                onChange={(e) =>
                  setFormPaciente({
                    ...formPaciente,
                    alergias: e.target.value,
                  })
                }
                placeholder="Ej: Penicilina, Látex, Anestesia local o Ninguna"
              />

              <label>Antecedentes Médicos y Notas Clínicas</label>
              <textarea
                rows={3}
                value={formPaciente.notas_medicas}
                onChange={(e) =>
                  setFormPaciente({
                    ...formPaciente,
                    notas_medicas: e.target.value,
                  })
                }
                placeholder="Ej: Hipertensión controlada, anticoagulantes, bruxismo, plan de rehabilitación..."
              />

              <div className="flex justify-end gap-2 mt-2">
                <button
                  type="button"
                  onClick={() => setMostrarFormPaciente(false)}
                  className="px-4 py-2 rounded-lg border border-slate-200 text-xs font-semibold text-slate-600"
                >
                  Cancelar
                </button>
                <button type="submit" className="btn">
                  Guardar Ficha
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      <footer
        className="site-footer no-print"
        style={{ padding: "18px 5%" }}
      >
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

export default function BuscadorPacientesPage() {
  return (
    <Suspense
      fallback={
        <div className="min-h-screen flex items-center justify-center bg-surface-alt text-xs text-slate-400">
          Cargando...
        </div>
      }
    >
      <BuscadorPacientesContent />
    </Suspense>
  );
}
