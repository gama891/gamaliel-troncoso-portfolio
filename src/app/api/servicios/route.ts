import { randomUUID } from "node:crypto";
import { asc, desc, eq, sql } from "drizzle-orm";
import { NextResponse } from "next/server";
import {
  patients,
  serviceFields,
  servicePriorities,
  serviceStatuses,
  services,
  serviceTypes,
  workflowSteps,
} from "@/db/schema";
import { auth } from "@/lib/auth";
import { db } from "@/lib/db";
import { isDemoReadOnly } from "@/lib/demo-mode";
import { getPublicTableColumns } from "@/lib/schema-columns";

// GET /api/servicios
export async function GET(request: Request) {
  try {
    const session = await auth.api.getSession({ headers: request.headers });
    if (!session?.user) {
      return NextResponse.json({ error: "No autenticado" }, { status: 401 });
    }

    const serviceColsSet = await getPublicTableColumns("service");
    const hasWorkflowId = serviceColsSet.has("workflow_id");
    const hasWorkflowStepId = serviceColsSet.has("workflow_step_id");

    const [listaServicios, todosLosCampos, todosLosPasos] = await Promise.all([
      db
        .select({
          id: services.id,
          key: services.key,
          title: services.title,
          description: services.description,
          statusId: services.statusId,
          priorityId: services.priorityId,
          patientId: services.patientId,
          parentId: services.parentId,
          requesterId: services.requesterId,
          assigneeId: services.assigneeId,
          workflowId: hasWorkflowId ? services.workflowId : (sql`null` as any),
          workflowStepId: hasWorkflowStepId ? services.workflowStepId : (sql`null` as any),
          typeId: services.typeId,
          values: services.values,
          createdAt: services.createdAt,
          updatedAt: services.updatedAt,
          dueAt: services.dueAt,
          closedAt: services.closedAt,
          typeName: serviceTypes.name,
          statusName: serviceStatuses.name,
          statusKey: serviceStatuses.key,
          priorityName: servicePriorities.name,
          priorityKey: servicePriorities.key,
          patientName: patients.firstName,
          patientLastName: patients.lastName,
        })
        .from(services)
        .leftJoin(serviceTypes, eq(services.typeId, serviceTypes.id))
        .leftJoin(serviceStatuses, eq(services.statusId, serviceStatuses.id))
        .leftJoin(servicePriorities, eq(services.priorityId, servicePriorities.id))
        .leftJoin(patients, eq(services.patientId, patients.id))
        .orderBy(desc(services.createdAt)),
      db.select({ id: serviceFields.id, key: serviceFields.key, serviceTypeId: serviceFields.serviceTypeId }).from(serviceFields),
      db
        .select({
          id: workflowSteps.id,
          workflowId: workflowSteps.workflowId,
          orderIdx: workflowSteps.orderIdx,
        })
        .from(workflowSteps)
        .orderBy(asc(workflowSteps.orderIdx)),
    ]);

    const fieldsByType = new Map<number, { key: string }[]>();
    for (const field of todosLosCampos) {
      const typeId = Number(field.serviceTypeId);
      const list = fieldsByType.get(typeId);
      if (list) list.push({ key: field.key });
      else fieldsByType.set(typeId, [{ key: field.key }]);
    }

    const stepsByWorkflow = new Map<number, { id: number }[]>();
    for (const step of todosLosPasos) {
      const workflowId = Number(step.workflowId);
      const list = stepsByWorkflow.get(workflowId);
      if (list) list.push({ id: Number(step.id) });
      else stepsByWorkflow.set(workflowId, [{ id: Number(step.id) }]);
    }

    const progressFromFieldsOrWorkflow = (servicio: (typeof listaServicios)[number]): number => {
      if (servicio.typeId) {
        const campos = fieldsByType.get(Number(servicio.typeId)) ?? [];
        if (campos.length > 0) {
          const valores = (servicio.values || {}) as Record<string, unknown>;
          const camposCompletados = campos.filter((campo) => {
            const valor = valores[campo.key];
            return valor !== undefined && valor !== null && valor !== "";
          });
          return Math.round((camposCompletados.length / campos.length) * 100);
        }
      }

      if (servicio.workflowId && servicio.workflowStepId) {
        const pasos = stepsByWorkflow.get(Number(servicio.workflowId)) ?? [];
        if (pasos.length > 0) {
          const pasoActualIndex = pasos.findIndex(
            (paso) => paso.id === Number(servicio.workflowStepId)
          );
          if (pasoActualIndex >= 0) {
            return Math.round(((pasoActualIndex + 1) / pasos.length) * 100);
          }
        }
      }

      return 0;
    };

    const serviciosConProgresoIndividual = listaServicios.map((servicio) => ({
      ...servicio,
      progressValue: progressFromFieldsOrWorkflow(servicio),
    }));

    const progresoCombinadoMap = new Map<number, number>();
    const childrenByParent = new Map<number, typeof serviciosConProgresoIndividual>();
    for (const servicio of serviciosConProgresoIndividual) {
      if (servicio.parentId == null) continue;
      const parentId = Number(servicio.parentId);
      const list = childrenByParent.get(parentId);
      if (list) list.push(servicio);
      else childrenByParent.set(parentId, [servicio]);
    }

    const calcularProgresoCombinado = (servicioId: number): number => {
      if (progresoCombinadoMap.has(servicioId)) {
        return progresoCombinadoMap.get(servicioId)!;
      }

      const servicio = serviciosConProgresoIndividual.find((item) => item.id === servicioId);
      if (!servicio) {
        progresoCombinadoMap.set(servicioId, 0);
        return 0;
      }

      const hijos = childrenByParent.get(servicioId) ?? [];
      if (hijos.length === 0) {
        const progreso = servicio.progressValue || 0;
        progresoCombinadoMap.set(servicioId, progreso);
        return progreso;
      }

      const progresoHijos = hijos.map((hijo) => calcularProgresoCombinado(hijo.id));
      const promedioHijos = Math.round(
        progresoHijos.reduce((sum, prog) => sum + prog, 0) / progresoHijos.length
      );
      const progresoPropio = servicio.progressValue || 0;
      const progresoCombinado = Math.round((progresoPropio + promedioHijos) / 2);
      progresoCombinadoMap.set(servicioId, progresoCombinado);
      return progresoCombinado;
    };

    const serviciosConProgreso = serviciosConProgresoIndividual.map((servicio) => {
      const hijos = childrenByParent.get(servicio.id) ?? [];
      if (hijos.length > 0) {
        return {
          ...servicio,
          progressValue: calcularProgresoCombinado(servicio.id),
        };
      }
      return servicio;
    });

    const response = NextResponse.json(serviciosConProgreso);
    if (isDemoReadOnly()) {
      response.headers.set("Cache-Control", "private, max-age=30");
    }
    return response;
  } catch (error) {
    console.error("Error al obtener servicios:", error);
    const detail = error instanceof Error ? error.message : String(error);
    return NextResponse.json({ error: "Error al obtener servicios", detail }, { status: 500 });
  }
}

