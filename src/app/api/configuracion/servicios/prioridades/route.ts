import { NextResponse } from "next/server";
import { servicePriorities } from "@/db/schema";
import { auth } from "@/lib/auth";
import { db } from "@/lib/db";

export async function GET(request: Request) {
  try {
    const session = await auth.api.getSession({ headers: request.headers });
    if (!session?.user) {
      return NextResponse.json({ error: "No autenticado" }, { status: 401 });
    }

    const prioridades = await db
      .select()
      .from(servicePriorities)
      .orderBy(servicePriorities.orderIdx);

    return NextResponse.json(prioridades);
  } catch (error) {
    console.error("Error al obtener prioridades:", error);
    return NextResponse.json({ error: "Error al obtener prioridades" }, { status: 500 });
  }
}
