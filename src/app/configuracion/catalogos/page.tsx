import { asc } from "drizzle-orm";
import { headers } from "next/headers";
import Link from "next/link";
import { redirect } from "next/navigation";
import { AppLayout } from "@/components/app-layout";
import { serviceFields, servicePriorities, serviceStatuses, serviceTypes } from "@/db/schema";
import { auth } from "@/lib/auth";
import { db } from "@/lib/db";

export default async function CatalogosPage() {
  if (!(await auth.api.getSession({ headers: await headers() }))) redirect("/sign-in");

  const [types, fields, statuses, priorities] = await Promise.all([
    db.select().from(serviceTypes).orderBy(asc(serviceTypes.name)),
    db.select().from(serviceFields).orderBy(asc(serviceFields.orderIdx), asc(serviceFields.id)),
    db.select().from(serviceStatuses).orderBy(asc(serviceStatuses.id)),
    db.select().from(servicePriorities).orderBy(asc(servicePriorities.orderIdx)),
  ]);

  return (
    <AppLayout>
      <div className="mx-auto max-w-6xl space-y-8">
        <header className="space-y-2">
          <Link href="/configuracion" className="text-sm underline underline-offset-4">Volver a Configuración</Link>
          <h1 className="text-3xl font-semibold tracking-tight">Catálogos de servicios</h1>
          <p className="text-muted-foreground">Consulta los tipos, campos, estados y prioridades configurados para la demo.</p>
        </header>
        <section className="space-y-3" id="tipos" aria-labelledby="types-title">
          <h2 id="types-title" className="text-xl font-semibold">Tipos y campos</h2>
          <ul className="grid gap-3 md:grid-cols-2">
            {types.map((type) => {
              const typeFields = fields.filter((field) => field.serviceTypeId === type.id);
              return (
                <li key={type.id} className="rounded-xl border bg-card p-5">
                  <h3 className="font-semibold">{type.name}{!type.isActive && " (inactivo)"}</h3>
                  {type.description && <p className="mt-1 text-sm text-muted-foreground">{type.description}</p>}
                  {typeFields.length > 0 ? (
                    <details className="mt-3 text-sm">
                      <summary className="cursor-pointer font-medium">Ver campos ({typeFields.length})</summary>
                      <ul className="mt-2 list-disc space-y-1 pl-5 text-muted-foreground">
                        {typeFields.map((field) => <li key={field.id}>{field.name}</li>)}
                      </ul>
                    </details>
                  ) : <p className="mt-3 text-sm text-muted-foreground">Sin campos adicionales</p>}
                </li>
              );
            })}
          </ul>
        </section>
        <div id="estados" className="grid gap-4 sm:grid-cols-2">
          <section className="rounded-xl border bg-card p-5" aria-labelledby="statuses-title">
            <h2 id="statuses-title" className="mb-3 text-xl font-semibold">Estados</h2>
            <ul className="list-disc space-y-1 pl-5">{statuses.map((status) => <li key={status.id}>{status.name}{!status.isActive && " (inactivo)"}</li>)}</ul>
          </section>
          <section className="rounded-xl border bg-card p-5" aria-labelledby="priorities-title">
            <h2 id="priorities-title" className="mb-3 text-xl font-semibold">Prioridades</h2>
            <ul className="list-disc space-y-1 pl-5">{priorities.map((priority) => <li key={priority.id}>{priority.name}</li>)}</ul>
          </section>
        </div>
      </div>
    </AppLayout>
  );
}
