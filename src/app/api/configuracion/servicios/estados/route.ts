import { asc, eq } from "drizzle-orm";
import { NextResponse } from "next/server";
import { serviceStatuses } from "@/db/schema";
import { auth } from "@/lib/auth";
import { db } from "@/lib/db";

export async function GET(request: Request) {
  try {
    const session = await auth.api.getSession({ headers: request.headers });
    if (!session?.user) {
      return NextResponse.json({ error: "No autenticado" }, { status: 401 });
    }

    const estados = await db
      .select()
      .from(serviceStatuses)
      .where(eq(serviceStatuses.isActive, true))
      .orderBy(asc(serviceStatuses.id));

    // Eliminar duplicados por ID (por si acaso)
    const estadosUnicos = estados.filter(
      (estado, index, self) => index === self.findIndex((e) => e.id === estado.id)
    );

    return NextResponse.json(estadosUnicos);
  } catch (error) {
    console.error("Error al obtener estados:", error);
    return NextResponse.json({ error: "Error al obtener estados" }, { status: 500 });
  }
}
