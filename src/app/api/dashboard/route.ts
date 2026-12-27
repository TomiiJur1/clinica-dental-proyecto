import { NextRequest, NextResponse } from "next/server";
import { getCurrentStaffSession } from "@/lib/auth";
import { getDashboardSummary } from "@/lib/repository";

export const dynamic = "force-dynamic";

export async function GET(req: NextRequest) {
  const session = await getCurrentStaffSession();
  if (!session) {
    return NextResponse.json(
      { error: "No autorizado." },
      { status: 401 }
    );
  }

  const { searchParams } = new URL(req.url);
  let especialista = searchParams.get("especialista") || undefined;
  if (session.rol === "doctor") {
    especialista = session.nombre.includes("Lorena") ? "Lorena" : "Diego";
  }

  const summary = await getDashboardSummary(especialista);
  return NextResponse.json(summary);
}
