import { desc, eq, inArray } from "drizzle-orm";
import { NextResponse } from "next/server";
import { servicePriorities, serviceStatuses, services } from "@/db/schema";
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

    const lista = await db
      .select({
        id: services.id,
        key: services.key,
        title: services.title,
        parentId: services.parentId,
        statusName: serviceStatuses.name,
        statusKey: serviceStatuses.key,
        priorityName: servicePriorities.name,
        priorityKey: servicePriorities.key,
        createdAt: services.createdAt,
      })
      .from(services)
      .leftJoin(serviceStatuses, eq(services.statusId, serviceStatuses.id))
      .leftJoin(servicePriorities, eq(services.priorityId, servicePriorities.id))
      .where(eq(services.typeId, typeId))
      .orderBy(desc(services.createdAt));

    const parentIds = Array.from(
      new Set(lista.map((item) => item.parentId).filter(Boolean))
    ) as number[];

    const parents = parentIds.length
      ? await db
          .select({
            id: services.id,
            key: services.key,
            title: services.title,
          })
          .from(services)
          .where(inArray(services.id, parentIds))
      : [];

    const parentMap = new Map(parents.map((parent) => [parent.id, parent]));

    const result = lista.map((item) => {
      const parent = item.parentId ? parentMap.get(Number(item.parentId)) : null;
      return {
        ...item,
        parentKey: parent?.key || null,
        parentTitle: parent?.title || null,
      };
    });

    return NextResponse.json(result);
  } catch (error) {
    console.error("Error al obtener servicios por tipo:", error);
    return NextResponse.json({ error: "Error al obtener servicios" }, { status: 500 });
  }
}
