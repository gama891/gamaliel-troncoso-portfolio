import { eq } from "drizzle-orm";
import { NextResponse } from "next/server";
import { serviceTypes } from "@/db/schema";
import { auth } from "@/lib/auth";
import { db } from "@/lib/db";

export async function GET(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const session = await auth.api.getSession({ headers: request.headers });
    if (!session?.user) {
      return NextResponse.json({ error: "No autenticado" }, { status: 401 });
    }

    const resolvedParams = await Promise.resolve(params);
    const typeId = parseInt(resolvedParams.id, 10);
    if (Number.isNaN(typeId) || typeId <= 0) {
      return NextResponse.json({ error: "ID inválido" }, { status: 400 });
    }

    const tipo = await db
      .select()
      .from(serviceTypes)
      .where(eq(serviceTypes.id, typeId))
      .limit(1)
      .then((rows) => rows[0]);

    if (!tipo) {
      return NextResponse.json({ error: "Tipo no encontrado" }, { status: 404 });
    }

    return NextResponse.json(tipo);
  } catch (error) {
    console.error("Error al obtener tipo:", error);
    return NextResponse.json({ error: "Error al obtener tipo" }, { status: 500 });
  }
}
