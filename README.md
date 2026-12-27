# Clínica Dental Dr. Diego Martin Miras — Sistema de Gestión Odontológica

Plataforma web pública y sistema clínico interno para la **Clínica Dental Dr. Diego Martin Miras** (Cardonato 969, San Rafael, Mendoza), desarrollado con **Next.js 15 (App Router)**, **React 19**, **TypeScript**, **Tailwind CSS** y **Supabase (PostgreSQL)**.

---

## Stack Tecnológico

- **Framework & Backend:** Next.js 15 (`App Router` + Route Handlers + Edge Middleware) sobre Node.js y TypeScript.
- **Interfaz:** React 19, Tailwind CSS v3 y `lucide-react` (iconografía vectorial SVG).
- **Base de Datos:** Supabase (`@supabase/supabase-js` / PostgreSQL) utilizado exclusivamente desde el servidor (`src/lib/supabase.ts`), con respaldo automático local (`data/local-db.json`) para desarrollo sin configuración previa.
- **Tiempo Real:** Server-Sent Events (`/api/realtime`) filtrado por profesional + `BroadcastChannel` para sincronizar turnos, avisos de sala de espera y cambios de agenda al instante.

---

## Funcionalidades Principales

### 1. Sitio Web Público (`/`) y Solicitud de Turnos (`/contacto`)
- Encabezado fijo con diseño clínico limpio, presentación de especialidades (**Ortodoncia**, **Implantes**, **Estética Dental**, **Prótesis y Rehabilitación**), equipo profesional con credenciales (**Dr. Diego Martin Miras** y **Dra. Lorena Telesca**), obras sociales, preguntas frecuentes, mapa de Google Maps y botón flotante de WhatsApp.
- **SEO Local y OpenGraph (`src/app/layout.tsx`):** etiquetas `OpenGraph` / `Twitter` con `metadataBase` para vistas previas al compartir por WhatsApp y datos estructurados JSON-LD (`Schema.org Dentist`) con dirección, teléfono y horarios oficiales.
- **Solicitud de turnos sin exposición de datos (`/contacto`):** los pacientes completan su consulta, cobertura y preferencia horaria para coordinar directamente con Secretaría por WhatsApp (`0260-154365111`) o teléfono (`0260-4420892`), sin consultas públicas al padrón de pacientes.

### 2. Horarios de Atención y Validación Centralizada (`src/lib/horarios.ts`)
- **Lunes, Martes y Jueves:** `09:00 - 13:00` y `17:00 - 21:00`
- **Miércoles y Viernes:** `09:00 - 15:00`
- **Sábados y Domingos:** Cerrado
- Validación unificada en cliente y servidor (`POST /api/turnos` y `PATCH /api/turnos/[id]`): impide agendar o reprogramar en días cerrados, fuera de franja horaria o en horarios ya ocupados para el mismo profesional (`409 Conflict`).

### 3. Paneles Diferenciados por Rol (`/admin` y `/panel`)
- **Acceso (`/admin`):** formulario de inicio de sesión del personal (`/login` redirige automáticamente a `/admin`).
- **Panel de Secretaría (`evelyn`):**
  - Gestión de la agenda completa de todos los profesionales.
  - Alta de turnos (`/reservar`) con autocompletado por DNI, selector rápido de franjas válidas por día y detección en vivo de horarios ocupados.
  - Reprogramación y cancelación de turnos, recordatorios directos por WhatsApp y administración del padrón administrativo de pacientes.
  - **Filtros rápidos `Hoy` y `Mañana`** para agilizar el envío diario de recordatorios.
  - **Aviso en vivo `En Sala`:** marca la llegada de un paciente a recepción y notifica al instante en el panel del odontólogo correspondiente.
  - Acceso al calendario visual general (`/ver-calendario`). Secretaría no tiene acceso a historias clínicas, odontogramas ni antecedentes médicos.
