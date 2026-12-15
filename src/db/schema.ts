import {
  bigint,
  bigserial,
  boolean,
  date,
  foreignKey,
  integer,
  jsonb,
  pgTable,
  primaryKey,
  text,
  timestamp,
  uniqueIndex,
  varchar,
} from "drizzle-orm/pg-core";

const bigSerial = <TName extends string>(name: TName) =>
  bigserial(name, { mode: "number" as const });

const bigInt = <TName extends string>(name: TName) => bigint(name, { mode: "number" as const });

/**
 * 1. Tablas de configuración / catálogos
 */

export const serviceStatuses = pgTable("service_status", {
  id: bigSerial("id").primaryKey(),
  key: varchar("key", { length: 50 }).notNull().unique(),
  name: varchar("name", { length: 100 }).notNull(),
  category: varchar("category", { length: 50 }),
  isActive: boolean("is_active").notNull().default(true),
});

export const serviceTypes = pgTable("service_type", {
  id: bigSerial("id").primaryKey(),
  key: varchar("key", { length: 50 }).notNull().unique(),
  name: varchar("name", { length: 100 }).notNull(),
  description: text("description"),
  isActive: boolean("is_active").notNull().default(true),
  defaultStatusId: bigInt("default_status_id").references(() => serviceStatuses.id),
  icon: varchar("icon", { length: 100 }),
  definition: jsonb("definition"), // Esquema/definición de campos personalizados
});

export const servicePriorities = pgTable("service_priority", {
  id: bigSerial("id").primaryKey(),
  key: varchar("key", { length: 50 }).notNull().unique(),
  name: varchar("name", { length: 100 }).notNull(),
  orderIdx: integer("order_idx").notNull(),
});

/**
 * 2. Tablas de contexto (personas)
 */

export const patients = pgTable("patient", {
  id: bigSerial("id").primaryKey(),
  externalId: varchar("external_id", { length: 50 }).unique(),
  firstName: varchar("first_name", { length: 100 }),
  lastName: varchar("last_name", { length: 201 }),
  maternalLastName: varchar("maternal_last_name", { length: 100 }),
  dateOfBirth: date("date_of_birth"),
  gender: varchar("gender", { length: 20 }),
  identifier: varchar("identifier", { length: 50 }),
  // Campos adicionales para compatibilidad con el sistema médico
  rut: varchar("rut", { length: 50 }),
  pasaporte: varchar("pasaporte", { length: 50 }),
  email: varchar("email", { length: 255 }),
  phoneMobile: varchar("phone_mobile", { length: 20 }),
  phoneFixed: varchar("phone_fixed", { length: 20 }),
  address: varchar("address", { length: 255 }),
  district: varchar("district", { length: 100 }),
  maritalStatus: varchar("marital_status", { length: 20 }),
  city: varchar("city", { length: 100 }),
  region: varchar("region", { length: 100 }),
  medicalRecordNumber: varchar("medical_record_number", { length: 50 }),
  insurance: varchar("insurance", { length: 50 }),
  bloodType: varchar("blood_type", { length: 10 }),
  allergies: text("allergies"),
  medicalHistory: text("medical_history"),
  emergencyContactName: varchar("emergency_contact_name", { length: 150 }),
  emergencyContactPhone: varchar("emergency_contact_phone", { length: 20 }),
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).defaultNow(),
});

// Tabla del sistema de negocio - renombrada a "app_user" para evitar conflicto con Better Auth
export const users = pgTable("app_user", {
  id: bigSerial("id").primaryKey(),
  username: varchar("username", { length: 100 }).notNull().unique(),
  fullName: varchar("full_name", { length: 200 }),
  email: varchar("email", { length: 200 }).unique(),
  role: varchar("role", { length: 50 }), // Rol del sistema (admin, user, etc.)
  specialty: varchar("specialty", { length: 100 }), // Especialidad médica (Médico, Anestesista, Enfermero, etc.)
  professionalId: varchar("professional_id", { length: 50 }), // RUT profesional, número de colegio, etc.
  isActive: boolean("is_active").notNull().default(true),
});

