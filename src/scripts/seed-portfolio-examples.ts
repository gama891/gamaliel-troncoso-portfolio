import "dotenv/config";
import { and, asc, eq, isNull, like, sql } from "drizzle-orm";
import { patients, serviceEntries, serviceFields, servicePriorities, serviceStatuses, serviceTemplates, serviceTypes, services, teams, user } from "../db/schema";
import { db, pool } from "../lib/db";

function missing(value: unknown) {
  return value == null || (typeof value === "string" && value.trim() === "") ||
    (Array.isArray(value) && value.length === 0);
}

function exampleValues(title: string, date: Date, followUp: boolean): Record<string, string | boolean> {
  return {
    consulta_motivo: followUp ? "Control de la atención anterior" : "Evaluación ambulatoria inicial",
    consulta_sintomas: followUp ? "Cambios descritos en el control ficticio" : "Molestia leve registrada en el caso ficticio",
    consulta_diagnostico: followUp ? "Evolución consignada en el caso simulado" : "Evaluación inicial en curso",
    consulta_tratamiento: "Sin indicaciones reales. Campo completado para la demostración.",
    consulta_observaciones: followUp ? "Antecedentes revisados y registro actualizado." : "Ingreso verificado en la ficha ficticia.",
    consulta_presion: followUp ? "118/78 mmHg" : "120/80 mmHg",
    consulta_temperatura: followUp ? "36,4 °C" : "36,6 °C",
    examen_tipo: title,
    examen_fecha_solicitud: date.toISOString().slice(0, 10),
    examen_urgente: false,
    examen_instrucciones: "Verificar el código de la muestra ficticia y vincularla con el caso.",
    examen_resultado: followUp ? "Informe simulado revisado y vinculado a la atención." : "Muestra ficticia registrada; informe en preparación.",
    examen_estado_muestra: followUp ? "Procesada" : "Recibida",
    img_tipo_estudio: title,
    img_proyeccion: "Proyecciones frontal y lateral (ejemplo)",
    img_tecnica: "Radiografía digital simulada",
    img_hallazgos: followUp ? "Hallazgos ficticios revisados para el informe." : "Imágenes de ejemplo recibidas para su revisión.",
    img_conclusion: followUp ? "Resumen simulado disponible en el reporte del caso." : "Evaluación de ejemplo en curso.",
    img_motivo: "Estudio complementario de la atención ficticia.",
  };
}

