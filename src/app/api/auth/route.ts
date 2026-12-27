import { NextRequest, NextResponse } from "next/server";
import {
  authenticateStaffCredentials,
  createSessionToken,
  getCurrentStaffSession,
  hasConfiguredStaffCredentials,
  SESSION_COOKIE_NAME,
  SESSION_MAX_AGE_SECONDS,
} from "@/lib/auth";
import { getDatabaseMode } from "@/lib/repository";
import {
  checkRateLimit,
  clearRateLimit,
  getClientIp,
  isRateLimited,
  sanitizeString,
} from "@/lib/security";

export const dynamic = "force-dynamic";

function isHttpsRequest(req: NextRequest): boolean {
  const forwardedProto = req.headers
    .get("x-forwarded-proto")
    ?.split(",")[0]
    ?.trim()
    ?.toLowerCase();
  if (forwardedProto) {
    return forwardedProto === "https";
  }
  return req.nextUrl.protocol === "https:";
}

export async function GET() {
  const user = await getCurrentStaffSession();
  return NextResponse.json({
    authenticated: Boolean(user),
    user,
    dbMode: user ? getDatabaseMode() : undefined,
  });
}

export async function POST(req: NextRequest) {
  try {
    const ip = getClientIp(req);
    const rateKey = `auth_fail:${ip}`;
    const limit = isRateLimited(rateKey, 10, 5 * 60 * 1000); // Bloquea tras 10 intentos fallidos en 5 minutos por IP
    if (!limit.allowed) {
      return NextResponse.json(
        {
          error: `Demasiados intentos fallidos. Intentá nuevamente en ${limit.retryAfterSeconds} segundos.`,
        },
        {
          status: 429,
          headers: { "Retry-After": String(limit.retryAfterSeconds) },
        }
      );
    }

    const body = await req.json();
    const usuario = sanitizeString(body?.usuario, 50);
    const password =
      typeof body?.password === "string" ? body.password.slice(0, 128) : null;

    if (!usuario || !password) {
      return NextResponse.json(
        { error: "Ingresá tu usuario y contraseña." },
        { status: 400 }
      );
    }

    if (!hasConfiguredStaffCredentials()) {
      return NextResponse.json(
        {
          error:
            "Error de configuración del servidor: falta SUPABASE_SERVICE_ROLE_KEY (tabla staff_users) o las variables STAFF_*_PASSWORD.",
        },
        { status: 500 }
      );
    }

    const user = await authenticateStaffCredentials(usuario, password);
    if (!user) {
      checkRateLimit(rateKey, 10, 5 * 60 * 1000);
      return NextResponse.json(
        { error: "Usuario o contraseña incorrectos." },
        { status: 401 }
      );
    }

    clearRateLimit(rateKey);
    const token = await createSessionToken(user);
    const response = NextResponse.json({
      ok: true,
      user,
      dbMode: getDatabaseMode(),
    });

    response.cookies.set(SESSION_COOKIE_NAME, token, {
      httpOnly: true,
      secure: isHttpsRequest(req),
      path: "/",
      sameSite: "lax",
      maxAge: SESSION_MAX_AGE_SECONDS,
    });

    return response;
  } catch (err) {
    console.error("[auth] Error en POST /api/auth:", err);
    const msg =
      err instanceof Error && err.message.includes("SESSION_SECRET")
        ? "Error de configuración del servidor: falta definir la variable SESSION_SECRET."
        : "Error al procesar el inicio de sesión.";
    return NextResponse.json({ error: msg }, { status: 500 });
  }
}

export async function DELETE(req: NextRequest) {
  const response = NextResponse.json({ ok: true });
  response.cookies.set(SESSION_COOKIE_NAME, "", {
    httpOnly: true,
    secure: isHttpsRequest(req),
    path: "/",
    sameSite: "lax",
    maxAge: 0,
  });
  return response;
}
