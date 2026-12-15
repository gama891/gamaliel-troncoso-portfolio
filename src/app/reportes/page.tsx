import { desc, eq, isNull } from "drizzle-orm";
import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { AppLayout } from "@/components/app-layout";
import { patients, services, serviceStatuses, serviceTypes } from "@/db/schema";
import { auth } from "@/lib/auth";
import { db } from "@/lib/db";
import { ReportCatalog } from "./report-catalog";

export default async function ReportesPage() {
  if (!(await auth.api.getSession({ headers: await headers() }))) redirect("/sign-in");

  const cases = await db
    .select({
      id: services.id,
      title: services.title,
      key: services.key,
      patientId: services.patientId,
      firstName: patients.firstName,
      lastName: patients.lastName,
      typeId: services.typeId,
      typeName: serviceTypes.name,
      statusId: services.statusId,
      statusName: serviceStatuses.name,
    })
    .from(services)
    .leftJoin(patients, eq(patients.id, services.patientId))
    .leftJoin(serviceTypes, eq(serviceTypes.id, services.typeId))
    .leftJoin(serviceStatuses, eq(serviceStatuses.id, services.statusId))
    .where(isNull(services.parentId))
    .orderBy(desc(services.id));

  return (
    <AppLayout>
      <div className="mx-auto max-w-6xl space-y-6">
        <header className="space-y-2">
          <h1 className="text-3xl font-semibold tracking-tight">Reportes</h1>
          <p className="text-muted-foreground">Descarga un PDF con los registros de una atención y de sus servicios asociados.</p>
        </header>
        <ReportCatalog cases={cases.map(({ firstName, lastName, ...item }) => ({
          ...item,
          patientName: [firstName, lastName].filter(Boolean).join(" "),
        }))} />
      </div>
    </AppLayout>
  );
}
