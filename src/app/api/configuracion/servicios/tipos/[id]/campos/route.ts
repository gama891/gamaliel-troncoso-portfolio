import { asc, eq } from "drizzle-orm";
import { NextResponse } from "next/server";
import { serviceFieldOptions, serviceFields } from "@/db/schema";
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

    const campos = await db
      .select()
      .from(serviceFields)
      .where(eq(serviceFields.serviceTypeId, typeId))
      .orderBy(asc(serviceFields.orderIdx));

    // Eliminar duplicados por ID y key (por si hay algún problema en la BD)
    const camposUnicos = campos.filter(
      (campo, index, self) =>
        index === self.findIndex((c) => c.id === campo.id && c.key === campo.key)
    );

    // Log si hay duplicados detectados
    if (campos.length !== camposUnicos.length) {
      console.warn(
        `[Campos duplicados detectados] Tipo ${typeId}: ${campos.length} campos encontrados, ${camposUnicos.length} únicos`
      );
    }

    const camposConOpciones = await Promise.all(
      camposUnicos.map(async (campo) => {
        const opciones = await db
          .select()
          .from(serviceFieldOptions)
          .where(eq(serviceFieldOptions.fieldId, campo.id))
          .orderBy(asc(serviceFieldOptions.orderIdx));

        return {
          ...campo,
          options: opciones,
        };
      })
    );

    return NextResponse.json(camposConOpciones);
  } catch (error) {
    console.error("Error al obtener campos:", error);
    return NextResponse.json({ error: "Error al obtener campos" }, { status: 500 });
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
    const typeId = parseInt(resolvedParams.id, 10);
    if (Number.isNaN(typeId) || typeId <= 0) {
      return NextResponse.json({ error: "ID inválido" }, { status: 400 });
    }

    const body = await request.json();
    const { key, name, description, fieldType, isRequired, orderIdx, options, config } = body;

    if (!key || !name || !fieldType) {
      return NextResponse.json({ error: "Faltan campos requeridos" }, { status: 400 });
    }

    const [createdField] = await db
      .insert(serviceFields)
      .values({
        key,
        name,
        description: description || null,
        fieldType,
        serviceTypeId: typeId,
        isRequired: !!isRequired,
        orderIdx: orderIdx ?? 0,
        config: config || null,
      })
      .returning();

    if (options && Array.isArray(options) && options.length > 0) {
      await db.insert(serviceFieldOptions).values(
        options.map((opt: { key: string; label: string; orderIdx: number }) => ({
          fieldId: createdField.id,
          key: opt.key,
          label: opt.label,
          orderIdx: opt.orderIdx ?? 0,
          isActive: true,
        }))
      );
    }

    return NextResponse.json(createdField);
  } catch (error) {
    console.error("Error al crear campo:", error);
    return NextResponse.json({ error: "Error al crear campo" }, { status: 500 });
  }
}
