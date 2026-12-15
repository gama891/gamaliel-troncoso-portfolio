import { ilike, or, sql } from "drizzle-orm";
import { NextResponse } from "next/server";
import { patients } from "@/db/schema";
import { auth } from "@/lib/auth";
import { db } from "@/lib/db";

export async function GET(request: Request) {
  try {
    const session = await auth.api.getSession({ headers: request.headers });
    if (!session?.user) {
      return NextResponse.json({ error: "No autenticado" }, { status: 401 });
    }

    const { searchParams } = new URL(request.url);
    const query = searchParams.get("q") || "";

    // Validar y sanitizar query
    if (!query || query.length < 2) {
      return NextResponse.json([]);
    }

    // Limitar longitud de búsqueda para prevenir ataques
    if (query.length > 100) {
      return NextResponse.json({ error: "Búsqueda demasiado larga" }, { status: 400 });
    }

    const searchTerm = `%${query}%`;

    const resultados = await db
      .select()
      .from(patients)
      .where(
        or(
          ilike(patients.firstName, searchTerm),
          ilike(patients.lastName, searchTerm),
          ilike(patients.identifier, searchTerm),
          sql`(${patients.firstName} || ' ' || COALESCE(${patients.lastName}, '')) ILIKE ${searchTerm}`
        )
      )
      .limit(20);

    return NextResponse.json(resultados);
  } catch (error) {
    console.error("Error al buscar pacientes:", error);
    return NextResponse.json({ error: "Error al buscar pacientes" }, { status: 500 });
  }
}
