import { and, asc, desc, eq, sql } from "drizzle-orm";
import { NextResponse } from "next/server";
import {
  patients,
  serviceEntries,
  serviceFields,
  servicePriorities,
  serviceStatuses,
  services,
  serviceTypes,
  workflowSteps,
} from "@/db/schema";
import { logServiceAudit } from "@/lib/audit";
import { auth } from "@/lib/auth";
import { db } from "@/lib/db";
import { isDemoReadOnly } from "@/lib/demo-mode";
import { getPublicTableColumns } from "@/lib/schema-columns";
import { isCompletedServiceStatus } from "@/lib/service-status";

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

    const serviceColsSet = await getPublicTableColumns("service");
    const hasWorkflowId = serviceColsSet.has("workflow_id");
    const hasWorkflowStepId = serviceColsSet.has("workflow_step_id");

    const servicioBase = await db
      .select({
        id: services.id,
        key: services.key,
        typeId: services.typeId,
        title: services.title,
        description: services.description,
        statusId: services.statusId,
        priorityId: services.priorityId,
        patientId: services.patientId,
        requesterId: services.requesterId,
        assigneeId: services.assigneeId,
        teamId: services.teamId,
        parentId: services.parentId,
        workflowId: hasWorkflowId ? services.workflowId : (sql`null` as any),
        workflowStepId: hasWorkflowStepId ? services.workflowStepId : (sql`null` as any),
        values: services.values,
        createdAt: services.createdAt,
        updatedAt: services.updatedAt,
        dueAt: services.dueAt,
        closedAt: services.closedAt,
      })
      .from(services)
      .where(eq(services.id, id))
      .limit(1);

    if (servicioBase.length === 0) {
      return NextResponse.json({ error: "Servicio no encontrado" }, { status: 404 });
    }

    const servicio = servicioBase[0];
    const patientIdNum =
      servicio.patientId == null
        ? null
        : Number(servicio.patientId);

    const empty: never[] = [];
    const [tipo, estado, prioridad, paciente] = await Promise.all([
      servicio.typeId
        ? db.select().from(serviceTypes).where(eq(serviceTypes.id, servicio.typeId)).limit(1)
        : empty,
      servicio.statusId
        ? db
            .select()
            .from(serviceStatuses)
            .where(eq(serviceStatuses.id, servicio.statusId))
            .limit(1)
        : empty,
      servicio.priorityId
        ? db
            .select()
            .from(servicePriorities)
            .where(eq(servicePriorities.id, servicio.priorityId))
            .limit(1)
        : empty,
      patientIdNum && !Number.isNaN(patientIdNum) && patientIdNum > 0
        ? db.select().from(patients).where(eq(patients.id, patientIdNum)).limit(1)
        : empty,
    ]);

    const response = NextResponse.json({
      ...servicio,
      typeName: tipo[0]?.name || null,
      typeKey: tipo[0]?.key || null,
      statusName: estado[0]?.name || null,
      statusKey: estado[0]?.key || null,
      priorityName: prioridad[0]?.name || null,
      priorityKey: prioridad[0]?.key || null,
      patient: paciente[0] || null,
    });
    if (isDemoReadOnly()) {
      response.headers.set("Cache-Control", "private, max-age=30");
    }
    return response;
  } catch (error) {
    console.error("Error al obtener servicio:", error);
    const errorMessage = error instanceof Error ? error.message : "Error desconocido";
    return NextResponse.json(
      { error: `Error al obtener servicio: ${errorMessage}` },
      { status: 500 }
    );
  }
}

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


    // Validar datos de entrada
    const { servicioSchema } = await import("@/lib/validations");


    // Obtener servicio actual para completar datos faltantes en la validación
    const servicioActual = await db.select().from(services).where(eq(services.id, id)).limit(1);

    if (servicioActual.length === 0) {
      return NextResponse.json({ error: "Servicio no encontrado" }, { status: 404 });
    }

    // Combinar datos del servicio actual con los nuevos para validación
    // Convertir bigint a number y manejar null/undefined correctamente
    const servicio = servicioActual[0];


    const typeIdValue = body.typeId ?? Number(servicio.typeId);
    const statusIdValue = body.statusId ?? Number(servicio.statusId);

    // Función auxiliar para validar campos obligatorios
    const validarCamposObligatoriosParaCompletado = async (
      estadoId: number,
      valuesCombinados: Record<string, any>
    ) => {


      const estado = await db
        .select()
        .from(serviceStatuses)
        .where(eq(serviceStatuses.id, estadoId))
        .limit(1);


      // Solo validar para estados completados (resolved, closed, completado, pero no cancelled)
      const esEstadoCompletado = estado.length > 0 && isCompletedServiceStatus(estado[0]);

      if (!esEstadoCompletado) {

        return { valido: true, camposFaltantes: [] };
      }

      const [ultimoRegistro] = await db
        .select({ values: serviceEntries.values })
        .from(serviceEntries)
        .where(eq(serviceEntries.serviceId, id))
        .orderBy(desc(serviceEntries.createdAt), desc(serviceEntries.id))
        .limit(1);
      const camposRegistrados = { ...ultimoRegistro?.values, ...valuesCombinados };

      // Obtener campos obligatorios del tipo de servicio
      const camposObligatorios = await db
        .select()
        .from(serviceFields)
        .where(
          and(
            eq(serviceFields.serviceTypeId, Number(typeIdValue)),
            eq(serviceFields.isRequired, true)
          )
        );


      // Verificar que todos los campos obligatorios estén completos
      const camposFaltantes: string[] = [];
      camposObligatorios.forEach((campo) => {
        const valor = camposRegistrados[campo.key];
        const estaVacio =
          valor === undefined ||
          valor === null ||
          valor === "" ||
          (Array.isArray(valor) && valor.length === 0);

        if (estaVacio) {
          camposFaltantes.push(campo.name);
        }
      });


      return { valido: camposFaltantes.length === 0, camposFaltantes };
    };

    // Obtener valores combinados (existentes + nuevos)
    const valuesActuales = (servicio.values || {}) as Record<string, any>;
    const nuevosValues = (body.values || {}) as Record<string, any>;
    const valuesCombinados = {
      ...(typeof valuesActuales === "object" && valuesActuales !== null ? valuesActuales : {}),
      ...(typeof nuevosValues === "object" && nuevosValues !== null ? nuevosValues : {}),
    };

    // Determinar el estado final (el que se está intentando establecer)
    const estadoFinalId = body.statusId !== undefined ? statusIdValue : Number(servicio.statusId);


    // Validar campos obligatorios si el estado final es completado
    if (estadoFinalId && (body.statusId !== undefined || body.values !== undefined || body.typeId !== undefined)) {
      const validacion = await validarCamposObligatoriosParaCompletado(
        estadoFinalId,
        valuesCombinados
      );

      if (!validacion.valido) {

        return NextResponse.json(
          {
            error: "No se puede completar el servicio",
            message: `Debe completar todos los campos obligatorios antes de completar el servicio. Campos faltantes:\n${validacion.camposFaltantes.map((campo) => `• ${campo}`).join("\n")}`,
            camposFaltantes: validacion.camposFaltantes,
          },
          { status: 400 }
        );
      }

      // Validar que todos los hijos estén completados antes de completar el servicio padre
      const estadoFinal = await db
        .select()
        .from(serviceStatuses)
        .where(eq(serviceStatuses.id, estadoFinalId))
        .limit(1);

      const esEstadoCompletado =
        estadoFinal.length > 0 && isCompletedServiceStatus(estadoFinal[0]);

      if (esEstadoCompletado) {
        // Obtener todos los hijos del servicio con sus estados
        const hijos = await db
          .select({
            id: services.id,
            title: services.title,
            statusId: services.statusId,
            statusKey: serviceStatuses.key,
            statusCategory: serviceStatuses.category,
          })
          .from(services)
          .leftJoin(serviceStatuses, eq(services.statusId, serviceStatuses.id))
          .where(eq(services.parentId, id));

        if (hijos.length > 0) {
          // Verificar que todos los hijos estén completados
          const hijosIncompletos: string[] = [];

          for (const hijo of hijos) {
            const esHijoCompletado = isCompletedServiceStatus({
              key: hijo.statusKey,
              category: hijo.statusCategory,
            });

            if (!esHijoCompletado) {
              hijosIncompletos.push(hijo.title);
            }
          }

          if (hijosIncompletos.length > 0) {
            return NextResponse.json(
              {
                error: "No se puede completar el servicio",
                message: `Debe completar todos los servicios hijos antes de completar este servicio. Servicios pendientes: ${hijosIncompletos.join(", ")}`,
                hijosIncompletos: hijosIncompletos,
              },
              { status: 400 }
            );
          }
        }
      }
    }


    const datosParaValidar = {
      typeId: typeIdValue,
      title: body.title ?? servicio.title,
      description:
        body.description !== undefined ? body.description ?? undefined : servicio.description || undefined,
      statusId: statusIdValue,
      priorityId:
        body.priorityId !== undefined
          ? body.priorityId === null || body.priorityId === ""
            ? undefined
            : Number(body.priorityId)
          : servicio.priorityId
            ? Number(servicio.priorityId)
            : undefined,
      patientId:
        body.patientId !== undefined
          ? body.patientId === null || body.patientId === ""
            ? undefined
            : Number(body.patientId)
          : servicio.patientId
            ? Number(servicio.patientId)
            : undefined,
      assigneeId:
        body.assigneeId !== undefined
          ? body.assigneeId === null || body.assigneeId === ""
            ? undefined
            : body.assigneeId
          : servicio.assigneeId
            ? servicio.assigneeId
            : undefined,
      teamId:
        body.teamId !== undefined
          ? body.teamId === null || body.teamId === ""
            ? null
            : Number(body.teamId)
          : servicio.teamId
            ? Number(servicio.teamId)
            : null,
      parentId:
        body.parentId !== undefined
          ? body.parentId === null || body.parentId === ""
            ? null
            : Number(body.parentId)
          : servicio.parentId
            ? Number(servicio.parentId)
            : null,
      dueAt: body.dueAt ?? undefined,
      values: body.values ?? undefined,
    };


    // Limpiar undefined explícitamente antes de validar
    const datosLimpios: Record<string, any> = {};
    Object.keys(datosParaValidar).forEach((key) => {
      if (datosParaValidar[key as keyof typeof datosParaValidar] !== undefined) {
        datosLimpios[key] = datosParaValidar[key as keyof typeof datosParaValidar];
      }
    });


    let validationResult: ReturnType<typeof servicioSchema.safeParse> | null = null;
    try {
      validationResult = servicioSchema.safeParse(datosLimpios);

    } catch (parseError) {

      throw parseError;
    }

    if (!validationResult || !validationResult.success) {
      return NextResponse.json(
        {
          error: "Datos inválidos",
          details: validationResult?.error?.issues ?? [],
        },
        { status: 400 }
      );
    }

    const validatedData = validationResult.data;
    const dueAt = validatedData.dueAt ? new Date(validatedData.dueAt) : null;
    if (dueAt && Number.isNaN(dueAt.getTime())) {
      return NextResponse.json({ error: "Fecha de vencimiento inválida" }, { status: 400 });
    }

    // Los valuesCombinados ya se calcularon arriba en la validación

    // Verificar si debemos avanzar el workflow
    let nuevoWorkflowStepId = servicio.workflowStepId;

    if (servicio.workflowId && servicio.workflowStepId && body.values) {
      try {
        // Obtener campos requeridos del tipo de servicio
        const camposRequeridos = await db
          .select()
          .from(serviceFields)
          .where(
            and(
              eq(serviceFields.serviceTypeId, Number(servicio.typeId)),
              eq(serviceFields.isRequired, true)
            )
          );

        // Verificar si todos los campos requeridos están completos
        const todosCompletos = camposRequeridos.every((campo) => {
          const valor = valuesCombinados[campo.key];
          return valor !== undefined && valor !== null && valor !== "";
        });

        if (todosCompletos && camposRequeridos.length > 0) {
          // Obtener todos los pasos del workflow ordenados
          const todosLosPasos = await db
            .select()
            .from(workflowSteps)
            .where(eq(workflowSteps.workflowId, servicio.workflowId))
            .orderBy(asc(workflowSteps.orderIdx));

          // Encontrar el paso actual
          const pasoActualIndex = todosLosPasos.findIndex(
            (paso) => paso.id === servicio.workflowStepId
          );

          // Avanzar al siguiente paso si existe
          if (pasoActualIndex >= 0 && pasoActualIndex < todosLosPasos.length - 1) {
            nuevoWorkflowStepId = todosLosPasos[pasoActualIndex + 1].id;
          }
        }
      } catch (error) {
        console.error("Error al verificar avance de workflow:", error);
        // Continuar sin actualizar el workflowStepId si hay error
      }
    }

    const servicioActualizado = await db
      .update(services)
      .set({
        typeId: body.typeId === undefined ? undefined : validatedData.typeId,
        title: body.title === undefined ? undefined : validatedData.title,
        description: body.description === undefined ? undefined : validatedData.description || null,
        statusId: body.statusId === undefined ? undefined : validatedData.statusId,
        priorityId: body.priorityId === undefined ? undefined : validatedData.priorityId ?? null,
        patientId: body.patientId === undefined ? undefined : validatedData.patientId ?? null,
        parentId: body.parentId === undefined ? undefined : validatedData.parentId ?? null,
        assigneeId: body.assigneeId === undefined ? undefined : validatedData.assigneeId ?? null,
        teamId: body.teamId === undefined ? undefined : validatedData.teamId ?? null,
        dueAt: body.dueAt === undefined ? undefined : dueAt,
        values: body.values === undefined ? undefined : Object.keys(valuesCombinados).length > 0 ? valuesCombinados : null,
        workflowStepId: nuevoWorkflowStepId === servicio.workflowStepId ? undefined : nuevoWorkflowStepId,
        updatedAt: new Date(),
      })
      .where(eq(services.id, id))
      .returning();


    if (servicioActualizado.length === 0) {
      return NextResponse.json({ error: "Servicio no encontrado" }, { status: 404 });
    }

    // Registrar cambios en el log de auditoría
    try {
      const cambios: Record<string, any> = {};

      // Detectar cambios de estado
      if (body.statusId !== undefined && Number(servicio.statusId) !== statusIdValue) {
        const estadoAnterior = await db
          .select()
          .from(serviceStatuses)
          .where(eq(serviceStatuses.id, Number(servicio.statusId)))
          .limit(1);
        const estadoNuevo = await db
          .select()
          .from(serviceStatuses)
          .where(eq(serviceStatuses.id, statusIdValue))
          .limit(1);
        cambios.status = {
          anterior: estadoAnterior[0]?.name || null,
          nuevo: estadoNuevo[0]?.name || null,
        };
      }

      // Detectar cambios en valores con detalles específicos
      if (body.values && typeof body.values === "object") {
        const valoresAnteriores = (servicio.values || {}) as Record<string, any>;
        const valoresNuevos = (body.values || {}) as Record<string, any>;
        const cambiosEnValores: Record<string, any> = {};

        // Detectar cambios en campos
        Object.keys(valoresNuevos).forEach((key) => {
          const valorAnterior = valoresAnteriores[key];
          const valorNuevo = valoresNuevos[key];

          // Solo registrar si hay un cambio real
          if (JSON.stringify(valorAnterior) !== JSON.stringify(valorNuevo)) {
            cambiosEnValores[key] = {
              anterior: valorAnterior,
              nuevo: valorNuevo,
            };
          }
        });

        if (Object.keys(cambiosEnValores).length > 0) {
          cambios.values = cambiosEnValores;
        }
      }

      // Detectar otros cambios
      if (body.title !== undefined && body.title !== servicio.title) {
        cambios.title = { anterior: servicio.title, nuevo: body.title };
      }
      if (body.description !== undefined && body.description !== servicio.description) {
        cambios.description = "actualizado";
      }

      if (Object.keys(cambios).length > 0) {
        await logServiceAudit({
          serviceId: id,
          eventType: "service.updated",
          payload: cambios,
          actorEmail: session.user.email || null,
        });
      }
    } catch (error) {
      console.error("Error al registrar auditoría:", error);
      // No fallar la petición si falla el log
    }

    return NextResponse.json(servicioActualizado[0]);
  } catch (error) {
    console.error("Error al actualizar servicio:", error);
    return NextResponse.json({ error: "Error al actualizar servicio" }, { status: 500 });
  }
}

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

    await db.delete(services).where(eq(services.id, id));
    return NextResponse.json({ success: true });
  } catch (error) {
    console.error("Error al eliminar servicio:", error);
    return NextResponse.json({ error: "Error al eliminar servicio" }, { status: 500 });
  }
}
