"use client";

import React, { useState } from "react";
import {
  DienteOdontograma,
  EstadoDiente,
  ESTADOS_DIENTE_INFO,
} from "@/types/database";
import { Check, RotateCcw } from "lucide-react";

interface OdontogramaSvgProps {
  dniPaciente: string;
  dientes: DienteOdontograma[];
  onUpdateDiente: (
    numeroDiente: number,
    nuevoEstado: EstadoDiente,
    nota?: string
  ) => Promise<void>;
}

const DIENTES_SUPERIORES_DER = [18, 17, 16, 15, 14, 13, 12, 11];
const DIENTES_SUPERIORES_IZQ = [21, 22, 23, 24, 25, 26, 27, 28];
const DIENTES_INFERIORES_DER = [48, 47, 46, 45, 44, 43, 42, 41];
const DIENTES_INFERIORES_IZQ = [31, 32, 33, 34, 35, 36, 37, 38];

const PATH_MOLAR_SUP =
  "M5,15 Q5,0 22,0 Q40,0 40,15 L40,45 Q40,60 30,60 L28,50 L22,60 L16,50 L14,60 Q5,60 5,45 Z";
const PATH_CANINO_SUP =
  "M10,15 Q10,0 22,0 Q35,0 35,15 L35,40 Q35,65 22,65 Q10,65 10,40 Z";
const PATH_INCISIVO_SUP =
  "M12,15 Q12,0 22,0 Q33,0 33,15 L33,50 Q33,55 22,55 Q12,55 12,50 Z";

function getToothSvgPath(numero: number): string {
  if (
    [
      18, 17, 16, 15, 14, 24, 25, 26, 27, 28, 48, 47, 46, 45, 44, 34, 35, 36,
      37, 38,
    ].includes(numero)
  ) {
    return PATH_MOLAR_SUP;
  }
  if ([13, 23, 43, 33].includes(numero)) {
    return PATH_CANINO_SUP;
  }
  return PATH_INCISIVO_SUP;
}

function getToothName(numero: number): string {
  const unit = numero % 10;
  const quadrant = Math.floor(numero / 10);
  const pos =
    quadrant === 1
      ? "Superior Derecho"
      : quadrant === 2
      ? "Superior Izquierdo"
      : quadrant === 3
      ? "Inferior Izquierdo"
      : "Inferior Derecho";

  const tipo =
    unit === 1
      ? "Incisivo Central"
      : unit === 2
      ? "Incisivo Lateral"
      : unit === 3
      ? "Canino"
      : unit === 4
      ? "Primer Premolar"
      : unit === 5
      ? "Segundo Premolar"
      : unit === 6
      ? "Primer Molar"
      : unit === 7
      ? "Segundo Molar"
      : "Tercer Molar";

  return `${tipo} (${pos})`;
}

