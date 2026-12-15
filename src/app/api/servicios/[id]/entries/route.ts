import { desc, eq, sql } from "drizzle-orm";
import { NextResponse } from "next/server";
import { serviceEntries, services, user } from "@/db/schema";
import { auth } from "@/lib/auth";
import { db } from "@/lib/db";
import { isDemoReadOnly } from "@/lib/demo-mode";
import { getPublicTableColumns } from "@/lib/schema-columns";
import { getValidEntryValues } from "@/lib/service-entry-validation";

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
    const serviceId = parseInt(resolvedParams.id, 10);

    if (Number.isNaN(serviceId) || serviceId <= 0) {
      return NextResponse.json({ error: "ID inválido" }, { status: 400 });
    }

    const scopeTree = new URL(request.url).searchParams.get("scope") === "tree";
    const serviceFilter = scopeTree
      ? sql`${serviceEntries.serviceId} in (
          with recursive branch(id) as (
            select id from service where id = ${serviceId}
            union
            select child.id from service child join branch on child.parent_id = branch.id
          )
          select id from branch
        )`
      : eq(serviceEntries.serviceId, serviceId);

    const entryColsSet = await getPublicTableColumns("service_entry");
    const hasCreatedBy = entryColsSet.has("created_by");
    const hasCreatedAt = entryColsSet.has("created_at");
    const hasUpdatedAt = entryColsSet.has("updated_at");

    const entries = hasCreatedBy
      ? await db
          .select({
            id: serviceEntries.id,
            serviceId: serviceEntries.serviceId,
            serviceTitle: services.title,
            serviceKey: services.key,
            typeId: services.typeId,
            values: serviceEntries.values,
            createdBy: hasCreatedBy ? serviceEntries.createdBy : (sql`null` as any),
            createdAt: hasCreatedAt ? serviceEntries.createdAt : (sql`null` as any),
            updatedAt: hasUpdatedAt ? serviceEntries.updatedAt : (sql`null` as any),
            creatorName: user.name,
            creatorEmail: user.email,
          })
          .from(serviceEntries)
          .innerJoin(services, eq(serviceEntries.serviceId, services.id))
          .leftJoin(user, eq(serviceEntries.createdBy, user.id))
          .where(serviceFilter)
          .orderBy(hasCreatedAt ? desc(serviceEntries.createdAt) : desc(serviceEntries.id))
      : await db
          .select({
            id: serviceEntries.id,
            serviceId: serviceEntries.serviceId,
            serviceTitle: services.title,
            serviceKey: services.key,
            typeId: services.typeId,
            values: serviceEntries.values,
            createdBy: sql`null` as any,
            createdAt: sql`null` as any,
            updatedAt: sql`null` as any,
            creatorName: sql`null` as any,
            creatorEmail: sql`null` as any,
          })
          .from(serviceEntries)
          .innerJoin(services, eq(serviceEntries.serviceId, services.id))
          .where(serviceFilter)
          .orderBy(desc(serviceEntries.id));

    const response = NextResponse.json(entries);
    if (isDemoReadOnly()) {
      response.headers.set("Cache-Control", "private, max-age=30");
    }
    return response;
  } catch (error) {
    console.error("Error al obtener registros:", error);
    const detail = error instanceof Error ? error.message : String(error);
    return NextResponse.json({ error: "Error al obtener registros", detail }, { status: 500 });
  }
}

export async function POST(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const session = await auth.api.getSession({ headers: request.headers });
    if (!session?.user) {
      return NextResponse.json({ error: "No autenticado" }, { status: 401 });
    }

    const resolvedParams = await Promise.resolve(params);
    const serviceId = parseInt(resolvedParams.id, 10);

    if (Number.isNaN(serviceId) || serviceId <= 0) {
      return NextResponse.json({ error: "ID inválido" }, { status: 400 });
    }

    const body = await request.json();
    const validation = await getValidEntryValues(serviceId, body?.values);
    if (validation.error) return validation.error;
    const { values } = validation;

    const newEntry = await db
      .insert(serviceEntries)
      .values({
        serviceId,
        values,
        createdBy: session.user.id,
      })
      .returning();

    return NextResponse.json(newEntry[0]);
  } catch (error) {
    console.error("Error al crear registro:", error);
    return NextResponse.json({ error: "Error al crear registro" }, { status: 500 });
  }
}
