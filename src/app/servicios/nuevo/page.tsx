"use client";

export const dynamic = "force-dynamic";

import { zodResolver } from "@hookform/resolvers/zod";
import { ArrowLeft, Loader2, Save } from "lucide-react";
import { useRouter, useSearchParams } from "next/navigation";
import { useCallback, useEffect, useState } from "react";
import { useForm } from "react-hook-form";
import { TeamSelectorDialog } from "@/components/teams/team-selector-dialog";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { FormField } from "@/components/ui/form-field";
import { Input } from "@/components/ui/input";
import { useToast } from "@/components/ui/use-toast";
import { authClient } from "@/lib/auth-client";
import { type ServicioFormData, servicioSchema } from "@/lib/validations";

type ConfigData = {
  tipos: Array<{ id: number; key: string; name: string }>;
  estados: Array<{ id: number; key: string; name: string }>;
  prioridades: Array<{ id: number; key: string; name: string }>;
};

type ServicioOption = { id: number; key: string; title: string };
type PacienteOption = {
  id: number;
  firstName?: string;
  lastName?: string;
  identifier?: string;
};

export default function NuevoServicioPage() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const parentIdParam = searchParams.get("parentId");
  const { data: session, isPending } = authClient.useSession();
  const { toast } = useToast();
  const [config, setConfig] = useState<ConfigData | null>(null);
  const [serviciosPadres, setServiciosPadres] = useState<ServicioOption[]>([]);
  const [pacientes, setPacientes] = useState<PacienteOption[]>([]);
  const [loading, setLoading] = useState(true);
  const [selectedTeam, setSelectedTeam] = useState<{
    id: number;
    name: string;
  } | null>(null);
  const [teamDialogOpen, setTeamDialogOpen] = useState(false);

  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
    setValue,
    watch,
    clearErrors,
  } = useForm<ServicioFormData>({
    resolver: zodResolver(servicioSchema),
    mode: "onSubmit", // Solo validar al enviar, no al cambiar valores
    reValidateMode: "onSubmit", // Solo re-validar al enviar
    shouldFocusError: false, // No hacer focus automático en errores
  });

  const fetchConfig = useCallback(async () => {
    try {
      setLoading(true);
      const [configRes, serviciosRes, pacientesRes] = await Promise.all([
        fetch("/api/servicios/config"),
        fetch("/api/servicios"),
        fetch("/api/pacientes"),
      ]);
      if (configRes.ok) {
        const data = await configRes.json();
        setConfig(data);
        const defaultEstado = data.estados.find((e: any) => e.key === "open") || data.estados[0];
        if (defaultEstado) setValue("statusId", defaultEstado.id);
      }
      if (serviciosRes.ok) {
        const servicios = await serviciosRes.json();
        setServiciosPadres(
          servicios.map((s: any) => ({
            id: s.id,
            key: s.key,
            title: s.title,
          }))
        );
      }
      if (pacientesRes.ok) {
        const data = await pacientesRes.json();
        setPacientes(data);
      }
      if (parentIdParam) {
        const parentId = parseInt(parentIdParam, 10);
        if (!Number.isNaN(parentId)) setValue("parentId", parentId);
      }
    } catch (error) {
      console.error("Error al cargar configuración:", error);
      toast({
        variant: "destructive",
        title: "Error",
        description: "No se pudo cargar la configuración",
      });
    } finally {
      setLoading(false);
    }
  }, [parentIdParam, setValue, toast]);

  useEffect(() => {
    if (!isPending && !session?.user) router.push("/sign-in");
  }, [session, isPending, router]);

  useEffect(() => {
    if (session?.user) fetchConfig();
  }, [session, fetchConfig]);

  async function onSubmit(data: ServicioFormData) {
    try {
      const payload = {
        ...data,
        teamId: selectedTeam?.id || null,
      };
      const res = await fetch("/api/servicios", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      if (res.ok) {
        const nuevoServicio = await res.json();
        toast({
          title: "Éxito",
          description: "Servicio creado correctamente",
        });
        router.push(`/servicios/${nuevoServicio.id}`);
      } else {
        const errorData = await res.json().catch(() => ({}));
        toast({
          variant: "destructive",
          title: "Error",
          description: errorData.error || "No se pudo crear el servicio",
        });
      }
    } catch (error) {
      console.error("Error al crear servicio:", error);
      toast({
        variant: "destructive",
        title: "Error",
        description: "Error al crear el servicio",
      });
    }
  }

  if (isPending || loading) {
    return (
              <div className="flex items-center justify-center py-12">
          <p className="text-muted-foreground">Cargando...</p>
        </div>
    );
  }

  if (!session?.user) return null;

  return (
          <div className="max-w-4xl mx-auto">
        <div className="mb-6">
          <Button variant="ghost" onClick={() => router.back()} className="mb-4">
            <ArrowLeft className="h-4 w-4 mr-2" />
            Volver
          </Button>
          <h1 className="text-3xl font-bold">Nuevo Servicio</h1>
          <p className="text-muted-foreground mt-2">Crear un nuevo servicio</p>
        </div>

        <form onSubmit={handleSubmit(onSubmit)} className="space-y-6">
          <Card>
            <CardHeader>
              <CardTitle>Información del Servicio</CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <FormField label="Tipo de Servicio" required error={errors.typeId?.message}>
                  <select
                    {...register("typeId", {
                      setValueAs: (v) => {
                        if (v === "" || v === null || v === undefined) return undefined;
                        const num = Number(v);
                        return Number.isNaN(num) ? undefined : num;
                      },
                    })}
                    className="w-full rounded-md border border-input bg-background px-3 py-2 text-sm aria-invalid:border-destructive"
                    aria-invalid={errors.typeId ? "true" : "false"}
                  >
                    <option value="">Seleccionar...</option>
                    {config?.tipos.map((tipo) => (
                      <option key={tipo.id} value={tipo.id}>
                        {tipo.name}
                      </option>
                    ))}
                  </select>
                </FormField>

                <FormField label="Estado" required error={errors.statusId?.message}>
                  <select
                    {...register("statusId", {
                      setValueAs: (v) => {
                        if (v === "" || v === null || v === undefined) return undefined;
                        const num = Number(v);
                        return Number.isNaN(num) ? undefined : num;
                      },
                    })}
                    className="w-full rounded-md border border-input bg-background px-3 py-2 text-sm aria-invalid:border-destructive"
                    aria-invalid={errors.statusId ? "true" : "false"}
                  >
                    <option value="">Seleccionar...</option>
                    {config?.estados.map((estado) => (
                      <option key={estado.id} value={estado.id}>
                        {estado.name}
                      </option>
                    ))}
                  </select>
                </FormField>

                <FormField
                  label="Título"
                  required
                  error={errors.title?.message}
                  className="md:col-span-2"
                >
                  <Input
                    {...register("title")}
                    placeholder="Ingrese el título del servicio"
                    aria-invalid={errors.title ? "true" : "false"}
                  />
                </FormField>

                <FormField label="Prioridad" error={errors.priorityId?.message}>
                  <select
                    {...register("priorityId", {
                      setValueAs: (v) => {
                        if (v === "" || v === null || v === undefined) return undefined;
                        const num = Number(v);
                        return Number.isNaN(num) ? undefined : num;
                      },
                    })}
                    className="w-full rounded-md border border-input bg-background px-3 py-2 text-sm aria-invalid:border-destructive"
                    aria-invalid={errors.priorityId ? "true" : "false"}
                  >
                    <option value="">Sin prioridad</option>
                    {config?.prioridades.map((prioridad) => (
                      <option key={prioridad.id} value={prioridad.id}>
                        {prioridad.name}
                      </option>
                    ))}
                  </select>
                </FormField>

                <FormField label="Paciente" error={errors.patientId?.message}>
                  <select
                    {...register("patientId", {
                      setValueAs: (v) => {
                        if (v === "" || v === null || v === undefined) return undefined;
                        const num = Number(v);
                        return Number.isNaN(num) ? undefined : num;
                      },
                    })}
                    className="w-full rounded-md border border-input bg-background px-3 py-2 text-sm aria-invalid:border-destructive"
                    aria-invalid={errors.patientId ? "true" : "false"}
                  >
                    <option value="">Sin paciente</option>
                    {pacientes.map((p) => (
                      <option key={p.id} value={p.id}>
                        {p.firstName || ""} {p.lastName || ""}{" "}
                        {p.identifier ? `- ${p.identifier}` : ""}
                      </option>
                    ))}
                  </select>
                </FormField>

                <FormField label="Fecha de Vencimiento" error={errors.dueAt?.message}>
                  <Input
                    type="date"
                    {...register("dueAt")}
                    aria-invalid={errors.dueAt ? "true" : "false"}
                  />
                </FormField>

                <FormField label="Servicio Padre" error={errors.parentId?.message}>
                  <select
                    {...register("parentId", {
                      setValueAs: (v) => {
                        if (v === "" || v === null || v === undefined) return null;
                        const num = Number(v);
                        return Number.isNaN(num) ? null : num;
                      },
                    })}
                    className="w-full rounded-md border border-input bg-background px-3 py-2 text-sm aria-invalid:border-destructive"
                    aria-invalid={errors.parentId ? "true" : "false"}
                  >
                    <option value="">Sin servicio padre (servicio raíz)</option>
                    {serviciosPadres.map((servicio) => (
                      <option key={servicio.id} value={servicio.id}>
                        {servicio.key} - {servicio.title}
                      </option>
                    ))}
                  </select>
                </FormField>

                <FormField
                  label="Descripción"
                  error={errors.description?.message}
                  className="md:col-span-2"
                >
                  <textarea
                    {...register("description")}
                    className="w-full rounded-md border border-input bg-background px-3 py-2 text-sm min-h-[100px] aria-invalid:border-destructive"
                    placeholder="Descripción del servicio..."
                    aria-invalid={errors.description ? "true" : "false"}
                  />
                </FormField>

                <FormField
                  label="Equipo de Trabajo"
                  error={errors.teamId?.message}
                  className="md:col-span-2"
                >
                  <div className="space-y-2">
                    {selectedTeam ? (
                      <div className="flex items-center justify-between p-3 border rounded-md bg-muted/50">
                        <span className="text-sm font-medium">{selectedTeam.name}</span>
                        <Button
                          type="button"
                          variant="ghost"
                          size="sm"
                          onClick={() => {
                            setSelectedTeam(null);
                            setValue("teamId", undefined);
                          }}
                        >
                          Quitar
                        </Button>
                      </div>
                    ) : (
                      <Button
                        type="button"
                        variant="outline"
                        onClick={() => setTeamDialogOpen(true)}
                        className="w-full"
                      >
                        Seleccionar Equipo
                      </Button>
                    )}
                  </div>
                </FormField>
              </div>
            </CardContent>
          </Card>

          <TeamSelectorDialog
            open={teamDialogOpen}
            onOpenChange={(open) => {
              // Prevenir validación cuando se abre el modal
              if (open) {
                // Limpiar errores antes de abrir el Dialog para evitar que aparezcan
                clearErrors();
              }
              setTeamDialogOpen(open);
              // Prevenir validación cuando se cierra el modal
              if (!open) {
                // Usar requestAnimationFrame para evitar que el blur del Dialog dispare validación
                requestAnimationFrame(() => {
                  // Limpiar errores después de cerrar el Dialog si se dispararon
                  clearErrors();
                });
              }
            }}
            onSelectTeam={(team) => {
              setSelectedTeam(team);
              setValue("teamId", team.id, {
                shouldValidate: false,
                shouldDirty: false,
                shouldTouch: false,
              });
              setTeamDialogOpen(false);
            }}
            serviceTypeId={watch("typeId") || undefined}
          />

          <div className="flex justify-end gap-4">
            <Button
              type="button"
              variant="outline"
              onClick={() => router.back()}
              disabled={isSubmitting}
            >
              Cancelar
            </Button>
            <Button type="submit" disabled={isSubmitting}>
              {isSubmitting ? (
                <>
                  <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                  Creando...
                </>
              ) : (
                <>
                  <Save className="h-4 w-4 mr-2" />
                  Crear Servicio
                </>
              )}
            </Button>
          </div>
        </form>
      </div>
  );
}
