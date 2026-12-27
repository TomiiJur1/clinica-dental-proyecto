-- ============================================================================
-- CLÍNICA DENTAL DR. DIEGO MARTIN MIRAS - ESQUEMA SUPABASE (PostgreSQL)
-- Ejecutá este script en el SQL Editor de tu proyecto en Supabase
-- ============================================================================

-- Habilitar extensión UUID si no está activa
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";

-- 1. TABLA DE PACIENTES
CREATE TABLE IF NOT EXISTS public.pacientes (
    id BIGSERIAL PRIMARY KEY,
    dni VARCHAR(20) NOT NULL UNIQUE,
    nombre VARCHAR(120) NOT NULL,
    telefono VARCHAR(40),
    email VARCHAR(120),
    obra_social VARCHAR(80) DEFAULT 'Particular',
    alergias TEXT DEFAULT '',
    notas_medicas TEXT DEFAULT '',
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_pacientes_dni ON public.pacientes(dni);
CREATE INDEX IF NOT EXISTS idx_pacientes_nombre ON public.pacientes(nombre);

-- 2. TABLA DE TURNOS (AGENDA Y EVOLUCIONES DE CONSULTA)
CREATE TABLE IF NOT EXISTS public.turnos (
    id BIGSERIAL PRIMARY KEY,
    dni_paciente VARCHAR(20) NOT NULL REFERENCES public.pacientes(dni) ON UPDATE CASCADE ON DELETE CASCADE,
    nombre_paciente VARCHAR(120) NOT NULL,
    fecha DATE NOT NULL,
    hora TIME NOT NULL,
    especialista VARCHAR(80) NOT NULL DEFAULT 'Dr. Diego Miras',
    motivo VARCHAR(120) DEFAULT 'Consulta general',
    estado VARCHAR(20) NOT NULL DEFAULT 'pendiente' CHECK (estado IN ('pendiente', 'atendido', 'cancelado', 'ausente')),
    asistio BOOLEAN NOT NULL DEFAULT FALSE,
    observaciones TEXT,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_turnos_fecha_hora ON public.turnos(fecha, hora);
CREATE INDEX IF NOT EXISTS idx_turnos_dni ON public.turnos(dni_paciente);
CREATE INDEX IF NOT EXISTS idx_turnos_especialista ON public.turnos(especialista);

-- 3. TABLA DE ODONTOGRAMA (FDI 32 PIEZAS POR PACIENTE)
-- Estados:
-- 0: Sano
-- 1: Caries / Pendiente (Rojo)
-- 2: Realizado / Obturación (Verde)
-- 3: Corona / Prótesis (Azul)
-- 4: Extracción / Ausente (Gris)
-- 5: Endodoncia / Conducto (Ámbar)
CREATE TABLE IF NOT EXISTS public.odontograma (
    id BIGSERIAL PRIMARY KEY,
    dni_paciente VARCHAR(20) NOT NULL REFERENCES public.pacientes(dni) ON UPDATE CASCADE ON DELETE CASCADE,
    numero_diente INTEGER NOT NULL CHECK (numero_diente BETWEEN 11 AND 48),
    estado INTEGER NOT NULL DEFAULT 0 CHECK (estado BETWEEN 0 AND 5),
    nota VARCHAR(255) DEFAULT '',
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    UNIQUE (dni_paciente, numero_diente)
);

CREATE INDEX IF NOT EXISTS idx_odontograma_dni ON public.odontograma(dni_paciente);

-- 4. TABLA DE HISTORIAL MÉDICO / EVOLUCIONES CLÍNICAS
CREATE TABLE IF NOT EXISTS public.historial_medico (
    id BIGSERIAL PRIMARY KEY,
    dni_paciente VARCHAR(20) NOT NULL REFERENCES public.pacientes(dni) ON UPDATE CASCADE ON DELETE CASCADE,
    fecha_tratamiento DATE NOT NULL DEFAULT CURRENT_DATE,
    especialista VARCHAR(80) NOT NULL DEFAULT 'Dr. Diego Miras',
    tratamiento VARCHAR(150) NOT NULL,
    diente INTEGER,
    observaciones TEXT,
    costo NUMERIC(12, 2),
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_historial_dni ON public.historial_medico(dni_paciente);

-- 5. TABLA DE PERSONAL AUTORIZADO (CREDENCIALES CIFRADAS CON SCRYPT)
-- Acceso bloqueado a roles públicos (`anon` y `authenticated`): solo el backend con `service_role` puede leerla.
CREATE TABLE IF NOT EXISTS public.staff_users (
    id BIGSERIAL PRIMARY KEY,
    username VARCHAR(50) NOT NULL UNIQUE CHECK (username = lower(trim(username)) AND char_length(username) BETWEEN 2 AND 50),
    password_hash TEXT NOT NULL CHECK (password_hash LIKE 'scrypt:%:%'),
    nombre VARCHAR(120) NOT NULL,
    rol VARCHAR(20) NOT NULL CHECK (rol IN ('admin', 'secretaria', 'doctor')),
    especialidad VARCHAR(120) DEFAULT '',
    avatar_color VARCHAR(40) NOT NULL DEFAULT 'bg-sky-600',
    activo BOOLEAN NOT NULL DEFAULT TRUE,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- ============================================================================
-- FUNCIÓN Y TRIGGERS PARA UPDATED_AT AUTOMÁTICO
-- ============================================================================
CREATE OR REPLACE FUNCTION public.set_updated_at()
RETURNS TRIGGER
LANGUAGE plpgsql
SET search_path = public
AS $$
BEGIN
    NEW.updated_at = NOW();
    RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_pacientes_updated_at ON public.pacientes;
CREATE TRIGGER trg_pacientes_updated_at
BEFORE UPDATE ON public.pacientes
FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

DROP TRIGGER IF EXISTS trg_turnos_updated_at ON public.turnos;
CREATE TRIGGER trg_turnos_updated_at
BEFORE UPDATE ON public.turnos
FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

DROP TRIGGER IF EXISTS trg_odontograma_updated_at ON public.odontograma;
CREATE TRIGGER trg_odontograma_updated_at
BEFORE UPDATE ON public.odontograma
FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

DROP TRIGGER IF EXISTS trg_staff_users_updated_at ON public.staff_users;
CREATE TRIGGER trg_staff_users_updated_at
BEFORE UPDATE ON public.staff_users
FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- ============================================================================
-- ROW LEVEL SECURITY (RLS) PARA SUPABASE API
-- ============================================================================
ALTER TABLE public.pacientes ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.turnos ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.odontograma ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.historial_medico ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.staff_users ENABLE ROW LEVEL SECURITY;

-- Bloqueo estricto de `staff_users` para roles públicos (solo accesible vía `service_role` desde Next.js)
REVOKE ALL ON TABLE public.staff_users FROM anon, authenticated;

-- Para insertar o actualizar usuarios de staff, generá un hash scrypt en Node.js:
-- node -e "const c=require('crypto'),s=c.randomBytes(16).toString('hex');console.log('scrypt:'+s+':'+c.scryptSync('TU_CLAVE_SEGURA',s,64).toString('hex'))"
-- Luego ejecutá el INSERT/UPDATE en Supabase SQL Editor (nunca guardes hashes reales en Git).

-- Producción recomendada: usar SUPABASE_SERVICE_ROLE_KEY en el servidor Node.js
-- (bypass de RLS únicamente desde el backend) y NO crear políticas abiertas para `anon`.
-- Si en entorno de pruebas local utilizás únicamente SUPABASE_ANON_KEY, habilitá
-- políticas acordes a tu entorno en Supabase Dashboard.
DROP POLICY IF EXISTS "Acceso total clinica pacientes" ON public.pacientes;
DROP POLICY IF EXISTS "Acceso total clinica turnos" ON public.turnos;
DROP POLICY IF EXISTS "Acceso total clinica odontograma" ON public.odontograma;
DROP POLICY IF EXISTS "Acceso total clinica historial" ON public.historial_medico;

-- ============================================================================
-- DATOS DE DEMOSTRACIÓN FICTICIOS (OPCIONAL)
-- ============================================================================
INSERT INTO public.pacientes (dni, nombre, email, telefono, obra_social, alergias, notas_medicas)
VALUES
    ('30111222', 'Juan Pérez', 'juan.perez@ejemplo.com', '2604001122', 'OSDE 210', 'Ninguna', 'Paciente de demostración en tratamiento de ortodoncia.'),
    ('28333444', 'María González', 'maria.gonzalez@ejemplo.com', '2604003344', 'OSEP', 'Penicilina (leve)', 'Control periódico semestral y limpieza.'),
    ('35555666', 'Lucas Gómez', 'lucas.gomez@ejemplo.com', '2604005566', 'Swiss Medical', 'Ninguna', 'Rehabilitación y control general.')
ON CONFLICT (dni) DO NOTHING;

INSERT INTO public.turnos (id, nombre_paciente, fecha, hora, dni_paciente, especialista, motivo, estado, asistio, observaciones)
VALUES
    (1, 'Lucas Gómez', '2026-02-03', '19:00:00', '35555666', 'Dr. Diego Miras', 'Control general', 'atendido', true, 'Consulta y control clínico completado sin complicaciones.'),
    (2, 'Juan Pérez', '2026-11-17', '18:30:00', '30111222', 'Dra. Lorena Telesca', 'Control de Ortodoncia', 'pendiente', false, NULL),
    (3, 'María González', '2026-11-17', '10:30:00', '28333444', 'Dr. Diego Miras', 'Control post-operatorio', 'pendiente', false, NULL)
ON CONFLICT (id) DO NOTHING;

SELECT setval(pg_get_serial_sequence('public.turnos', 'id'), COALESCE((SELECT MAX(id) FROM public.turnos), 1), true);

INSERT INTO public.historial_medico (id, dni_paciente, fecha_tratamiento, especialista, tratamiento, diente, observaciones)
VALUES
    (1, '30111222', '2026-01-10', 'Dra. Lorena Telesca', 'Ortodoncia', NULL, 'Control mensual de alineación y ajuste de arco.')
ON CONFLICT (id) DO NOTHING;

SELECT setval(pg_get_serial_sequence('public.historial_medico', 'id'), COALESCE((SELECT MAX(id) FROM public.historial_medico), 1), true);

INSERT INTO public.odontograma (dni_paciente, numero_diente, estado, nota)
VALUES
    ('30111222', 18, 4, 'Extracción realizada (tercer molar)'),
    ('30111222', 16, 2, 'Obturación estética con resina'),
    ('30111222', 36, 1, 'Caries incipiente - programar turno')
ON CONFLICT (dni_paciente, numero_diente) DO NOTHING;

