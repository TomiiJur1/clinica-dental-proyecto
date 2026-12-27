"use client";

import React, { useState } from "react";
import Link from "next/link";
import {
  ArrowLeft,
  Clock,
  MapPin,
  MessageCircle,
  Phone,
  Smartphone,
} from "lucide-react";

export default function SolicitarTurnoPage() {
  const [dni, setDni] = useState("");
  const [nombre, setNombre] = useState("");
  const [especialista, setEspecialista] = useState("Dr. Diego Miras");
  const [motivo, setMotivo] = useState("Consulta General / Control");
  const [obraSocial, setObraSocial] = useState("Particular");
  const [preferencia, setPreferencia] = useState("Indistinto (Mañana o Tarde)");

  const handleEnviarWhatsApp = (e: React.FormEvent) => {
    e.preventDefault();

    const lineas = [
      "Hola! Quisiera solicitar un turno en la clínica:",
      `• *Paciente:* ${nombre.trim()}${dni.trim() ? ` (DNI ${dni.trim()})` : ""}`,
      `• *Profesional:* ${especialista}`,
      `• *Motivo:* ${motivo}`,
      `• *Cobertura:* ${obraSocial}`,
      `• *Preferencia horaria:* ${preferencia}`,
    ];

    const url = `https://wa.me/5492604365111?text=${encodeURIComponent(
      lineas.join("\n")
    )}`;
    window.open(url, "_blank", "noopener,noreferrer");
  };

  return (
    <div className="min-h-screen flex flex-col bg-surface-alt text-[#0f172a]">
      <header className="site-header">
        <Link href="/" className="logo-container">
          <img src="/logo.png" alt="Logo" className="logo-img-header" />
          <div>
            <div className="logo-text">Dr. Diego Martin Miras</div>
            <span className="logo-subtext">Solicitud de Turnos</span>
          </div>
        </Link>

        <nav>
          <Link
            href="/"
            className="flex items-center gap-1.5 text-sm font-medium text-[#0284c7]"
          >
            <ArrowLeft className="h-4 w-4" />
            <span>Volver al Inicio</span>
          </Link>
        </nav>
      </header>

      <main className="flex-1 max-w-lg w-full mx-auto px-4 py-10 md:py-14">
        <div className="text-center mb-6">
          <span className="text-xs font-bold uppercase tracking-widest text-[#0284c7]">
            Atención Personalizada
          </span>
          <h1 className="mt-1 font-heading text-2xl font-bold text-[#0f172a] md:text-3xl">
            Solicitar Turno con Secretaría
          </h1>
          <p className="mt-1.5 text-sm text-slate-500">
            Completá tus datos para que nuestra secretaría te asigne el día y
            horario disponible acorde a tu tratamiento.
          </p>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-6 md:p-8 card-elevated">
          <form onSubmit={handleEnviarWhatsApp}>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-4">
              <div>
                <label>DNI (sin puntos)</label>
                <input
                  type="number"
                  required
                  value={dni}
                  onChange={(e) => setDni(e.target.value)}
                  placeholder="Ej: 30123456"
                />
              </div>

              <div>
                <label>Nombre y Apellido</label>
                <input
                  type="text"
                  required
                  value={nombre}
                  onChange={(e) => setNombre(e.target.value)}
                  placeholder="Tu nombre completo"
                />
              </div>
            </div>

            <label>Profesional</label>
            <select
              value={especialista}
              onChange={(e) => setEspecialista(e.target.value)}
            >
              <option value="Dr. Diego Miras">
                Dr. Diego Miras (Odontología General, Implantes y Prótesis)
              </option>
              <option value="Dra. Lorena Telesca">
                Dra. Lorena Telesca (Ortodoncia)
              </option>
            </select>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-4">
              <div>
                <label>Motivo de Consulta</label>
                <select
                  value={motivo}
                  onChange={(e) => setMotivo(e.target.value)}
                >
                  <option value="Consulta General / Control">
                    Consulta General / Control
                  </option>
                  <option value="Ortodoncia">Ortodoncia</option>
                  <option value="Implantes / Prótesis">
                    Implantes / Prótesis
                  </option>
                  <option value="Estética / Blanqueamiento">
                    Estética / Blanqueamiento
                  </option>
                  <option value="Limpieza Dental">Limpieza Dental</option>
                  <option value="Urgencia / Dolor">Urgencia / Dolor</option>
                </select>
              </div>

              <div>
                <label>Obra Social / Cobertura</label>
                <select
                  value={obraSocial}
                  onChange={(e) => setObraSocial(e.target.value)}
                >
                  <option value="Particular">Particular</option>
                  <option value="OSDE">OSDE</option>
                  <option value="OSEP">OSEP</option>
                  <option value="Swiss Medical">Swiss Medical</option>
                  <option value="Sancor Salud">Sancor Salud</option>
                  <option value="Galeno">Galeno</option>
                  <option value="Medifé">Medifé</option>
                  <option value="Otra cobertura">Otra cobertura</option>
                </select>
              </div>
            </div>

            <label>Preferencia de Horario</label>
            <select
              value={preferencia}
              onChange={(e) => setPreferencia(e.target.value)}
            >
              <option value="Indistinto (Mañana o Tarde)">
                Indistinto (Mañana o Tarde)
              </option>
              <option value="Por la mañana (09:00 a 13:00 / Mié y Vie hasta 15:00)">
                Por la mañana (09:00 a 13:00 / Mié y Vie hasta 15:00)
              </option>
              <option value="Por la tarde (Lun, Mar y Jue de 17:00 a 21:00)">
                Por la tarde (Lun, Mar y Jue de 17:00 a 21:00)
              </option>
            </select>

            <button
              type="submit"
              className="mt-2 w-full flex items-center justify-center gap-2.5 rounded-xl bg-[#22c55e] hover:bg-[#16a34a] py-3.5 px-5 text-base font-heading font-semibold text-white shadow-md transition-transform hover:scale-[1.01] cursor-pointer"
            >
              <MessageCircle className="h-5 w-5" />
              <span>Coordinar Turno con Secretaría</span>
            </button>
          </form>

          {/* Opciones telefónicas directas */}
          <div className="mt-7 pt-6 border-t border-slate-100 space-y-3">
            <p className="text-center text-xs font-medium text-slate-500">
              ¿Preferís llamar por teléfono al consultorio?
            </p>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              <a
                href="tel:+5492604365111"
                className="flex items-center justify-center gap-2 rounded-xl bg-surface-ice text-[#0284c7] border border-sky-200 py-3 px-4 text-xs font-heading font-semibold transition-colors hover:bg-sky-100"
              >
                <Smartphone className="h-4 w-4" />
                <span>Llamar al Celular (0260-154365111)</span>
              </a>
              <a
                href="tel:02604420892"
                className="flex items-center justify-center gap-2 rounded-xl bg-slate-100 text-slate-700 border border-slate-200 py-3 px-4 text-xs font-heading font-semibold transition-colors hover:bg-slate-200"
              >
                <Phone className="h-4 w-4" />
                <span>Llamar al Fijo (0260-4420892)</span>
              </a>
            </div>

            <div className="pt-3 space-y-2 text-xs text-slate-500">
              <div className="flex items-center justify-center gap-1.5">
                <MapPin className="h-3.5 w-3.5 text-[#0284c7]" />
                <span>Cardonato 969, San Rafael</span>
              </div>
              <div className="rounded-xl bg-surface-alt border border-slate-200/70 p-3 space-y-1 text-[11px]">
                <div className="flex items-center gap-1.5 font-semibold text-[#0f172a] justify-center mb-1">
                  <Clock className="h-3.5 w-3.5 text-[#0284c7]" />
                  <span>Horarios de Atención</span>
                </div>
                <div className="flex justify-between gap-2">
                  <span>Lun, Mar y Jue</span>
                  <span className="font-semibold text-[#0f172a]">
                    09:00–13:00 y 17:00–21:00
                  </span>
                </div>
                <div className="flex justify-between gap-2">
                  <span>Mié y Vie</span>
                  <span className="font-semibold text-[#0f172a]">
                    09:00–15:00
                  </span>
                </div>
                <div className="flex justify-between gap-2 text-slate-400">
                  <span>Sáb y Dom</span>
                  <span className="font-semibold">Cerrado</span>
                </div>
              </div>
            </div>
          </div>
        </div>
      </main>

      <footer className="site-footer">
        <div className="footer-inner">
          <div className="footer-content">
            <div className="footer-brand">
              <div className="footer-logo">
                <img src="/logo.png" alt="Clínica Dr. Miras" />
              </div>
              <div className="footer-brand-text">
                <h4>Clínica Dental Dr. Diego Martin Miras</h4>
                <p>Odontología Integral y Rehabilitación · San Rafael, Mendoza</p>
              </div>
            </div>

            <div className="footer-info">
              <p>
                <MapPin className="h-4 w-4 text-[#38bdf8] shrink-0" />
                <span>Cardonato 969, San Rafael</span>
              </p>
              <p>
                <Clock className="h-4 w-4 text-[#38bdf8] shrink-0" />
                <span>
                  Lun, Mar y Jue: 09:00–13:00 y 17:00–21:00 · Mié y Vie:
                  09:00–15:00
                </span>
              </p>
              <p>
                <Phone className="h-4 w-4 text-[#38bdf8] shrink-0" />
                <span>0260-154365111 / Fijo: 0260-4420892</span>
              </p>
            </div>
          </div>

          <div className="copyright-row">
            <span>
              © {new Date().getFullYear()} Dr. Diego Martin Miras — Todos los
              derechos reservados
            </span>
          </div>
        </div>
      </footer>
    </div>
  );
}
