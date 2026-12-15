"use client";

export const dynamic = "force-dynamic";

import { Plus } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect } from "react";
import { ServiceTree } from "@/components/service-tree";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Progress } from "@/components/ui/progress";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import type { services } from "@/db/schema";
import { useLiveData } from "@/hooks/use-live-data";
import { authClient } from "@/lib/auth-client";

type Servicio = typeof services.$inferSelect & {
  typeName?: string;
  statusName?: string;
  statusKey?: string;
  priorityName?: string;
  priorityKey?: string;
  patientName?: string;
  patientLastName?: string;
  parentId?: number | null;
  progressValue?: number;
};

function getServiceLevel(servicio: Servicio, allServicios: Servicio[]): number {
  if (!servicio.parentId) return 1;
  const parent = allServicios.find((s) => s.id === servicio.parentId);
  if (!parent) return 1;
  return getServiceLevel(parent, allServicios) + 1;
}

function formatServiceKey(key: string, level: number): string {
  if (level === 1) {
    const match = key.match(/(\d+)$/);
    if (match) {
      const num = match[1];
      let prefix = key.replace(/\d+$/, "").trim();
      prefix = prefix.replace(/[-_]+/g, "-");
      prefix = prefix.replace(/^-|-$/g, "");
      prefix = prefix || "AMA-CIR";
      return `${prefix.toUpperCase()}-${num.padStart(4, "0")}`;
    }
    return key.toUpperCase();
  } else if (level === 2) {
    const match = key.match(/(\d+)$/);
    if (match) return `P${match[1]}`;
    return key.toUpperCase();
  } else if (level >= 3) {
    const match = key.match(/(\d+)$/);
    if (match) return `T${match[1]}`;
    return key.toUpperCase();
  }
  return key.toUpperCase();
}

