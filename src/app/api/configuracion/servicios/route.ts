import { and, desc, eq, ilike, or } from "drizzle-orm";
import { NextResponse } from "next/server";
import { servicePriorities, serviceStatuses, services, serviceTypes } from "@/db/schema";
import { auth } from "@/lib/auth";
import { db } from "@/lib/db";

// GET /api/configuracion/servicios
export async function GET(request: Request) {
  try {
    const session = await auth.api.getSession({ headers: request.headers });
    if (!session?.user) {
      return NextResponse.json({ error: "No autenticado" }, { status: 401 });
    }

    const { searchParams } = new URL(request.url);
    const typeId = searchParams.get("typeId");
    const statusId = searchParams.get("statusId");
    const search = searchParams.get("search");

    const conditions = [];

    if (typeId) {
      conditions.push(eq(services.typeId, parseInt(typeId, 10)));
    }
    if (statusId) {
      conditions.push(eq(services.statusId, parseInt(statusId, 10)));
    }
    if (search) {
      const searchTerm = `%${search}%`;
      conditions.push(
        or(
          ilike(services.title, searchTerm),
          ilike(services.key, searchTerm),
          ilike(services.description, searchTerm)
        )!
      );
    }

    const listaServicios = await db
      .select({
        id: services.id,
        key: services.key,
        title: services.title,
        description: services.description,
        typeId: services.typeId,
        statusId: services.statusId,
        priorityId: services.priorityId,
        createdAt: services.createdAt,
        updatedAt: services.updatedAt,
        typeName: serviceTypes.name,
        statusName: serviceStatuses.name,
        priorityName: servicePriorities.name,
      })
      .from(services)
      .leftJoin(serviceTypes, eq(services.typeId, serviceTypes.id))
      .leftJoin(serviceStatuses, eq(services.statusId, serviceStatuses.id))
      .leftJoin(servicePriorities, eq(services.priorityId, servicePriorities.id))
      .where(conditions.length > 0 ? and(...conditions) : undefined)
      .orderBy(desc(services.createdAt));

    return NextResponse.json(listaServicios);
  } catch (error) {
    console.error("Error al obtener servicios:", error);
    return NextResponse.json({ error: "Error al obtener servicios" }, { status: 500 });
  }
}

// POST /api/configuracion/servicios
export async function POST(request: Request) {
  try {
    const session = await auth.api.getSession({ headers: request.headers });
    if (!session?.user) {
      return NextResponse.json({ error: "No autenticado" }, { status: 401 });
    }

    const body = await request.json();
    const { key, title, description, typeId, statusId, priorityId } = body;

    if (!key || !title || !typeId || !statusId) {
      return NextResponse.json({ error: "Faltan campos requeridos" }, { status: 400 });
    }

    // Verificar que no exista otro servicio con la misma key
    const existente = await db.select().from(services).where(eq(services.key, key)).limit(1);

    if (existente.length > 0) {
      return NextResponse.json({ error: "Ya existe un servicio con esta clave" }, { status: 400 });
    }

    const nuevoServicio = await db
      .insert(services)
      .values({
        key,
        title,
        description: description || null,
        typeId: Number(typeId),
        statusId: Number(statusId),
        priorityId: priorityId ? Number(priorityId) : null,
        requesterId: session.user.id,
      })
      .returning();

    return NextResponse.json(nuevoServicio[0]);
  } catch (error) {
    console.error("Error al crear servicio:", error);
    return NextResponse.json({ error: "Error al crear servicio" }, { status: 500 });
  }
}
