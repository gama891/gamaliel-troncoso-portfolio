"use client";

export const dynamic = "force-dynamic";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useState } from "react";
import { AppLayout } from "@/components/app-layout";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { authClient } from "@/lib/auth-client";

type Template = {
  id: number;
  name: string;
  defaultTitle: string | null;
  serviceTypeId: number;
  parentId: number | null;
  level: number;
  orderIdx: number;
  isActive: boolean;
  createdAt: Date;
  updatedAt: Date;
  typeName?: string;
  parentName?: string;
};

// Calcular nivel de template basado en jerarquía
function getTemplateLevel(template: Template, allTemplates: Template[]): number {
  if (!template.parentId) return template.level || 1;

  const parent = allTemplates.find((t) => t.id === template.parentId);
  if (!parent) return template.level || 1;

  return getTemplateLevel(parent, allTemplates) + 1;
}

export default function ServiciosPage() {
  const router = useRouter();
  const { data: session, isPending } = authClient.useSession();
  const [templates, setTemplates] = useState<Template[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState(false);

  const fetchTemplates = useCallback(async () => {
    try {
      setLoading(true);
      setLoadError(false);
      const res = await fetch("/api/configuracion/servicios/templates", { cache: "no-store" });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      setTemplates(await res.json());
    } catch (error) {
      console.error("Error al cargar templates:", error);
      setLoadError(true);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (!isPending && !session?.user) {
      router.push("/sign-in");
    }
  }, [session, isPending, router]);

  useEffect(() => {
    if (session?.user) {
      fetchTemplates();
    }
  }, [session, fetchTemplates]);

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

  return (
    <AppLayout>
      <div className="max-w-7xl mx-auto">
        {/* Breadcrumb */}
        <nav className="mb-4 flex items-center gap-2 text-sm text-muted-foreground">
          <Link href="/configuracion" className="hover:text-foreground">
            Configuración
          </Link>
          <span>/</span>
          <span className="text-foreground">Plantillas de Servicios</span>
        </nav>

        <div className="mb-6 flex flex-wrap items-center justify-between gap-4">
          <div>
            <h1 className="text-3xl font-bold">Plantillas de Servicios</h1>
            <p className="text-muted-foreground mt-1">
              Organiza las plantillas por tipo de servicio y relación padre–hijo.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <Button asChild variant="outline">
              <Link href="/configuracion/catalogos#tipos">Ver tipos y campos</Link>
            </Button>
            <Button asChild>
              <Link href="/configuracion/servicios/nuevo" data-demo-write="">Nueva plantilla</Link>
            </Button>
          </div>
        </div>

        {loading ? (
          <div className="flex items-center justify-center py-12">
            <p className="text-muted-foreground">Cargando plantillas...</p>
          </div>
        ) : loadError ? (
          <div className="space-y-3 rounded-lg border bg-card p-8 text-center">
            <p role="alert">No se pudieron cargar las plantillas.</p>
            <Button variant="outline" onClick={fetchTemplates}>Reintentar</Button>
          </div>
        ) : templates.length === 0 ? (
          <div className="bg-card border rounded-lg p-8 text-center">
            <p className="text-muted-foreground">No hay plantillas definidas aún.</p>
          </div>
        ) : (
          <div className="bg-card border rounded-lg overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full">
                <thead className="bg-muted/50 border-b">
                  <tr>
                    <th className="text-left p-4 font-semibold">Nombre</th>
                    <th className="text-left p-4 font-semibold">Título por defecto</th>
                    <th className="text-left p-4 font-semibold">Tipo de Servicio</th>
                    <th className="text-left p-4 font-semibold">Nivel</th>
                    <th className="text-left p-4 font-semibold">Plantilla Padre</th>
                    <th className="text-left p-4 font-semibold">Estado</th>
                    <th className="text-right p-4 font-semibold">Acciones</th>
                  </tr>
                </thead>
                <tbody>
                  {templates
                    .sort((a, b) => {
                      // Ordenar por nivel, luego por orderIdx
                      if (a.level !== b.level) return a.level - b.level;
                      return a.orderIdx - b.orderIdx;
                    })
                    .map((template) => {
                      const level = getTemplateLevel(template, templates);

                      return (
                        <tr
                          key={template.id}
                          className="border-b hover:bg-muted/50 transition-colors"
                          style={{
                            paddingLeft: `${(level - 1) * 20}px`,
                          }}
                        >
                          <td className="p-4">
                            <div className="flex items-center gap-2">
                              <span className="font-medium">{template.name}</span>
                            </div>
                          </td>
                          <td className="p-4 text-sm text-muted-foreground">
                            {template.defaultTitle || "-"}
                          </td>
                          <td className="p-4">
                            <div className="space-y-1">
                              <span className="text-sm text-foreground">
                                {template.typeName || "-"}
                              </span>
                              <span className="block text-xs text-muted-foreground">
                                ID tipo: {template.serviceTypeId ?? "-"}
                              </span>
                            </div>
                          </td>
                          <td className="p-4">
                            <Badge variant="outline">Nivel {template.level}</Badge>
                          </td>
                          <td className="p-4 text-sm text-muted-foreground">
                            {template.parentName || "-"}
                          </td>
                          <td className="p-4">
                            {template.isActive ? (
                              <Badge
                                variant="outline"
                                className="bg-green-100 text-green-800 dark:bg-green-500/10 dark:text-green-400"
                              >
                                Activa
                              </Badge>
                            ) : (
                              <Badge
                                variant="outline"
                                className="bg-gray-100 text-gray-800 dark:bg-gray-500/10 dark:text-gray-400"
                              >
                                Inactiva
                              </Badge>
                            )}
                          </td>
                          <td className="p-4 text-right">
                            <Button asChild variant="ghost" size="sm">
                              <Link href={`/configuracion/servicios/${template.serviceTypeId}`} aria-label={`Ver tipo: ${template.typeName ?? template.serviceTypeId}`}>
                                Ver tipo
                              </Link>
                            </Button>
                          </td>
                        </tr>
                      );
                    })}
                </tbody>
              </table>
            </div>
          </div>
        )}
      </div>
    </AppLayout>
  );
}
