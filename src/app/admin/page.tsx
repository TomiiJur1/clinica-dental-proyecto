"use client";

import React, { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { ArrowLeft, Lock, ShieldCheck, User } from "lucide-react";

export default function AdminLoginPage() {
  const router = useRouter();
  const [usuario, setUsuario] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    fetch(`/api/auth?_t=${Date.now()}`, {
      cache: "no-store",
      credentials: "include",
    })
      .then((res) => res.json())
      .then((data) => {
        if (data.authenticated) {
          router.replace("/panel");
        }
      })
      .catch(() => {});
  }, [router]);

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    setLoading(true);
    try {
      const res = await fetch("/api/auth", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({ usuario, password }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Usuario o contraseña incorrectos");
      } else {
        window.location.href = "/panel";
      }
    } catch {
      setError("Error de conexión con el servidor.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen flex flex-col justify-center items-center px-4 py-12 bg-surface-alt text-[#0f172a]">
      <div className="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-8 card-elevated">
        <div className="text-center mb-6">
          <img
            src="/logo.png"
            alt="Logo Clínica"
            className="w-16 h-16 object-contain mx-auto mb-3 rounded-full bg-surface-alt p-1 border border-slate-200"
          />
          <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-surface-ice text-[#0284c7] text-xs font-bold mb-2">
            <ShieldCheck className="w-3.5 h-3.5" />
            <span>Gestión Interna</span>
          </span>
          <h1 className="font-heading text-2xl font-bold text-[#0f172a]">
            Acceso Personal Autorizado
          </h1>
          <p className="text-xs text-slate-500 mt-1">
            Clínica Dental Dr. Diego Martin Miras
          </p>
        </div>

        {error && (
          <div className="mb-5 p-3.5 rounded-xl bg-red-50 border border-red-200 text-red-700 text-xs font-semibold text-center">
            {error}
          </div>
        )}

        <form onSubmit={handleLogin}>
          <label>Usuario</label>
          <div className="relative">
            <User className="w-4 h-4 text-slate-400 absolute left-3.5 top-4" />
            <input
              type="text"
              required
              autoFocus
              autoCapitalize="none"
              autoCorrect="off"
              autoComplete="username"
              value={usuario}
              onChange={(e) => setUsuario(e.target.value)}
              placeholder="Ingrese su usuario"
              style={{ paddingLeft: "2.4rem" }}
            />
          </div>

          <label>Contraseña</label>
          <div className="relative">
            <Lock className="w-4 h-4 text-slate-400 absolute left-3.5 top-4" />
            <input
              type="password"
              required
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="••••••"
              style={{ paddingLeft: "2.4rem" }}
            />
          </div>

          <button
            type="submit"
            disabled={loading}
            className="btn w-full py-3 mt-2"
          >
            {loading ? "Verificando..." : "Ingresar al Panel"}
          </button>
        </form>

        <div className="mt-6 pt-5 border-t border-slate-100 text-center">
          <Link
            href="/"
            className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-500 hover:text-[#0284c7] transition-colors"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            <span>Volver al sitio web público</span>
          </Link>
        </div>
      </div>
    </div>
  );
}
