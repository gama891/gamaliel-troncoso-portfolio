import { desc, eq } from "drizzle-orm";
import { NextResponse } from "next/server";
import { serviceAuditLogs, users } from "@/db/schema";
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

    const logs = await db
      .select({
        id: serviceAuditLogs.id,
        eventType: serviceAuditLogs.eventType,
        payload: serviceAuditLogs.payload,
        createdAt: serviceAuditLogs.createdAt,
        actorId: serviceAuditLogs.actorId,
        actorName: users.fullName,
        actorEmail: users.email,
      })
      .from(serviceAuditLogs)
      .leftJoin(users, eq(serviceAuditLogs.actorId, users.id))
      .where(eq(serviceAuditLogs.serviceId, id))
      .orderBy(desc(serviceAuditLogs.createdAt));

    return NextResponse.json(logs);
  } catch (error) {
    console.error("Error al obtener auditoría:", error);
    return NextResponse.json({ error: "Error al obtener auditoría" }, { status: 500 });
  }
}
