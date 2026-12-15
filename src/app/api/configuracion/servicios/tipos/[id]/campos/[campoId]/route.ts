import { and, eq } from "drizzle-orm";
import { NextResponse } from "next/server";
import { serviceFieldOptions, serviceFields } from "@/db/schema";
import { auth } from "@/lib/auth";
import { db } from "@/lib/db";

export async function PATCH(
  request: Request,
  {
    params,
  }: {
    params: Promise<{ id: string; campoId: string }>;
  }
) {
  try {
    const session = await auth.api.getSession({ headers: request.headers });
    if (!session?.user) {
      return NextResponse.json({ error: "No autenticado" }, { status: 401 });
    }

    const resolvedParams = await Promise.resolve(params);
    const typeId = parseInt(resolvedParams.id, 10);
    const campoId = parseInt(resolvedParams.campoId, 10);
    if (Number.isNaN(typeId) || Number.isNaN(campoId)) {
      return NextResponse.json({ error: "ID inválido" }, { status: 400 });
    }

    const body = await request.json();
    const { name, description, fieldType, isRequired, orderIdx, options, config } = body;

    const [updatedField] = await db
      .update(serviceFields)
      .set({
        name,
        description: description || null,
        fieldType,
        isRequired: !!isRequired,
        orderIdx: orderIdx ?? 0,
        config: config || null,
      })
      .where(and(eq(serviceFields.id, campoId), eq(serviceFields.serviceTypeId, typeId)))
      .returning();

    if (!updatedField) {
      return NextResponse.json({ error: "Campo no encontrado" }, { status: 404 });
    }

    if (options && Array.isArray(options)) {
      await db.delete(serviceFieldOptions).where(eq(serviceFieldOptions.fieldId, campoId));

      if (options.length > 0) {
        await db.insert(serviceFieldOptions).values(
          options.map((opt: { key: string; label: string; orderIdx: number }) => ({
            fieldId: campoId,
            key: opt.key,
            label: opt.label,
            orderIdx: opt.orderIdx ?? 0,
            isActive: true,
          }))
        );
      }
    }

    return NextResponse.json(updatedField);
  } catch (error) {
    console.error("Error al actualizar campo:", error);
    return NextResponse.json({ error: "Error al actualizar campo" }, { status: 500 });
  }
}

export async function DELETE(
  request: Request,
  {
    params,
  }: {
    params: Promise<{ id: string; campoId: string }>;
  }
) {
  try {
    const session = await auth.api.getSession({ headers: request.headers });
    if (!session?.user) {
      return NextResponse.json({ error: "No autenticado" }, { status: 401 });
    }

    const resolvedParams = await Promise.resolve(params);
    const typeId = parseInt(resolvedParams.id, 10);
    const campoId = parseInt(resolvedParams.campoId, 10);
    if (Number.isNaN(typeId) || Number.isNaN(campoId)) {
      return NextResponse.json({ error: "ID inválido" }, { status: 400 });
    }

    const deleted = await db
      .delete(serviceFields)
      .where(and(eq(serviceFields.id, campoId), eq(serviceFields.serviceTypeId, typeId)))
      .returning();

    if (!deleted.length) {
      return NextResponse.json({ error: "Campo no encontrado" }, { status: 404 });
    }

    return NextResponse.json({ success: true });
  } catch (error) {
    console.error("Error al eliminar campo:", error);
    return NextResponse.json({ error: "Error al eliminar campo" }, { status: 500 });
  }
}
