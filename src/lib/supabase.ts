import { createClient, SupabaseClient } from "@supabase/supabase-js";

if (typeof window !== "undefined") {
  throw new Error(
    "Seguridad: El cliente de Supabase solo puede importarse desde el servidor Node.js."
  );
}

const supabaseUrl =
  process.env.SUPABASE_URL || process.env.NEXT_PUBLIC_SUPABASE_URL || "";
const supabaseServiceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY || "";
const supabaseKey =
  supabaseServiceRoleKey ||
  process.env.SUPABASE_ANON_KEY ||
  process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ||
  "";

export function isSupabaseConfigured(): boolean {
  return Boolean(
    supabaseUrl &&
      supabaseKey &&
      supabaseUrl.startsWith("http") &&
      !supabaseUrl.includes("tu-proyecto.supabase.co") &&
      !supabaseKey.includes("tu-anon-key") &&
      !supabaseKey.includes("tu-service-role-key")
  );
}

/** Indica si el servidor cuenta con SUPABASE_SERVICE_ROLE_KEY para operaciones privilegiadas (ej. tabla staff_users). */
export function isSupabaseAdminConfigured(): boolean {
  return Boolean(
    supabaseUrl &&
      supabaseServiceRoleKey &&
      supabaseUrl.startsWith("http") &&
      !supabaseUrl.includes("tu-proyecto.supabase.co") &&
      !supabaseServiceRoleKey.includes("tu-service-role-key")
  );
}

let supabaseInstance: SupabaseClient | null = null;
let supabaseAdminInstance: SupabaseClient | null = null;

export function getSupabaseClient(): SupabaseClient | null {
  if (!isSupabaseConfigured()) {
    return null;
  }
  if (!supabaseInstance) {
    supabaseInstance = createClient(supabaseUrl, supabaseKey, {
      auth: {
        persistSession: false,
      },
    });
  }
  return supabaseInstance;
}

/** Cliente privilegiado de servidor (service_role) para consultar tablas protegidas con RLS cerrado a anon. */
export function getSupabaseAdminClient(): SupabaseClient | null {
  if (!isSupabaseAdminConfigured()) {
    return null;
  }
  if (!supabaseAdminInstance) {
    supabaseAdminInstance = createClient(supabaseUrl, supabaseServiceRoleKey, {
      auth: {
        persistSession: false,
      },
    });
  }
  return supabaseAdminInstance;
}
