import { asc, eq } from "drizzle-orm";
import { NextResponse } from "next/server";
import { servicePriorities, serviceStatuses, serviceTypes } from "@/db/schema";
import { auth } from "@/lib/auth";
import { db } from "@/lib/db";

// GET /api/servicios/config - Obtener tipos, estados y prioridades disponibles
export async function GET(request: Request) {
  try {
    const session = await auth.api.getSession({ headers: request.headers });
    if (!session?.user) {
      return NextResponse.json({ error: "No autenticado" }, { status: 401 });
    }

    const [tipos, estados, prioridades] = await Promise.all([
      db.select().from(serviceTypes).where(eq(serviceTypes.isActive, true)),
      db.select().from(serviceStatuses).where(eq(serviceStatuses.isActive, true)),
      db.select().from(servicePriorities).orderBy(asc(servicePriorities.orderIdx)),
    ]);

    return NextResponse.json({
      tipos,
      estados,
      prioridades,
    });
  } catch (error) {
    console.error("Error al obtener configuración de servicios:", error);
    return NextResponse.json({ error: "Error al obtener configuración" }, { status: 500 });
  }
}
