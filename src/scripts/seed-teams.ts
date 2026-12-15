import "dotenv/config";
import { eq } from "drizzle-orm";
import { serviceTypes, teamMembers, teams, users } from "../db/schema";
import { db } from "../lib/db";

// Datos de trabajadores de prueba
const trabajadores = [
  // Médicos
  {
    username: "jperez",
    fullName: "Dr. Juan Pérez",
    email: "juan.perez@hospital.cl",
    specialty: "Cirujano General",
    professionalId: "12.345.678-9",
  },
  {
    username: "msoto",
    fullName: "Dra. María Soto",
    email: "maria.soto@hospital.cl",
    specialty: "Anestesista",
    professionalId: "13.456.789-0",
  },
  {
    username: "cramirez",
    fullName: "Dr. Carlos Ramírez",
    email: "carlos.ramirez@hospital.cl",
    specialty: "Traumatólogo",
    professionalId: "14.567.890-1",
  },
  {
    username: "lfernandez",
    fullName: "Dra. Laura Fernández",
    email: "laura.fernandez@hospital.cl",
    specialty: "Cirujano Cardiovascular",
    professionalId: "15.678.901-2",
  },
  {
    username: "agarcia",
    fullName: "Dr. Andrés García",
    email: "andres.garcia@hospital.cl",
    specialty: "Neurocirujano",
    professionalId: "16.789.012-3",
  },

  // Anestesistas
  {
    username: "pmartinez",
    fullName: "Dra. Patricia Martínez",
    email: "patricia.martinez@hospital.cl",
    specialty: "Anestesista",
    professionalId: "17.890.123-4",
  },
  {
    username: "rrodriguez",
    fullName: "Dr. Roberto Rodríguez",
    email: "roberto.rodriguez@hospital.cl",
    specialty: "Anestesista",
    professionalId: "18.901.234-5",
  },

  // Enfermeros
  {
    username: "enfermera1",
    fullName: "Enf. Ana López",
    email: "ana.lopez@hospital.cl",
    specialty: "Enfermero",
    professionalId: "19.012.345-6",
  },
  {
    username: "enfermera2",
    fullName: "Enf. Pedro Silva",
    email: "pedro.silva@hospital.cl",
    specialty: "Enfermero",
    professionalId: "20.123.456-7",
  },
  {
    username: "enfermera3",
    fullName: "Enf. Carmen Torres",
    email: "carmen.torres@hospital.cl",
    specialty: "Enfermero",
    professionalId: "21.234.567-8",
  },
  {
    username: "enfermera4",
    fullName: "Enf. Diego Morales",
    email: "diego.morales@hospital.cl",
    specialty: "Enfermero",
    professionalId: "22.345.678-9",
  },

  // Instrumentistas/Arsenaleras
  {
    username: "instrumentista1",
    fullName: "Inst. Sofía Vargas",
    email: "sofia.vargas@hospital.cl",
    specialty: "Instrumentista",
    professionalId: "23.456.789-0",
  },
  {
    username: "instrumentista2",
    fullName: "Inst. Miguel Herrera",
    email: "miguel.herrera@hospital.cl",
    specialty: "Instrumentista",
    professionalId: "24.567.890-1",
  },

  // Kinesiólogos
  {
    username: "kinesiologo1",
    fullName: "Kine. Daniela Muñoz",
    email: "daniela.munoz@hospital.cl",
    specialty: "Kinesiólogo",
    professionalId: "25.678.901-2",
  },

  // Técnicos
  {
    username: "tecnico1",
    fullName: "Téc. Fernando Castro",
    email: "fernando.castro@hospital.cl",
    specialty: "Técnico en Enfermería",
    professionalId: "26.789.012-3",
  },
];

