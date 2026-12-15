"use client";

export const dynamic = "force-dynamic";

import { zodResolver } from "@hookform/resolvers/zod";
import { ArrowLeft, Edit, Loader2, Plus, Save, Trash2 } from "lucide-react";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { useCallback, useEffect, useState } from "react";
import { useForm } from "react-hook-form";
import { z } from "zod";
import { AppLayout } from "@/components/app-layout";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { FormField } from "@/components/ui/form-field";
import { Input } from "@/components/ui/input";
import { useToast } from "@/components/ui/use-toast";
import type { serviceFields, serviceTypes } from "@/db/schema";
import { authClient } from "@/lib/auth-client";

type ServiceType = typeof serviceTypes.$inferSelect;

type ServiceField = typeof serviceFields.$inferSelect & {
  options?: Array<{
    id: number;
    key: string;
    label: string;
    orderIdx: number;
    isActive: boolean;
  }>;
  config?: {
    min?: number | null;
    max?: number | null;
  } | null;
};

type ServicioHijo = {
  id: number;
  key: string;
  title: string;
  statusName?: string;
  statusKey?: string;
  priorityName?: string;
  priorityKey?: string;
  createdAt?: string;
  parentKey?: string;
  parentTitle?: string;
};

const tipoSchema = z.object({
  name: z.string().min(1, "El nombre es requerido"),
  description: z.string().optional(),
  defaultStatusId: z.number().optional(),
  isActive: z.boolean().optional(),
});

const campoSchema = z
  .object({
    key: z.string().min(1, "La clave es requerida"),
    name: z.string().min(1, "El nombre es requerido"),
    description: z.string().optional(),
    fieldType: z.string().min(1, "El tipo de campo es requerido"),
    isRequired: z.boolean().optional(),
    orderIdx: z.number().optional(),
    minValue: z.number().optional(),
    maxValue: z.number().optional(),
    options: z
      .array(
        z.object({
          key: z.string(),
          label: z.string(),
          orderIdx: z.number(),
        })
      )
      .optional(),
  })
  .refine(
    (data) =>
      data.minValue === undefined || data.maxValue === undefined || data.minValue <= data.maxValue,
    {
      path: ["maxValue"],
      message: "El máximo debe ser mayor o igual al mínimo",
    }
  );

type TipoFormData = z.infer<typeof tipoSchema>;
type CampoFormData = z.infer<typeof campoSchema>;

type CampoOption = {
  key: string;
  label: string;
  orderIdx: number;
};

const FIELD_TYPES = [
  { value: "text", label: "Texto" },
  { value: "textarea", label: "Área de texto" },
  { value: "number", label: "Número" },
  { value: "date", label: "Fecha" },
  { value: "datetime", label: "Fecha y hora" },
  { value: "boolean", label: "Sí/No" },
  { value: "select", label: "Selección única" },
  { value: "multiselect", label: "Selección múltiple" },
  { value: "radio", label: "Radio" },
  { value: "checkbox", label: "Checkbox" },
];

const FIELD_TYPE_LABEL = Object.fromEntries(
  FIELD_TYPES.map((type) => [type.value, type.label])
) as Record<string, string>;

function LoadingState() {
  return (
    <AppLayout>
      <div className="max-w-7xl mx-auto space-y-8">
        <div className="animate-pulse space-y-3">
          <div className="h-4 w-48 rounded bg-muted" />
          <div className="h-8 w-72 rounded bg-muted" />
          <div className="h-6 w-32 rounded bg-muted" />
        </div>
        {[0, 1, 2].map((item) => (
          <Card key={item}>
            <CardContent className="space-y-4 py-6">
              <div className="h-5 w-40 rounded bg-muted" />
              <div className="h-10 w-full rounded bg-muted" />
              <div className="h-24 w-full rounded bg-muted" />
              <div className="h-10 w-36 rounded bg-muted" />
            </CardContent>
          </Card>
        ))}
      </div>
    </AppLayout>
  );
}

type CamposPersonalizadosTableProps = {
  campos: ServiceField[];
  campoEditando: ServiceField | null;
  onEdit: (campo: ServiceField) => void;
  onDelete: (campo: ServiceField) => void;
};

