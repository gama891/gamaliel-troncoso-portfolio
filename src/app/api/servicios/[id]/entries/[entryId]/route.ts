import { and, eq } from "drizzle-orm";
import { NextResponse } from "next/server";
import { serviceEntries, user } from "@/db/schema";
import { auth } from "@/lib/auth";
import { db } from "@/lib/db";
import { getValidEntryValues } from "@/lib/service-entry-validation";

export async function GET(
  request: Request,
  {
    params,
  }: {
    params: Promise<{ id: string; entryId: string }>;
  }
) {
  try {
    const session = await auth.api.getSession({ headers: request.headers });
    if (!session?.user) {
      return NextResponse.json({ error: "No autenticado" }, { status: 401 });
    }

    const resolvedParams = await Promise.resolve(params);
    const serviceId = parseInt(resolvedParams.id, 10);
    const entryId = parseInt(resolvedParams.entryId, 10);

    if (Number.isNaN(serviceId) || serviceId <= 0 || Number.isNaN(entryId) || entryId <= 0) {
      return NextResponse.json({ error: "ID inválido" }, { status: 400 });
    }

    const entries = await db
      .select({
        id: serviceEntries.id,
        serviceId: serviceEntries.serviceId,
        values: serviceEntries.values,
        createdBy: serviceEntries.createdBy,
        createdAt: serviceEntries.createdAt,
        updatedAt: serviceEntries.updatedAt,
        creatorName: user.name,
        creatorEmail: user.email,
      })
      .from(serviceEntries)
      .leftJoin(user, eq(serviceEntries.createdBy, user.id))
      .where(and(eq(serviceEntries.serviceId, serviceId), eq(serviceEntries.id, entryId)))
      .limit(1);

    if (entries.length === 0) {
      return NextResponse.json({ error: "Registro no encontrado" }, { status: 404 });
    }

    return NextResponse.json(entries[0]);
  } catch (error) {
    console.error("Error al obtener registro:", error);
    return NextResponse.json({ error: "Error al obtener registro" }, { status: 500 });
  }
}

export async function PATCH(
  request: Request,
  {
    params,
  }: {
    params: Promise<{ id: string; entryId: string }>;
  }
) {
  try {
    const session = await auth.api.getSession({ headers: request.headers });
    if (!session?.user) {
      return NextResponse.json({ error: "No autenticado" }, { status: 401 });
    }

    const resolvedParams = await Promise.resolve(params);
    const serviceId = parseInt(resolvedParams.id, 10);
    const entryId = parseInt(resolvedParams.entryId, 10);

    if (Number.isNaN(serviceId) || serviceId <= 0 || Number.isNaN(entryId) || entryId <= 0) {
      return NextResponse.json({ error: "ID inválido" }, { status: 400 });
    }

    const body = await request.json();
    const validation = await getValidEntryValues(serviceId, body?.values);
    if (validation.error) return validation.error;
    const { values } = validation;

    const updated = await db
      .update(serviceEntries)
      .set({
        values,
        updatedAt: new Date(),
      })
      .where(and(eq(serviceEntries.serviceId, serviceId), eq(serviceEntries.id, entryId)))
      .returning();

    if (updated.length === 0) {
      return NextResponse.json({ error: "Registro no encontrado" }, { status: 404 });
    }

    return NextResponse.json(updated[0]);
  } catch (error) {
    console.error("Error al actualizar registro:", error);
    return NextResponse.json({ error: "Error al actualizar registro" }, { status: 500 });
  }
}