- **Panel Médico (`diego` y `lorena`):**
  - Cada profesional visualiza **únicamente sus propios turnos y pacientes** (filtrado obligatorio en el servidor).
  - **Banner en vivo de Sala de Espera** con acceso directo a la atención cuando Secretaría marca la llegada de un paciente.
  - Filtros rápidos (`Pendientes de Atender`, `Pacientes Atendidos`, `Todos Mis Turnos`, `Hoy` y `Mañana`).
  - Registro y edición de evoluciones médicas (`/atender-turno` y `/editar-historial`) y calendario personal (`/ver-calendario`).

### 4. Ficha Clínica, Alerta Médica y Odontograma Anatómico (`/buscador-pacientes`)
- **Alerta Médica y Antecedentes:** panel superior editable (exclusivo para doctores) que destaca en rojo las alergias medicamentosas/anestésicas críticas junto a los antecedentes clínicos del paciente.
- **Odontograma Anatómico Interactivo (32 piezas FDI):**
  - Basado en lámina anatómica clínica de alta definición (`public/odontograma-lineas.png` + contornos vectoriales exactos en `src/lib/odontograma-paths.ts`) con vista vestibular, oclusal y palatina/lingual para cada pieza.
  - **6 estados clínicos:**
    - `0` **Sano** (Blanco)
    - `1` **Pendiente / Caries** (Rojo)
    - `2` **Realizado / Obturación** (Verde)
    - `3` **Corona / Implante** (Azul)
    - `4` **Ausente / Extracción** (Gris con cruz roja `X`)
    - `5` **Endodoncia / Conducto** (Ámbar)
  - Modo **Alternar al clic** o pincel directo por estado, con actualización visual optimista inmediata.
  - **Notas por pieza dental** y resumen interactivo de piezas con hallazgos o notas.
- **Impresión / Exportación a PDF en A4:** genera una hoja clínica membretada (ocultando menús y controles mediante `@media print`) con datos del paciente, alergias, odontograma completo, historial de tratamientos y espacio para firma y sello del profesional.

---

## Arquitectura de Seguridad

- **Cero secretos en el repositorio:** no existen contraseñas por defecto, tokens ni claves `SESSION_SECRET` en el código fuente. Todas las credenciales y secretos se cargan exclusivamente desde variables de entorno privadas del servidor (`.env.local` en local o Environment Variables en Vercel).
- **Protección en Edge Middleware (`src/middleware.ts`):**
  - Bloquea antes de servir el HTML/JS cualquier solicitud sin sesión válida hacia páginas privadas (`/panel`, `/reservar`, `/ver-calendario`, `/buscador-pacientes`, `/atender-turno`, `/editar-historial`) y rutas privadas de API (`/api/turnos`, `/api/pacientes`, `/api/odontograma`, `/api/historial`, `/api/dashboard`, `/api/realtime`), aplicando control de acceso por rol.
  - Verificación de encabezado `Origin` contra `Host` en solicitudes de escritura (`POST`, `PATCH`, `PUT`, `DELETE`) para protección contra CSRF.
  - Cabecera `Cache-Control: no-store, no-cache, must-revalidate, private` en todas las respuestas privadas para evitar almacenamiento de datos clínicos en cachés intermedias.
- **Control de acceso en servidor y prevención de IDOR (`src/app/api/*`):**
  - Todas las rutas privadas validan `getCurrentStaffSession()` y aplican rate limiting por IP/usuario.
  - Solo **Secretaría** puede crear, reprogramar o cancelar turnos.
  - Solo **Doctores** pueden consultar o modificar `/api/odontograma`, `/api/historial`, `/api/pacientes/[dni]` y los campos `alergias` / `notas_medicas`.
  - Cada doctor solo puede consultar, editar, eliminar evoluciones o recibir eventos SSE de sus propios pacientes.
