import { eq } from "drizzle-orm";
import { NextResponse } from "next/server";
import { patients } from "@/db/schema";
import { auth } from "@/lib/auth";
import { db } from "@/lib/db";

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

    const paciente = await db.select().from(patients).where(eq(patients.id, id)).limit(1);

    if (paciente.length === 0) {
      return NextResponse.json({ error: "Paciente no encontrado" }, { status: 404 });
    }

    return NextResponse.json(paciente[0]);
  } catch (error) {
    console.error("Error al obtener paciente:", error);
    return NextResponse.json({ error: "Error al obtener paciente" }, { status: 500 });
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

    const pacienteActualizado = await db
      .update(patients)
      .set({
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
        updatedAt: new Date(),
      })
      .where(eq(patients.id, id))
      .returning();

    if (pacienteActualizado.length === 0) {
      return NextResponse.json({ error: "Paciente no encontrado" }, { status: 404 });
    }

    return NextResponse.json(pacienteActualizado[0]);
  } catch (error) {
    console.error("Error al actualizar paciente:", error);
    return NextResponse.json({ error: "Error al actualizar paciente" }, { status: 500 });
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

    await db.delete(patients).where(eq(patients.id, id));
    return NextResponse.json({ success: true });
  } catch (error) {
    console.error("Error al eliminar paciente:", error);
    return NextResponse.json({ error: "Error al eliminar paciente" }, { status: 500 });
  }
}