// POST /api/servicios
export async function POST(request: Request) {
  try {
    const session = await auth.api.getSession({ headers: request.headers });
    if (!session?.user) {
      return NextResponse.json({ error: "No autenticado" }, { status: 401 });
    }

    const body = await request.json();

    const { servicioSchema } = await import("@/lib/validations");
    const validationResult = servicioSchema.safeParse(body);

    if (!validationResult.success) {
      return NextResponse.json(
        {
          error: "Datos inválidos",
          details: validationResult.error.issues,
        },
        { status: 400 }
      );
    }

    const validatedData = validationResult.data;

    const key = `SRV-${randomUUID()}`;

    const nuevoServicio = await db
      .insert(services)
      .values({
        key,
        typeId: validatedData.typeId,
        title: validatedData.title,
        description: validatedData.description || null,
        statusId: validatedData.statusId,
        priorityId: validatedData.priorityId || null,
        patientId: validatedData.patientId || null,
        parentId: validatedData.parentId || null,
        requesterId: null,
        assigneeId: validatedData.assigneeId || null,
        teamId: validatedData.teamId || null,
        dueAt: validatedData.dueAt ? new Date(validatedData.dueAt) : null,
        values: validatedData.values ?? null,
      })
      .returning();

    return NextResponse.json(nuevoServicio[0]);
  } catch (error) {
    console.error("Error al crear servicio:", error);
    return NextResponse.json({ error: "Error al crear servicio" }, { status: 500 });
  }
}