export default function ServiciosPage() {
  const router = useRouter();
  const { data: session, isPending } = authClient.useSession();
  const { data: servicios = [], loading, error } = useLiveData<Servicio[]>(
    session?.user ? "/api/servicios" : null,
  );
  useEffect(() => {
    if (!isPending && !session?.user) {
      router.push("/sign-in");
    }
  }, [session, isPending, router]);

  if (isPending) {
    return (
      <div className="flex min-h-screen items-center justify-center">
        <p>Cargando...</p>
      </div>
    );
  }

  if (!session?.user) {
    return null;
  }

  const getStatusBadgeClass = (statusKey?: string) => {
    switch (statusKey) {
      case "open":
        return "bg-blue-100 text-blue-800 dark:bg-blue-500/10 dark:text-blue-400";
      case "in_progress":
        return "bg-yellow-100 text-yellow-800 dark:bg-yellow-500/10 dark:text-yellow-400";
      case "closed":
        return "bg-green-100 text-green-800 dark:bg-green-500/10 dark:text-green-400";
      case "cancelled":
        return "bg-red-100 text-red-800 dark:bg-red-500/10 dark:text-red-400";
      default:
        return "bg-gray-100 text-gray-800 dark:bg-gray-500/10 dark:text-gray-400";
    }
  };

  const getPriorityBadgeClass = (priorityKey?: string) => {
    switch (priorityKey) {
      case "low":
        return "bg-gray-100 text-gray-800 dark:bg-gray-500/10 dark:text-gray-400";
      case "medium":
        return "bg-blue-100 text-blue-800 dark:bg-blue-500/10 dark:text-blue-400";
      case "high":
        return "bg-orange-100 text-orange-800 dark:bg-orange-500/10 dark:text-orange-400";
      case "urgent":
        return "bg-red-100 text-red-800 dark:bg-red-500/10 dark:text-red-400";
      default:
        return "bg-gray-100 text-gray-800 dark:bg-gray-500/10 dark:text-gray-400";
    }
  };

  const getProgressValue = (servicio: Servicio): number => {
    // Si tiene progreso calculado del workflow, usarlo
    if (servicio.progressValue !== undefined && servicio.progressValue !== null) {
      return servicio.progressValue;
    }

    // Fallback al cálculo basado en estado si no hay workflow
    switch (servicio.statusKey) {
      case "open":
        return 25;
      case "in_progress":
        return 50;
      case "closed":
        return 100;
      case "cancelled":
        return 0;
      default:
        return 0;
    }
  };

  return (
    <div className="max-w-7xl mx-auto">
        <nav className="mb-4 flex items-center gap-2 text-sm text-muted-foreground">
          <span className="text-foreground">Servicios</span>
        </nav>

        <div className="mb-6 flex flex-wrap items-center justify-between gap-4">
          <div>
            <h1 className="text-3xl font-bold">Servicios</h1>
            <p className="text-muted-foreground mt-1">Consulta la jerarquía de las atenciones o cambia a la tabla para comparar todos los servicios.</p>
          </div>
          <div className="flex items-center gap-4">
            <div className="text-sm text-muted-foreground">Total: {servicios.length}</div>
            <Button asChild className="inline-flex items-center gap-2">
              <Link href="/servicios/nuevo" data-demo-write="">
                <Plus className="h-4 w-4" />
                Nuevo Servicio
              </Link>
            </Button>
          </div>
        </div>

        {loading ? (
          <div className="flex items-center justify-center py-12">
            <p className="text-muted-foreground">Cargando servicios...</p>
          </div>
        ) : error && servicios.length === 0 ? (
          <p className="rounded-xl border bg-card p-6 text-muted-foreground" role="status">No se pudieron cargar los servicios. Se volverá a intentar automáticamente.</p>
        ) : servicios.length === 0 ? (
          <div className="bg-card border rounded-lg p-8 text-center">
            <p className="text-muted-foreground">No hay servicios registrados aún.</p>
          </div>
        ) : (
          <Tabs defaultValue="tree" className="w-full">
            <TabsList>
              <TabsTrigger value="tree">Árbol de servicios</TabsTrigger>
              <TabsTrigger value="table">Todos los servicios</TabsTrigger>
            </TabsList>

            <TabsContent value="tree" className="mt-4">
              <div className="bg-card border rounded-lg p-4">
                <ServiceTree servicios={servicios} />
              </div>
            </TabsContent>

            <TabsContent value="table" className="mt-4">
              <div className="bg-card border rounded-lg overflow-hidden">
                <div className="overflow-x-auto">
                  <table className="w-full">
                    <thead className="bg-muted/50 border-b">
                      <tr>
                        <th className="text-left p-4 font-semibold">Código</th>
                        <th className="text-left p-4 font-semibold">Título</th>
                        <th className="text-left p-4 font-semibold">Tipo</th>
                        <th className="text-left p-4 font-semibold">Padre</th>
                        <th className="text-left p-4 font-semibold">Paciente</th>
                        <th className="text-left p-4 font-semibold">Creado</th>
                        <th className="text-right p-4 font-semibold">
                          Estado / Prioridad / Progreso
                        </th>
                      </tr>
                    </thead>
                    <tbody>
                      {servicios.map((servicio) => {
                        const level = getServiceLevel(servicio, servicios);
                        const formattedKey = formatServiceKey(servicio.key, level);
                        const _isLevel1 = level === 1;

                        return (
                          <tr
                            key={servicio.id}
                            className="border-b hover:bg-muted/50 transition-colors cursor-pointer"
                            onClick={() => router.push(`/servicios/${servicio.id}`)}
                          >
                            <td className="p-4 font-mono text-sm">{formattedKey}</td>
                            <td className="p-4 font-medium">{servicio.title}</td>
                            <td className="p-4">{servicio.typeName || "-"}</td>
                            <td className="p-4 text-sm text-muted-foreground">
                              {servicio.parentId
                                ? `SRV-${String(servicio.parentId).padStart(4, "0")}`
                                : "-"}
                            </td>
                            <td className="p-4">
                              {servicio.patientName && servicio.patientLastName
                                ? `${servicio.patientName} ${servicio.patientLastName}`
                                : "-"}
                            </td>
                            <td className="p-4 text-sm text-muted-foreground">
                              {servicio.createdAt &&
                                new Date(servicio.createdAt).toLocaleDateString("es-CL")}
                            </td>
                            <td className="p-4">
                              <div className="flex items-center justify-end gap-4">
                                <div className="flex items-center justify-center gap-2">
                                  {servicio.priorityName ? (
                                    <Badge
                                      variant="outline"
                                      className={`${getPriorityBadgeClass(servicio.priorityKey)} text-xs`}
                                    >
                                      {servicio.priorityName}
                                    </Badge>
                                  ) : (
                                    <Badge
                                      variant="outline"
                                      className="bg-gray-100 text-gray-800 dark:bg-gray-500/10 dark:text-gray-400 text-xs"
                                    >
                                      Sin prioridad
                                    </Badge>
                                  )}
                                  {servicio.statusName ? (
                                    <Badge
                                      variant="outline"
                                      className={`${getStatusBadgeClass(servicio.statusKey)} text-xs`}
                                    >
                                      {servicio.statusName}
                                    </Badge>
                                  ) : (
                                    <Badge
                                      variant="outline"
                                      className="bg-gray-100 text-gray-800 dark:bg-gray-500/10 dark:text-gray-400 text-xs"
                                    >
                                      Sin estado
                                    </Badge>
                                  )}
                                </div>
                                <div className="w-28 flex items-center gap-2">
                                  <Progress
                                    value={getProgressValue(servicio)}
                                    className="h-2.5 flex-1"
                                  />
                                  <span className="text-xs text-muted-foreground font-medium min-w-[2.5rem] text-right">
                                    {getProgressValue(servicio)}%
                                  </span>
                                </div>
                              </div>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              </div>
            </TabsContent>
          </Tabs>
        )}
      </div>
  );
}
