import { eq } from "drizzle-orm";
import { NextResponse } from "next/server";
import { serviceTypes } from "@/db/schema";
import { auth } from "@/lib/auth";
import { db } from "@/lib/db";

export async function GET(request: Request) {
  try {
    const session = await auth.api.getSession({ headers: request.headers });
    if (!session?.user) {
      return NextResponse.json({ error: "No autenticado" }, { status: 401 });
    }

    const tipos = await db.select().from(serviceTypes).where(eq(serviceTypes.isActive, true));

    return NextResponse.json(tipos);
  } catch (error) {
    console.error("Error al obtener tipos:", error);
    return NextResponse.json({ error: "Error al obtener tipos" }, { status: 500 });
  }
}
