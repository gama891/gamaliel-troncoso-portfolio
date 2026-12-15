import { and, desc, eq, ilike, isNull, or } from "drizzle-orm";
import { NextResponse } from "next/server";
import { serviceTypes, teamMembers, teams, users } from "@/db/schema";
import { auth } from "@/lib/auth";
import { db } from "@/lib/db";
import { teamSchema } from "@/lib/validations";

export async function GET(request: Request) {
  try {
    const session = await auth.api.getSession({ headers: request.headers });
    if (!session?.user) {
      return NextResponse.json({ error: "No autenticado" }, { status: 401 });
    }

    const { searchParams } = new URL(request.url);
    const search = searchParams.get("search");
    const serviceTypeId = searchParams.get("serviceTypeId");
    const includeGeneral = searchParams.get("includeGeneral") === "true";
    const isActive = searchParams.get("isActive");

    let query = db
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
      .leftJoin(serviceTypes, eq(teams.serviceTypeId, serviceTypes.id));

    const conditions = [];

    if (isActive !== null) {
      conditions.push(eq(teams.isActive, isActive === "true"));
    }

    if (search) {
      conditions.push(ilike(teams.name, `%${search}%`));
    }

    if (serviceTypeId) {
      const byType = eq(teams.serviceTypeId, Number(serviceTypeId));
      conditions.push(includeGeneral ? or(byType, isNull(teams.serviceTypeId)) : byType);
    }

    if (conditions.length > 0) {
      query = query.where(and(...conditions)) as any;
    }

    const teamsList = await query.orderBy(desc(teams.createdAt));

    // Obtener miembros para cada equipo
    const teamsWithMembers = await Promise.all(
      teamsList.map(async (team) => {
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

        return {
          ...team,
          members,
        };
      })
    );

    return NextResponse.json(teamsWithMembers);
  } catch (error) {
    console.error("Error fetching teams:", error);
    return NextResponse.json({ error: "Error al obtener equipos" }, { status: 500 });
  }
}

export async function POST(request: Request) {
  try {
    const session = await auth.api.getSession({ headers: request.headers });
    if (!session?.user) {
      return NextResponse.json({ error: "No autenticado" }, { status: 401 });
    }

    const body = await request.json();

    let validatedData: ReturnType<typeof teamSchema.parse>;
    try {
      validatedData = teamSchema.parse(body);
    } catch (error: any) {
      return NextResponse.json(
        {
          error: "Datos inválidos",
          details: error.errors || error.message,
        },
        { status: 400 }
      );
    }

    // Buscar el usuario en app_user usando el email de Better Auth
    let appUserId: number | null = null;
    if (session.user.email) {
      const foundUser = await db
        .select({ id: users.id })
        .from(users)
        .where(eq(users.email, session.user.email))
        .limit(1);
      appUserId = foundUser[0]?.id ?? null;
    }

    const newTeam = await db.transaction(async (tx) => {
      const [team] = await tx
        .insert(teams)
        .values({
          name: validatedData.name,
          description: validatedData.description || null,
          serviceTypeId: validatedData.serviceTypeId ?? null,
          createdBy: appUserId,
          isActive: true,
        })
        .returning();

      await tx.insert(teamMembers).values(
        validatedData.members.map((member, idx) => ({
          teamId: team.id,
          userId: member.userId,
          role: member.role || null,
          orderIdx: member.orderIdx ?? idx,
        }))
      );
      return team;
    });

    // Obtener equipo completo con miembros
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
      .where(eq(teamMembers.teamId, newTeam.id))
      .orderBy(teamMembers.orderIdx);

    return NextResponse.json(
      {
        ...newTeam,
        members,
      },
      { status: 201 }
    );
  } catch (error) {
    console.error("Error creating team:", error);
    if (error instanceof Error && error.name === "ZodError") {
      return NextResponse.json({ error: "Datos inválidos", details: error }, { status: 400 });
    }
    return NextResponse.json({ error: "Error al crear equipo" }, { status: 500 });
  }
}
