import { eq } from "drizzle-orm";
import { NextResponse } from "next/server";
import { services, serviceTypes, teamMembers, teams, users } from "@/db/schema";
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

    const { id } = await Promise.resolve(params);
    const serviceId = Number(id);

    // Obtener servicio
    const [service] = await db
      .select({ teamId: services.teamId })
      .from(services)
      .where(eq(services.id, serviceId));

    if (!service) {
      return NextResponse.json({ error: "Servicio no encontrado" }, { status: 404 });
    }

    if (!service.teamId) {
      return NextResponse.json(null);
    }

    // Obtener equipo con miembros
    const [team] = await db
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
      .where(eq(teams.id, service.teamId));

    if (!team) {
      return NextResponse.json(null);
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
      .where(eq(teamMembers.teamId, team.id))
      .orderBy(teamMembers.orderIdx);

    return NextResponse.json({
      ...team,
      members,
    });
  } catch (error) {
    console.error("Error fetching service team:", error);
    return NextResponse.json({ error: "Error al obtener equipo del servicio" }, { status: 500 });
  }
}
