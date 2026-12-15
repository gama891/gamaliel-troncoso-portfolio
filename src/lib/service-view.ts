import { asc, desc, eq, inArray, sql } from "drizzle-orm";
import {
  patients,
  serviceEntries,
  serviceFieldOptions,
  serviceFields,
  servicePriorities,
  serviceStatuses,
  services,
  serviceTypes,
  teamMembers,
  teams,
  user,
  users,
} from "@/db/schema";
import { db } from "@/lib/db";
import { getPublicTableColumns } from "@/lib/schema-columns";
import type { ServiceViewPayload } from "@/lib/service-view-types";

export type ServiceViewData = ServiceViewPayload;

export async function getServiceViewData(
  id: number,
  options: { tree?: boolean } = {}
): Promise<ServiceViewData | null> {
  const tree = options.tree !== false;
  const [serviceCols, entryCols] = await Promise.all([
    getPublicTableColumns("service"),
    getPublicTableColumns("service_entry"),
  ]);
  const hasWorkflowId = serviceCols.has("workflow_id");
  const hasWorkflowStepId = serviceCols.has("workflow_step_id");
  const hasCreatedBy = entryCols.has("created_by");
  const hasCreatedAt = entryCols.has("created_at");
  const hasUpdatedAt = entryCols.has("updated_at");

  const [servicioBase] = await db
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

  if (!servicioBase) return null;

  const patientIdNum = servicioBase.patientId == null ? null : Number(servicioBase.patientId);

  const childrenQuery = db
    .select({
      id: services.id,
      key: services.key,
      title: services.title,
      parentId: services.parentId,
      typeName: serviceTypes.name,
      recordCount: sql<number>`(select count(*) from ${serviceEntries} where ${serviceEntries.serviceId} = ${services.id})`.mapWith(
        Number
      ),
      statusName: serviceStatuses.name,
      statusKey: serviceStatuses.key,
      priorityName: servicePriorities.name,
      priorityKey: servicePriorities.key,
    })
    .from(services)
    .leftJoin(serviceStatuses, eq(services.statusId, serviceStatuses.id))
    .leftJoin(servicePriorities, eq(services.priorityId, servicePriorities.id))
    .leftJoin(serviceTypes, eq(services.typeId, serviceTypes.id))
    .where(
      tree
        ? sql`${services.id} in (
            with recursive branch(id) as (
              select id from service where id = ${id}
              union
              select child.id from service child join branch on child.parent_id = branch.id
            )
            select id from branch where id <> ${id}
          )`
        : eq(services.parentId, id)
    )
    .orderBy(asc(services.createdAt), asc(services.id));

  const entriesQuery = hasCreatedBy
    ? db
        .select({
          id: serviceEntries.id,
          serviceId: serviceEntries.serviceId,
          serviceTitle: services.title,
          serviceKey: services.key,
          typeId: services.typeId,
          values: serviceEntries.values,
          createdBy: serviceEntries.createdBy,
          createdAt: hasCreatedAt ? serviceEntries.createdAt : (sql`null` as any),
          updatedAt: hasUpdatedAt ? serviceEntries.updatedAt : (sql`null` as any),
          creatorName: user.name,
          creatorEmail: user.email,
        })
        .from(serviceEntries)
        .innerJoin(services, eq(serviceEntries.serviceId, services.id))
        .leftJoin(user, eq(serviceEntries.createdBy, user.id))
        .where(eq(serviceEntries.serviceId, id))
        .orderBy(hasCreatedAt ? desc(serviceEntries.createdAt) : desc(serviceEntries.id))
    : db
        .select({
          id: serviceEntries.id,
          serviceId: serviceEntries.serviceId,
          serviceTitle: services.title,
          serviceKey: services.key,
          typeId: services.typeId,
          values: serviceEntries.values,
          createdBy: sql`null` as any,
          createdAt: sql`null` as any,
          updatedAt: sql`null` as any,
          creatorName: sql`null` as any,
          creatorEmail: sql`null` as any,
        })
        .from(serviceEntries)
        .innerJoin(services, eq(serviceEntries.serviceId, services.id))
        .where(eq(serviceEntries.serviceId, id))
        .orderBy(desc(serviceEntries.id));

  const [tipo, estado, prioridad, paciente, children, entries, estados, campos, teamRow] =
    await Promise.all([
      servicioBase.typeId
        ? db.select().from(serviceTypes).where(eq(serviceTypes.id, servicioBase.typeId)).limit(1)
        : Promise.resolve([]),
      servicioBase.statusId
        ? db
            .select()
            .from(serviceStatuses)
            .where(eq(serviceStatuses.id, servicioBase.statusId))
            .limit(1)
        : Promise.resolve([]),
      servicioBase.priorityId
        ? db
            .select()
            .from(servicePriorities)
            .where(eq(servicePriorities.id, servicioBase.priorityId))
            .limit(1)
        : Promise.resolve([]),
      patientIdNum && !Number.isNaN(patientIdNum) && patientIdNum > 0
        ? db.select().from(patients).where(eq(patients.id, patientIdNum)).limit(1)
        : Promise.resolve([]),
      childrenQuery,
      entriesQuery,
      db
        .select()
        .from(serviceStatuses)
        .where(eq(serviceStatuses.isActive, true))
        .orderBy(asc(serviceStatuses.id)),
      servicioBase.typeId
        ? db
            .select()
            .from(serviceFields)
            .where(eq(serviceFields.serviceTypeId, Number(servicioBase.typeId)))
            .orderBy(asc(serviceFields.orderIdx))
        : Promise.resolve([]),
      servicioBase.teamId
        ? db
            .select({
              id: teams.id,
              name: teams.name,
              description: teams.description,
              serviceTypeId: teams.serviceTypeId,
              isActive: teams.isActive,
              createdAt: teams.createdAt,
              serviceTypeName: serviceTypes.name,
            })
            .from(teams)
            .leftJoin(serviceTypes, eq(teams.serviceTypeId, serviceTypes.id))
            .where(eq(teams.id, servicioBase.teamId))
            .limit(1)
        : Promise.resolve([]),
    ]);

  const estadosUnicos = estados.filter(
    (item, index, self) => index === self.findIndex((other) => other.id === item.id)
  );
  const camposBase = campos.filter(
    (campo, index, self) =>
      index === self.findIndex((other) => other.id === campo.id && other.key === campo.key)
  );

  const fieldIds = camposBase.map((campo) => Number(campo.id));
  const emptyOptions: (typeof serviceFieldOptions.$inferSelect)[] = [];
  const [allOptions, teamMembersRows] = await Promise.all([
    fieldIds.length > 0
      ? db
          .select()
          .from(serviceFieldOptions)
          .where(inArray(serviceFieldOptions.fieldId, fieldIds))
          .orderBy(asc(serviceFieldOptions.orderIdx))
      : Promise.resolve(emptyOptions),
    teamRow[0]
      ? db
          .select({
            userId: teamMembers.userId,
            role: teamMembers.role,
            orderIdx: teamMembers.orderIdx,
            fullName: users.fullName,
            specialty: users.specialty,
            email: users.email,
          })
          .from(teamMembers)
          .innerJoin(users, eq(teamMembers.userId, users.id))
          .where(eq(teamMembers.teamId, teamRow[0].id))
          .orderBy(teamMembers.orderIdx)
      : Promise.resolve(
          [] as Array<{
            userId: string;
            role: string | null;
            orderIdx: number | null;
            fullName: string | null;
            specialty: string | null;
            email: string | null;
          }>
        ),
  ]);

  const optionsByField = new Map<number, (typeof serviceFieldOptions.$inferSelect)[]>();
  for (const option of allOptions) {
    const fieldId = Number(option.fieldId);
    const list = optionsByField.get(fieldId);
    if (list) list.push(option);
    else optionsByField.set(fieldId, [option]);
  }

  let ancestors: Array<{ id: number; title: string; key: string }> = [];
  if (servicioBase.parentId != null) {
    const ancestorResult = await db.execute(sql`
      with recursive chain as (
        select id, title, key, parent_id, 0 as depth
        from service
        where id = ${id}
        union all
        select parent.id, parent.title, parent.key, parent.parent_id, chain.depth + 1
        from service parent
        inner join chain on parent.id = chain.parent_id
        where chain.depth < 10
      )
      select id, title, key
      from chain
      where id <> ${id}
      order by depth desc
    `);
    ancestors =
      (
        ancestorResult as unknown as {
          rows?: Array<{ id: number; title: string; key: string }>;
        }
      ).rows ?? [];
  }

  return {
    service: {
      ...servicioBase,
      typeName: tipo[0]?.name || null,
      typeKey: tipo[0]?.key || null,
      statusName: estado[0]?.name || null,
      statusKey: estado[0]?.key || null,
      priorityName: prioridad[0]?.name || null,
      priorityKey: prioridad[0]?.key || null,
      patient: paciente[0] || null,
    },
    children,
    entries,
    estados: estadosUnicos,
    campos: camposBase.map((campo) => ({
      ...campo,
      options: optionsByField.get(Number(campo.id)) ?? [],
    })),
    team: teamRow[0] ? { ...teamRow[0], members: teamMembersRows } : null,
    ancestors,
  } as ServiceViewPayload;
}