async function seedExamples() {
  const database = new URL(process.env.DATABASE_URL ?? "postgresql://localhost");
  const dedicatedDemo = process.env.SEED_PORTFOLIO_FIXTURES === "1" && database.pathname === "/hilo_asistencial_demo";
  if (!dedicatedDemo && process.env.DATABASE_URL !== "postgresql://pabellon_demo@127.0.0.1:55432/postgres") {
    throw new Error("Este conjunto de datos solo se puede cargar en la base local de Pabellón.");
  }

  await db.transaction(async (tx) => {
    await tx.execute(sql`select pg_advisory_xact_lock(289415173)`);
    const [existingCase] = await tx.select().from(services)
      .where(and(like(services.key, "DEMO-CONSULTA-%"), isNull(services.parentId)))
      .orderBy(asc(services.id)).limit(1);
    const [author] = await tx.select().from(user).where(eq(user.email, "demo@hospital.cl")).limit(1);
    const [labType] = await tx.select().from(serviceTypes).where(eq(serviceTypes.key, "examen")).limit(1);
    const [labTeam] = await tx.select().from(teams).where(eq(teams.name, "Equipo Laboratorio")).limit(1);
    const [status] = await tx.select().from(serviceStatuses).where(eq(serviceStatuses.key, "open")).limit(1);
    if (!existingCase || !author || !labType || !status) {
      throw new Error("Carga primero el conjunto base de servicios, tipos, estados y usuario de la demo.");
    }

    const patientKey = "DEMO-PACIENTE-02";
    await tx.insert(patients).values({
      externalId: patientKey,
      firstName: "Tomás",
      lastName: "Vega Ríos",
      identifier: patientKey,
      medicalRecordNumber: patientKey,
      dateOfBirth: "1990-08-22",
      city: "Talca",
    }).onConflictDoNothing({ target: patients.externalId });
    const [patient] = await tx.select().from(patients).where(eq(patients.externalId, patientKey)).limit(1);

    const controlKey = "DEMO-CONTROL-AMBULATORIO";
    await tx.insert(services).values({
      key: controlKey,
      title: "Control ambulatorio programado",
      description: "Caso ficticio de seguimiento con un examen de laboratorio asociado.",
      typeId: existingCase.typeId,
      priorityId: existingCase.priorityId,
      statusId: status.id,
      patientId: patient.id,
      requesterId: author.id,
    }).onConflictDoNothing({ target: services.key });
    const [control] = await tx.select().from(services).where(eq(services.key, controlKey)).limit(1);
    await tx.insert(services).values({
      key: "DEMO-CONTROL-LAB",
      title: "Examen de laboratorio de seguimiento",
      description: "Examen ficticio vinculado al control ambulatorio.",
      typeId: labType.id,
      statusId: status.id,
      patientId: patient.id,
      requesterId: author.id,
      parentId: control.id,
      teamId: labTeam?.id ?? null,
    }).onConflictDoNothing({ target: services.key });

    const profiles = [
      { id: existingCase.patientId, suffix: "01", gender: "femenino", bloodType: "O+" },
      { id: patient.id, suffix: "02", gender: "masculino", bloodType: "A+" },
    ];
    for (const profile of profiles) {
      if (profile.id == null) continue;
      const [saved] = await tx.select().from(patients).where(eq(patients.id, profile.id)).limit(1);
      if (!saved) continue;
      const defaults = {
        email: "paciente-" + profile.suffix + "@ejemplo.test",
        phoneMobile: "+560000000" + profile.suffix,
        phoneFixed: "+560000001" + profile.suffix,
        address: "Dirección ficticia " + profile.suffix,
        city: "Talca",
        region: "Maule",
        gender: profile.gender,
        insurance: "FONASA",
        bloodType: profile.bloodType,
        allergies: "Sin alergias registradas en el ejemplo.",
        medicalHistory: "Antecedentes ficticios revisados en el control.",
        emergencyContactName: "Contacto ficticio " + profile.suffix,
        emergencyContactPhone: "+560000002" + profile.suffix,
      };
      const changes = Object.fromEntries(Object.entries(defaults).filter(([key]) =>
        missing(saved[key as keyof typeof defaults]) || (key === "email" && saved.email === "maria.gonzalez@email.cl"),
      ));
      if (Object.keys(changes).length) await tx.update(patients).set(changes).where(eq(patients.id, saved.id));
    }

    const fields = await tx.select().from(serviceFields).orderBy(asc(serviceFields.orderIdx));
    function valuesFor(typeId: number, title: string, date: Date, index: number) {
      const defaults = exampleValues(title, date, index > 0);
      return Object.fromEntries(fields.flatMap((field) => {
        const key = field.key.replace(/_\d+$/, "");
        return field.serviceTypeId === typeId && Object.hasOwn(defaults, key) ? [[field.key, defaults[key]]] : [];
      }));
    }

    const templates = [
      { name: "Demo · Consulta ambulatoria", defaultTitle: "Consulta ambulatoria", serviceTypeId: existingCase.typeId },
      { name: "Demo · Examen de laboratorio", defaultTitle: "Examen de laboratorio", serviceTypeId: labType.id },
    ];
    for (const template of templates) {
      const [match] = await tx.select().from(serviceTemplates)
        .where(eq(serviceTemplates.name, template.name)).limit(1);
      const defaultFields = valuesFor(template.serviceTypeId, template.defaultTitle, existingCase.createdAt, 0);
      if (!match) await tx.insert(serviceTemplates).values({ ...template, defaultFields });
      else if (match.defaultFields == null) {
        await tx.update(serviceTemplates).set({ defaultFields }).where(eq(serviceTemplates.id, match.id));
      }
    }

    const [medium] = await tx.select().from(servicePriorities).where(eq(servicePriorities.key, "medium")).limit(1);
    const examples = await tx.select().from(services).where(like(services.key, "DEMO-%"));
    for (const service of examples) {
      const metadata: Partial<typeof services.$inferInsert> = {};
      if (missing(service.description)) metadata.description = "Atención ficticia: " + service.title + ".";
      if (service.priorityId == null && medium) metadata.priorityId = medium.id;
      if (service.requesterId == null) metadata.requesterId = author.id;
      if (service.teamId == null && service.typeId === labType.id && labTeam) {
        metadata.teamId = labTeam.id;
      }
      if (Object.keys(metadata).length) await tx.update(services).set(metadata).where(eq(services.id, service.id));
      const records = await tx.select().from(serviceEntries)
        .where(eq(serviceEntries.serviceId, service.id)).orderBy(asc(serviceEntries.id));
      for (const [index, record] of records.entries()) {
        const defaults = valuesFor(service.typeId, service.title, record.createdAt, index);
        const values = record.values ?? {};
        const additions = Object.fromEntries(Object.entries(defaults).filter(([key]) => missing(values[key])));
        if (Object.keys(additions).length) {
          await tx.update(serviceEntries).set({ values: { ...values, ...additions } }).where(eq(serviceEntries.id, record.id));
        }
      }
      for (let index = records.length; index < 2; index++) {
        await tx.insert(serviceEntries).values({
          serviceId: service.id,
          createdBy: author.id,
          values: valuesFor(service.typeId, service.title, service.createdAt, index),
        });
      }
    }
  });
}

seedExamples()
  .then(() => console.log("Casos, pacientes, plantillas y registros de demostración listos."))
  .catch((error) => { console.error(error); process.exitCode = 1; })
  .finally(() => pool.end());