- **Autenticación y sesiones (`src/lib/auth.ts`, `src/lib/session-token.ts`, `src/app/api/auth/route.ts`):**
  - Modo *fail-closed*: el servidor rechaza inicios de sesión si falta `SESSION_SECRET` (mínimo 32 caracteres) o una fuente de credenciales válida.
  - **Credenciales cifradas en Supabase (`public.staff_users`):** contraseñas almacenadas exclusivamente con hashes `scrypt:<saltHex>:<keyHex>` (sal única de 128 bits por usuario) y verificación en tiempo constante (`timingSafeEqual`). La tabla tiene **RLS habilitado y permisos revocados a `anon` y `authenticated`**, accesible únicamente desde el backend con `SUPABASE_SERVICE_ROLE_KEY`.
  - Respaldo opcional por variables de entorno (`STAFF_*_PASSWORD`) solo para desarrollo local sin `service_role`.
  - Cookies `HttpOnly` y `SameSite=lax` firmadas con HMAC-SHA256 (Web Crypto API compatible con Edge y Node.js), con flag `Secure` automático bajo HTTPS.
  - Rate limiting por IP en `/api/auth` que contabiliza únicamente intentos fallidos (bloquea tras 10 errores en 5 minutos).
- **Cabeceras de seguridad HTTP (`next.config.mjs`):** `Content-Security-Policy`, `Strict-Transport-Security` (HSTS), `X-Frame-Options`, `X-Content-Type-Options`, `Referrer-Policy`, `Permissions-Policy`, `X-DNS-Prefetch-Control`, `X-Permitted-Cross-Domain-Policies` y desactivación de `X-Powered-By`.

---

## Usuarios del Sistema

Las contraseñas **no están guardadas en el repositorio**; viven cifradas con `scrypt` en la tabla `public.staff_users` de Supabase:

| Profesional / Área | Usuario | Rol |
| :--- | :--- | :--- |
| **Dr. Diego Martin Miras** | `diego` | `doctor` |
| **Secretaría (Evelyn)** | `evelyn` | `secretaria` |
| **Dra. Lorena Telesca** | `lorena` | `doctor` |

Para generar un nuevo hash `scrypt` y cambiar la contraseña de un usuario en **Supabase → SQL Editor**:
```bash
node -e "const c=require('crypto'),s=c.randomBytes(16).toString('hex');console.log('scrypt:'+s+':'+c.scryptSync('NUEVA_CLAVE_SEGURA',s,64).toString('hex'))"
```
```sql
UPDATE public.staff_users
SET password_hash = 'scrypt:...'
WHERE username = 'diego';
```

---

## Cómo Ejecutar el Proyecto

### 1. Configurar variables de entorno privadas
Copiá [`.env.example`](./.env.example) como `.env.local` (ignorado por `.gitignore`) y completá tus credenciales:
```env
SUPABASE_URL=https://tu-proyecto.supabase.co
SUPABASE_SERVICE_ROLE_KEY=tu-service-role-key-de-supabase
SESSION_SECRET=clave-hexadecimal-aleatoria-de-64-caracteres
NEXT_PUBLIC_SITE_URL=https://tu-dominio.vercel.app
```

Para generar un `SESSION_SECRET` criptográficamente seguro:
```bash
node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"
```

### 2. Inicializar la base de datos en Supabase
Creá un proyecto en [Supabase](https://supabase.com) y ejecutá [`supabase/schema.sql`](./supabase/schema.sql) en el **SQL Editor** para crear las tablas (`pacientes`, `turnos`, `odontograma`, `historial_medico`, `staff_users`), índices, triggers y Row Level Security (RLS).

### 3. Instalar dependencias y levantar la aplicación
```bash
npm install
npm run dev
```
Abrí `http://localhost:3000` en tu navegador (acceso interno en `http://localhost:3000/admin`).

### 4. Verificación y build de producción
```bash
npm run typecheck
npm run build
npm start
```

### 5. Despliegue en Vercel
Cargá `SUPABASE_URL`, `SUPABASE_SERVICE_ROLE_KEY`, `SESSION_SECRET` y `NEXT_PUBLIC_SITE_URL` en **Vercel → Project Settings → Environment Variables** antes de desplegar. Ya no necesitás cargar contraseñas de usuarios en Vercel porque se validan directamente contra los hashes `scrypt` en `public.staff_users`.
