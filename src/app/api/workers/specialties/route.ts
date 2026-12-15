import { isNotNull } from "drizzle-orm";
import { NextResponse } from "next/server";
import { users } from "@/db/schema";
import { db } from "@/lib/db";

export async function GET() {
  try {
    const specialties = await db
      .selectDistinct({ specialty: users.specialty })
      .from(users)
      .where(isNotNull(users.specialty));

    const specialtyList = specialties
      .map((s) => s.specialty)
      .filter((s): s is string => s !== null)
      .sort();

    return NextResponse.json(specialtyList);
  } catch (error) {
    console.error("Error fetching specialties:", error);
    return NextResponse.json({ error: "Error al obtener especialidades" }, { status: 500 });
  }
}
