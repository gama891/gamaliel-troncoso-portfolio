import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { auth } from "@/lib/auth";
import { isDemoReadOnly } from "@/lib/demo-mode";
import { getServiceViewData } from "@/lib/service-view";
import type { ServiceViewPayload } from "@/lib/service-view-types";
import ServicioDetailClient from "./service-detail-client";

export const dynamic = "force-dynamic";

export default async function ServicioDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  if (!(await auth.api.getSession({ headers: await headers() }))) {
    redirect("/sign-in");
  }

  const id = parseInt((await params).id, 10);

  // Demo pública: el RSC no espera SQL. El cliente reutiliza la precarga del
  // dashboard/árbol o pide /view una sola vez. El entorno editable sí hidrata desde servidor.
  if (isDemoReadOnly() || !Number.isFinite(id) || id <= 0) {
    return <ServicioDetailClient initialView={null} />;
  }

  const view = await getServiceViewData(id, { tree: true });
  return (
    <ServicioDetailClient
      initialView={(view as ServiceViewPayload | null) ?? null}
    />
  );
}
