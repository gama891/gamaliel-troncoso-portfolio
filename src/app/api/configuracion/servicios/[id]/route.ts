import { eq } from "drizzle-orm";
import { NextResponse } from "next/server";
import { servicePriorities, serviceStatuses, services, serviceTypes } from "@/db/schema";
import { auth } from "@/lib/auth";
import { db } from "@/lib/db";

// GET /api/configuracion/servicios/[id]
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

    const servicio = await db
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
      .where(eq(services.id, id))
      .limit(1);

    if (servicio.length === 0) {
      return NextResponse.json({ error: "Servicio no encontrado" }, { status: 404 });
    }

    return NextResponse.json(servicio[0]);
  } catch (error) {
    console.error("Error al obtener servicio:", error);
    return NextResponse.json({ error: "Error al obtener servicio" }, { status: 500 });
  }
}

// PATCH /api/configuracion/servicios/[id]
export async function PATCH(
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

    const body = await request.json();
    const updates: any = {
      updatedAt: new Date(),
    };

    if (body.title !== undefined) updates.title = body.title;
    if (body.description !== undefined) updates.description = body.description;
    if (body.typeId !== undefined) updates.typeId = parseInt(body.typeId, 10);
    if (body.statusId !== undefined) updates.statusId = parseInt(body.statusId, 10);
    if (body.priorityId !== undefined)
      updates.priorityId = body.priorityId ? parseInt(body.priorityId, 10) : null;

    const servicioActualizado = await db
      .update(services)
      .set(updates)
      .where(eq(services.id, id))
      .returning();

    if (servicioActualizado.length === 0) {
      return NextResponse.json({ error: "Servicio no encontrado" }, { status: 404 });
    }

    return NextResponse.json(servicioActualizado[0]);
  } catch (error) {
    console.error("Error al actualizar servicio:", error);
    return NextResponse.json({ error: "Error al actualizar servicio" }, { status: 500 });
  }
}

// DELETE /api/configuracion/servicios/[id]
export async function DELETE(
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

    const servicioEliminado = await db.delete(services).where(eq(services.id, id)).returning();

    if (servicioEliminado.length === 0) {
      return NextResponse.json({ error: "Servicio no encontrado" }, { status: 404 });
    }

    return NextResponse.json({
      message: "Servicio eliminado exitosamente",
    });
  } catch (error) {
    console.error("Error al eliminar servicio:", error);
    return NextResponse.json({ error: "Error al eliminar servicio" }, { status: 500 });
  }
}
