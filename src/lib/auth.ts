import { cookies } from "next/headers";
import crypto from "crypto";
import { StaffRole, StaffUser } from "@/types/database";
import {
  getSupabaseAdminClient,
  isSupabaseAdminConfigured,
} from "./supabase";
import {
  createSessionToken,
  SESSION_COOKIE_NAME,
  SESSION_MAX_AGE_SECONDS,
  verifySessionToken,
} from "./session-token";

interface StaffAccountConfig extends StaffUser {
  passwordEnvKey:
    | "STAFF_DIEGO_PASSWORD"
    | "STAFF_EVELYN_PASSWORD"
    | "STAFF_LORENA_PASSWORD";
}

interface StaffUserRow {
  username: string;
  password_hash: string;
  nombre: string;
  rol: StaffRole;
  especialidad: string | null;
  avatar_color: string | null;
  activo: boolean;
}

// Respaldo por variables de entorno solo cuando el servidor no tiene SUPABASE_SERVICE_ROLE_KEY.
// En producción la fuente de verdad es la tabla `public.staff_users` en Supabase (con hashes scrypt).
export const STAFF_ACCOUNTS: StaffAccountConfig[] = [
  {
    username: "diego",
    passwordEnvKey: "STAFF_DIEGO_PASSWORD",
    nombre: "Dr. Diego Miras",
    rol: "doctor",
    especialidad: "Odontología General e Implantes",
    avatarColor: "bg-sky-600",
  },
  {
    username: "evelyn",
    passwordEnvKey: "STAFF_EVELYN_PASSWORD",
    nombre: "Secretaría (Evelyn)",
    rol: "secretaria",
    especialidad: "Recepción y Gestión de Turnos",
    avatarColor: "bg-emerald-600",
  },
  {
    username: "lorena",
    passwordEnvKey: "STAFF_LORENA_PASSWORD",
    nombre: "Dra. Lorena Telesca",
    rol: "doctor",
    especialidad: "Ortodoncia",
    avatarColor: "bg-pink-600",
  },
];

const VALID_ROLES = new Set<StaffRole>(["admin", "secretaria", "doctor"]);

function getConfiguredCredential(
  envKey: StaffAccountConfig["passwordEnvKey"]
): string | null {
  const raw = process.env[envKey]?.trim();
  return raw && raw.length > 0 ? raw : null;
}

/** Genera un hash criptográfico scrypt con sal aleatoria de 128 bits (`scrypt:<saltHex>:<keyHex>`). */
export function hashStaffPassword(plainPassword: string): string {
  const salt = crypto.randomBytes(16).toString("hex");
  const keyHex = crypto.scryptSync(plainPassword, salt, 64).toString("hex");
  return `scrypt:${salt}:${keyHex}`;
}

/** Indica si el servidor tiene autenticación configurada (Supabase staff_users o variables STAFF_*_PASSWORD). */
export function hasConfiguredStaffCredentials(): boolean {
  if (isSupabaseAdminConfigured()) {
    return true;
  }
  return STAFF_ACCOUNTS.some((acc) =>
    Boolean(getConfiguredCredential(acc.passwordEnvKey))
  );
}

function verifyPasswordAgainstSecret(
  candidatePassword: string,
  configuredSecret: string
): boolean {
  if (configuredSecret.startsWith("scrypt:")) {
    const parts = configuredSecret.split(":");
    if (parts.length !== 3) return false;
    const [, salt, keyHex] = parts;
    if (!salt || !keyHex || !/^[0-9a-f]+$/i.test(keyHex)) return false;
    const derivedKey = crypto.scryptSync(candidatePassword, salt, 64);
    const storedKeyBuf = Buffer.from(keyHex, "hex");
    if (derivedKey.length !== storedKeyBuf.length) return false;
    return crypto.timingSafeEqual(derivedKey, storedKeyBuf);
  }

  const candidateDigest = crypto
    .createHash("sha256")
    .update(candidatePassword)
    .digest();
  const expectedDigest = crypto
    .createHash("sha256")
    .update(configuredSecret)
    .digest();
  return crypto.timingSafeEqual(candidateDigest, expectedDigest);
}

async function authenticateViaSupabase(
  normalizedUsername: string,
  password: string
): Promise<StaffUser | null> {
  const supabaseAdmin = getSupabaseAdminClient();
  if (!supabaseAdmin) return null;

  const { data, error } = await supabaseAdmin
    .from("staff_users")
    .select(
      "username, password_hash, nombre, rol, especialidad, avatar_color, activo"
    )
    .eq("username", normalizedUsername)
    .maybeSingle();

  if (error) {
    console.error("[auth] Error consultando staff_users en Supabase:", error.message);
    return null;
  }

  const row = data as StaffUserRow | null;
  if (!row || !row.activo || !row.password_hash) return null;
  if (!VALID_ROLES.has(row.rol)) return null;

  // En base de datos exigimos estrictamente hashes scrypt (nunca contraseñas en texto plano)
  if (!row.password_hash.startsWith("scrypt:")) {
    console.error("[auth] Formato de password_hash inválido para usuario:", row.username);
    return null;
  }

  const isValid = verifyPasswordAgainstSecret(password, row.password_hash);
  if (!isValid) return null;

  return {
    username: row.username,
    nombre: row.nombre,
    rol: row.rol,
    especialidad: row.especialidad || undefined,
    avatarColor: row.avatar_color || "bg-sky-600",
  };
}

/** Valida usuario y contraseña contra `staff_users` en Supabase (primario) o variables de entorno (respaldo local). */
export async function authenticateStaffCredentials(
  username: string,
  password: string
): Promise<StaffUser | null> {
  const normalized = username.trim().toLowerCase();
  if (!normalized || !password) return null;

  if (isSupabaseAdminConfigured()) {
    return authenticateViaSupabase(normalized, password);
  }

  const found = STAFF_ACCOUNTS.find(
    (acc) => acc.username.toLowerCase() === normalized
  );
  if (!found) return null;

  const configuredSecret = getConfiguredCredential(found.passwordEnvKey);
  if (!configuredSecret) return null;

  const isValid = verifyPasswordAgainstSecret(password, configuredSecret);
  if (!isValid) return null;

  const { passwordEnvKey: _, ...user } = found;
  return user;
}

export async function getCurrentStaffSession(): Promise<StaffUser | null> {
  const cookieStore = await cookies();
  const cookie = cookieStore.get(SESSION_COOKIE_NAME);
  if (!cookie?.value) return null;
  return verifySessionToken(cookie.value);
}

export {
  createSessionToken,
  SESSION_COOKIE_NAME,
  SESSION_MAX_AGE_SECONDS,
};