async function main() {
  try {
    console.log("🚀 Creando datos de prueba para equipos de trabajo...\n");

    // 1. Crear trabajadores
    console.log("1️⃣  Creando trabajadores...");
    const createdWorkers: Record<string, number> = {};

    for (const trabajador of trabajadores) {
      // Verificar si ya existe
      const [existing] = await db
        .select()
        .from(users)
        .where(eq(users.username, trabajador.username))
        .limit(1);

      if (existing) {
        console.log(`   ⚠️  ${trabajador.username} ya existe, actualizando...`);
        await db
          .update(users)
          .set({
            fullName: trabajador.fullName,
            email: trabajador.email,
            specialty: trabajador.specialty,
            professionalId: trabajador.professionalId,
            isActive: true,
          })
          .where(eq(users.username, trabajador.username));

        createdWorkers[trabajador.username] = existing.id;
      } else {
        const [newUser] = await db
          .insert(users)
          .values({
            username: trabajador.username,
            fullName: trabajador.fullName,
            email: trabajador.email,
            specialty: trabajador.specialty,
            professionalId: trabajador.professionalId,
            role: "user",
            isActive: true,
          })
          .returning();

        createdWorkers[trabajador.username] = newUser.id;
        console.log(`   ✅ Creado: ${trabajador.fullName} (${trabajador.specialty})`);
      }
    }

    console.log(`\n   ✅ ${Object.keys(createdWorkers).length} trabajadores listos\n`);

    // 2. Obtener tipos de servicio para asociar equipos
    const tiposServicio = await db.select().from(serviceTypes).limit(5);
    const tipoUrgencias = tiposServicio.find(
      (t) => t.key?.includes("urgencia") || t.name?.toLowerCase().includes("urgencia")
    );
    const tipoHospitalizacion = tiposServicio.find(
      (t) => t.key?.includes("hospitalizacion") || t.name?.toLowerCase().includes("hospitalización")
    );
    const tipoLaboratorio = tiposServicio.find(
      (t) => t.key?.includes("laboratorio") || t.name?.toLowerCase().includes("laboratorio")
    );

    // 3. Crear equipos
    console.log("2️⃣  Creando equipos de trabajo...\n");

    const equipos = [
      {
        name: "Equipo Quirúrgico A",
        description: "Equipo especializado en cirugías generales y traumatología",
        serviceTypeId: tipoUrgencias?.id || null,
        members: [
          { username: "jperez", role: "Líder" },
          { username: "msoto", role: "Anestesista" },
          { username: "enfermera1", role: "Enfermero" },
          { username: "instrumentista1", role: "Instrumentista" },
        ],
      },
      {
        name: "Equipo Quirúrgico B",
        description: "Equipo para cirugías cardiovasculares y neurocirugía",
        serviceTypeId: tipoUrgencias?.id || null,
        members: [
          { username: "lfernandez", role: "Líder" },
          { username: "agarcia", role: "Cirujano" },
          { username: "pmartinez", role: "Anestesista" },
          { username: "enfermera2", role: "Enfermero" },
          { username: "instrumentista2", role: "Instrumentista" },
        ],
      },
      {
        name: "Equipo Urgencias",
        description: "Equipo de turno para atención de urgencias",
        serviceTypeId: tipoUrgencias?.id || null,
        members: [
          { username: "cramirez", role: "Médico" },
          { username: "rrodriguez", role: "Anestesista" },
          { username: "enfermera3", role: "Enfermero" },
          { username: "tecnico1", role: "Técnico" },
        ],
      },
      {
        name: "Equipo Hospitalización",
        description: "Equipo para atención de pacientes hospitalizados",
        serviceTypeId: tipoHospitalizacion?.id || null,
        members: [
          { username: "jperez", role: "Médico" },
          { username: "enfermera1", role: "Enfermero" },
          { username: "enfermera4", role: "Enfermero" },
          { username: "kinesiologo1", role: "Kinesiólogo" },
        ],
      },
      {
        name: "Equipo Laboratorio",
        description: "Equipo para procedimientos de laboratorio",
        serviceTypeId: tipoLaboratorio?.id || null,
        members: [
          { username: "msoto", role: "Médico" },
          { username: "enfermera2", role: "Enfermero" },
        ],
      },
    ];

    for (const equipo of equipos) {
      // Verificar si el equipo ya existe
      const [existingTeam] = await db
        .select()
        .from(teams)
        .where(eq(teams.name, equipo.name))
        .limit(1);

      let teamId: number;

      if (existingTeam) {
        console.log(`   ⚠️  Equipo "${equipo.name}" ya existe, actualizando...`);
        await db
          .update(teams)
          .set({
            description: equipo.description,
            serviceTypeId: equipo.serviceTypeId,
            isActive: true,
          })
          .where(eq(teams.id, existingTeam.id));

        // Eliminar miembros existentes
        await db.delete(teamMembers).where(eq(teamMembers.teamId, existingTeam.id));

        teamId = existingTeam.id;
      } else {
        const [newTeam] = await db
          .insert(teams)
          .values({
            name: equipo.name,
            description: equipo.description,
            serviceTypeId: equipo.serviceTypeId,
            isActive: true,
            createdBy: createdWorkers.jperez || null,
          })
          .returning();

        teamId = newTeam.id;
        console.log(`   ✅ Creado: ${equipo.name}`);
      }

      // Agregar miembros al equipo
      const membersToInsert = equipo.members
        .map((member, idx) => {
          const userId = createdWorkers[member.username];
          if (!userId) {
            console.log(`   ⚠️  Trabajador ${member.username} no encontrado, omitiendo...`);
            return null;
          }
          return {
            teamId,
            userId,
            role: member.role,
            orderIdx: idx,
          };
        })
        .filter((m): m is NonNullable<typeof m> => m !== null);

      if (membersToInsert.length > 0) {
        await db.insert(teamMembers).values(membersToInsert);
        console.log(`      👥 ${membersToInsert.length} miembros agregados`);
      }
    }

    console.log(`\n   ✅ ${equipos.length} equipos creados/actualizados\n`);

    // 4. Resumen
    console.log("3️⃣  Resumen:");
    const totalWorkers = await db.select().from(users).where(eq(users.isActive, true));
    const totalTeams = await db.select().from(teams).where(eq(teams.isActive, true));

    const workersWithSpecialty = totalWorkers.filter((w) => w.specialty);
    const specialties = [...new Set(workersWithSpecialty.map((w) => w.specialty).filter(Boolean))];

    console.log(`   • Trabajadores: ${workersWithSpecialty.length}`);
    console.log(`   • Equipos: ${totalTeams.length}`);
    console.log(`   • Especialidades: ${specialties.length}`);
    console.log(`     ${specialties.join(", ")}`);
    console.log("\n✅ Datos de prueba creados exitosamente!");
  } catch (error) {
    console.error("❌ Error:", error);
    if (error instanceof Error) {
      console.error("   Mensaje:", error.message);
    }
    process.exit(1);
  }
  process.exit(0);
}

main();
