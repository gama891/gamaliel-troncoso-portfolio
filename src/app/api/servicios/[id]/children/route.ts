import { asc, eq, sql } from "drizzle-orm";
import { NextResponse } from "next/server";
import { serviceEntries, servicePriorities, serviceStatuses, serviceTypes, services } from "@/db/schema";
import { auth } from "@/lib/auth";
import { db } from "@/lib/db";

// GET /api/servicios/[id]/children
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
    const id = parseInt(resolvedParams.id, 10);
    if (Number.isNaN(id) || id <= 0) {
      return NextResponse.json({ error: "ID inválido" }, { status: 400 });
    }

    const tree = new URL(request.url).searchParams.get("tree") === "1";
    const hijos = await db
      .select({
        id: services.id,
        key: services.key,
        title: services.title,
        parentId: services.parentId,
        typeName: serviceTypes.name,
        recordCount: sql<number>`(select count(*) from ${serviceEntries} where ${serviceEntries.serviceId} = ${services.id})`.mapWith(Number),
        statusName: serviceStatuses.name,
        statusKey: serviceStatuses.key,
        priorityName: servicePriorities.name,
        priorityKey: servicePriorities.key,
      })
      .from(services)
      .leftJoin(serviceStatuses, eq(services.statusId, serviceStatuses.id))
      .leftJoin(servicePriorities, eq(services.priorityId, servicePriorities.id))
      .leftJoin(serviceTypes, eq(services.typeId, serviceTypes.id))
      .where(tree
        ? sql`${services.id} in (
            with recursive branch(id) as (
              select id from service where id = ${id}
              union
              select child.id from service child join branch on child.parent_id = branch.id
            )
            select id from branch where id <> ${id}
          )`
        : eq(services.parentId, id))
      .orderBy(asc(services.createdAt), asc(services.id));

    return NextResponse.json(hijos);
  } catch (error) {
    console.error("Error al obtener hijos de servicio:", error);
    return NextResponse.json({ error: "Error al obtener hijos de servicio" }, { status: 500 });
  }
}
