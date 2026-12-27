"use client";

import React, { useState } from "react";
import Link from "next/link";
import {
  CalendarCheck,
  ChevronDown,
  Clock,
  CreditCard,
  MapPin,
  Menu,
  MessageCircle,
  Navigation,
  Phone,
  ShieldCheck,
  Stethoscope,
  X,
} from "lucide-react";

const NAV_LINKS = [
  { label: "Inicio", href: "#inicio" },
  { label: "Servicios", href: "#servicios" },
  { label: "Equipo Médico", href: "#equipo" },
  { label: "Coberturas y Dudas", href: "#coberturas" },
  { label: "Ubicación", href: "#ubicacion" },
];

const GALERIA_SERVICIOS = [
  {
    id: "ortodoncia",
    titulo: "Ortodoncia",
    imagen: "/brackets.jpg",
    descripcion:
      "Diseñamos la sonrisa alineada y funcional que siempre soñaste tener, corrigiendo la posición dental en niños, adolescentes y adultos.",
  },
  {
    id: "implantes",
    titulo: "Implantes",
    imagen: "/implante.jpg",
    descripcion:
      "Recuperá tu seguridad al comer y sonreír con confianza mediante implantes de titanio biocompatible y soluciones fijas de larga duración.",
  },
  {
    id: "estetica",
    titulo: "Estética",
    imagen: "/sonrisa.jpg",
    descripcion:
      "Iluminá tu rostro con un diseño de sonrisa único, natural y radiante a través de tratamientos estéticos mínimamente invasivos.",
  },
  {
    id: "protesis",
    titulo: "Prótesis",
    imagen: "/protesis.jpg",
    descripcion:
      "Rehabilitación bucal completa para devolverte tu función masticatoria, confort y calidad de vida con materiales de alta precisión.",
  },
];

const OBRAS_SOCIALES = [
  "Particular",
  "OSDE",
  "OSEP",
  "Swiss Medical",
  "Sancor Salud",
  "Galeno",
  "Medifé",
  "Otras coberturas",
];

const PREGUNTAS_FRECUENTES = [
  {
    q: "¿Cómo reservo mi turno en el consultorio?",
    a: "Podés registrar tu turno directamente desde el botón 'Reservar Turno' completando tus datos básicos, o escribirnos por WhatsApp al 0260-154365111.",
  },
  {
    q: "¿Trabajan con Obras Sociales y pacientes particulares?",
    a: "Sí, atendemos de forma particular y recibimos diversas Obras Sociales y Prepagas. Consultanos por WhatsApp para confirmar la cobertura de tu plan.",
  },
  {
    q: "¿Cómo es la primera consulta de diagnóstico?",
    a: "Evaluamos integralmente tu estado bucodental, registramos tu historia clínica y odontograma digital, y te presentamos un plan de tratamiento claro.",
  },
  {
    q: "¿Atienden urgencias odontológicas?",
    a: "Sí. Frente a dolor agudo, inflamación o urgencias con prótesis o brackets, comunicate por teléfono o WhatsApp para asignarte prioridad en el día.",
  },
];

