import { eq } from "drizzle-orm";
import { NextResponse } from "next/server";
import { services, serviceTypes, teamMembers, teams, users } from "@/db/schema";
import { auth } from "@/lib/auth";
import { db } from "@/lib/db";
import { updateTeamSchema } from "@/lib/validations";

export async function GET(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const session = await auth.api.getSession({ headers: request.headers });
    if (!session?.user) {
      return NextResponse.json({ error: "No autenticado" }, { status: 401 });
    }

    const { id } = await Promise.resolve(params);
    const teamId = Number(id);

    const [team] = await db
      .select({
        id: teams.id,
        name: teams.name,
        description: teams.description,
        serviceTypeId: teams.serviceTypeId,
        isActive: teams.isActive,
        createdAt: teams.createdAt,
        createdBy: teams.createdBy,
        serviceTypeName: serviceTypes.name,
      })
      .from(teams)
      .leftJoin(serviceTypes, eq(teams.serviceTypeId, serviceTypes.id))
      .where(eq(teams.id, teamId));

    if (!team) {
      return NextResponse.json({ error: "Equipo no encontrado" }, { status: 404 });
    }

    const members = await db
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
      .where(eq(teamMembers.teamId, teamId))
      .orderBy(teamMembers.orderIdx);

    return NextResponse.json({
      ...team,
      members,
    });
  } catch (error) {
    console.error("Error fetching team:", error);
    return NextResponse.json({ error: "Error al obtener equipo" }, { status: 500 });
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

    const { id } = await Promise.resolve(params);
    const teamId = Number(id);
    const body = await request.json();
    const validatedData = updateTeamSchema.parse(body);

    const { members: requestedMembers, ...details } = validatedData;
    const exists = await db.transaction(async (tx) => {
      const [team] = await tx.select({ id: teams.id }).from(teams).where(eq(teams.id, teamId)).for("update");
      if (!team) return false;

      if (Object.keys(details).length > 0) {
        await tx.update(teams).set(details).where(eq(teams.id, teamId));
      }

      if (requestedMembers) {
        const previousMembers = await tx
          .select({ userId: teamMembers.userId, role: teamMembers.role })
          .from(teamMembers)
          .where(eq(teamMembers.teamId, teamId));
        const previousRoles = new Map(previousMembers.map(({ userId, role }) => [userId, role]));
        await tx.delete(teamMembers).where(eq(teamMembers.teamId, teamId));
        if (requestedMembers.length > 0) {
          await tx.insert(teamMembers).values(
            requestedMembers.map((member, idx) => ({
              teamId,
              userId: member.userId,
              role: member.role === undefined ? (previousRoles.get(member.userId) ?? null) : member.role || null,
              orderIdx: member.orderIdx ?? idx,
            }))
          );
        }
      }
      return true;
    });

    if (!exists) {
      return NextResponse.json({ error: "Equipo no encontrado" }, { status: 404 });
    }

    // Obtener equipo actualizado con miembros
    const [updatedTeam] = await db
      .select({
        id: teams.id,
        name: teams.name,
        description: teams.description,
        serviceTypeId: teams.serviceTypeId,
        isActive: teams.isActive,
        createdAt: teams.createdAt,
        createdBy: teams.createdBy,
        serviceTypeName: serviceTypes.name,
      })
      .from(teams)
      .leftJoin(serviceTypes, eq(teams.serviceTypeId, serviceTypes.id))
      .where(eq(teams.id, teamId));

    const members = await db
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
      .where(eq(teamMembers.teamId, teamId))
      .orderBy(teamMembers.orderIdx);

    return NextResponse.json({
      ...updatedTeam,
      members,
    });
  } catch (error) {
    console.error("Error updating team:", error);
    if (error instanceof Error && error.name === "ZodError") {
      return NextResponse.json({ error: "Datos inválidos", details: error }, { status: 400 });
    }
    return NextResponse.json({ error: "Error al actualizar equipo" }, { status: 500 });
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

    const { id } = await Promise.resolve(params);
    const teamId = Number(id);

    // Verificar que el equipo existe
    const [existingTeam] = await db.select().from(teams).where(eq(teams.id, teamId));

    if (!existingTeam) {
      return NextResponse.json({ error: "Equipo no encontrado" }, { status: 404 });
    }

    // Verificar si hay servicios usando este equipo
    const servicesUsingTeam = await db
      .select({
        id: services.id,
        key: services.key,
        title: services.title,
      })
      .from(services)
      .where(eq(services.teamId, teamId))
      .limit(10);

    if (servicesUsingTeam.length > 0) {
      return NextResponse.json(
        {
          error: "No se puede eliminar el equipo",
          message: "Este equipo está asignado a uno o más servicios",
          services: servicesUsingTeam,
          servicesCount: servicesUsingTeam.length,
        },
        { status: 409 }
      );
    }

    // Eliminar equipo (los miembros se eliminan en cascada)
    await db.delete(teams).where(eq(teams.id, teamId));

    return NextResponse.json({ success: true });
  } catch (error) {
    console.error("Error deleting team:", error);
    return NextResponse.json({ error: "Error al eliminar equipo" }, { status: 500 });
  }
}
