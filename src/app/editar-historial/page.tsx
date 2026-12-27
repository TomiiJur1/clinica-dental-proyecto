"use client";

import React, { Suspense, useEffect, useState } from "react";
import { useSearchParams, useRouter } from "next/navigation";
import Link from "next/link";
import { Turno } from "@/types/database";

function formatFechaAr(iso: string): string {
  if (!iso) return "-";
  const parts = iso.slice(0, 10).split("-");
  if (parts.length !== 3) return iso;
  return `${parts[2]}/${parts[1]}/${parts[0]}`;
}

function EditarHistorialContent() {
  const searchParams = useSearchParams();
  const router = useRouter();
  const id = searchParams.get("id");

  const [turno, setTurno] = useState<Turno | null>(null);
  const [observaciones, setObservaciones] = useState("");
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
    try {
      const res = await fetch(`/api/turnos/${turno.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ observaciones }),
      });
      if (res.ok) {
        router.push(`/buscador-pacientes?dni=${turno.dni_paciente}`);
      }
    } finally {
      setGuardando(false);
    }
  };

  if (!turno) return null;

  return (
    <div className="min-h-screen flex flex-col justify-center items-center px-4 py-12 bg-surface-alt text-[#0f172a]">
      <div className="w-full max-w-lg rounded-2xl border border-slate-200 bg-white p-6 md:p-8 card-elevated">
        <h2 className="font-heading text-xl font-bold text-[#0f172a] mb-2">
          Editar Evolución Clínica
        </h2>
        <div className="text-xs text-slate-500 mb-5 space-y-1">
          <p>
            Paciente:{" "}
            <strong className="text-slate-800">{turno.nombre_paciente}</strong>
          </p>
          <p>Fecha: {formatFechaAr(turno.fecha)}</p>
        </div>

        <form onSubmit={handleSubmit}>
          <label>Descripción del Tratamiento</label>
          <textarea
            rows={5}
            value={observaciones}
            onChange={(e) => setObservaciones(e.target.value)}
          />

          <div className="flex items-center gap-2.5 mt-2">
            <button
              type="submit"
              disabled={guardando}
              className="btn flex-1"
            >
              {guardando ? "Guardando..." : "Guardar Cambios"}
            </button>
            <Link
              href={`/buscador-pacientes?dni=${turno.dni_paciente}`}
              className="px-4 py-2.5 rounded-xl border border-slate-200 text-xs font-heading font-semibold text-slate-600 hover:bg-surface-alt"
            >
              Cancelar
            </Link>
          </div>
        </form>
      </div>
    </div>
  );
}

export default function EditarHistorialPage() {
  return (
    <Suspense
      fallback={
        <div className="min-h-screen flex items-center justify-center bg-surface-alt text-xs text-slate-400">
          Cargando...
        </div>
      }
    >
      <EditarHistorialContent />
    </Suspense>
  );
}