export default function HomePage() {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [faqAbierta, setFaqAbierta] = useState<number | null>(0);

  const scrollToSection = (href: string) => {
    const id = href.replace("#", "");
    document.getElementById(id)?.scrollIntoView({ behavior: "smooth" });
  };

  return (
    <div className="min-h-screen flex flex-col bg-white text-[#0f172a]">
      {/* HEADER SIEMPRE EN BLANCO */}
      <header className="sticky top-0 left-0 right-0 z-50 bg-white shadow-sm border-b border-slate-200 py-3.5">
        <div className="max-w-6xl mx-auto px-5 md:px-8 flex items-center justify-between">
          <a
            href="#inicio"
            onClick={(e) => {
              e.preventDefault();
              scrollToSection("#inicio");
            }}
            className="flex items-center gap-3"
          >
            <img
              src="/logo.png"
              alt="Logo Clínica Dr. Diego Martin Miras"
              className="h-11 w-11 object-contain rounded-full bg-white p-0.5"
            />
            <div>
              <span className="block font-heading text-lg md:text-xl font-bold leading-tight text-[#0f172a]">
                Dr. Diego Martin Miras
              </span>
              <span className="block text-[11px] font-medium tracking-wide text-[#0284c7]">
                Clínica Odontológica
              </span>
            </div>
          </a>

          {/* Navegación Desktop / Tablet */}
          <nav className="hidden lg:flex items-center gap-7">
            {NAV_LINKS.map((item) => (
              <a
                key={item.href}
                href={item.href}
                onClick={(e) => {
                  e.preventDefault();
                  scrollToSection(item.href);
                }}
                className="text-sm font-medium text-slate-600 hover:text-[#0284c7] transition-colors"
              >
                {item.label}
              </a>
            ))}
            <Link
              href="/contacto"
              className="gradient-primary text-white rounded-full px-5 py-2.5 text-sm font-heading font-semibold shadow-sm hover:opacity-95 transition-all"
            >
              Solicitar Turno
            </Link>
          </nav>

          {/* Menú Móvil / Tablet vertical */}
          <button
            type="button"
            onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
            aria-label="Abrir menú"
            className="lg:hidden p-2 rounded-lg text-[#0f172a]"
          >
            {mobileMenuOpen ? <X size={24} /> : <Menu size={24} />}
          </button>
        </div>

        {mobileMenuOpen && (
          <div className="lg:hidden bg-white border-t border-slate-200 shadow-lg mt-3">
            <nav className="max-w-6xl mx-auto px-6 py-5 flex flex-col gap-4">
              {NAV_LINKS.map((item) => (
                <a
                  key={item.href}
                  href={item.href}
                  onClick={(e) => {
                    e.preventDefault();
                    setMobileMenuOpen(false);
                    setTimeout(() => scrollToSection(item.href), 100);
                  }}
                  className="text-sm font-medium text-slate-700 hover:text-[#0284c7]"
                >
                  {item.label}
                </a>
              ))}
              <Link
                href="/contacto"
                onClick={() => setMobileMenuOpen(false)}
                className="gradient-primary text-white text-center rounded-full py-3 text-sm font-heading font-semibold"
              >
                Solicitar Turno
              </Link>
            </nav>
          </div>
        )}
      </header>

      <main>
        {/* 1. HERO PRINCIPAL CENTRADO CON BARRA INFERIOR DE CONSULTORIO */}
        <section
          id="inicio"
          className="relative min-h-[85dvh] flex flex-col justify-between overflow-hidden pt-16 pb-10"
        >
          <div className="absolute inset-0">
            <img
              src="https://images.unsplash.com/photo-1606811841689-23dfddce3e95?ixlib=rb-1.2.1&auto=format&fit=crop&w=1800&q=85"
              alt="Consultorio Odontológico Dr. Diego Martin Miras"
              className="h-full w-full object-cover object-center"
            />
            <div className="absolute inset-0 bg-gradient-to-b from-[#0c2338]/75 via-[#0c2338]/65 to-[#0c2338]/85" />
          </div>

          <div className="relative z-10 my-auto text-center px-6 max-w-3xl mx-auto flex flex-col items-center">
            <span className="inline-block px-4 py-1.5 rounded-full bg-white/15 backdrop-blur-md border border-white/25 text-sky-200 text-xs font-semibold tracking-wide mb-5">
              San Rafael, Mendoza · Odontología Integral
            </span>

            <h1 className="font-heading text-4xl font-extrabold text-white sm:text-5xl md:text-6xl leading-[1.12]">
              Tu sonrisa es nuestra prioridad
            </h1>

            <p className="mt-4 max-w-xl mx-auto text-base md:text-lg leading-relaxed text-slate-200">
              Tecnología de primera y atención personalizada. Solicitá tu turno
              hoy mismo.
            </p>

            <div className="mt-8 flex flex-wrap items-center justify-center gap-3.5">
              <Link
                href="/contacto"
                className="inline-flex items-center gap-2 rounded-full gradient-primary px-7 py-3.5 text-sm font-heading font-semibold text-white shadow-lg transition-transform hover:scale-105"
              >
                <CalendarCheck className="h-4 w-4" />
                <span>Solicitar Turno</span>
              </Link>

              <a
                href="#servicios"
                onClick={(e) => {
                  e.preventDefault();
                  scrollToSection("#servicios");
                }}
                className="inline-flex items-center gap-2 rounded-full border border-white/35 bg-white/10 px-6 py-3.5 text-sm font-heading font-semibold text-white backdrop-blur-sm transition-colors hover:bg-white hover:text-[#0c2338]"
              >
                <span>Nuestros Servicios</span>
              </a>
            </div>
          </div>

          {/* Tira flotante de datos rápidos del consultorio */}
          <div className="relative z-10 max-w-5xl w-full mx-auto px-5 mt-12">
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4 rounded-2xl bg-white/95 backdrop-blur-md p-5 shadow-xl border border-white/40 text-left">
              <div className="flex items-center gap-3.5">
                <div className="h-10 w-10 rounded-xl bg-[#edf6fc] text-[#0284c7] flex items-center justify-center shrink-0">
                  <MapPin className="h-5 w-5" />
                </div>
                <div>
                  <span className="block text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                    Ubicación
                  </span>
                  <span className="block text-sm font-heading font-bold text-[#0f172a]">
                    Cardonato 969, San Rafael
                  </span>
                </div>
              </div>

              <div className="flex items-center gap-3.5">
                <div className="h-10 w-10 rounded-xl bg-[#edf6fc] text-[#0284c7] flex items-center justify-center shrink-0">
                  <Clock className="h-5 w-5" />
                </div>
                <div>
                  <span className="block text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                    Horarios de Atención
                  </span>
                  <span className="block text-xs sm:text-sm font-heading font-bold text-[#0f172a] leading-snug">
                    Lun, Mar y Jue: 09:00–13:00 / 17:00–21:00
                  </span>
                  <span className="block text-[11px] font-medium text-slate-500">
                    Mié y Vie: 09:00–15:00 · Sáb y Dom cerrado
                  </span>
                </div>
              </div>

              <div className="flex items-center gap-3.5">
                <div className="h-10 w-10 rounded-xl bg-[#edf6fc] text-[#0284c7] flex items-center justify-center shrink-0">
                  <Phone className="h-5 w-5" />
                </div>
                <div>
                  <span className="block text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                    Contacto Directo
                  </span>
                  <span className="block text-sm font-heading font-bold text-[#0f172a]">
                    0260-154365111 / 4420892
                  </span>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* 2. SECCIÓN NUESTROS SERVICIOS (FOTOS GRANDES Y LIMPIAS) */}
        <section id="servicios" className="bg-white section-padding">
          <div className="max-w-6xl mx-auto">
            <div className="text-center max-w-xl mx-auto">
              <span className="text-xs font-bold uppercase tracking-widest text-[#0284c7]">
                Especialidades
              </span>
              <h2 className="mt-1 font-heading text-3xl font-bold text-[#0f172a] md:text-4xl">
                Nuestros Servicios
              </h2>
              <p className="mt-2 text-sm md:text-base text-slate-500">
                Cuidamos tu salud bucal integralmente con equipamiento moderno y
                tratamientos planificados a medida.
              </p>
            </div>

            <div className="mt-12 grid grid-cols-1 md:grid-cols-2 gap-7">
              {GALERIA_SERVICIOS.map((srv) => (
                <div
                  key={srv.id}
                  className="group rounded-2xl overflow-hidden border border-slate-200/90 bg-white card-elevated"
                >
                  <div className="relative h-64 md:h-72 overflow-hidden bg-slate-100">
                    <img
                      src={srv.imagen}
                      alt={srv.titulo}
                      className="w-full h-full object-cover transition-transform duration-500 group-hover:scale-105"
                    />
                    <div className="absolute inset-0 bg-gradient-to-t from-[#0c2338]/80 via-[#0c2338]/20 to-transparent flex items-end p-6">
                      <h3 className="font-heading text-2xl font-bold text-white">
                        {srv.titulo}
                      </h3>
                    </div>
                  </div>
                  <div className="p-6">
                    <p className="text-sm md:text-base text-slate-600 leading-relaxed">
                      {srv.descripcion}
                    </p>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* 3. SECCIÓN EQUIPO MÉDICO Y CONSULTORIO (DISEÑO EDITORIAL PROPIO) */}
        <section
          id="equipo"
          className="bg-surface-alt border-y border-slate-200/70 section-padding"
        >
          <div className="max-w-6xl mx-auto">
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 items-center">
              {/* Columna Izquierda: Presentación y Especialistas */}
              <div className="lg:col-span-7 space-y-6">
                <div>
                  <span className="text-xs font-bold uppercase tracking-widest text-[#0284c7]">
                    Nuestro Equipo
                  </span>
                  <h2 className="mt-1 font-heading text-3xl font-bold text-[#0f172a] md:text-4xl">
                    Atención profesional y seguimiento personalizado
                  </h2>
                  <p className="mt-3 text-sm md:text-base text-slate-600 leading-relaxed">
                    Acompañamos a cada paciente desde el diagnóstico inicial
                    hasta el alta clínica, priorizando tratamientos
                    conservadores, indoloros y duraderos.
                  </p>
                </div>

                {/* Tarjetas de los 2 Especialistas de la Clínica */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-2">
                  <div className="rounded-2xl bg-white border border-slate-200/90 p-5 card-elevated flex flex-col justify-between">
                    <div>
                      <div className="flex items-center justify-between gap-2 mb-3">
                        <div className="h-10 w-10 rounded-xl bg-[#edf6fc] text-[#0284c7] flex items-center justify-center">
                          <Stethoscope className="h-5 w-5" />
                        </div>
                        <span className="px-2.5 py-1 rounded-full bg-surface-ice border border-sky-200 text-[11px] font-heading font-bold text-[#0284c7]">
                          Odontólogo · M.P. Mendoza
                        </span>
                      </div>
                      <span className="text-[11px] font-bold uppercase tracking-wider text-[#0284c7]">
                        Director Clínico
                      </span>
                      <h3 className="font-heading text-lg font-bold text-[#0f172a] mt-0.5">
                        Dr. Diego Martin Miras
                      </h3>
                      <p className="text-xs text-slate-500 mt-1.5 leading-relaxed">
                        Odontología General, Implantes Dentales, Prótesis y
                        Rehabilitación Oral Integral.
                      </p>
                    </div>
                    <div className="mt-4 pt-3 border-t border-slate-100 text-[11px] font-semibold text-slate-600 flex items-center justify-between">
                      <span>Cirugía e Implantología</span>
                      <span className="text-[#0284c7]">Atención Adultos</span>
                    </div>
                  </div>

                  <div className="rounded-2xl bg-white border border-slate-200/90 p-5 card-elevated flex flex-col justify-between">
                    <div>
                      <div className="flex items-center justify-between gap-2 mb-3">
                        <div className="h-10 w-10 rounded-xl bg-pink-50 text-pink-600 flex items-center justify-center">
                          <Stethoscope className="h-5 w-5" />
                        </div>
                        <span className="px-2.5 py-1 rounded-full bg-pink-50 border border-pink-200 text-[11px] font-heading font-bold text-pink-700">
                          Ortodoncista · M.P. Mendoza
                        </span>
                      </div>
                      <span className="text-[11px] font-bold uppercase tracking-wider text-pink-600">
                        Especialista en Ortodoncia
                      </span>
                      <h3 className="font-heading text-lg font-bold text-[#0f172a] mt-0.5">
                        Dra. Lorena Telesca
                      </h3>
                      <p className="text-xs text-slate-500 mt-1.5 leading-relaxed">
                        Ortodoncia Clínica, Ortopedia Maxilar y Alineación Dental
                        para niños, adolescentes y adultos.
                      </p>
                    </div>
                    <div className="mt-4 pt-3 border-t border-slate-100 text-[11px] font-semibold text-slate-600 flex items-center justify-between">
                      <span>Ortopedia y Alineación</span>
                      <span className="text-pink-600">Niños y Adultos</span>
                    </div>
                  </div>
                </div>
              </div>

              {/* Columna Derecha: Imagen del Consultorio */}
              <div className="lg:col-span-5">
                <div className="relative rounded-2xl overflow-hidden border border-slate-200 shadow-lg bg-white p-2">
                  <img
                    src="/odon.jpg"
                    alt="Consultorio Odontológico Dr. Diego Miras"
                    className="w-full h-[340px] md:h-[380px] object-cover rounded-xl"
                  />
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* 4. SECCIÓN COBERTURAS Y PREGUNTAS FRECUENTES (2 COLUMNAS EN TABLET/PC) */}
        <section id="coberturas" className="bg-white section-padding">
          <div className="max-w-6xl mx-auto grid grid-cols-1 lg:grid-cols-12 gap-10 items-start">
            {/* Columna Izquierda: Obras Sociales y Medios de Pago */}
            <div className="lg:col-span-5 space-y-6">
              <div>
                <span className="text-xs font-bold uppercase tracking-widest text-[#0284c7]">
                  Coberturas y Facilidades
                </span>
                <h2 className="mt-1 font-heading text-2xl font-bold text-[#0f172a] md:text-3xl">
                  Obras Sociales y Medios de Pago
                </h2>
                <p className="mt-2 text-sm text-slate-500">
                  Recibimos pacientes particulares y trabajamos con las
                  principales coberturas médicas.
                </p>
              </div>

              <div className="rounded-2xl bg-surface-alt border border-slate-200/80 p-6 space-y-5">
                <div>
                  <div className="flex items-center gap-2 font-heading text-sm font-bold text-[#0f172a] mb-3">
                    <ShieldCheck className="h-4 w-4 text-[#0284c7]" />
                    <span>Obras Sociales y Prepagas</span>
                  </div>
                  <div className="flex flex-wrap gap-2">
                    {OBRAS_SOCIALES.map((os) => (
                      <span
                        key={os}
                        className="px-3 py-1 rounded-full bg-white border border-slate-200 text-xs font-medium text-slate-700"
                      >
                        {os}
                      </span>
                    ))}
                  </div>
                </div>

                <div className="pt-4 border-t border-slate-200/80">
                  <div className="flex items-center gap-2 font-heading text-sm font-bold text-[#0f172a] mb-2">
                    <CreditCard className="h-4 w-4 text-[#0284c7]" />
                    <span>Formas de Pago</span>
                  </div>
                  <p className="text-xs text-slate-600 leading-relaxed">
                    Efectivo, transferencia bancaria, tarjetas de débito/crédito
                    y planes de financiación por etapas en tratamientos de
                    Ortodoncia, Implantes y Prótesis.
                  </p>
                </div>
              </div>
            </div>

            {/* Columna Derecha: Preguntas Frecuentes */}
            <div className="lg:col-span-7">
              <div className="mb-6">
                <span className="text-xs font-bold uppercase tracking-widest text-[#0284c7]">
                  Información Útil
                </span>
                <h2 className="mt-1 font-heading text-2xl font-bold text-[#0f172a] md:text-3xl">
                  Preguntas Frecuentes
                </h2>
              </div>

              <div className="space-y-3">
                {PREGUNTAS_FRECUENTES.map((item, idx) => {
                  const open = faqAbierta === idx;
                  return (
                    <div
                      key={idx}
                      className={`rounded-xl border transition-colors ${
                        open
                          ? "border-[#0284c7] bg-surface-ice/50"
                          : "border-slate-200 bg-white"
                      }`}
                    >
                      <button
                        type="button"
                        onClick={() => setFaqAbierta(open ? null : idx)}
                        className="w-full flex items-center justify-between gap-4 px-5 py-4 text-left font-heading text-sm md:text-base font-semibold text-[#0f172a]"
                      >
                        <span>{item.q}</span>
                        <ChevronDown
                          className={`h-4 w-4 text-slate-400 shrink-0 transition-transform ${
                            open ? "rotate-180 text-[#0284c7]" : ""
                          }`}
                        />
                      </button>
                      {open && (
                        <div className="px-5 pb-4 text-sm text-slate-600 leading-relaxed">
                          {item.a}
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>
          </div>
        </section>

        {/* 5. SECCIÓN UNIFICADA DE TURNOS, CONTACTO Y MAPA (2 COLUMNAS AMPLIAS) */}
        <section
          id="ubicacion"
          className="bg-surface-alt border-t border-slate-200/70 section-padding"
        >
          <div className="max-w-6xl mx-auto">
            <div className="text-center max-w-xl mx-auto mb-10">
              <span className="text-xs font-bold uppercase tracking-widest text-[#0284c7]">
                Turnos y Ubicación
              </span>
              <h2 className="mt-1 font-heading text-3xl font-bold text-[#0f172a] md:text-4xl">
                Visitanos o solicitá tu turno
              </h2>
              <p className="mt-2 text-sm text-slate-500">
                Reservá online completando tus datos o comunicate con nuestra
                secretaría.
              </p>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
              {/* Tarjeta de Canales de Turno */}
              <div className="lg:col-span-5 bg-white rounded-2xl border border-slate-200 p-6 md:p-8 flex flex-col justify-between gap-6 shadow-sm">
                <div className="space-y-4">
                  <Link
                    href="/contacto"
                    className="flex items-center gap-4 rounded-xl border border-sky-200 bg-surface-ice/60 p-4 card-elevated"
                  >
                    <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl gradient-primary text-white">
                      <CalendarCheck className="h-5 w-5" />
                    </div>
                    <div>
                      <h3 className="font-heading text-sm font-bold text-[#0f172a]">
                        Solicitar Turno con Secretaría
                      </h3>
                      <p className="text-xs text-slate-600">
                        Completá tus datos y coordinamos tu día y horario
                      </p>
                    </div>
                  </Link>

                  <a
                    href="https://wa.me/5492604365111?text=Hola!%20Quisiera%20solicitar%20un%20turno."
                    target="_blank"
                    rel="noopener noreferrer"
                    className="flex items-center gap-4 rounded-xl border border-slate-200 bg-white p-4 card-elevated"
                  >
                    <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-green-100 text-green-600">
                      <MessageCircle className="h-5 w-5" />
                    </div>
                    <div>
                      <h3 className="font-heading text-sm font-bold text-[#0f172a]">
                        WhatsApp Secretaría
                      </h3>
                      <p className="text-xs text-slate-600">
                        0260-154365111 · Respuesta rápida
                      </p>
                    </div>
                  </a>

                  <a
                    href="tel:+5492604365111"
                    className="flex items-center gap-4 rounded-xl border border-slate-200 bg-white p-4 card-elevated"
                  >
                    <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-slate-100 text-[#0284c7]">
                      <Phone className="h-5 w-5" />
                    </div>
                    <div>
                      <h3 className="font-heading text-sm font-bold text-[#0f172a]">
                        Llamada Telefónica
                      </h3>
                      <p className="text-xs text-slate-600">
                        Cel: 0260-154365111 · Fijo: 0260-4420892
                      </p>
                    </div>
                  </a>
                </div>

                <div className="pt-4 border-t border-slate-100 space-y-3">
                  <div className="rounded-xl bg-surface-alt border border-slate-200/70 p-3 text-xs text-slate-600 space-y-1">
                    <div className="font-heading font-bold text-[#0f172a] mb-1">
                      Horarios de Atención
                    </div>
                    <div className="flex justify-between gap-2">
                      <span>Lunes, Martes y Jueves</span>
                      <span className="font-semibold text-[#0f172a] text-right">
                        09:00–13:00 y 17:00–21:00
                      </span>
                    </div>
                    <div className="flex justify-between gap-2">
                      <span>Miércoles y Viernes</span>
                      <span className="font-semibold text-[#0f172a]">
                        09:00–15:00
                      </span>
                    </div>
                    <div className="flex justify-between gap-2 text-slate-400">
                      <span>Sábados y Domingos</span>
                      <span className="font-semibold">Cerrado</span>
                    </div>
                  </div>

                  <div className="flex items-center justify-between gap-3">
                    <div className="text-xs text-slate-500">
                      <strong className="text-[#0f172a] block">
                        Cardonato 969, San Rafael
                      </strong>
                      Mendoza, Argentina
                    </div>
                    <a
                      href="https://www.google.com/maps/dir/?api=1&destination=Cardonato+969,+San+Rafael,+Mendoza"
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 hover:bg-surface-ice px-3.5 py-2 text-xs font-heading font-semibold text-[#0284c7] transition-colors shrink-0"
                    >
                      <Navigation className="h-3.5 w-3.5" />
                      <span>Cómo llegar</span>
                    </a>
                  </div>
                </div>
              </div>

              {/* Mapa de Google Maps */}
              <div className="lg:col-span-7 rounded-2xl overflow-hidden border border-slate-200 bg-slate-100 min-h-[340px] shadow-sm">
                <iframe
                  title="Ubicación Clínica Dr. Diego Martin Miras"
                  src="https://maps.google.com/maps?q=Cardonato%20969,%20San%20Rafael,%20Mendoza,%20Argentina&t=&z=16&ie=UTF8&iwloc=&output=embed"
                  width="100%"
                  height="100%"
                  style={{ border: 0, minHeight: "340px", display: "block" }}
                  loading="lazy"
                  referrerPolicy="no-referrer-when-downgrade"
                />
              </div>
            </div>
          </div>
        </section>
      </main>

      {/* BOTÓN FLOTANTE DE WHATSAPP */}
      <a
        href="https://wa.me/5492604365111?text=Hola!%20Quisiera%20solicitar%20un%20turno."
        target="_blank"
        rel="noopener noreferrer"
        className="whatsapp-float"
      >
        <MessageCircle className="h-5 w-5" />
        <span>Solicitar Turno</span>
      </a>

      {/* FOOTER PROPIO EN AZUL MARINO CLÍNICO CON DERECHOS CENTRADOS ABAJO AL MEDIO */}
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
