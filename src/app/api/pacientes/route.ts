import { NextResponse } from "next/server";
import { patients } from "@/db/schema";
import { auth } from "@/lib/auth";
import { db } from "@/lib/db";
import { isDemoReadOnly } from "@/lib/demo-mode";

// GET /api/pacientes
export async function GET(request: Request) {
  try {
    const session = await auth.api.getSession({ headers: request.headers });
    if (!session?.user) {
      return NextResponse.json({ error: "No autenticado" }, { status: 401 });
    }

    const listaPacientes = await db.select().from(patients);
    const response = NextResponse.json(listaPacientes);
    if (isDemoReadOnly()) {
      response.headers.set("Cache-Control", "private, max-age=30");
    }
    return response;
  } catch (error) {
    console.error("Error al obtener pacientes:", error);
    return NextResponse.json({ error: "Error al obtener pacientes" }, { status: 500 });
  }
}

// POST /api/pacientes
export async function POST(request: Request) {
  try {
    const session = await auth.api.getSession({ headers: request.headers });
    if (!session?.user) {
      return NextResponse.json({ error: "No autenticado" }, { status: 401 });
    }

    const body = await request.json();

    // Validar datos de entrada
    const { pacienteSchema } = await import("@/lib/validations");
    const validationResult = pacienteSchema.safeParse(body);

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

    const nuevoPaciente = await db
      .insert(patients)
      .values({
        firstName: validatedData.nombres,
        lastName: [validatedData.apellidoPaterno, validatedData.apellidoMaterno].filter(Boolean).join(" "),
        maternalLastName: validatedData.apellidoMaterno || null,
        rut: validatedData.rut || null,
        pasaporte: validatedData.pasaporte || null,
        identifier: validatedData.rut || validatedData.pasaporte || null,
        dateOfBirth: validatedData.fechaNacimiento,
        gender: validatedData.sexo || null,
        email: validatedData.email || null,
        phoneMobile: validatedData.telefonoMovil || null,
        phoneFixed: validatedData.telefonoFijo || null,
        address: validatedData.direccion || null,
        district: validatedData.comuna || null,
        maritalStatus: validatedData.estadoCivil || null,
        city: validatedData.ciudad || null,
        region: validatedData.region || null,
        medicalRecordNumber: validatedData.numeroFicha || null,
        insurance: validatedData.prevision || null,
        bloodType: validatedData.grupoSanguineo || null,
        allergies: validatedData.alergias || null,
        medicalHistory: validatedData.antecedentes || null,
        emergencyContactName: validatedData.contactoEmergenciaNombre || null,
        emergencyContactPhone: validatedData.contactoEmergenciaTelefono || null,
      })
      .returning();

    return NextResponse.json(nuevoPaciente[0]);
  } catch (error) {
    console.error("Error al crear paciente:", error);
    return NextResponse.json({ error: "Error al crear paciente" }, { status: 500 });
  }
}
