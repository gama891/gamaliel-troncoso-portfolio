/**
 * Seed Completo - Demo de Servicios Anidados
 *
 * Crea desde cero:
 * - Usuarios (Better Auth)
 * - App Users
 * - Pacientes
 * - Campos personalizados para tipos de servicio
 * - Servicios anidados (3 niveles)
 * - Registros con datos
 */

import "dotenv/config";
import { eq } from "drizzle-orm";
import {
  patients,
  serviceEntries,
  serviceFields,
  servicePriorities,
  serviceStatuses,
  services,
  serviceTypes,
  user,
  users,
} from "../db/schema";
import { auth } from "../lib/auth";
import { db } from "../lib/db";

async function main() {
  console.log("🌱 SEED COMPLETO - Iniciando...\n");
  console.log("=".repeat(60));

  const timestamp = Date.now();

  // ============================================================
  // 1. CREAR USUARIOS
  // ============================================================
  console.log("\n👥 PASO 1: Creando usuarios...");
  console.log("-".repeat(60));

  // Credenciales del usuario demo
  const DEMO_EMAIL = "demo@hospital.cl";
  const DEMO_PASSWORD = process.env.DEMO_ACCOUNT_PASSWORD || "demo123456";

  // Usuario Better Auth (para serviceEntries.createdBy)
  let authUser = await db
    .select()
    .from(user)
    .where(eq(user.email, DEMO_EMAIL))
    .limit(1)
    .then((rows) => rows[0]);

  if (!authUser) {
    console.log("   Creando usuario Better Auth con credenciales...");

    // Usar Better Auth API para crear usuario con password
    const result = await auth.api.signUpEmail({
      body: {
        email: DEMO_EMAIL,
        password: DEMO_PASSWORD,
        name: "Dr. Juan Pérez",
      },
    });

    if ("error" in result && result.error) {
      console.error("   ❌ Error al crear usuario:", result.error);
      // Intentar obtener cualquier usuario existente como fallback
      authUser = await db
        .select()
        .from(user)
        .limit(1)
        .then((rows) => rows[0]);
      if (!authUser) {
        throw new Error("No se pudo crear ni encontrar un usuario");
      }
    } else {
      authUser = {
        ...result.user,
        image: result.user.image ?? null,
        username: null,
      } as typeof user.$inferSelect;
      console.log(`   ✅ Usuario creado: ${DEMO_EMAIL}`);
    }
  } else {
    console.log(`   ✅ Usando usuario existente: ${authUser.email}`);
    console.log(`   💡 Si no puedes iniciar sesión, ejecuta: npx tsx src/scripts/reset-demo.ts`);
  }

  // App User (para services.requesterId)
  let appUser = await db
    .select()
    .from(users)
    .limit(1)
    .then((rows) => rows[0]);

  if (!appUser) {
    console.log("   Creando app user...");
    const [newAppUser] = await db
      .insert(users)
      .values({
        username: "dr.perez",
        fullName: "Dr. Juan Pérez",
        email: "dr.perez@hospital.cl",
        role: "medico",
        isActive: true,
      })
      .returning();
    appUser = newAppUser;
    console.log(`   ✅ App User creado: ${appUser.username}`);
  } else {
    console.log(`   ✅ Usando app user existente: ${appUser.username}`);
  }

  // ============================================================
  // 2. CREAR PACIENTES
  // ============================================================
  console.log("\n🏥 PASO 2: Creando pacientes...");
  console.log("-".repeat(60));

  let paciente = await db
    .select()
    .from(patients)
    .limit(1)
    .then((rows) => rows[0]);

  if (!paciente) {
    console.log("   Creando paciente demo...");
    const [newPaciente] = await db
      .insert(patients)
      .values({
        firstName: "María",
        lastName: "González López",
        rut: "12.345.678-9",
        identifier: "12345678-9",
        dateOfBirth: "1985-03-15",
        gender: "femenino",
        email: "maria.gonzalez@email.cl",
        phoneMobile: "+56912345678",
        medicalRecordNumber: `MRN-${timestamp}`,
        bloodType: "O+",
        allergies: "Penicilina",
        medicalHistory: "Hipertensión controlada",
        insurance: "FONASA",
      })
      .returning();
    paciente = newPaciente;
    console.log(`   ✅ Paciente creado: ${paciente.firstName} ${paciente.lastName}`);
  } else {
    console.log(`   ✅ Usando paciente existente: ${paciente.firstName} ${paciente.lastName}`);
  }

  // ============================================================
  // 3. OBTENER TIPOS Y ESTADOS DE SERVICIO
  // ============================================================
  console.log("\n⚙️  PASO 3: Obteniendo configuración de servicios...");
  console.log("-".repeat(60));

  const [tipoConsulta] = await db
    .select()
    .from(serviceTypes)
    .where(eq(serviceTypes.key, "consulta"))
    .limit(1);
  const [tipoExamen] = await db
    .select()
    .from(serviceTypes)
    .where(eq(serviceTypes.key, "examen"))
    .limit(1);
  const [tipoImagenologia] = await db
    .select()
    .from(serviceTypes)
    .where(eq(serviceTypes.key, "imagenologia"))
    .limit(1);

  const [estadoAbierto] = await db
    .select()
    .from(serviceStatuses)
    .where(eq(serviceStatuses.key, "open"))
    .limit(1);
  const [estadoEnProceso] = await db
    .select()
    .from(serviceStatuses)
    .where(eq(serviceStatuses.key, "in_progress"))
    .limit(1);
  const [estadoCompletado] = await db
    .select()
    .from(serviceStatuses)
    .where(eq(serviceStatuses.key, "completado"))
    .limit(1);

  const [prioridadAlta] = await db
    .select()
    .from(servicePriorities)
    .where(eq(servicePriorities.key, "high"))
    .limit(1);
  const [prioridadMedia] = await db
    .select()
    .from(servicePriorities)
    .where(eq(servicePriorities.key, "medium"))
    .limit(1);

  if (!tipoConsulta || !tipoExamen || !tipoImagenologia) {
    console.error("   ❌ No se encontraron los tipos de servicio necesarios");
    return;
  }

  if (!estadoAbierto || !estadoEnProceso || !estadoCompletado) {
    console.error("   ❌ No se encontraron los estados necesarios");
    return;
  }

  console.log(`   ✅ Tipo Consulta: ${tipoConsulta.name}`);
  console.log(`   ✅ Tipo Examen: ${tipoExamen.name}`);
  console.log(`   ✅ Tipo Imagenología: ${tipoImagenologia.name}`);

  // ============================================================
  // 4. CREAR CAMPOS PERSONALIZADOS (PLANTILLAS)
  // ============================================================
  console.log("\n📋 PASO 4: Creando campos personalizados...");
  console.log("-".repeat(60));

  // Campos para CONSULTA
  console.log("\n   📝 Campos para Consulta:");
  const camposConsulta = await db
    .insert(serviceFields)
    .values([
      {
        key: `consulta_motivo_${timestamp}`,
        name: "Motivo de Consulta",
        description: "Razón principal de la consulta médica",
        fieldType: "textarea",
        serviceTypeId: tipoConsulta.id,
        isRequired: true,
        orderIdx: 1,
      },
      {
        key: `consulta_sintomas_${timestamp}`,
        name: "Síntomas",
        description: "Descripción de los síntomas presentados",
        fieldType: "textarea",
        serviceTypeId: tipoConsulta.id,
        isRequired: false,
        orderIdx: 2,
      },
      {
        key: `consulta_diagnostico_${timestamp}`,
        name: "Diagnóstico Preliminar",
        description: "Diagnóstico inicial del médico",
        fieldType: "textarea",
        serviceTypeId: tipoConsulta.id,
        isRequired: false,
        orderIdx: 3,
      },
      {
        key: `consulta_tratamiento_${timestamp}`,
        name: "Tratamiento",
        description: "Plan de tratamiento indicado",
        fieldType: "textarea",
        serviceTypeId: tipoConsulta.id,
        isRequired: false,
        orderIdx: 4,
      },
      {
        key: `consulta_observaciones_${timestamp}`,
        name: "Observaciones",
        description: "Notas adicionales de la consulta",
        fieldType: "textarea",
        serviceTypeId: tipoConsulta.id,
        isRequired: false,
        orderIdx: 5,
      },
      {
        key: `consulta_presion_${timestamp}`,
        name: "Presión Arterial",
        description: "Presión arterial del paciente",
        fieldType: "text",
        serviceTypeId: tipoConsulta.id,
        isRequired: false,
        orderIdx: 6,
      },
      {
        key: `consulta_temperatura_${timestamp}`,
        name: "Temperatura",
        description: "Temperatura corporal",
        fieldType: "text",
        serviceTypeId: tipoConsulta.id,
        isRequired: false,
        orderIdx: 7,
      },
    ])
    .returning();
  console.log(`      ✅ ${camposConsulta.length} campos creados`);

  // Campos para EXAMEN
  console.log("\n   🧪 Campos para Examen:");
  const camposExamen = await db
    .insert(serviceFields)
    .values([
      {
        key: `examen_tipo_${timestamp}`,
        name: "Tipo de Examen",
        description: "Tipo de examen a realizar",
        fieldType: "text",
        serviceTypeId: tipoExamen.id,
        isRequired: true,
        orderIdx: 1,
      },
      {
        key: `examen_fecha_solicitud_${timestamp}`,
        name: "Fecha de Solicitud",
        description: "Fecha en que se solicitó el examen",
        fieldType: "date",
        serviceTypeId: tipoExamen.id,
        isRequired: false,
        orderIdx: 2,
      },
      {
        key: `examen_urgente_${timestamp}`,
        name: "Urgente",
        description: "¿El examen es urgente?",
        fieldType: "boolean",
        serviceTypeId: tipoExamen.id,
        isRequired: false,
        orderIdx: 3,
      },
      {
        key: `examen_instrucciones_${timestamp}`,
        name: "Instrucciones",
        description: "Instrucciones especiales para el examen",
        fieldType: "textarea",
        serviceTypeId: tipoExamen.id,
        isRequired: false,
        orderIdx: 4,
      },
      {
        key: `examen_resultado_${timestamp}`,
        name: "Resultado",
        description: "Resultado del examen",
        fieldType: "textarea",
        serviceTypeId: tipoExamen.id,
        isRequired: false,
        orderIdx: 5,
      },
      {
        key: `examen_estado_muestra_${timestamp}`,
        name: "Estado de la Muestra",
        description: "Estado actual de la muestra",
        fieldType: "text",
        serviceTypeId: tipoExamen.id,
        isRequired: false,
        orderIdx: 6,
      },
    ])
    .returning();
  console.log(`      ✅ ${camposExamen.length} campos creados`);

  // Campos para IMAGENOLOGÍA
  console.log("\n   📷 Campos para Imagenología:");
  const camposImagenologia = await db
    .insert(serviceFields)
    .values([
      {
        key: `img_tipo_estudio_${timestamp}`,
        name: "Tipo de Estudio",
        description: "Tipo de estudio imagenológico",
        fieldType: "text",
        serviceTypeId: tipoImagenologia.id,
        isRequired: true,
        orderIdx: 1,
      },
      {
        key: `img_proyeccion_${timestamp}`,
        name: "Proyección",
        description: "Proyección o vista del estudio",
        fieldType: "text",
        serviceTypeId: tipoImagenologia.id,
        isRequired: false,
        orderIdx: 2,
      },
      {
        key: `img_tecnica_${timestamp}`,
        name: "Técnica",
        description: "Técnica utilizada",
        fieldType: "text",
        serviceTypeId: tipoImagenologia.id,
        isRequired: false,
        orderIdx: 3,
      },
      {
        key: `img_hallazgos_${timestamp}`,
        name: "Hallazgos",
        description: "Hallazgos encontrados en el estudio",
        fieldType: "textarea",
        serviceTypeId: tipoImagenologia.id,
        isRequired: false,
        orderIdx: 4,
      },
      {
        key: `img_conclusion_${timestamp}`,
        name: "Conclusión",
        description: "Conclusión del radiólogo",
        fieldType: "textarea",
        serviceTypeId: tipoImagenologia.id,
        isRequired: false,
        orderIdx: 5,
      },
      {
        key: `img_motivo_${timestamp}`,
        name: "Motivo",
        description: "Motivo del estudio",
        fieldType: "textarea",
        serviceTypeId: tipoImagenologia.id,
        isRequired: false,
        orderIdx: 6,
      },
    ])
    .returning();
  console.log(`      ✅ ${camposImagenologia.length} campos creados`);

  // ============================================================
  // 5. CREAR SERVICIOS ANIDADOS
  // ============================================================
  console.log("\n🏗️  PASO 5: Creando servicios anidados...");
  console.log("-".repeat(60));

  // SERVICIO PADRE: Consulta Médica
  console.log("\n   👤 Creando servicio PADRE: Consulta Médica...");
  const [consultaMedica] = await db
    .insert(services)
    .values({
      key: `DEMO-CONSULTA-${timestamp}`,
      typeId: tipoConsulta.id,
      title: "Consulta Médica General - Dr. García",
      description: "Consulta médica general con exámenes complementarios",
      statusId: estadoEnProceso.id,
      priorityId: prioridadAlta?.id || null,
      patientId: paciente?.id || null,
      requesterId: authUser.id,
    })
    .returning();
  console.log(`      ✅ ${consultaMedica.key} - ${consultaMedica.title}`);

  // SERVICIO HIJO 1: Examen de Laboratorio
  console.log("\n   🧪 Creando servicio HIJO 1: Examen de Laboratorio...");
  const [examenLab] = await db
    .insert(services)
    .values({
      key: `DEMO-LAB-${timestamp}`,
      typeId: tipoExamen.id,
      title: "Exámenes de Laboratorio Completos",
      description: "Batería de exámenes solicitados en consulta",
      statusId: estadoEnProceso.id,
      priorityId: prioridadAlta?.id || null,
      patientId: paciente?.id || null,
      parentId: consultaMedica.id,
    })
    .returning();
  console.log(`      ✅ ${examenLab.key} - ${examenLab.title}`);

  // SERVICIO NIETO 1.1: Análisis de Sangre
  console.log("\n   🩸 Creando servicio NIETO 1.1: Análisis de Sangre...");
  const [analisisSangre] = await db
    .insert(services)
    .values({
      key: `DEMO-LAB-SANGRE-${timestamp}`,
      typeId: tipoExamen.id,
      title: "Análisis de Sangre - Hemograma Completo",
      description: "Hemograma, glicemia, perfil lipídico",
      statusId: estadoCompletado.id,
      priorityId: prioridadMedia?.id || null,
      patientId: paciente?.id || null,
      parentId: examenLab.id,
    })
    .returning();
  console.log(`      ✅ ${analisisSangre.key} - ${analisisSangre.title}`);

  // SERVICIO NIETO 1.2: Análisis de Orina
  console.log("\n   💧 Creando servicio NIETO 1.2: Análisis de Orina...");
  const [analisisOrina] = await db
    .insert(services)
    .values({
      key: `DEMO-LAB-ORINA-${timestamp}`,
      typeId: tipoExamen.id,
      title: "Análisis de Orina - Examen General",
      description: "Urocultivo y examen químico",
      statusId: estadoCompletado.id,
      priorityId: prioridadMedia?.id || null,
      patientId: paciente?.id || null,
      parentId: examenLab.id,
    })
    .returning();
  console.log(`      ✅ ${analisisOrina.key} - ${analisisOrina.title}`);

  // SERVICIO HIJO 2: Radiografía
  console.log("\n   📷 Creando servicio HIJO 2: Radiografía...");
  const [radiografia] = await db
    .insert(services)
    .values({
      key: `DEMO-RX-${timestamp}`,
      typeId: tipoImagenologia.id,
      title: "Estudio Radiológico",
      description: "Radiografías solicitadas en consulta",
      statusId: estadoAbierto.id,
      priorityId: prioridadMedia?.id || null,
      patientId: paciente?.id || null,
      parentId: consultaMedica.id,
    })
    .returning();
  console.log(`      ✅ ${radiografia.key} - ${radiografia.title}`);

  // SERVICIO NIETO 2.1: RX Tórax
  console.log("\n   🫁 Creando servicio NIETO 2.1: RX Tórax...");
  const [rxTorax] = await db
    .insert(services)
    .values({
      key: `DEMO-RX-TORAX-${timestamp}`,
      typeId: tipoImagenologia.id,
      title: "Radiografía de Tórax PA y Lateral",
      description: "RX de tórax en dos proyecciones",
      statusId: estadoEnProceso.id,
      priorityId: prioridadMedia?.id || null,
      patientId: paciente?.id || null,
      parentId: radiografia.id,
    })
    .returning();
  console.log(`      ✅ ${rxTorax.key} - ${rxTorax.title}`);

  // ============================================================
  // 6. CREAR REGISTROS (ENTRIES)
  // ============================================================
  console.log("\n📝 PASO 6: Creando registros con datos...");
  console.log("-".repeat(60));

  // Registros para Consulta Médica
  console.log("\n   📋 Registros para Consulta Médica:");
  await db.insert(serviceEntries).values([
    {
      serviceId: consultaMedica.id,
      createdBy: authUser?.id || null,
      values: {
        [`consulta_motivo_${timestamp}`]: "Dolor abdominal",
        [`consulta_sintomas_${timestamp}`]: "Dolor leve, náuseas ocasionales",
        [`consulta_presion_${timestamp}`]: "120/80",
        [`consulta_temperatura_${timestamp}`]: "36.5°C",
      },
    },
    {
      serviceId: consultaMedica.id,
      createdBy: authUser?.id || null,
      values: {
        [`consulta_motivo_${timestamp}`]: "Control post-exámenes",
        [`consulta_sintomas_${timestamp}`]: "Mejoría notable del cuadro",
        [`consulta_diagnostico_${timestamp}`]: "Evolución favorable",
        [`consulta_presion_${timestamp}`]: "118/78",
        [`consulta_temperatura_${timestamp}`]: "36.3°C",
      },
    },
  ]);
  console.log("      ✅ 2 registros creados");

  // Registro para Examen de Laboratorio
  console.log("\n   🧪 Registros para Examen de Laboratorio:");
  await db.insert(serviceEntries).values({
    serviceId: examenLab.id,
    createdBy: authUser?.id || null,
    values: {
      [`examen_tipo_${timestamp}`]: "Laboratorio completo",
      [`examen_fecha_solicitud_${timestamp}`]: new Date().toISOString().split("T")[0],
      [`examen_urgente_${timestamp}`]: true,
      [`examen_instrucciones_${timestamp}`]: "Ayuno de 8 horas",
      [`examen_estado_muestra_${timestamp}`]: "Recibida",
    },
  });
  console.log("      ✅ 1 registro creado");

  // Registros para Análisis de Sangre
  console.log("\n   🩸 Registros para Análisis de Sangre:");
  await db.insert(serviceEntries).values([
    {
      serviceId: analisisSangre.id,
      createdBy: authUser?.id || null,
      values: {
        [`examen_tipo_${timestamp}`]: "Hemograma completo",
        [`examen_estado_muestra_${timestamp}`]: "En proceso",
        [`examen_resultado_${timestamp}`]: "Hemoglobina: 14.2 g/dL, Leucocitos: 7000 /mm³",
      },
    },
    {
      serviceId: analisisSangre.id,
      createdBy: authUser?.id || null,
      values: {
        [`examen_tipo_${timestamp}`]: "Hemograma completo",
        [`examen_estado_muestra_${timestamp}`]: "Finalizado",
        [`examen_resultado_${timestamp}`]:
          "Hemoglobina: 14.5 g/dL, Leucocitos: 7200 /mm³, Plaquetas: 250000 /mm³. Valores normales.",
      },
    },
  ]);
  console.log("      ✅ 2 registros creados");

  // Registro para Análisis de Orina
  console.log("\n   💧 Registros para Análisis de Orina:");
  await db.insert(serviceEntries).values({
    serviceId: analisisOrina.id,
    createdBy: authUser?.id || null,
    values: {
      [`examen_tipo_${timestamp}`]: "Orina completa",
      [`examen_estado_muestra_${timestamp}`]: "Finalizado",
      [`examen_resultado_${timestamp}`]:
        "Color: Amarillo claro, Aspecto: Transparente, pH: 6.0, Densidad: 1.015, Proteínas: Negativo, Glucosa: Negativo. Normal.",
    },
  });
  console.log("      ✅ 1 registro creado");

  // Registro para Radiografía
  console.log("\n   📷 Registros para Radiografía:");
  await db.insert(serviceEntries).values({
    serviceId: radiografia.id,
    createdBy: authUser?.id || null,
    values: {
      [`img_tipo_estudio_${timestamp}`]: "Radiografía digital",
      [`img_motivo_${timestamp}`]: "Descartar patología torácica",
      [`img_tecnica_${timestamp}`]: "Digital",
    },
  });
  console.log("      ✅ 1 registro creado");

  // Registros para RX Tórax
  console.log("\n   🫁 Registros para RX Tórax:");
  await db.insert(serviceEntries).values([
    {
      serviceId: rxTorax.id,
      createdBy: authUser?.id || null,
      values: {
        [`img_tipo_estudio_${timestamp}`]: "RX Tórax PA",
        [`img_proyeccion_${timestamp}`]: "Posteroanterior (PA)",
        [`img_tecnica_${timestamp}`]: "Digital",
      },
    },
    {
      serviceId: rxTorax.id,
      createdBy: authUser?.id || null,
      values: {
        [`img_tipo_estudio_${timestamp}`]: "RX Tórax PA y Lateral",
        [`img_proyeccion_${timestamp}`]: "PA y Lateral",
        [`img_tecnica_${timestamp}`]: "Digital",
        [`img_hallazgos_${timestamp}`]:
          "Campos pulmonares libres, sin infiltrados ni condensaciones. Silueta cardíaca de tamaño y morfología normal. Senos costofrénicos libres.",
        [`img_conclusion_${timestamp}`]: "Estudio radiológico de tórax dentro de límites normales.",
      },
    },
  ]);
  console.log("      ✅ 2 registros creados");

  // ============================================================
  // RESUMEN FINAL
  // ============================================================
  console.log(`\n${"=".repeat(60)}`);
  console.log("🎉 SEED COMPLETO - FINALIZADO");
  console.log("=".repeat(60));
  console.log(`
📊 RESUMEN DE DATOS CREADOS:

👥 USUARIOS:
   ✅ Email: ${DEMO_EMAIL}
   📧 Better Auth User ID: ${authUser.id}
   👤 App User: ${appUser.username}

🏥 PACIENTES:
   ✅ ${paciente.firstName} ${paciente.lastName} (${paciente.rut})

📋 CAMPOS PERSONALIZADOS:
   ✅ Consulta: ${camposConsulta.length} campos
   ✅ Examen: ${camposExamen.length} campos
   ✅ Imagenología: ${camposImagenologia.length} campos
   📊 Total: ${camposConsulta.length + camposExamen.length + camposImagenologia.length} campos

🏗️  SERVICIOS ANIDADOS:
   📊 ${consultaMedica.key} - Consulta Médica (PADRE)
      ├─ 🧪 ${examenLab.key} - Examen Lab (HIJO 1)
      │  ├─ 🩸 ${analisisSangre.key} - Análisis Sangre (NIETO 1.1)
      │  └─ 💧 ${analisisOrina.key} - Análisis Orina (NIETO 1.2)
      └─ 📷 ${radiografia.key} - Radiografía (HIJO 2)
         └─ 🫁 ${rxTorax.key} - RX Tórax (NIETO 2.1)
   
   📊 Total: 6 servicios (1 padre + 2 hijos + 3 nietos)

📝 REGISTROS:
   ✅ Consulta: 2 registros
   ✅ Examen Lab: 1 registro
   ✅ Análisis Sangre: 2 registros
   ✅ Análisis Orina: 1 registro
   ✅ Radiografía: 1 registro
   ✅ RX Tórax: 2 registros
   📊 Total: 9 registros con datos

💡 ACCESO:
   👉 /servicios/${consultaMedica.id}
  `);
  console.log("=".repeat(60));
  console.log("\n✨ ¡Todo listo para explorar la demo completa!\n");
}

main()
  .then(() => {
    console.log("✅ Seed completado exitosamente");
    process.exit(0);
  })
  .catch((error) => {
    console.error("❌ Error en seed:", error);
    process.exit(1);
  });