export const teams = pgTable("team", {
  id: bigSerial("id").primaryKey(),
  name: varchar("name", { length: 100 }).notNull(),
  description: text("description"), // Descripción opcional del equipo
  serviceTypeId: bigInt("service_type_id").references(() => serviceTypes.id), // Tipo de servicio asociado (opcional)
  isActive: boolean("is_active").notNull().default(true),
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow(),
  createdBy: bigInt("created_by").references(() => users.id),
});

export const teamMembers = pgTable(
  "team_member",
  {
    teamId: bigInt("team_id")
      .notNull()
      .references(() => teams.id, { onDelete: "cascade" }),
    userId: bigInt("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    role: varchar("role", { length: 50 }), // Rol dentro del equipo (Líder, Miembro, etc.)
    orderIdx: integer("order_idx").default(0), // Orden de visualización
  },
  (table) => ({
    pk: primaryKey({ columns: [table.teamId, table.userId] }),
  })
);

/**
 * 3. Workflows
 */

export const workflows = pgTable(
  "workflow",
  {
    id: bigSerial("id").primaryKey(),
    key: varchar("key", { length: 100 }).notNull().unique(),
    name: varchar("name", { length: 150 }).notNull(),
    description: text("description"),
    version: integer("version").notNull().default(1),
    definition: jsonb("definition"), // JSON Schema / bpmn-lite
    isActive: boolean("is_active").notNull().default(true),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => ({
    keyVersionUnique: uniqueIndex("workflow_key_version_unique").on(table.key, table.version),
  })
);

export const workflowSteps = pgTable(
  "workflow_step",
  {
    id: bigSerial("id").primaryKey(),
    workflowId: bigInt("workflow_id")
      .notNull()
      .references(() => workflows.id, { onDelete: "cascade" }),
    key: varchar("key", { length: 100 }).notNull(),
    title: varchar("title", { length: 150 }).notNull(),
    type: varchar("type", { length: 50 }).notNull(), // task | decision | wait | notification
    description: text("description"),
    orderIdx: integer("order_idx").notNull().default(1),
    config: jsonb("config"), // Config específica del paso (SLA, notificaciones, etc.)
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => ({
    stepUnique: uniqueIndex("workflow_step_unique").on(table.workflowId, table.key),
  })
);

export const workflowTransitions = pgTable("workflow_transition", {
  id: bigSerial("id").primaryKey(),
  workflowId: bigInt("workflow_id")
    .notNull()
    .references(() => workflows.id, { onDelete: "cascade" }),
  fromStepId: bigInt("from_step_id")
    .notNull()
    .references(() => workflowSteps.id, { onDelete: "cascade" }),
  toStepId: bigInt("to_step_id")
    .notNull()
    .references(() => workflowSteps.id, { onDelete: "cascade" }),
  condition: jsonb("condition"), // Reglas para ramas de decisión
  orderIdx: integer("order_idx").notNull().default(1),
});

/**
 * 4. Núcleo de servicios: service
 *
 * NOTA: Los esquemas ahora están fusionados en serviceTypes.definition
 * La tabla schemas sigue disponible para compatibilidad con código existente.
 */

export const schemas = pgTable(
  "schema",
  {
    id: bigSerial("id").primaryKey(),
    key: varchar("key", { length: 100 }).notNull(),
    name: varchar("name", { length: 150 }).notNull(),
    description: text("description"),
    version: integer("version").notNull().default(1),
    definition: jsonb("definition").notNull(),
    isActive: boolean("is_active").notNull().default(true),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    deactivatedAt: timestamp("deactivated_at", { withTimezone: true }),
  },
  (table) => ({
    keyVersionUnique: uniqueIndex("schema_key_version_unique").on(table.key, table.version),
  })
);

export const services = pgTable(
  "service",
  {
    id: bigSerial("id").primaryKey(),
    key: varchar("key", { length: 50 }).notNull().unique(),
    typeId: bigInt("type_id")
      .notNull()
      .references(() => serviceTypes.id),
    title: varchar("title", { length: 255 }).notNull(),
    description: text("description"),

    statusId: bigInt("status_id")
      .notNull()
      .references(() => serviceStatuses.id),
    priorityId: bigInt("priority_id").references(() => servicePriorities.id),
    patientId: bigInt("patient_id").references(() => patients.id),
    requesterId: text("requester_id").references(() => user.id),
    assigneeId: text("assignee_id").references(() => user.id),
    teamId: bigInt("team_id").references(() => teams.id),
    parentId: bigInt("parent_id"),
    workflowId: bigInt("workflow_id").references(() => workflows.id),
    workflowStepId: bigInt("workflow_step_id").references(() => workflowSteps.id),

    values: jsonb("values"), // Valores de campos personalizados según el esquema del tipo

    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
    dueAt: timestamp("due_at", { withTimezone: true }),
    closedAt: timestamp("closed_at", { withTimezone: true }),
  },
  (table) => ({
    parentFk: foreignKey({
      columns: [table.parentId],
      foreignColumns: [table.id],
      name: "service_parent_fk",
    }).onDelete("set null"),
  })
);

/**
 * Registros individuales de servicios
 * Cada vez que alguien llena y guarda los campos, se crea un nuevo registro
 */
export const serviceEntries = pgTable("service_entry", {
  id: bigSerial("id").primaryKey(),
  serviceId: bigInt("service_id")
    .notNull()
    .references(() => services.id, { onDelete: "cascade" }),
  values: jsonb("values").$type<Record<string, any>>(), // Valores del registro
  schemaSnapshot: jsonb("schema_snapshot"), // Campos que existían al crear el registro
  createdBy: text("created_by").references(() => user.id), // Usuario que creó el registro
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
});

/**
 * 4. Relaciones entre servicios
 */

export const serviceRelationTypes = pgTable("service_relation_type", {
  id: bigSerial("id").primaryKey(),
  key: varchar("key", { length: 50 }).notNull().unique(),
  name: varchar("name", { length: 100 }).notNull(),
  isDirectional: boolean("is_directional").notNull().default(true),
});

export const serviceRelations = pgTable(
  "service_relation",
  {
    id: bigSerial("id").primaryKey(),
    fromServiceId: bigInt("from_service_id")
      .notNull()
      .references(() => services.id, { onDelete: "cascade" }),
    toServiceId: bigInt("to_service_id")
      .notNull()
      .references(() => services.id, { onDelete: "cascade" }),
    relationTypeId: bigInt("relation_type_id")
      .notNull()
      .references(() => serviceRelationTypes.id),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => ({
    relationUnique: uniqueIndex("service_relation_unique").on(
      table.fromServiceId,
      table.toServiceId,
      table.relationTypeId
    ),
  })
);

/**
 * 5. Campos personalizados (solo metadata, valores van en service.values)
 */

export const serviceFields = pgTable("service_field", {
  id: bigSerial("id").primaryKey(),
  key: varchar("key", { length: 100 }).notNull().unique(),
  name: varchar("name", { length: 150 }).notNull(),
  description: text("description"),
  fieldType: varchar("field_type", { length: 50 }).notNull(),
  serviceTypeId: bigInt("service_type_id").references(() => serviceTypes.id),
  isRequired: boolean("is_required").notNull().default(false),
  orderIdx: integer("order_idx").notNull().default(0),
  config: jsonb("config"),
});

export const serviceFieldOptions = pgTable(
  "service_field_option",
  {
    id: bigSerial("id").primaryKey(),
    fieldId: bigInt("field_id")
      .notNull()
      .references(() => serviceFields.id, { onDelete: "cascade" }),
    key: varchar("key", { length: 100 }).notNull(),
    label: varchar("label", { length: 150 }).notNull(),
    orderIdx: integer("order_idx").notNull().default(0),
    isActive: boolean("is_active").notNull().default(true),
  },
  (table) => ({
    fieldOptionUnique: uniqueIndex("service_field_option_unique").on(table.fieldId, table.key),
  })
);

/**
 * 6. Colaboración y auditoría
 */

export const serviceComments = pgTable("service_comment", {
  id: bigSerial("id").primaryKey(),
  serviceId: bigInt("service_id")
    .notNull()
    .references(() => services.id, { onDelete: "cascade" }),
  authorId: bigInt("author_id")
    .notNull()
    .references(() => users.id),
  body: text("body").notNull(),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true }),
});

export const serviceAttachments = pgTable("service_attachment", {
  id: bigSerial("id").primaryKey(),
  serviceId: bigInt("service_id")
    .notNull()
    .references(() => services.id, { onDelete: "cascade" }),
  uploaderId: bigInt("uploader_id")
    .notNull()
    .references(() => users.id),
  fileName: varchar("file_name", { length: 255 }).notNull(),
  mimeType: varchar("mime_type", { length: 100 }),
  fileSize: bigInt("file_size"),
  storageKey: varchar("storage_key", { length: 500 }).notNull(),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

export const serviceAuditLogs = pgTable("service_audit_log", {
  id: bigSerial("id").primaryKey(),
  serviceId: bigInt("service_id")
    .notNull()
    .references(() => services.id, { onDelete: "cascade" }),
  actorId: bigInt("actor_id").references(() => users.id),
  eventType: varchar("event_type", { length: 100 }).notNull(),
  payload: jsonb("payload"),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

// Tabla schemaAuditLogs deprecada - los esquemas ahora están en serviceTypes
// export const schemaAuditLogs = pgTable("schema_audit_log", {
//   id: bigSerial("id").primaryKey(),
//   schemaId: bigInt("schema_id")
//     .notNull()
//     .references(() => schemas.id, { onDelete: "cascade" }),
//   actorId: bigInt("actor_id").references(() => users.id),
//   changeType: varchar("change_type", { length: 50 }).notNull(),
//   previousVersion: integer("previous_version"),
//   newVersion: integer("new_version"),
//   previousDefinition: jsonb("previous_definition"),
//   newDefinition: jsonb("new_definition"),
//   createdAt: timestamp("created_at", { withTimezone: true })
//     .notNull()
//     .defaultNow(),
// });

/**
 * 7. Notificaciones y seguimiento
 */

export const serviceWatchers = pgTable(
  "service_watcher",
  {
    serviceId: bigInt("service_id")
      .notNull()
      .references(() => services.id, { onDelete: "cascade" }),
    userId: bigInt("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
  },
  (table) => ({
    pk: primaryKey({ columns: [table.serviceId, table.userId] }),
  })
);

export const notifications = pgTable("notification", {
  id: bigSerial("id").primaryKey(),
  userId: bigInt("user_id")
    .notNull()
    .references(() => users.id, { onDelete: "cascade" }),
  serviceId: bigInt("service_id").references(() => services.id, {
    onDelete: "cascade",
  }),
  type: varchar("type", { length: 50 }).notNull(),
  payload: jsonb("payload"),
  isRead: boolean("is_read").notNull().default(false),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

/**
 * 8. Plantillas de servicios
 */

export const serviceTemplates = pgTable(
  "service_template",
  {
    id: bigSerial("id").primaryKey(),
    serviceTypeId: bigInt("service_type_id")
      .notNull()
      .references(() => serviceTypes.id),
    name: varchar("name", { length: 100 }).notNull(),
    defaultTitle: varchar("default_title", { length: 255 }),
    defaultFields: jsonb("default_fields"),
    parentId: bigInt("parent_id"),
    level: integer("level").notNull().default(1),
    orderIdx: integer("order_idx").notNull().default(1),
    isActive: boolean("is_active").notNull().default(true),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => ({
    templateParentFk: foreignKey({
      columns: [table.parentId],
      foreignColumns: [table.id],
      name: "service_template_parent_fk",
    }).onDelete("set null"),
  })
);

/**
 * 9. Búsqueda vectorial
 *
 * NOTA: Requiere extensión pgvector en PostgreSQL
 * Para habilitar: CREATE EXTENSION IF NOT EXISTS vector;
 * Luego descomenta esta tabla y regenera las migraciones
 */

// export const serviceSearchEmbeddings = pgTable("service_search_embedding", {
//   serviceId: bigInt("service_id")
//     .primaryKey()
//     .references(() => services.id, { onDelete: "cascade" }),
//   embedding: vector("embedding", { dimensions: 1536 }),
//   updatedAt: timestamp("updated_at", { withTimezone: true })
//     .notNull()
//     .defaultNow(),
// });

/**
 * 10. Tablas de Better Auth
 *
 * NOTA: Estas tablas son requeridas por Better Auth para autenticación.
 * La tabla "user" del sistema de negocio usa el nombre físico "user" pero
 * Better Auth también necesita una tabla "user" con estructura diferente.
 * Por ahora, Better Auth usará estas tablas y el sistema de negocio usará
 * la tabla "users" que apunta a "user" (puede haber conflicto).
 */

export const user = pgTable("user", {
  id: text("id").primaryKey(),
  username: varchar("username", { length: 100 }).unique(),
  name: text("name"),
  email: text("email").notNull(),
  emailVerified: boolean("emailVerified").notNull().default(false),
  image: text("image"),
  createdAt: timestamp("createdAt", { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp("updatedAt", { withTimezone: true }).notNull().defaultNow(),
});

export const session = pgTable("session", {
  id: text("id").primaryKey(),
  expiresAt: timestamp("expiresAt", { withTimezone: true }).notNull(),
  token: text("token").notNull().unique(),
  createdAt: timestamp("createdAt", { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp("updatedAt", { withTimezone: true }).notNull().defaultNow(),
  ipAddress: text("ipAddress"),
  userAgent: text("userAgent"),
  userId: text("userId")
    .notNull()
    .references(() => user.id, { onDelete: "cascade" }),
});

export const account = pgTable("account", {
  id: text("id").primaryKey(),
  accountId: text("accountId").notNull(),
  providerId: text("providerId").notNull(),
  userId: text("userId")
    .notNull()
    .references(() => user.id, { onDelete: "cascade" }),
  accessToken: text("accessToken"),
  refreshToken: text("refreshToken"),
  idToken: text("idToken"),
  accessTokenExpiresAt: timestamp("accessTokenExpiresAt", {
    withTimezone: true,
  }),
  refreshTokenExpiresAt: timestamp("refreshTokenExpiresAt", {
    withTimezone: true,
  }),
  scope: text("scope"),
  password: text("password"),
  createdAt: timestamp("createdAt", { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp("updatedAt", { withTimezone: true }).notNull().defaultNow(),
});

export const verification = pgTable("verification", {
  id: text("id").primaryKey(),
  identifier: text("identifier").notNull(),
  value: text("value").notNull(),
  expiresAt: timestamp("expiresAt", { withTimezone: true }).notNull(),
  createdAt: timestamp("createdAt", { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp("updatedAt", { withTimezone: true }).notNull().defaultNow(),
});

export const organization = pgTable("organization", {
  id: text("id").primaryKey(),
  name: text("name").notNull(),
  slug: text("slug").unique(),
  logo: text("logo"),
  createdAt: timestamp("createdAt", { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp("updatedAt", { withTimezone: true }).notNull().defaultNow(),
});

export const member = pgTable("member", {
  id: text("id").primaryKey(),
  organizationId: text("organizationId")
    .notNull()
    .references(() => organization.id, { onDelete: "cascade" }),
  userId: text("userId")
    .notNull()
    .references(() => user.id, { onDelete: "cascade" }),
  role: text("role").notNull(),
  createdAt: timestamp("createdAt", { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp("updatedAt", { withTimezone: true }).notNull().defaultNow(),
});

export const invitation = pgTable("invitation", {
  id: text("id").primaryKey(),
  email: text("email").notNull(),
  organizationId: text("organizationId")
    .notNull()
    .references(() => organization.id, { onDelete: "cascade" }),
  role: text("role").notNull(),
  status: text("status").notNull(),
  expiresAt: timestamp("expiresAt", { withTimezone: true }).notNull(),
  createdAt: timestamp("createdAt", { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp("updatedAt", { withTimezone: true }).notNull().defaultNow(),
});

// Exportaciones de Better Auth: user, session, account, verification, organization, member, invitation
