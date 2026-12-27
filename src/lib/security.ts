import { NextRequest } from "next/server";

interface RateLimitEntry {
  timestamps: number[];
}

const rateLimitStore = new Map<string, RateLimitEntry>();

export function getClientIp(req: NextRequest): string {
  const forwarded = req.headers.get("x-forwarded-for");
  if (forwarded) {
    return forwarded.split(",")[0].trim();
  }
  const realIp = req.headers.get("x-real-ip");
  if (realIp) {
    return realIp.trim();
  }
  return "127.0.0.1";
}

function getActiveTimestamps(key: string, windowMs: number): number[] {
  const now = Date.now();
  const windowStart = now - windowMs;
  const entry = rateLimitStore.get(key);
  if (!entry) return [];
  const active = entry.timestamps.filter((ts) => ts > windowStart);
  if (active.length === 0) {
    rateLimitStore.delete(key);
  } else {
    entry.timestamps = active;
    rateLimitStore.set(key, entry);
  }
  return active;
}

/** Verifica si una clave alcanzó el límite sin registrar un nuevo intento. */
export function isRateLimited(
  key: string,
  maxRequests: number,
  windowMs: number
): { allowed: boolean; retryAfterSeconds: number } {
  const now = Date.now();
  const active = getActiveTimestamps(key, windowMs);
  if (active.length >= maxRequests) {
    const oldest = active[0] || now;
    const retryAfterSeconds = Math.max(
      1,
      Math.ceil((oldest + windowMs - now) / 1000)
    );
    return { allowed: false, retryAfterSeconds };
  }
  return { allowed: true, retryAfterSeconds: 0 };
}

/** Registra un intento y evalúa el límite de tasa para la clave indicada. */
export function checkRateLimit(
  key: string,
  maxRequests: number,
  windowMs: number
): { allowed: boolean; retryAfterSeconds: number } {
  const status = isRateLimited(key, maxRequests, windowMs);
  if (!status.allowed) {
    return status;
  }
  const active = getActiveTimestamps(key, windowMs);
  active.push(Date.now());
  rateLimitStore.set(key, { timestamps: active });
  return { allowed: true, retryAfterSeconds: 0 };
}

/** Limpia los intentos fallidos acumulados tras una autenticación exitosa. */
export function clearRateLimit(key: string): void {
  rateLimitStore.delete(key);
}

/**
 * Neutraliza caracteres especiales de sintaxis PostgREST (CWE-943)
 * antes de interpolar en filtros .or() o .ilike()
 */
export function sanitizePostgrestFilter(input: string): string {
  return input
    .replace(/[,().%\\*;:'"`]/g, " ")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, 80);
}

export function validateDni(dni: unknown): string | null {
  if (typeof dni !== "string" && typeof dni !== "number") return null;
  const cleaned = String(dni).replace(/\D/g, "").trim();
  if (cleaned.length < 6 || cleaned.length > 12) return null;
  return cleaned;
}

export function sanitizeString(
  value: unknown,
  maxLength = 250
): string | null {
  if (value === null || value === undefined) return null;
  const str = String(value).trim();
  if (!str) return null;
  return str.slice(0, maxLength);
}

const VALID_FDI_TEETH = new Set([
  18, 17, 16, 15, 14, 13, 12, 11,
  21, 22, 23, 24, 25, 26, 27, 28,
  48, 47, 46, 45, 44, 43, 42, 41,
  31, 32, 33, 34, 35, 36, 37, 38,
]);

export function isValidFdiTooth(n: number): boolean {
  return Number.isInteger(n) && VALID_FDI_TEETH.has(n);
}
