import { and, desc, eq, ilike, isNull, or } from "drizzle-orm";
import { NextResponse } from "next/server";
import { serviceTemplates, serviceTypes } from "@/db/schema";
import { auth } from "@/lib/auth";
import { db } from "@/lib/db";

// GET /api/configuracion/servicios/templates
export async function GET(request: Request) {
  try {
    const session = await auth.api.getSession({ headers: request.headers });
    if (!session?.user) {
      return NextResponse.json({ error: "No autenticado" }, { status: 401 });
    }

    const { searchParams } = new URL(request.url);
    const typeId = searchParams.get("typeId");
    const parentId = searchParams.get("parentId");
    const level = searchParams.get("level");
    const search = searchParams.get("search");

    const conditions = [];

    if (typeId) {
      conditions.push(eq(serviceTemplates.serviceTypeId, parseInt(typeId, 10)));
    }
    if (parentId === "null" || parentId === "") {
      conditions.push(isNull(serviceTemplates.parentId));
    } else if (parentId) {
      conditions.push(eq(serviceTemplates.parentId, parseInt(parentId, 10)));
    }
    if (level) {
      conditions.push(eq(serviceTemplates.level, parseInt(level, 10)));
    }
    if (search) {
      const searchTerm = `%${search}%`;
      conditions.push(
        or(
          ilike(serviceTemplates.name, searchTerm),
          ilike(serviceTemplates.defaultTitle, searchTerm)
        )!
      );
    }

    const templates = await db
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
      .where(conditions.length > 0 ? and(...conditions) : undefined)
      .orderBy(serviceTemplates.orderIdx, desc(serviceTemplates.createdAt));

    // Obtener nombres de padres
    const templatesWithParents = templates.map((template) => {
      if (template.parentId) {
        const parent = templates.find((t) => t.id === template.parentId);
        return {
          ...template,
          parentName: parent?.name || null,
        };
      }
      return {
        ...template,
        parentName: null,
      };
    });

    return NextResponse.json(templatesWithParents);
  } catch (error) {
    console.error("Error al obtener plantillas:", error);
    return NextResponse.json({ error: "Error al obtener plantillas" }, { status: 500 });
  }
}

// POST /api/configuracion/servicios/templates
export async function POST(request: Request) {
  try {
    const session = await auth.api.getSession({ headers: request.headers });
    if (!session?.user) {
      return NextResponse.json({ error: "No autenticado" }, { status: 401 });
    }

    const body = await request.json();
    const { name, defaultTitle, defaultFields, serviceTypeId, parentId, level, orderIdx } = body;

    if (!name || !serviceTypeId) {
      return NextResponse.json(
        { error: "Faltan campos requeridos (name, serviceTypeId)" },
        { status: 400 }
      );
    }

    // Determinar el nivel si no se proporciona
    let calculatedLevel = level;
    if (!calculatedLevel && parentId) {
      // Si tiene padre, el nivel es el del padre + 1
      const parent = await db
        .select()
        .from(serviceTemplates)
        .where(eq(serviceTemplates.id, parseInt(parentId, 10)))
        .limit(1);
      if (parent.length > 0) {
        calculatedLevel = (parent[0].level || 0) + 1;
      }
    } else if (!calculatedLevel) {
      calculatedLevel = 1; // Nivel raíz por defecto
    }

    // Obtener el siguiente orderIdx si no se proporciona
    let calculatedOrderIdx = orderIdx ? parseInt(orderIdx, 10) : undefined;
    if (!calculatedOrderIdx) {
      const whereCondition = parentId
        ? eq(serviceTemplates.parentId, parseInt(parentId, 10))
        : isNull(serviceTemplates.parentId);

      const existing = await db
        .select({ orderIdx: serviceTemplates.orderIdx })
        .from(serviceTemplates)
        .where(whereCondition)
        .orderBy(desc(serviceTemplates.orderIdx))
        .limit(1);

      calculatedOrderIdx =
        existing.length > 0 && existing[0].orderIdx ? existing[0].orderIdx + 1 : 1;
    }

    const nuevaPlantilla = await db
      .insert(serviceTemplates)
      .values({
        name,
        defaultTitle: defaultTitle || null,
        defaultFields: defaultFields || null,
        serviceTypeId: parseInt(serviceTypeId, 10),
        parentId: parentId ? parseInt(parentId, 10) : null,
        level: calculatedLevel,
        orderIdx: calculatedOrderIdx,
        isActive: body.isActive !== undefined ? body.isActive : true,
      })
      .returning();

    return NextResponse.json(nuevaPlantilla[0]);
  } catch (error) {
    console.error("Error al crear plantilla:", error);
    return NextResponse.json({ error: "Error al crear plantilla" }, { status: 500 });
  }
}
