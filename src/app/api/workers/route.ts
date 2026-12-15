import { and, eq, ilike, isNotNull, or } from "drizzle-orm";
import { NextResponse } from "next/server";
import { users } from "@/db/schema";
import { db } from "@/lib/db";

export async function GET(request: Request) {
  try {
    const { searchParams } = new URL(request.url);
    const search = searchParams.get("search");
    const specialty = searchParams.get("specialty");
    const isActive = searchParams.get("isActive");

    let query = db.select().from(users);

    const conditions = [];

    // Filtrar por activos
    if (isActive !== null) {
      conditions.push(eq(users.isActive, isActive === "true"));
    }

    // Búsqueda por nombre, email o username
    if (search) {
      conditions.push(
        or(
          ilike(users.fullName, `%${search}%`),
          ilike(users.email, `%${search}%`),
          ilike(users.username, `%${search}%`)
        )!
      );
    }

    // Filtrar por especialidad
    if (specialty) {
      conditions.push(eq(users.specialty, specialty));
    }

    // Solo trabajadores con especialidad (médicos, enfermeros, etc.)
    conditions.push(isNotNull(users.specialty));

    if (conditions.length > 0) {
      query = query.where(and(...conditions)) as any;
    }

    const workers = await query;

    return NextResponse.json(workers);
  } catch (error) {
    console.error("Error fetching workers:", error);
    return NextResponse.json({ error: "Error al obtener trabajadores" }, { status: 500 });
  }
}
