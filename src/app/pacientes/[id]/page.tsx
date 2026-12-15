import { eq } from "drizzle-orm";
import { headers } from "next/headers";
import { notFound, redirect } from "next/navigation";
import { patients } from "@/db/schema";
import { auth } from "@/lib/auth";
import { db } from "@/lib/db";

export const dynamic = "force-dynamic";

export default async function PacientePage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  if (!(await auth.api.getSession({ headers: await headers() }))) {
    redirect("/sign-in");
  }

  const { id } = await params;
  const readOnly = process.env.NEXT_PUBLIC_DEMO_READ_ONLY === "1";

  if (id === "nuevo") {
    if (readOnly) redirect("/pacientes");
    const { default: PacienteEditClient } = await import("./paciente-edit-client");
    return <PacienteEditClient />;
  }

  const patientId = parseInt(id, 10);
  if (!Number.isFinite(patientId) || patientId <= 0) notFound();

  const [paciente] = await db.select().from(patients).where(eq(patients.id, patientId)).limit(1);
  if (!paciente) notFound();

  if (readOnly) {
    const { default: PacienteDemoClient } = await import("./paciente-demo-client");
    return <PacienteDemoClient paciente={paciente} />;
  }

  const { default: PacienteEditClient } = await import("./paciente-edit-client");
  return <PacienteEditClient />;
}
