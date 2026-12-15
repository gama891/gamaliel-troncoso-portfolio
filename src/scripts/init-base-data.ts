/**
 * Init Base Data
 * Crea los datos base necesarios: tipos de servicio, estados y prioridades
 */

import "dotenv/config";
import { eq } from "drizzle-orm";
import { servicePriorities, serviceStatuses, serviceTypes } from "../db/schema";
import { db } from "../lib/db";

async function main() {
  console.log("⚙️  Inicializando datos base...\n");

  // ============================================================
  // 1. ESTADOS DE SERVICIO
  // ============================================================
  console.log("📊 PASO 1: Creando estados de servicio...");

  const estados = [
    { key: "open", name: "Abierto" },
    { key: "in_progress", name: "En Proceso" },
    { key: "completado", name: "Completado" },
    { key: "cancelled", name: "Cancelado" },
    { key: "on_hold", name: "En Espera" },
  ];

  for (const estado of estados) {
    const existing = await db
      .select()
      .from(serviceStatuses)
      .where(eq(serviceStatuses.key, estado.key))
      .limit(1)
      .then((rows) => rows[0]);

    if (!existing) {
      await db.insert(serviceStatuses).values({
        key: estado.key,
        name: estado.name,
        isActive: true,
      });
      console.log(`   ✅ Estado creado: ${estado.name}`);
    } else {
      console.log(`   ⏭️  Estado ya existe: ${estado.name}`);
    }
  }

  // ============================================================
  // 2. PRIORIDADES DE SERVICIO
  // ============================================================
  console.log("\n🎯 PASO 2: Creando prioridades de servicio...");

  const prioridades = [
    { key: "low", name: "Baja", color: "#6b7280", order: 1 },
    { key: "medium", name: "Media", color: "#f59e0b", order: 2 },
    { key: "high", name: "Alta", color: "#ef4444", order: 3 },
    { key: "urgent", name: "Urgente", color: "#dc2626", order: 4 },
  ];

  for (const prioridad of prioridades) {
    const existing = await db
      .select()
      .from(servicePriorities)
      .where(eq(servicePriorities.key, prioridad.key))
      .limit(1)
      .then((rows) => rows[0]);

    if (!existing) {
      await db.insert(servicePriorities).values({
        key: prioridad.key,
        name: prioridad.name,
        orderIdx: prioridad.order,
      });
      console.log(`   ✅ Prioridad creada: ${prioridad.name}`);
    } else {
      console.log(`   ⏭️  Prioridad ya existe: ${prioridad.name}`);
    }
  }

  // ============================================================
  // 3. TIPOS DE SERVICIO
  // ============================================================
  console.log("\n🏥 PASO 3: Creando tipos de servicio...");

  // Obtener el estado por defecto
  const estadoDefault = await db
    .select()
    .from(serviceStatuses)
    .where(eq(serviceStatuses.key, "open"))
    .limit(1)
    .then((rows) => rows[0]);

  if (!estadoDefault) {
    throw new Error("No se encontró el estado 'open'");
  }

  const tipos = [
    { key: "consulta", name: "Consulta", description: "Consulta médica" },
    { key: "examen", name: "Examen", description: "Examen de laboratorio" },
    {
      key: "imagenologia",
      name: "Imagenología",
      description: "Estudios de imagen",
    },
    {
      key: "procedimiento",
      name: "Procedimiento",
      description: "Procedimiento médico",
    },
    {
      key: "cirugia",
      name: "Cirugía",
      description: "Intervención quirúrgica",
    },
  ];

  for (const tipo of tipos) {
    const existing = await db
      .select()
      .from(serviceTypes)
      .where(eq(serviceTypes.key, tipo.key))
      .limit(1)
      .then((rows) => rows[0]);

    if (!existing) {
      await db.insert(serviceTypes).values({
        key: tipo.key,
        name: tipo.name,
        description: tipo.description,
        isActive: true,
        defaultStatusId: estadoDefault.id,
      });
      console.log(`   ✅ Tipo creado: ${tipo.name}`);
    } else {
      console.log(`   ⏭️  Tipo ya existe: ${tipo.name}`);
    }
  }

  console.log("\n✨ Datos base inicializados correctamente");
}

main()
  .then(() => {
    console.log("\n🎉 Listo!");
    process.exit(0);
  })
  .catch((error) => {
    console.error("\n❌ Error:", error);
    process.exit(1);
  });