function CamposPersonalizadosTable({
  campos,
  campoEditando,
  onEdit,
  onDelete,
}: CamposPersonalizadosTableProps) {
  return (
    <>
      <div className="hidden md:block overflow-x-auto rounded-lg border">
        <table className="w-full min-w-[780px]">
          <thead className="bg-muted/50 border-b">
            <tr>
              <th className="text-left p-3 font-semibold text-sm">Nombre</th>
              <th className="text-left p-3 font-semibold text-sm">Clave</th>
              <th className="text-left p-3 font-semibold text-sm">Tipo</th>
              <th className="text-left p-3 font-semibold text-sm">Descripción</th>
              <th className="text-left p-3 font-semibold text-sm">Requerido</th>
              <th className="text-left p-3 font-semibold text-sm">Opciones</th>
              <th className="text-right p-3 font-semibold text-sm" data-demo-write="">Acciones</th>
            </tr>
          </thead>
          <tbody>
            {campos.map((campo) => {
              if (campoEditando && campoEditando.id === campo.id) {
                return null;
              }

              return (
                <tr
                  key={campo.id}
                  className="border-b last:border-0 hover:bg-muted/40 transition-colors"
                >
                  <td className="p-3">
                    <span className="font-medium">{campo.name}</span>
                  </td>
                  <td className="p-3">
                    <span className="text-xs font-mono text-muted-foreground">{campo.key}</span>
                  </td>
                  <td className="p-3">
                    <Badge variant="outline" className="text-xs">
                      {FIELD_TYPE_LABEL[campo.fieldType] || campo.fieldType}
                    </Badge>
                  </td>
                  <td className="p-3 max-w-[280px]">
                    <span className="text-sm text-muted-foreground line-clamp-2">
                      {campo.description || "-"}
                    </span>
                  </td>
                  <td className="p-3">
                    {campo.isRequired ? (
                      <Badge className="text-xs">Sí</Badge>
                    ) : (
                      <span className="text-sm text-muted-foreground">No</span>
                    )}
                  </td>
                  <td className="p-3">
                    <span className="text-sm text-muted-foreground">
                      {campo.options && campo.options.length > 0
                        ? `${campo.options.length} opción(es)`
                        : "-"}
                    </span>
                  </td>
                  <td className="p-3" data-demo-write="">
                    <div className="flex items-center justify-end gap-2">
                      <Button
                        variant="ghost"
                        size="sm"
                        onClick={() => onEdit(campo)}
                        className="hover:bg-muted"
                        aria-label={`Editar campo ${campo.name}`}
                      >
                        <Edit className="h-4 w-4" />
                      </Button>
                      <Button
                        variant="ghost"
                        size="sm"
                        onClick={() => onDelete(campo)}
                        className="hover:bg-muted"
                        aria-label={`Eliminar campo ${campo.name}`}
                      >
                        <Trash2 className="h-4 w-4" />
                      </Button>
                    </div>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      <div className="grid gap-3 md:hidden">
        {campos.map((campo) => {
          if (campoEditando && campoEditando.id === campo.id) {
            return null;
          }

          return (
            <div key={campo.id} className="rounded-lg border p-4 space-y-3">
              <div className="flex items-start justify-between gap-3">
                <div className="space-y-1">
                  <p className="font-medium">{campo.name}</p>
                  <p className="text-xs font-mono text-muted-foreground">{campo.key}</p>
                </div>
                <Badge variant="outline" className="text-xs">
                  {FIELD_TYPE_LABEL[campo.fieldType] || campo.fieldType}
                </Badge>
              </div>
              <p className="text-sm text-muted-foreground">
                {campo.description || "Sin descripción"}
              </p>
              <div className="flex flex-wrap gap-2 text-xs text-muted-foreground">
                <span>{campo.isRequired ? "Obligatorio" : "Opcional"}</span>
                <span>•</span>
                <span>
                  {campo.options && campo.options.length > 0
                    ? `${campo.options.length} opciones`
                    : "Sin opciones"}
                </span>
              </div>
              <div className="flex justify-end gap-2" data-demo-write="">
                <Button variant="outline" size="sm" onClick={() => onEdit(campo)}>
                  Editar
                </Button>
                <Button variant="ghost" size="sm" onClick={() => onDelete(campo)}>
                  Eliminar
                </Button>
              </div>
            </div>
          );
        })}
      </div>
    </>
  );
}

type ServiciosHijosTableProps = {
  serviciosHijos: ServicioHijo[];
  onView: (id: number) => void;
};

function ServiciosHijosTable({ serviciosHijos, onView }: ServiciosHijosTableProps) {
  return (
    <>
      <div className="hidden md:block overflow-x-auto rounded-lg border">
        <table className="w-full min-w-[820px]">
          <thead className="bg-muted/50 border-b">
            <tr>
              <th className="text-left p-3 font-semibold text-sm">Código</th>
              <th className="text-left p-3 font-semibold text-sm">Título</th>
              <th className="text-left p-3 font-semibold text-sm">Padre</th>
              <th className="text-left p-3 font-semibold text-sm">Estado</th>
              <th className="text-left p-3 font-semibold text-sm">Prioridad</th>
              <th className="text-left p-3 font-semibold text-sm">Creado</th>
              <th className="text-right p-3 font-semibold text-sm">Acciones</th>
            </tr>
          </thead>
          <tbody>
            {serviciosHijos.map((servicio) => (
              <tr
                key={servicio.id}
                className="border-b last:border-0 hover:bg-muted/40 transition-colors cursor-pointer"
                onClick={() => onView(servicio.id)}
              >
                <td className="p-3">
                  <span className="font-mono text-sm">{servicio.key}</span>
                </td>
                <td className="p-3">
                  <span className="font-medium">{servicio.title}</span>
                </td>
                <td className="p-3">
                  {servicio.parentKey && servicio.parentTitle ? (
                    <div className="text-sm">
                      <span className="font-mono text-muted-foreground">{servicio.parentKey}</span>
                      <span className="text-muted-foreground ml-2">- {servicio.parentTitle}</span>
                    </div>
                  ) : (
                    <span className="text-sm text-muted-foreground">-</span>
                  )}
                </td>
                <td className="p-3">
                  {servicio.statusName ? (
                    <Badge variant="secondary" className="text-xs">
                      {servicio.statusName}
                    </Badge>
                  ) : (
                    <span className="text-sm text-muted-foreground">-</span>
                  )}
                </td>
                <td className="p-3">
                  {servicio.priorityName ? (
                    <Badge variant="outline" className="text-xs">
                      {servicio.priorityName}
                    </Badge>
                  ) : (
                    <span className="text-sm text-muted-foreground">-</span>
                  )}
                </td>
                <td className="p-3">
                  <span className="text-sm text-muted-foreground">
                    {servicio.createdAt
                      ? new Date(servicio.createdAt).toLocaleDateString("es-CL")
                      : "-"}
                  </span>
                </td>
                <td className="p-3">
                  <div className="flex items-center justify-end">
                    <Button
                      variant="ghost"
                      size="sm"
                      onClick={(e) => {
                        e.stopPropagation();
                        onView(servicio.id);
                      }}
                    >
                      Ver
                    </Button>
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <div className="grid gap-3 md:hidden">
        {serviciosHijos.map((servicio) => (
          <div key={servicio.id} className="rounded-lg border p-4 space-y-3">
            <div className="flex items-start justify-between gap-3">
              <div>
                <p className="text-xs font-mono text-muted-foreground">{servicio.key}</p>
                <p className="font-medium">{servicio.title}</p>
              </div>
              <Button
                variant="outline"
                size="sm"
                onClick={(e) => {
                  e.stopPropagation();
                  onView(servicio.id);
                }}
              >
                Ver
              </Button>
            </div>
            <div className="flex flex-wrap gap-2">
              {servicio.statusName && (
                <Badge variant="secondary" className="text-xs">
                  {servicio.statusName}
                </Badge>
              )}
              {servicio.priorityName && (
                <Badge variant="outline" className="text-xs">
                  {servicio.priorityName}
                </Badge>
              )}
            </div>
            <div className="text-xs text-muted-foreground space-y-1">
              <p>
                Padre:{" "}
                {servicio.parentKey && servicio.parentTitle
                  ? `${servicio.parentKey} - ${servicio.parentTitle}`
                  : "-"}
              </p>
              <p>
                Creado:{" "}
                {servicio.createdAt
                  ? new Date(servicio.createdAt).toLocaleDateString("es-CL")
                  : "-"}
              </p>
            </div>
          </div>
        ))}
      </div>
    </>
  );
}

type OpcionesCampoEditorProps = {
  campoOpciones: CampoOption[];
  onAdd: () => void;
  onChange: (index: number, campo: "key" | "label", valor: string) => void;
  onRemove: (index: number) => void;
};

function OpcionesCampoEditor({
  campoOpciones,
  onAdd,
  onChange,
  onRemove,
}: OpcionesCampoEditorProps) {
  return (
    <div className="rounded-lg border bg-background p-4 space-y-3">
      <div className="flex flex-col gap-2 md:flex-row md:items-center md:justify-between">
        <div className="space-y-1">
          <h4 className="font-semibold text-sm">Opciones</h4>
          <p className="text-xs text-muted-foreground">
            Define las etiquetas visibles para el usuario final.
          </p>
        </div>
        <Button type="button" variant="outline" size="sm" onClick={onAdd}>
          <Plus className="h-4 w-4 mr-1" />
          Agregar opción
        </Button>
      </div>

      {campoOpciones.length === 0 ? (
        <p className="text-sm text-muted-foreground text-center py-4">
          No hay opciones. Agrega al menos una opción para este campo.
        </p>
      ) : (
        <div className="space-y-2">
          <div className="hidden md:grid grid-cols-[1fr_1fr_auto] gap-2 text-xs text-muted-foreground px-3">
            <span>Clave</span>
            <span>Etiqueta</span>
            <span className="text-right">Acción</span>
          </div>
          {campoOpciones.map((opcion, index) => (
            <div
              key={`${opcion.key}-${opcion.label}`}
              className="grid grid-cols-1 md:grid-cols-[1fr_1fr_auto] gap-2 items-center rounded-md border bg-muted/30 p-3"
            >
              <Input
                placeholder="Clave (ej: opcion1)"
                value={opcion.key}
                onChange={(e) => onChange(index, "key", e.target.value)}
                aria-label={`Clave de opción ${index + 1}`}
              />
              <Input
                placeholder="Etiqueta (ej: Opción 1)"
                value={opcion.label}
                onChange={(e) => onChange(index, "label", e.target.value)}
                aria-label={`Etiqueta de opción ${index + 1}`}
              />
              <Button
                type="button"
                variant="ghost"
                size="sm"
                onClick={() => onRemove(index)}
                className="hover:bg-muted"
                aria-label={`Eliminar opción ${index + 1}`}
              >
                <Trash2 className="h-4 w-4" />
              </Button>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

export default function TipoServicioPage() {
  const router = useRouter();
  const params = useParams();
  const { data: session, isPending } = authClient.useSession();
  const [tipo, setTipo] = useState<ServiceType | null>(null);
  const [campos, setCampos] = useState<ServiceField[]>([]);
  const [serviciosHijos, setServiciosHijos] = useState<ServicioHijo[]>([]);
  const [loading, setLoading] = useState(true);
  const [mostrarFormularioCampo, setMostrarFormularioCampo] = useState(false);
  const [campoEditando, setCampoEditando] = useState<ServiceField | null>(null);
  const [deleteDialogOpen, setDeleteDialogOpen] = useState(false);
  const [campoToDelete, setCampoToDelete] = useState<ServiceField | null>(null);
  const [campoOpciones, setCampoOpciones] = useState<CampoOption[]>([]);
  const { toast } = useToast();

  const {
    register: registerTipo,
    handleSubmit: handleSubmitTipo,
    formState: { errors: errorsTipo, isSubmitting: isSubmittingTipo },
    reset: resetTipo,
  } = useForm<TipoFormData>({
    resolver: zodResolver(tipoSchema),
  });

  const {
    register: registerCampo,
    handleSubmit: handleSubmitCampo,
    formState: { errors: errorsCampo, isSubmitting: isSubmittingCampo },
    reset: resetCampo,
    setValue: setCampoValue,
    watch: watchCampo,
  } = useForm<CampoFormData>({
    resolver: zodResolver(campoSchema),
  });

  const campoFieldType = watchCampo("fieldType");
  const esCampoNumerico = campoFieldType === "number";
  const requiereOpciones =
    campoFieldType === "select" || campoFieldType === "multiselect" || campoFieldType === "radio";
  const fieldTypeRegister = registerCampo("fieldType");

  const fetchTipo = useCallback(async () => {
    try {
      setLoading(true);
      const res = await fetch(`/api/configuracion/servicios/tipos/${params.id}`);
      if (res.ok) {
        const data = await res.json();
        setTipo(data);
        resetTipo({
          name: data.name,
          description: data.description || "",
          defaultStatusId: data.defaultStatusId,
          isActive: data.isActive,
        });
      }
    } catch (error) {
      console.error("Error al cargar tipo:", error);
      toast({
        variant: "destructive",
        title: "Error",
        description: "No se pudo cargar la definición de servicio",
      });
    } finally {
      setLoading(false);
    }
  }, [params.id, resetTipo, toast]);

  const fetchCampos = useCallback(async () => {
    try {
      const res = await fetch(`/api/configuracion/servicios/tipos/${params.id}/campos`);
      if (res.ok) {
        const data = await res.json();
        setCampos(data);
      }
    } catch (error) {
      console.error("Error al cargar campos:", error);
    }
  }, [params.id]);

  const fetchServiciosHijos = useCallback(async () => {
    try {
      const res = await fetch(`/api/configuracion/servicios/tipos/${params.id}/servicios`);
      if (res.ok) {
        const data = await res.json();
        setServiciosHijos(data);
      }
    } catch (error) {
      console.error("Error al cargar servicios hijos:", error);
    }
  }, [params.id]);

  useEffect(() => {
    if (!isPending && !session?.user) {
      router.push("/sign-in");
    }
  }, [session, isPending, router]);

  useEffect(() => {
    if (session?.user && params.id) {
      fetchTipo();
      fetchCampos();
      fetchServiciosHijos();
    }
  }, [session, params.id, fetchCampos, fetchServiciosHijos, fetchTipo]);

  async function onSubmitTipo(data: TipoFormData) {
    if (!tipo) return;

    try {
      const res = await fetch(`/api/configuracion/servicios/tipos/${tipo.id}`, {
        method: "PATCH",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify(data),
      });

      if (res.ok) {
        const updated = await res.json();
        setTipo(updated);
        toast({
          title: "Éxito",
          description: "Definición actualizada correctamente",
        });
      } else {
        const errorData = await res.json().catch(() => ({}));
        toast({
          variant: "destructive",
          title: "Error",
          description: errorData.error || "No se pudo actualizar la definición",
        });
      }
    } catch (error) {
      console.error("Error al actualizar tipo:", error);
      toast({
        variant: "destructive",
        title: "Error",
        description: "Error al actualizar la definición",
      });
    }
  }

  async function onSubmitCampo(data: CampoFormData) {
    if (!tipo) return;

    if (requiereOpciones && campoOpciones.length === 0) {
      toast({
        variant: "destructive",
        title: "Error",
        description: "Los campos de selección requieren al menos una opción",
      });
      return;
    }

    if (requiereOpciones) {
      const opcionesInvalidas = campoOpciones.some((opt) => !opt.key || !opt.label);
      if (opcionesInvalidas) {
        toast({
          variant: "destructive",
          title: "Error",
          description: "Todas las opciones deben tener clave y etiqueta",
        });
        return;
      }
    }

    try {
      const url = campoEditando
        ? `/api/configuracion/servicios/tipos/${tipo.id}/campos/${campoEditando.id}`
        : `/api/configuracion/servicios/tipos/${tipo.id}/campos`;

      const method = campoEditando ? "PATCH" : "POST";

      const res = await fetch(url, {
        method,
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          ...data,
          orderIdx: data.orderIdx || campos.length,
          config:
            data.fieldType === "number"
              ? {
                  min: data.minValue ?? null,
                  max: data.maxValue ?? null,
                }
              : null,
          options: requiereOpciones ? campoOpciones : undefined,
        }),
      });

      if (res.ok) {
        toast({
          title: "Éxito",
          description: campoEditando
            ? "Campo actualizado correctamente"
            : "Campo creado correctamente",
        });
        setMostrarFormularioCampo(false);
        setCampoEditando(null);
        setCampoOpciones([]);
        resetCampo();
        fetchCampos();
      } else {
        const errorData = await res.json().catch(() => ({}));
        toast({
          variant: "destructive",
          title: "Error",
          description: errorData.error || "No se pudo guardar el campo",
        });
      }
    } catch (error) {
      console.error("Error al guardar campo:", error);
      toast({
        variant: "destructive",
        title: "Error",
        description: "Error al guardar el campo",
      });
    }
  }

  async function handleDeleteCampo(campo: ServiceField) {
    if (!tipo) return;

    try {
      const res = await fetch(`/api/configuracion/servicios/tipos/${tipo.id}/campos/${campo.id}`, {
        method: "DELETE",
      });

      if (res.ok) {
        toast({
          title: "Éxito",
          description: "Campo eliminado correctamente",
        });
        fetchCampos();
      } else {
        const errorData = await res.json().catch(() => ({}));
        toast({
          variant: "destructive",
          title: "Error",
          description: errorData.error || "No se pudo eliminar el campo",
        });
      }
    } catch (error) {
      console.error("Error al eliminar campo:", error);
      toast({
        variant: "destructive",
        title: "Error",
        description: "Error al eliminar el campo",
      });
    } finally {
      setDeleteDialogOpen(false);
      setCampoToDelete(null);
    }
  }

  function openCampoDialog(campo?: ServiceField) {
    if (campo) {
      setCampoEditando(campo);
      const opciones =
        campo.options?.map((opt) => ({
          key: opt.key,
          label: opt.label,
          orderIdx: opt.orderIdx,
        })) || [];
      setCampoOpciones(opciones);
      resetCampo({
        key: campo.key,
        name: campo.name,
        description: campo.description || "",
        fieldType: campo.fieldType,
        isRequired: campo.isRequired,
        orderIdx: campo.orderIdx,
        minValue: campo.config?.min ?? undefined,
        maxValue: campo.config?.max ?? undefined,
        options: opciones,
      });
    } else {
      setCampoEditando(null);
      setCampoOpciones([]);
      resetCampo({
        key: "",
        name: "",
        description: "",
        fieldType: "text",
        isRequired: false,
        orderIdx: campos.length,
        minValue: undefined,
        maxValue: undefined,
        options: [],
      });
    }
    setMostrarFormularioCampo(true);
  }

  function agregarOpcion() {
    const nuevaOpcion: CampoOption = {
      key: "",
      label: "",
      orderIdx: campoOpciones.length,
    };
    setCampoOpciones([...campoOpciones, nuevaOpcion]);
  }

  function actualizarOpcion(index: number, campo: "key" | "label", valor: string) {
    const nuevasOpciones = [...campoOpciones];
    nuevasOpciones[index] = { ...nuevasOpciones[index], [campo]: valor };
    setCampoOpciones(nuevasOpciones);
  }

  function eliminarOpcion(index: number) {
    setCampoOpciones(campoOpciones.filter((_, i) => i !== index));
  }

  function cancelarFormularioCampo() {
    setMostrarFormularioCampo(false);
    setCampoEditando(null);
    setCampoOpciones([]);
    resetCampo();
  }

  if (isPending || loading) {
    return <LoadingState />;
  }

  if (!session?.user || !tipo) {
    return null;
  }

  return (
    <AppLayout>
      <div className="max-w-7xl mx-auto space-y-10">
        <nav className="flex flex-wrap items-center gap-2 text-sm text-muted-foreground">
          <Link href="/configuracion" className="hover:text-foreground">
            Configuración
          </Link>
          <span>/</span>
          <Link href="/configuracion/servicios" className="hover:text-foreground">
            Definiciones de Servicios
          </Link>
          <span>/</span>
          <span className="text-foreground">{tipo.name}</span>
        </nav>

        <div className="flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
          <div className="space-y-2">
            <div className="flex flex-wrap items-center gap-3">
              <h1 className="text-2xl md:text-3xl font-bold">{tipo.name}</h1>
              <Badge variant={tipo.isActive ? "default" : "secondary"}>
                {tipo.isActive ? "Activo" : "Inactivo"}
              </Badge>
            </div>
            <p className="text-sm text-muted-foreground">
              Configura los datos básicos, campos personalizados y servicios asociados.
            </p>
          </div>
          <Button variant="outline" onClick={() => router.back()}>
            <ArrowLeft className="h-4 w-4 mr-2" />
            Volver
          </Button>
        </div>

        <form onSubmit={handleSubmitTipo(onSubmitTipo)} className="space-y-6">
          <Card>
            <CardHeader>
              <div className="space-y-1">
                <CardTitle>Datos del tipo de servicio</CardTitle>
                <p className="text-sm text-muted-foreground">
                  Información general que se aplicará a todos los servicios de este tipo.
                </p>
              </div>
            </CardHeader>
            <CardContent>
              <fieldset className="min-w-0 space-y-6" disabled={process.env.NEXT_PUBLIC_DEMO_READ_ONLY === "1"}>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <FormField label="Nombre" required error={errorsTipo.name?.message}>
                  <Input
                    {...registerTipo("name")}
                    placeholder="Ej: Hospitalización"
                    aria-invalid={errorsTipo.name ? "true" : "false"}
                    className="aria-invalid:border-destructive aria-invalid:ring-destructive/20"
                  />
                </FormField>
                <FormField label="Estado">
                  <label className="flex items-center gap-2 pt-2">
                    <input
                      type="checkbox"
                      {...registerTipo("isActive")}
                      className="rounded border-input"
                    />
                    <span className="text-sm">Tipo de servicio activo</span>
                  </label>
                </FormField>
              </div>

              <FormField label="Descripción" error={errorsTipo.description?.message}>
                <textarea
                  {...registerTipo("description")}
                  className="w-full rounded-md border border-input bg-background px-3 py-2 text-sm min-h-[110px] aria-invalid:border-destructive aria-invalid:ring-destructive/20"
                  aria-invalid={errorsTipo.description ? "true" : "false"}
                  placeholder="Describe el uso de este tipo de servicio..."
                />
              </FormField>

              <div className="flex justify-end" data-demo-write="">
                <Button type="submit" disabled={isSubmittingTipo}>
                  {isSubmittingTipo ? (
                    <>
                      <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                      Guardando...
                    </>
                  ) : (
                    <>
                      <Save className="h-4 w-4 mr-2" />
                      Guardar cambios
                    </>
                  )}
                </Button>
              </div>
              </fieldset>
            </CardContent>
          </Card>
        </form>

        <Card>
          <CardHeader>
            <div className="flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
              <div className="space-y-1">
                <CardTitle>Campos personalizados</CardTitle>
                <p className="text-sm text-muted-foreground">
                  Define la información adicional que deberá completar cada servicio.
                </p>
              </div>
              {!mostrarFormularioCampo && (
                <Button onClick={() => openCampoDialog()} data-demo-write="">
                  <Plus className="h-4 w-4 mr-2" />
                  Nuevo campo
                </Button>
              )}
            </div>
          </CardHeader>
          <CardContent className="space-y-6">
            {mostrarFormularioCampo && (
              <div className="rounded-lg border bg-muted/30 p-4 md:p-5 space-y-4">
                <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
                  <div className="space-y-1">
                    <h3 className="font-semibold">
                      {campoEditando ? "Editar campo" : "Nuevo campo"}
                    </h3>
                    <p className="text-sm text-muted-foreground">
                      Completa los datos y agrega opciones si el tipo lo requiere.
                    </p>
                  </div>
                  <Badge variant="secondary" className="w-fit">
                    {campoEditando ? "Modo edición" : "Modo creación"}
                  </Badge>
                </div>
                <form onSubmit={handleSubmitCampo(onSubmitCampo)} className="space-y-4">
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    <FormField label="Clave" required error={errorsCampo.key?.message}>
                      <Input
                        {...registerCampo("key")}
                        placeholder="ej: temperatura"
                        disabled={!!campoEditando}
                        aria-invalid={errorsCampo.key ? "true" : "false"}
                        className="aria-invalid:border-destructive aria-invalid:ring-destructive/20"
                      />
                      <p className="text-xs text-muted-foreground mt-1">
                        Identificador único, sin espacios.
                      </p>
                    </FormField>
                    <FormField label="Nombre" required error={errorsCampo.name?.message}>
                      <Input
                        {...registerCampo("name")}
                        placeholder="ej: Temperatura corporal"
                        aria-invalid={errorsCampo.name ? "true" : "false"}
                        className="aria-invalid:border-destructive aria-invalid:ring-destructive/20"
                      />
                    </FormField>
                  </div>

                  <FormField label="Descripción" error={errorsCampo.description?.message}>
                    <textarea
                      {...registerCampo("description")}
                      className="w-full rounded-md border border-input bg-background px-3 py-2 text-sm min-h-[90px] aria-invalid:border-destructive aria-invalid:ring-destructive/20"
                      placeholder="Descripción del campo..."
                      aria-invalid={errorsCampo.description ? "true" : "false"}
                    />
                  </FormField>

                  <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                    <FormField
                      label="Tipo de campo"
                      required
                      error={errorsCampo.fieldType?.message}
                    >
                      <select
                        {...fieldTypeRegister}
                        className="w-full rounded-md border border-input bg-background px-3 py-2 text-sm aria-invalid:border-destructive aria-invalid:ring-destructive/20"
                        aria-invalid={errorsCampo.fieldType ? "true" : "false"}
                        onChange={(e) => {
                          fieldTypeRegister.onChange(e);
                          if (
                            e.target.value !== "select" &&
                            e.target.value !== "multiselect" &&
                            e.target.value !== "radio"
                          ) {
                            setCampoOpciones([]);
                          }
                          if (e.target.value !== "number") {
                            setCampoValue("minValue", undefined);
                            setCampoValue("maxValue", undefined);
                          }
                        }}
                      >
                        {FIELD_TYPES.map((type) => (
                          <option key={type.value} value={type.value}>
                            {type.label}
                          </option>
                        ))}
                      </select>
                    </FormField>

                    <FormField label="Orden">
                      <Input
                        type="number"
                        {...registerCampo("orderIdx", {
                          valueAsNumber: true,
                        })}
                        aria-invalid={errorsCampo.orderIdx ? "true" : "false"}
                        className="aria-invalid:border-destructive aria-invalid:ring-destructive/20"
                        placeholder={`${campos.length}`}
                      />
                    </FormField>

                    <FormField label="Requerido">
                      <div className="flex items-center h-9">
                        <label className="flex items-center gap-2 cursor-pointer">
                          <input
                            type="checkbox"
                            {...registerCampo("isRequired")}
                            className="rounded border-input"
                          />
                          <span className="text-sm">Campo obligatorio</span>
                        </label>
                      </div>
                    </FormField>
                  </div>

                  {esCampoNumerico && (
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                      <FormField label="Mínimo" error={errorsCampo.minValue?.message}>
                        <Input
                          type="number"
                          step="0.1"
                          placeholder="Ej: 36.5"
                          {...registerCampo("minValue", {
                            setValueAs: (value) => (value === "" ? undefined : Number(value)),
                          })}
                          aria-invalid={errorsCampo.minValue ? "true" : "false"}
                          className="aria-invalid:border-destructive aria-invalid:ring-destructive/20"
                        />
                      </FormField>
                      <FormField label="Máximo" error={errorsCampo.maxValue?.message}>
                        <Input
                          type="number"
                          step="0.1"
                          placeholder="Ej: 39.5"
                          {...registerCampo("maxValue", {
                            setValueAs: (value) => (value === "" ? undefined : Number(value)),
                          })}
                          aria-invalid={errorsCampo.maxValue ? "true" : "false"}
                          className="aria-invalid:border-destructive aria-invalid:ring-destructive/20"
                        />
                      </FormField>
                    </div>
                  )}

                  {requiereOpciones && (
                    <OpcionesCampoEditor
                      campoOpciones={campoOpciones}
                      onAdd={agregarOpcion}
                      onChange={actualizarOpcion}
                      onRemove={eliminarOpcion}
                    />
                  )}

                  <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
                    <Button type="button" variant="outline" onClick={cancelarFormularioCampo}>
                      Cancelar
                    </Button>
                    <Button type="submit" disabled={isSubmittingCampo}>
                      {isSubmittingCampo ? (
                        <>
                          <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                          Guardando...
                        </>
                      ) : (
                        <>
                          <Save className="h-4 w-4 mr-2" />
                          {campoEditando ? "Actualizar" : "Crear"}
                        </>
                      )}
                    </Button>
                  </div>
                </form>
              </div>
            )}

            {campos.length === 0 && !mostrarFormularioCampo ? (
              <p className="text-muted-foreground text-center py-8">
                No hay campos definidos. Agrega campos para personalizar este tipo de servicio.
              </p>
            ) : (
              <CamposPersonalizadosTable
                campos={campos}
                campoEditando={campoEditando}
                onEdit={openCampoDialog}
                onDelete={(campo) => {
                  setCampoToDelete(campo);
                  setDeleteDialogOpen(true);
                }}
              />
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <div className="space-y-1">
              <CardTitle>Servicios hijos</CardTitle>
              <p className="text-sm text-muted-foreground">
                Accesos rápidos a los servicios asociados a este tipo.
              </p>
            </div>
          </CardHeader>
          <CardContent>
            {serviciosHijos.length === 0 ? (
              <p className="text-muted-foreground text-center py-8">
                No hay servicios hijos de servicios de este tipo aún.
              </p>
            ) : (
              <ServiciosHijosTable
                serviciosHijos={serviciosHijos}
                onView={(id) => router.push(`/servicios/${id}`)}
              />
            )}
          </CardContent>
        </Card>

        <AlertDialog open={deleteDialogOpen} onOpenChange={setDeleteDialogOpen}>
          <AlertDialogContent>
            <AlertDialogHeader>
              <AlertDialogTitle>¿Eliminar campo?</AlertDialogTitle>
              <AlertDialogDescription>
                El campo "{campoToDelete?.name}" será eliminado permanentemente. Esta acción no se
                puede deshacer.
              </AlertDialogDescription>
            </AlertDialogHeader>
            <AlertDialogFooter>
              <AlertDialogCancel>Cancelar</AlertDialogCancel>
              <AlertDialogAction
                onClick={() => campoToDelete && handleDeleteCampo(campoToDelete)}
                className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
              >
                Eliminar
              </AlertDialogAction>
            </AlertDialogFooter>
          </AlertDialogContent>
        </AlertDialog>
      </div>
    </AppLayout>
  );
}
