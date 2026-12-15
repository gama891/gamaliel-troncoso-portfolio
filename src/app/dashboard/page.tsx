import { and, asc, eq, isNull, like, sql } from "drizzle-orm";
import { ClipboardList, Download, FileText, Layers3, UserRound } from "lucide-react";
import { headers } from "next/headers";
import Link from "next/link";
import { redirect } from "next/navigation";
import { DemoRoutePrefetch } from "@/components/demo-route-prefetch";
import { Button } from "@/components/ui/button";
import { patients, serviceEntries, services, serviceStatuses } from "@/db/schema";
import { auth } from "@/lib/auth";
import { db } from "@/lib/db";

export default async function DashboardPage({ searchParams }: {
  searchParams: Promise<{ caso?: string; idioma?: string }>;
}) {
  if (!(await auth.api.getSession({ headers: await headers() }))) redirect("/sign-in");

  const sampleQuery = () => db.select({
    id: services.id,
    title: services.title,
    patientId: patients.id,
    firstName: patients.firstName,
    lastName: patients.lastName,
    status: serviceStatuses.name,
    children: sql<number>`(select count(*) from service child where child.parent_id = ${services.id})`.mapWith(Number),
    entries: sql<number>`(select count(*) from ${serviceEntries} where ${serviceEntries.serviceId} = ${services.id})`.mapWith(Number),
  })
    .from(services)
    .leftJoin(patients, eq(patients.id, services.patientId))
    .leftJoin(serviceStatuses, eq(serviceStatuses.id, services.statusId));

  const [[consultation], [followUp]] = await Promise.all([
    sampleQuery().where(and(isNull(services.parentId), like(services.key, "DEMO-CONSULTA-%")))
      .orderBy(asc(services.id)).limit(1),
    sampleQuery().where(eq(services.key, "DEMO-CONTROL-AMBULATORIO")).limit(1),
  ]);
  const samples = [consultation, followUp].filter((sample) => sample !== undefined);
  const { caso, idioma } = await searchParams;
  const en = idioma === "en";
  if (caso === "consulta" && consultation) {
    redirect(`/servicios/${consultation.id}?recorrido=1${en ? "&idioma=en" : ""}`);
  }

  const copy = en
    ? {
        badge: "Demo with fictional data",
        lead: "Explore how a care episode connects the patient chart, its services, clinical records and the report that brings them together.",
        explore: "Explore a care episode",
        contribution: "My technical contribution",
        journey: "Care episode walkthrough",
        steps: [
          { icon: UserRound, name: "Patient chart", detail: "Details and related care episodes" },
          { icon: Layers3, name: "Services and records", detail: "Consultation, tests and follow-up" },
          { icon: FileText, name: "PDF report", detail: "Summary of the episode and its records" },
        ],
        cases: "Sample cases",
        allServices: "View all services",
        empty: "Demo cases have not been loaded yet.",
        children: "Direct services",
        entries: "Chart records",
        openCase: "Open case",
        contributionTitle: "My technical contribution",
        contributionLead:
          "I built Hilo Asistencial as the sole developer at Codesud, from the data model and APIs through to the clinical interface.",
        blocks: [
          {
            title: "The problem",
            body: "A single care episode can include several tests and procedures. When records are viewed in isolation, it is hard to reconstruct the case from the patient chart.",
          },
          {
            title: "Design decision",
            body: "I modeled services in PostgreSQL with a parent–child relationship. A blood test keeps its own records and stays linked to the consultation. The interface and consolidated report use the same hierarchy.",
          },
          {
            title: "Rules and verification",
            body: "The API validates required fields by record type and checks the conditions for closing a case. The portfolio version includes API tests and Playwright walkthroughs.",
          },
          {
            title: "Original work at Codesud",
            body: "I wrote the system code as the sole developer, covering the React and Next.js interface, TypeScript APIs and relational schema. The project was still in development when I left Codesud.",
          },
          {
            title: "Portfolio demo",
            body: "The later portfolio adaptation adds fictional data, a guided walkthrough and read-only access to inspect the blood-test records and download the report.",
          },
          {
            title: "Current scope",
            body: "The experimental workflow editor exports JSON drafts. Permission to publish the demo and original source code is still pending.",
          },
        ],
        portfolioCase: "Open the portfolio case study",
      }
    : {
        badge: "Demo con datos ficticios",
        lead: "Explora cómo una atención conecta la ficha del paciente, sus servicios, los registros clínicos y el informe que los reúne.",
        explore: "Explorar una atención",
        contribution: "Ver mi aporte técnico",
        journey: "Recorrido de una atención",
        steps: [
          { icon: UserRound, name: "Ficha del paciente", detail: "Datos y atenciones asociadas" },
          { icon: Layers3, name: "Servicios y registros", detail: "Consulta, exámenes y seguimiento" },
          { icon: FileText, name: "Informe PDF", detail: "Resumen de la atención y sus registros" },
        ],
        cases: "Casos de ejemplo",
        allServices: "Ver todos los servicios",
        empty: "Aún no se han cargado los casos de demostración.",
        children: "Servicios directos",
        entries: "Registros de la ficha",
        openCase: "Abrir caso",
        contributionTitle: "Mi aporte técnico",
        contributionLead:
          "Desarrollé Hilo Asistencial como único desarrollador en Codesud, desde el modelo de datos y las APIs hasta la interfaz clínica.",
        blocks: [
          {
            title: "El problema",
            body: "Una atención puede involucrar varios exámenes y procedimientos. Si cada registro se consulta por separado, cuesta reconstruir el caso desde la ficha del paciente.",
          },
          {
            title: "La decisión de diseño",
            body: "Modelé los servicios en PostgreSQL con una relación padre–hijo. Un hemograma conserva sus registros y queda vinculado a la consulta. La interfaz y el informe consolidado recorren esa misma jerarquía.",
          },
          {
            title: "Reglas y pruebas",
            body: "La API valida los campos obligatorios según el tipo de registro y comprueba las condiciones de cierre de la atención. La versión para el portafolio incluye pruebas de API y recorridos con Playwright.",
          },
          {
            title: "Desarrollo original en Codesud",
            body: "Escribí el código del sistema como único desarrollador. Mi trabajo abarcó la interfaz en React y Next.js, las APIs en TypeScript y el esquema relacional. El proyecto seguía en desarrollo al terminar mi etapa en Codesud.",
          },
          {
            title: "Demo del portafolio",
            body: "La adaptación posterior incorpora datos ficticios, una visita guiada y acceso de solo lectura para consultar el hemograma y descargar el informe.",
          },
          {
            title: "Alcance actual",
            body: "El diseñador experimental de flujos exporta borradores JSON. La autorización para publicar la demo y el código de origen sigue pendiente.",
          },
        ],
        portfolioCase: "Abrir el caso de estudio del portafolio",
      };

  const prefetchHrefs = [
    "/servicios",
    "/pacientes",
    "/reportes",
    ...(consultation ? [`/servicios/${consultation.id}`] : []),
    ...(followUp ? [`/servicios/${followUp.id}`] : []),
  ];

  return (
    <>
      <DemoRoutePrefetch hrefs={prefetchHrefs} />
      <div className="mx-auto max-w-6xl space-y-8">
        <header className="grid gap-6 rounded-[1.35rem] border bg-linear-to-br from-card via-card to-secondary p-5 sm:p-8 lg:grid-cols-[1.45fr_1fr] lg:items-center">
          <div className="space-y-4">
            <p className="inline-flex rounded-full bg-secondary px-3 py-1 text-sm font-semibold text-secondary-foreground">{copy.badge}</p>
            <h1 className="text-4xl font-semibold tracking-tight sm:text-5xl">Hilo Asistencial</h1>
            <p className="max-w-lg text-base leading-relaxed text-muted-foreground">{copy.lead}</p>
            <div className="flex flex-wrap gap-3">
              <Button asChild size="lg">
                <Link href={consultation ? `/servicios/${consultation.id}${en ? "?idioma=en" : ""}` : "#casos"}>
                  {copy.explore}
                </Link>
              </Button>
              <Button asChild variant="outline" size="lg">
                <a href="#aporte-tecnico">{copy.contribution}</a>
              </Button>
            </div>
          </div>
          <ol aria-label={copy.journey} className="divide-y rounded-2xl border bg-card px-4 shadow-xs">
            {copy.steps.map(({ icon: Icon, name, detail }) => (
              <li key={name} className="flex items-center gap-3 py-3">
                <span className="grid size-9 shrink-0 place-items-center rounded-xl bg-accent text-accent-foreground">
                  <Icon aria-hidden="true" className="size-4" />
                </span>
                <div>
                  <p className="text-sm font-semibold">{name}</p>
                  <p className="text-sm text-muted-foreground">{detail}</p>
                </div>
              </li>
            ))}
          </ol>
        </header>

        <section id="casos" aria-labelledby="case-title" className="scroll-mt-24 space-y-4">
          <div className="flex flex-wrap items-baseline justify-between gap-2">
            <h2 id="case-title" className="text-2xl font-semibold tracking-tight">{copy.cases}</h2>
            <Link href="/servicios" className="text-sm font-semibold text-primary underline-offset-4 hover:underline">
              {copy.allServices}
            </Link>
          </div>
          {samples.length === 0 ? (
            <p className="rounded-xl border bg-card p-5 text-muted-foreground">{copy.empty}</p>
          ) : (
            <ul className="grid gap-4 md:grid-cols-2">
              {samples.map((sample) => {
                const patientName = [sample.firstName, sample.lastName].filter(Boolean).join(" ");
                return (
                  <li key={sample.id} className="flex min-w-0 flex-col gap-4 rounded-2xl border bg-card p-5 shadow-xs sm:p-6">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <ClipboardList aria-hidden="true" className="size-5 text-primary" />
                      {sample.status && (
                        <span className="rounded-full bg-secondary px-2.5 py-1 text-sm font-medium text-secondary-foreground">
                          {sample.status}
                        </span>
                      )}
                    </div>
                    <div className="space-y-1">
                      <h3 className="text-xl font-semibold tracking-tight">{sample.title}</h3>
                      {sample.patientId && patientName && (
                        <Link
                          href={`/pacientes/${sample.patientId}`}
                          className="text-sm text-primary underline-offset-4 hover:underline"
                        >
                          Ficha de {patientName}
                        </Link>
                      )}
                    </div>
                    <dl className="grid grid-cols-2 gap-3 rounded-xl bg-muted p-3">
                      <div>
                        <dt className="text-xs text-muted-foreground">{copy.children}</dt>
                        <dd className="text-lg font-semibold tabular-nums">{sample.children}</dd>
                      </div>
                      <div>
                        <dt className="text-xs text-muted-foreground">{copy.entries}</dt>
                        <dd className="text-lg font-semibold tabular-nums">{sample.entries}</dd>
                      </div>
                    </dl>
                    <div className="mt-auto flex flex-wrap gap-2">
                      <Button asChild>
                        <Link href={`/servicios/${sample.id}`} aria-label={`${copy.openCase}: ${sample.title}`}>
                          {copy.openCase}
                        </Link>
                      </Button>
                      <Button asChild variant="outline">
                        <a href={`/api/servicios/${sample.id}/report/pdf`} aria-label={`Descargar PDF: ${sample.title}`}>
                          <Download aria-hidden="true" /> PDF
                        </a>
                      </Button>
                    </div>
                  </li>
                );
              })}
            </ul>
          )}
        </section>

        <section
          id="aporte-tecnico"
          aria-labelledby="aporte-tecnico-title"
          className="scroll-mt-24 space-y-5 rounded-2xl border bg-card p-5 sm:p-6"
        >
          <div className="space-y-2">
            <h2 id="aporte-tecnico-title" className="text-xl font-semibold tracking-tight">
              {copy.contributionTitle}
            </h2>
            <p className="max-w-3xl text-sm leading-relaxed text-muted-foreground">{copy.contributionLead}</p>
            <ul aria-label="Tecnologías" className="flex flex-wrap gap-2 text-sm">
              {["TypeScript", "React", "Next.js", "PostgreSQL"].map((tool) => (
                <li key={tool} className="rounded-md bg-secondary px-2.5 py-1 font-medium text-secondary-foreground">
                  {tool}
                </li>
              ))}
            </ul>
          </div>
          <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
            {copy.blocks.map((block) => (
              <article key={block.title} className="rounded-xl border bg-muted/40 p-4">
                <h3 className="text-sm font-semibold tracking-tight">{block.title}</h3>
                <p className="mt-2 text-sm leading-relaxed text-muted-foreground">{block.body}</p>
              </article>
            ))}
          </div>
          <p className="text-sm text-muted-foreground">
            <a
              href={en ? "/en/#hilo-asistencial" : "/#hilo-asistencial"}
              className="font-semibold text-primary underline-offset-4 hover:underline"
            >
              {copy.portfolioCase}
            </a>
          </p>
        </section>
      </div>
    </>
  );
}
