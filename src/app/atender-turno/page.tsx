"use client";

import React, { Suspense, useEffect, useState } from "react";
import { useSearchParams, useRouter } from "next/navigation";
import Link from "next/link";
import { Turno } from "@/types/database";
import { ArrowLeft, CheckCircle2 } from "lucide-react";

function formatFechaAr(iso: string): string {
  if (!iso) return "-";
  const parts = iso.slice(0, 10).split("-");
  if (parts.length !== 3) return iso;
  return `${parts[2]}/${parts[1]}/${parts[0]}`;
}

function AtenderTurnoContent() {
  const searchParams = useSearchParams();
  const router = useRouter();
  const id = searchParams.get("id");

  const [turno, setTurno] = useState<Turno | null>(null);
  const [observaciones, setObservaciones] = useState("");
  const [mensaje, setMensaje] = useState("");
  const [guardando, setGuardando] = useState(false);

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

    if (!id) {
      router.replace("/panel");
      return;
    }
    fetch(`/api/turnos/${id}?_t=${Date.now()}`, {
      cache: "no-store",
      credentials: "include",
    })
      .then((res) => res.json())
      .then((data) => {
        if (data.turno) {
          setTurno(data.turno);
          setObservaciones(data.turno.observaciones || "");
        } else {
          router.replace("/panel");
        }
      })
      .catch(() => router.replace("/panel"));
  }, [id, router]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!turno) return;
    setGuardando(true);
    setMensaje("");

    try {
      const res = await fetch(`/api/turnos/${turno.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          asistio: true,
          estado: "atendido",
          observaciones,
        }),
      });
      if (res.ok) {
        if (typeof window !== "undefined" && "BroadcastChannel" in window) {
          const bc = new BroadcastChannel("clinica_miras_realtime");
          bc.postMessage({ updated: Date.now() });
          bc.close();
        }
        router.push("/panel");
      } else {
        setMensaje("Error al guardar la evolución.");
      }
    } catch {
      setMensaje("Error de conexión.");
    } finally {
      setGuardando(false);
    }
  };

  if (!turno) {
    return null;
  }

  return (
    <div className="min-h-screen flex flex-col bg-surface-alt text-[#0f172a]">
      <header className="site-header">
        <div className="logo-container">
          <img src="/logo.png" alt="Logo" className="logo-img-header" />
          <div>
            <div className="logo-text">Historia Clínica</div>
            <span className="logo-subtext">Registro de Evolución</span>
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

      <main className="flex-1 max-w-xl w-full mx-auto px-4 py-10">
        <div className="rounded-2xl border border-slate-200 bg-white p-6 md:p-8 card-elevated">
          <h2 className="font-heading text-xl font-bold text-[#0f172a] pb-3 border-b-2 border-[#0284c7]">
            Atendiendo a: {turno.nombre_paciente}
          </h2>

          <div className="my-5 p-4 rounded-xl bg-surface-alt border border-slate-200 text-xs space-y-1.5 text-slate-600">
            <p>
              <strong>Fecha y Hora:</strong> {formatFechaAr(turno.fecha)} a las{" "}
              {turno.hora?.slice(0, 5)} hs
            </p>
            <p>
              <strong>DNI Paciente:</strong> {turno.dni_paciente}
            </p>
            <p>
              <strong>Profesional:</strong> {turno.especialista}
            </p>
          </div>

          <form onSubmit={handleSubmit}>
            <label>Informe de la Sesión / Evolución</label>
            <textarea
              rows={6}
              required
              value={observaciones}
              onChange={(e) => setObservaciones(e.target.value)}
              placeholder="Describa aquí el procedimiento realizado (ej: Limpieza profunda, obturación pieza 16, control de ortodoncia)..."
            />

            <p className="text-xs text-slate-400 -mt-1 mb-4">
              * Al guardar, se confirmará automáticamente la asistencia del
              paciente y quedará asentado en su ficha clínica.
            </p>

            <button
              type="submit"
              disabled={guardando}
              className="w-full flex items-center justify-center gap-2 rounded-xl bg-[#22c55e] hover:bg-[#16a34a] py-3.5 px-5 text-sm font-heading font-semibold text-white shadow-md transition-transform hover:scale-[1.01] cursor-pointer"
            >
              <CheckCircle2 className="h-5 w-5" />
              <span>
                {guardando
                  ? "Guardando..."
                  : "Confirmar Asistencia y Guardar Informe"}
              </span>
            </button>
          </form>

          {mensaje && (
            <p className="text-xs font-semibold text-red-600 mt-3 text-center">
              {mensaje}
            </p>
          )}
        </div>
      </main>
    </div>
  );
}

export default function AtenderTurnoPage() {
  return (
    <Suspense
      fallback={
        <div className="min-h-screen flex items-center justify-center bg-surface-alt text-xs text-slate-400">
          Cargando...
        </div>
      }
    >
      <AtenderTurnoContent />
    </Suspense>
  );
}