export default function OdontogramaSvg({
  dniPaciente,
  dientes,
  onUpdateDiente,
}: OdontogramaSvgProps) {
  const [pincelActivo, setPincelActivo] = useState<EstadoDiente | "ciclo">(
    "ciclo"
  );
  const [dienteSeleccionado, setDienteSeleccionado] = useState<number | null>(
    null
  );
  const [notaTemp, setNotaTemp] = useState<string>("");
  const [guardandoDiente, setGuardandoDiente] = useState<number | null>(null);

  const mapaDientes = new Map<number, DienteOdontograma>();
  dientes.forEach((d) => mapaDientes.set(Number(d.numero_diente), d));

  const handleToothClick = async (numero: number) => {
    const actual = mapaDientes.get(numero);
    const estadoActual = (actual?.estado ?? 0) as EstadoDiente;

    let nuevoEstado: EstadoDiente;
    if (pincelActivo === "ciclo") {
      nuevoEstado = ((estadoActual + 1) % 3) as EstadoDiente;
    } else {
      nuevoEstado =
        estadoActual === pincelActivo ? (0 as EstadoDiente) : pincelActivo;
    }

    setDienteSeleccionado(numero);
    setNotaTemp(actual?.nota || "");
    setGuardandoDiente(numero);
    try {
      await onUpdateDiente(numero, nuevoEstado, actual?.nota || "");
    } finally {
      setGuardandoDiente(null);
    }
  };

  const handleSaveNota = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!dienteSeleccionado) return;
    const actual = mapaDientes.get(dienteSeleccionado);
    const estadoActual = (actual?.estado ?? 0) as EstadoDiente;
    setGuardandoDiente(dienteSeleccionado);
    try {
      await onUpdateDiente(dienteSeleccionado, estadoActual, notaTemp);
    } finally {
      setGuardandoDiente(null);
    }
  };

  const renderTooth = (numero: number, esInferior: boolean) => {
    const registro = mapaDientes.get(numero);
    const estado = (registro?.estado ?? 0) as EstadoDiente;
    const info = ESTADOS_DIENTE_INFO[estado] || ESTADOS_DIENTE_INFO[0];
    const tieneNota = Boolean(registro?.nota && registro.nota.trim().length > 0);
    const isSelected = dienteSeleccionado === numero;
    const isSaving = guardandoDiente === numero;

    return (
      <div
        key={numero}
        onClick={() => handleToothClick(numero)}
        title={`Pieza ${numero} - ${getToothName(numero)}: ${info.label}${
          tieneNota ? ` (${registro?.nota})` : ""
        }`}
        className={`tooth-svg-wrapper relative flex flex-col items-center cursor-pointer select-none px-0.5 py-1 md:px-1 md:py-1.5 rounded-lg ${
          isSelected
            ? "bg-sky-50 ring-1 ring-sky-400"
            : "hover:bg-slate-50"
        } ${isSaving ? "opacity-50" : ""}`}
      >
        {!esInferior && (
          <span
            className={`text-[10px] md:text-[11px] font-medium mb-1 ${
              estado !== 0 ? "text-slate-900 font-semibold" : "text-slate-400"
            }`}
          >
            {numero}
          </span>
        )}

        <div className="relative">
          <svg
            viewBox="0 0 45 65"
            className="w-8 h-12 sm:w-9 sm:h-14 md:w-10 md:h-14 transition-colors"
          >
            <path
              d={getToothSvgPath(numero)}
              transform={esInferior ? "rotate(180, 22, 32)" : undefined}
              fill={info.fill}
              stroke={info.stroke}
              strokeWidth={estado === 0 ? 1.8 : 2.2}
            />
            {estado === 4 && (
              <g stroke="#334155" strokeWidth="2.5" strokeLinecap="round">
                <line x1="10" y1="15" x2="35" y2="50" />
                <line x1="35" y1="15" x2="10" y2="50" />
              </g>
            )}
          </svg>

          {tieneNota && (
            <span
              className="absolute -top-0.5 -right-0.5 w-2.5 h-2.5 rounded-full bg-sky-500 border-2 border-white"
              title={registro?.nota || ""}
            />
          )}
        </div>

        {esInferior && (
          <span
            className={`text-[10px] md:text-[11px] font-medium mt-1 ${
              estado !== 0 ? "text-slate-900 font-semibold" : "text-slate-400"
            }`}
          >
            {numero}
          </span>
        )}
      </div>
    );
  };

  const piezasActivas = dientes.filter(
    (d) => d.estado !== 0 || (d.nota && d.nota.trim() !== "")
  );

  return (
    <div className="bg-white rounded-2xl border border-slate-200/90 overflow-hidden">
      {/* Cabecera Minimalista del Odontograma */}
      <div className="p-5 md:p-6 border-b border-slate-100 flex flex-col md:flex-row md:items-center md:justify-between gap-4 bg-[#F4F9FD]/60">
        <div>
          <h3 className="text-base font-semibold text-slate-900">
            Odontograma Interactivo
          </h3>
          <p className="text-xs text-slate-500 mt-0.5">
            Tocá cualquier pieza dental para cambiar su estado o registrar una
            observación.
          </p>
        </div>

        {/* Selector de estados limpio (Optimizado para toque en Tablet) */}
        <div className="flex flex-wrap items-center gap-1.5 bg-white p-1.5 rounded-xl border border-slate-200/80">
          <button
            type="button"
            onClick={() => setPincelActivo("ciclo")}
            className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-colors flex items-center gap-1.5 ${
              pincelActivo === "ciclo"
                ? "bg-sky-500 text-white"
                : "text-slate-600 hover:bg-slate-50"
            }`}
          >
            <RotateCcw className="w-3.5 h-3.5" />
            <span>Ciclar</span>
          </button>

          {([1, 2, 3, 4, 5, 0] as EstadoDiente[]).map((est) => {
            const info = ESTADOS_DIENTE_INFO[est];
            const active = pincelActivo === est;
            return (
              <button
                key={est}
                type="button"
                onClick={() => setPincelActivo(est)}
                className={`px-2.5 py-1.5 rounded-lg text-xs font-medium transition-colors flex items-center gap-1.5 border ${
                  active
                    ? "border-sky-400 bg-sky-50 text-sky-900"
                    : "border-transparent text-slate-600 hover:bg-slate-50"
                }`}
              >
                <span
                  className="w-2.5 h-2.5 rounded-full border border-slate-300 shrink-0"
                  style={{ backgroundColor: info.dotColor }}
                />
                <span>{info.shortLabel}</span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Arcadas Dentales (Adaptadas para Tablet sin desborde incómodo) */}
      <div className="p-4 sm:p-6 overflow-x-auto">
        <div className="min-w-[640px] flex flex-col items-center gap-5">
          {/* Arcada Superior */}
          <div className="w-full">
            <div className="text-center text-[11px] font-medium uppercase tracking-wider text-slate-400 mb-2">
              Arcada Superior
            </div>
            <div className="flex items-center justify-center gap-0.5 md:gap-1">
              <div className="flex items-center gap-0.5 md:gap-1 pr-2.5 border-r border-dashed border-slate-200">
                {DIENTES_SUPERIORES_DER.map((n) => renderTooth(n, false))}
              </div>
              <div className="flex items-center gap-0.5 md:gap-1 pl-2.5">
                {DIENTES_SUPERIORES_IZQ.map((n) => renderTooth(n, false))}
              </div>
            </div>
          </div>

          {/* Línea divisoria limpia */}
          <div className="w-full max-w-2xl flex items-center gap-4">
            <span className="text-[10px] font-medium text-slate-400">
              Derecha
            </span>
            <div className="flex-1 border-t border-slate-100" />
            <span className="text-[10px] font-medium text-slate-400">
              Izquierda
            </span>
          </div>

          {/* Arcada Inferior */}
          <div className="w-full">
            <div className="flex items-center justify-center gap-0.5 md:gap-1">
              <div className="flex items-center gap-0.5 md:gap-1 pr-2.5 border-r border-dashed border-slate-200">
                {DIENTES_INFERIORES_DER.map((n) => renderTooth(n, true))}
              </div>
              <div className="flex items-center gap-0.5 md:gap-1 pl-2.5">
                {DIENTES_INFERIORES_IZQ.map((n) => renderTooth(n, true))}
              </div>
            </div>
            <div className="text-center text-[11px] font-medium uppercase tracking-wider text-slate-400 mt-2">
              Arcada Inferior
            </div>
          </div>
        </div>
      </div>

      {/* Panel inferior: Detalle de pieza y resumen (2 columnas en Tablet y Desktop) */}
      <div className="bg-[#F4F9FD]/60 border-t border-slate-100 p-5 grid grid-cols-1 md:grid-cols-12 gap-5">
        <div className="md:col-span-6 bg-white p-4 rounded-xl border border-slate-200/80">
          {dienteSeleccionado ? (
            <div>
              <div className="flex items-center justify-between mb-3">
                <div>
                  <span className="text-[11px] font-medium text-sky-600">
                    Pieza {dienteSeleccionado}
                  </span>
                  <h4 className="text-sm font-semibold text-slate-900">
                    {getToothName(dienteSeleccionado)}
                  </h4>
                </div>
                <span className="text-xs px-2.5 py-0.5 rounded-md font-medium bg-sky-50 text-sky-800 border border-sky-100">
                  {
                    ESTADOS_DIENTE_INFO[
                      (mapaDientes.get(dienteSeleccionado)?.estado ??
                        0) as EstadoDiente
                    ].shortLabel
                  }
                </span>
              </div>

              <div className="grid grid-cols-3 gap-1.5 mb-3">
                {([0, 1, 2, 3, 4, 5] as EstadoDiente[]).map((est) => {
                  const info = ESTADOS_DIENTE_INFO[est];
                  const isCurrent =
                    (mapaDientes.get(dienteSeleccionado)?.estado ?? 0) === est;
                  return (
                    <button
                      key={est}
                      type="button"
                      onClick={() =>
                        onUpdateDiente(dienteSeleccionado, est, notaTemp)
                      }
                      className={`text-xs py-1.5 px-2 rounded-lg border font-medium flex items-center gap-1.5 transition-colors ${
                        isCurrent
                          ? "bg-sky-500 text-white border-sky-500"
                          : "bg-white text-slate-600 border-slate-200 hover:bg-slate-50"
                      }`}
                    >
                      <span
                        className="w-2 h-2 rounded-full border border-slate-300 shrink-0"
                        style={{ backgroundColor: info.dotColor }}
                      />
                      <span className="truncate">{info.shortLabel}</span>
                    </button>
                  );
                })}
              </div>

              <form onSubmit={handleSaveNota} className="flex gap-2">
                <input
                  type="text"
                  value={notaTemp}
                  onChange={(e) => setNotaTemp(e.target.value)}
                  placeholder="Observación en esta pieza..."
                  className="input-clean py-2 text-xs"
                />
                <button
                  type="submit"
                  className="btn-clean-primary py-2 px-3 text-xs shrink-0"
                >
                  <Check className="w-3.5 h-3.5" />
                  <span>Guardar</span>
                </button>
              </form>
            </div>
          ) : (
            <div className="h-full flex flex-col items-center justify-center text-center py-6">
              <p className="text-xs font-medium text-slate-500">
                Seleccioná una pieza dental ({dniPaciente}) para editar su
                estado o agregar una nota.
              </p>
            </div>
          )}
        </div>

        <div className="md:col-span-6 bg-white p-4 rounded-xl border border-slate-200/80">
          <h4 className="text-xs font-semibold uppercase tracking-wider text-slate-500 mb-3">
            Piezas con Tratamiento o Hallazgo ({piezasActivas.length})
          </h4>

          {piezasActivas.length === 0 ? (
            <p className="text-xs text-slate-400 py-5 text-center">
              Sin hallazgos registrados.
            </p>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 max-h-36 overflow-y-auto pr-1">
              {piezasActivas.map((item) => {
                const info =
                  ESTADOS_DIENTE_INFO[item.estado as EstadoDiente] ||
                  ESTADOS_DIENTE_INFO[0];
                return (
                  <button
                    key={item.numero_diente}
                    type="button"
                    onClick={() => {
                      setDienteSeleccionado(item.numero_diente);
                      setNotaTemp(item.nota || "");
                    }}
                    className="text-left p-2.5 rounded-lg border border-slate-200 hover:border-sky-300 hover:bg-sky-50/30 transition-colors"
                  >
                    <div className="flex items-center justify-between gap-1.5">
                      <span className="text-xs font-semibold text-slate-900">
                        Pieza {item.numero_diente}
                      </span>
                      <span className="text-[10px] px-2 py-0.5 rounded bg-sky-50 text-sky-700 font-medium">
                        {info.shortLabel}
                      </span>
                    </div>
                    {item.nota && (
                      <p className="text-xs text-slate-500 truncate mt-1">
                        {item.nota}
                      </p>
                    )}
                  </button>
                );
              })}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
