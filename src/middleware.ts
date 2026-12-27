import { NextRequest, NextResponse } from "next/server";
import {
  SESSION_COOKIE_NAME,
  verifySessionToken,
} from "@/lib/session-token";

const PRIVATE_PAGE_PREFIXES = [
  "/panel",
  "/reservar",
  "/ver-calendario",
  "/buscador-pacientes",
  "/atender-turno",
  "/editar-historial",
];

const DOCTOR_ONLY_PAGES = [
  "/buscador-pacientes",
  "/atender-turno",
  "/editar-historial",
];

const SECRETARIA_ONLY_PAGES = ["/reservar"];

const PRIVATE_API_PREFIXES = [
  "/api/turnos",
  "/api/pacientes",
  "/api/odontograma",
  "/api/historial",
  "/api/dashboard",
  "/api/realtime",
];

const STATE_CHANGING_METHODS = new Set(["POST", "PATCH", "PUT", "DELETE"]);

function matchesPrefix(pathname: string, prefixes: string[]): boolean {
  return prefixes.some(
    (prefix) => pathname === prefix || pathname.startsWith(`${prefix}/`)
  );
}

/** Verifica que el encabezado Origin coincida con el Host esperado para frenar ataques CSRF. */
function isValidOriginForRequest(req: NextRequest): boolean {
  const origin = req.headers.get("origin");
  if (!origin) return true;
  try {
    const originHost = new URL(origin).host.toLowerCase();
    const expectedHost = (
      req.headers.get("x-forwarded-host") ||
      req.headers.get("host") ||
      req.nextUrl.host
    )
      .split(",")[0]
      .trim()
      .toLowerCase();
    return Boolean(expectedHost) && originHost === expectedHost;
  } catch {
    return false;
  }
}

export async function middleware(req: NextRequest) {
  const { pathname } = req.nextUrl;
  const isApiRoute = pathname.startsWith("/api/");

  if (
    isApiRoute &&
    STATE_CHANGING_METHODS.has(req.method.toUpperCase()) &&
    !isValidOriginForRequest(req)
  ) {
    return NextResponse.json(
      { error: "Origen de solicitud no permitido." },
      { status: 403 }
    );
  }

  const isPrivateApi = matchesPrefix(pathname, PRIVATE_API_PREFIXES);
  const isPrivatePage = matchesPrefix(pathname, PRIVATE_PAGE_PREFIXES);

  if (!isPrivateApi && !isPrivatePage) {
    const response = NextResponse.next();
    if (isApiRoute) {
      response.headers.set(
        "Cache-Control",
        "no-store, no-cache, must-revalidate, private"
      );
    }
    return response;
  }

  const token = req.cookies.get(SESSION_COOKIE_NAME)?.value;
  const session = token ? await verifySessionToken(token) : null;

  if (!session) {
    if (isPrivateApi) {
      return NextResponse.json(
        { error: "No autorizado. Iniciá sesión para acceder a este recurso." },
        {
          status: 401,
          headers: {
            "Cache-Control": "no-store, no-cache, must-revalidate, private",
          },
        }
      );
    }

    const loginUrl = new URL("/admin", req.url);
    const response = NextResponse.redirect(loginUrl);
    if (token) {
      response.cookies.delete(SESSION_COOKIE_NAME);
    }
    return response;
  }

  // Control de acceso por rol en el Edge antes de entregar páginas privadas
  if (isPrivatePage) {
    if (
      matchesPrefix(pathname, DOCTOR_ONLY_PAGES) &&
      session.rol !== "doctor" &&
      session.rol !== "admin"
    ) {
      return NextResponse.redirect(new URL("/panel", req.url));
    }

    if (
      matchesPrefix(pathname, SECRETARIA_ONLY_PAGES) &&
      session.rol !== "secretaria" &&
      session.rol !== "admin"
    ) {
      return NextResponse.redirect(new URL("/panel", req.url));
    }
  }

  const response = NextResponse.next();
  response.headers.set(
    "Cache-Control",
    "no-store, no-cache, must-revalidate, private"
  );
  return response;
}

export const config = {
  matcher: [
    "/panel/:path*",
    "/reservar/:path*",
    "/ver-calendario/:path*",
    "/buscador-pacientes/:path*",
    "/atender-turno/:path*",
    "/editar-historial/:path*",
    "/api/:path*",
  ],
};
