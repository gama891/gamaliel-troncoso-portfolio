import { eq } from "drizzle-orm";
import { NextResponse } from "next/server";
import { serviceTemplates, serviceTypes } from "@/db/schema";
import { auth } from "@/lib/auth";
import { db } from "@/lib/db";

// GET /api/configuracion/servicios/templates/[id]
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

    const template = await db
      .select({
        id: serviceTemplates.id,
        serviceTypeId: serviceTemplates.serviceTypeId,
        name: serviceTemplates.name,
        defaultTitle: serviceTemplates.defaultTitle,
        defaultFields: serviceTemplates.defaultFields,
        parentId: serviceTemplates.parentId,
        level: serviceTemplates.level,
        orderIdx: serviceTemplates.orderIdx,
        isActive: serviceTemplates.isActive,
        createdAt: serviceTemplates.createdAt,
        updatedAt: serviceTemplates.updatedAt,
        typeName: serviceTypes.name,
        typeKey: serviceTypes.key,
      })
      .from(serviceTemplates)
      .leftJoin(serviceTypes, eq(serviceTemplates.serviceTypeId, serviceTypes.id))
      .where(eq(serviceTemplates.id, id))
      .limit(1);

    if (template.length === 0) {
      return NextResponse.json({ error: "Plantilla no encontrada" }, { status: 404 });
    }

    return NextResponse.json(template[0]);
  } catch (error) {
    console.error("Error al obtener plantilla:", error);
    return NextResponse.json({ error: "Error al obtener plantilla" }, { status: 500 });
  }
}

// PATCH /api/configuracion/servicios/templates/[id]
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

    if (body.name !== undefined) updates.name = body.name;
    if (body.defaultTitle !== undefined) updates.defaultTitle = body.defaultTitle;
    if (body.defaultFields !== undefined) updates.defaultFields = body.defaultFields;
    if (body.serviceTypeId !== undefined) updates.serviceTypeId = parseInt(body.serviceTypeId, 10);
    if (body.parentId !== undefined)
      updates.parentId = body.parentId ? parseInt(body.parentId, 10) : null;
    if (body.level !== undefined) updates.level = parseInt(body.level, 10);
    if (body.orderIdx !== undefined) updates.orderIdx = parseInt(body.orderIdx, 10);
    if (body.isActive !== undefined) updates.isActive = body.isActive;

    const templateActualizado = await db
      .update(serviceTemplates)
      .set(updates)
      .where(eq(serviceTemplates.id, id))
      .returning();

    if (templateActualizado.length === 0) {
      return NextResponse.json({ error: "Plantilla no encontrada" }, { status: 404 });
    }

    return NextResponse.json(templateActualizado[0]);
  } catch (error) {
    console.error("Error al actualizar plantilla:", error);
    return NextResponse.json({ error: "Error al actualizar plantilla" }, { status: 500 });
  }
}

// DELETE /api/configuracion/servicios/templates/[id]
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

    // Verificar si tiene hijos
    const hijos = await db
      .select()
      .from(serviceTemplates)
      .where(eq(serviceTemplates.parentId, id))
      .limit(1);

    if (hijos.length > 0) {
      return NextResponse.json(
        {
          error: "No se puede eliminar una plantilla que tiene servicios hijos",
        },
        { status: 400 }
      );
    }

    const templateEliminado = await db
      .delete(serviceTemplates)
      .where(eq(serviceTemplates.id, id))
      .returning();

    if (templateEliminado.length === 0) {
      return NextResponse.json({ error: "Plantilla no encontrada" }, { status: 404 });
    }

    return NextResponse.json({
      message: "Plantilla eliminada exitosamente",
    });
  } catch (error) {
    console.error("Error al eliminar plantilla:", error);
    return NextResponse.json({ error: "Error al eliminar plantilla" }, { status: 500 });
  }
}
