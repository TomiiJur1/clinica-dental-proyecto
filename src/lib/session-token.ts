import { StaffUser } from "@/types/database";

export const SESSION_COOKIE_NAME = "clinica_miras_staff_session";
export const SESSION_MAX_AGE_SECONDS = 60 * 60 * 24 * 7; // 7 días

export interface SignedSessionPayload {
  user: StaffUser;
  iat: number;
  exp: number;
}

const textEncoder = new TextEncoder();
const textDecoder = new TextDecoder();

function getSigningSecret(): string {
  const envSecret = process.env.SESSION_SECRET?.trim();
  if (envSecret && envSecret.length >= 32) {
    return envSecret;
  }
  throw new Error(
    "Configuración de seguridad faltante: SESSION_SECRET debe tener al menos 32 caracteres."
  );
}

function toBase64Url(bytes: Uint8Array): string {
  let binary = "";
  for (let i = 0; i < bytes.length; i++) {
    binary += String.fromCharCode(bytes[i]);
  }
  return btoa(binary)
    .replace(/\+/g, "-")
    .replace(/\//g, "_")
    .replace(/=+$/, "");
}

function fromBase64Url(str: string): Uint8Array {
  const base64 = str.replace(/-/g, "+").replace(/_/g, "/");
  const padded = base64 + "=".repeat((4 - (base64.length % 4)) % 4);
  const binary = atob(padded);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  return bytes;
}

function toHex(bytes: Uint8Array): string {
  return Array.from(bytes)
    .map((b) => b.toString(16).padStart(2, "0"))
    .join("");
}

function fromHex(hex: string): Uint8Array | null {
  if (!/^[0-9a-f]+$/i.test(hex) || hex.length % 2 !== 0) {
    return null;
  }
  const bytes = new Uint8Array(hex.length / 2);
  for (let i = 0; i < bytes.length; i++) {
    bytes[i] = parseInt(hex.slice(i * 2, i * 2 + 2), 16);
  }
  return bytes;
}

function timingSafeEqualBytes(a: Uint8Array, b: Uint8Array): boolean {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) {
    diff |= a[i] ^ b[i];
  }
  return diff === 0;
}

async function importHmacKey(secret: string): Promise<CryptoKey> {
  return globalThis.crypto.subtle.importKey(
    "raw",
    textEncoder.encode(secret),
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign"]
  );
}

async function computeHmacHex(payloadStr: string): Promise<string> {
  const key = await importHmacKey(getSigningSecret());
  const sig = await globalThis.crypto.subtle.sign(
    "HMAC",
    key,
    textEncoder.encode(payloadStr)
  );
  return toHex(new Uint8Array(sig));
}

export async function createSessionToken(user: StaffUser): Promise<string> {
  const now = Date.now();
  const payload: SignedSessionPayload = {
    user,
    iat: now,
    exp: now + SESSION_MAX_AGE_SECONDS * 1000,
  };
  const payloadStr = JSON.stringify(payload);
  const encoded = toBase64Url(textEncoder.encode(payloadStr));
  const signatureHex = await computeHmacHex(payloadStr);
  return `${encoded}.${signatureHex}`;
}

export async function verifySessionToken(
  token: string
): Promise<StaffUser | null> {
  try {
    const parts = token.split(".");
    if (parts.length !== 2) return null;
    const [encoded, signatureHex] = parts;
    if (!encoded || !signatureHex) return null;

    const payloadBytes = fromBase64Url(encoded);
    const payloadStr = textDecoder.decode(payloadBytes);
    const expectedHex = await computeHmacHex(payloadStr);

    const sigBytes = fromHex(signatureHex);
    const expectedBytes = fromHex(expectedHex);
    if (!sigBytes || !expectedBytes) return null;
    if (!timingSafeEqualBytes(sigBytes, expectedBytes)) return null;

    const parsed = JSON.parse(payloadStr) as SignedSessionPayload;
    if (
      !parsed ||
      typeof parsed.exp !== "number" ||
      Date.now() > parsed.exp ||
      !parsed.user ||
      !parsed.user.username ||
      !parsed.user.rol
    ) {
      return null;
    }

    return parsed.user;
  } catch {
    return null;
  }
}

export function doctorOwnsEspecialista(
  user: StaffUser,
  especialista: string
): boolean {
  const esp = (especialista || "").toLowerCase();
  if (user.nombre.toLowerCase().includes("lorena")) {
    return esp.includes("lorena");
  }
  return esp.includes("diego");
}
