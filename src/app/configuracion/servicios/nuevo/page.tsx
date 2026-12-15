import { asc, eq } from "drizzle-orm";
import { headers } from "next/headers";
import Link from "next/link";
import { redirect } from "next/navigation";
import { AppLayout } from "@/components/app-layout";
import { Card, CardContent } from "@/components/ui/card";
import { serviceTemplates, serviceTypes } from "@/db/schema";
import { auth } from "@/lib/auth";
import { db } from "@/lib/db";
import { TemplateForm } from "./template-form";

export default async function NewTemplatePage() {
  if (!(await auth.api.getSession({ headers: await headers() }))) redirect("/sign-in");
  const [types, parents] = await Promise.all([
    db.select({ id: serviceTypes.id, name: serviceTypes.name })
      .from(serviceTypes).where(eq(serviceTypes.isActive, true)).orderBy(asc(serviceTypes.name)),
    db.select({ id: serviceTemplates.id, name: serviceTemplates.name })
      .from(serviceTemplates).where(eq(serviceTemplates.isActive, true)).orderBy(asc(serviceTemplates.name)),
  ]);

  return (
    <AppLayout>
      <div className="mx-auto max-w-3xl space-y-5">
        <Link href="/configuracion/servicios" className="text-sm underline underline-offset-4">
          Volver a Plantillas de Servicios
        </Link>
        <h1 className="text-3xl font-semibold">Nueva plantilla</h1>
        <Card>
          <CardContent>
            {types.length ? <TemplateForm types={types} parents={parents} /> : (
              <p>Se necesita al menos un tipo de servicio activo para crear una plantilla.</p>
            )}
          </CardContent>
        </Card>
      </div>
    </AppLayout>
  );
}
