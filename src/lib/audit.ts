import { eq } from "drizzle-orm";
import { serviceAuditLogs, users } from "@/db/schema";
import { db } from "@/lib/db";

type LogInput = {
  serviceId: number;
  eventType: string;
  payload?: unknown;
  actorEmail?: string | null;
};

export async function logServiceAudit({ serviceId, eventType, payload, actorEmail }: LogInput) {
  try {
    let actorId: number | null = null;

    if (actorEmail) {
      const found = await db
        .select({ id: users.id })
        .from(users)
        .where(eq(users.email, actorEmail))
        .limit(1);
      actorId = found[0]?.id ?? null;
    }

    await db.insert(serviceAuditLogs).values({
      serviceId,
      eventType,
      payload: payload ?? null,
      actorId,
    });
  } catch (error) {
    console.error("No se pudo registrar auditoría del servicio", error);
  }
}
