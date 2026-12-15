import { and, eq } from "drizzle-orm";
import { NextResponse } from "next/server";
import { serviceFields, services } from "@/db/schema";
import { db } from "@/lib/db";

export async function getValidEntryValues(serviceId: number, values: unknown) {
  if (!values || typeof values !== "object" || Array.isArray(values)) {
    return { error: NextResponse.json({ error: "El registro debe contener campos válidos." }, { status: 400 }) };
  }
  const [service] = await db.select({ typeId: services.typeId }).from(services).where(eq(services.id, serviceId));
  if (!service) return { error: NextResponse.json({ error: "Servicio no encontrado" }, { status: 404 }) };

  const input = values as Record<string, unknown>;
  const required = await db.select({ key: serviceFields.key, name: serviceFields.name })
    .from(serviceFields).where(and(eq(serviceFields.serviceTypeId, service.typeId), eq(serviceFields.isRequired, true)));
  const isEmpty = (value: unknown) => value == null ||
    (typeof value === "string" && !value.trim()) || (Array.isArray(value) && value.length === 0);
  const missing = required.filter(({ key }) => isEmpty(input[key])).map(({ name }) => name);
  if (missing.length > 0) {
    return { error: NextResponse.json({ error: "Completa los campos obligatorios: " + missing.join(", "), camposFaltantes: missing }, { status: 400 }) };
  }
  if (Object.values(input).every(isEmpty)) {
    return { error: NextResponse.json({ error: "Agrega al menos un dato al registro." }, { status: 400 }) };
  }
  return { values: input };
}
