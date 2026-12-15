"use client";

export const dynamic = "force-dynamic";

import { ArrowLeft, Calendar, FileText, Loader2, Save, User } from "lucide-react";
import { useParams, useRouter } from "next/navigation";
import { useCallback, useEffect, useState } from "react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { FormField } from "@/components/ui/form-field";
import { Input } from "@/components/ui/input";
import { useToast } from "@/components/ui/use-toast";
import type { serviceFields } from "@/db/schema";

type ServiceField = typeof serviceFields.$inferSelect & {
  options?: Array<{
    id: number;
    key: string;
    label: string;
    orderIdx: number;
    isActive: boolean;
  }>;
};

type Entry = {
  id: number;
  values: Record<string, any>;
  createdBy: string | null;
  createdAt: string;
  updatedAt: string;
  creatorName: string | null;
  serviceId: number;
  serviceTitle?: string;
};

export default function EditEntryPage() {
  const params = useParams();
  const router = useRouter();
  const { toast } = useToast();
  const [entry, setEntry] = useState<Entry | null>(null);
  const [campos, setCampos] = useState<ServiceField[]>([]);
  const [values, setValues] = useState<Record<string, any>>({});
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const isNew = params.entryId === "nuevo";
  const readOnly = process.env.NEXT_PUBLIC_DEMO_READ_ONLY === "1";

  const fetchEntry = useCallback(async () => {
    if (!params.id) return;

    try {
      setLoading(true);

      // Obtener el servicio para saber el typeId
      const resService = await fetch(`/api/servicios/${params.id}`);
      if (resService.ok) {
        const serviceData = await resService.json();

        if (serviceData.typeId) {
          // Obtener los campos del tipo de servicio
          const resCampos = await fetch(
            `/api/configuracion/servicios/tipos/${serviceData.typeId}/campos`
          );
          if (resCampos.ok) {
            const camposData = await resCampos.json();
            setCampos(camposData);
          }
        }
      }

      // Si no es nuevo, obtener el registro existente
      if (!isNew && params.entryId) {
        const resEntry = await fetch(`/api/servicios/${params.id}/entries/${params.entryId}`);
        if (!resEntry.ok) throw new Error("No se pudo cargar el registro");
        const entryData = await resEntry.json();
        setEntry(entryData);
        setValues(entryData.values || {});
      } else {
        // Para nuevo registro, crear un objeto entry vacío
        setEntry({
          id: 0,
          values: {},
          createdBy: null,
          createdAt: new Date().toISOString(),
          updatedAt: new Date().toISOString(),
          creatorName: null,
          serviceId: parseInt(params.id as string, 10),
        });
      }
    } catch (error) {
      console.error("Error al cargar registro:", error);
      toast({
        variant: "destructive",
        title: "Error",
        description: isNew ? "No se pudo cargar el formulario" : "No se pudo cargar el registro",
      });
    } finally {
      setLoading(false);
    }
  }, [isNew, params.entryId, params.id, toast]);

  useEffect(() => {
    fetchEntry();
  }, [fetchEntry]);

  async function handleSave() {
    if (readOnly) return;
    try {
      setSaving(true);

      if (isNew) {
        // Crear nuevo registro
        const res = await fetch(`/api/servicios/${params.id}/entries`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ values }),
        });

        if (!res.ok) throw new Error((await res.json().catch(() => ({}))).error ?? "Error al crear registro");

        toast({
          title: "Registro creado",
          description: "El registro se ha creado correctamente",
        });
      } else {
        // Actualizar registro existente
        const res = await fetch(`/api/servicios/${params.id}/entries/${params.entryId}`, {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ values }),
        });

        if (!res.ok) throw new Error((await res.json().catch(() => ({}))).error ?? "Error al guardar");

        toast({
          title: "Guardado exitoso",
          description: "Los cambios se han guardado correctamente",
        });
      }

      router.replace(`/servicios/${params.id}`);
    } catch (error) {
      console.error("Error al guardar:", error);
      toast({
        variant: "destructive",
        title: "Error",
        description: error instanceof Error ? error.message : "No se pudieron guardar los cambios del registro",
      });
    } finally {
      setSaving(false);
    }
  }

  function renderField(field: ServiceField) {
    const value = values[field.key];

    switch (field.fieldType) {
      case "textarea":
        return (
          <textarea
            value={value || ""}
            onChange={(e) =>
              setValues((prev) => ({
                ...prev,
                [field.key]: e.target.value,
              }))
            }
            placeholder={field.description || ""}
            className="flex min-h-[80px] w-full rounded-md border border-input bg-background px-3 py-2 text-sm text-foreground shadow-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:cursor-not-allowed disabled:opacity-50"
          />
        );

      case "number":
        return (
          <Input
            type="number"
            value={value || ""}
            onChange={(e) =>
              setValues((prev) => ({
                ...prev,
                [field.key]: e.target.value,
              }))
            }
            placeholder={field.description || ""}
          />
        );

      case "date":
        return (
          <Input
            type="date"
            value={value || ""}
            onChange={(e) =>
              setValues((prev) => ({
                ...prev,
                [field.key]: e.target.value,
              }))
            }
          />
        );

      case "datetime":
        return (
          <Input
            type="datetime-local"
            value={
              value
                ? typeof value === "string"
                  ? value.slice(0, 16)
                  : new Date(value).toISOString().slice(0, 16)
                : ""
            }
            onChange={(e) =>
              setValues((prev) => ({
                ...prev,
                [field.key]: e.target.value,
              }))
            }
          />
        );

      case "boolean":
        return (
          <div className="flex items-center gap-2">
            <input
              id={`field-${field.key}`}
              type="checkbox"
              checked={!!value}
              onChange={(e) =>
                setValues((prev) => ({
                  ...prev,
                  [field.key]: e.target.checked,
                }))
              }
              className="h-4 w-4 rounded border-input bg-background text-primary accent-primary focus:ring-2 focus:ring-ring"
            />
            <label className="text-sm text-foreground" htmlFor={`field-${field.key}`}>
              {value ? "Sí" : "No"}
            </label>
          </div>
        );

      case "select":
        return (
          <select
            value={value || ""}
            onChange={(e) =>
              setValues((prev) => ({
                ...prev,
                [field.key]: e.target.value,
              }))
            }
            className="flex h-9 w-full rounded-md border border-input bg-background px-3 py-1 text-sm text-foreground shadow-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
          >
            <option value="">Seleccionar...</option>
            {field.options
              ?.filter((opt) => opt.isActive)
              .map((opt) => (
                <option key={opt.id} value={opt.key}>
                  {opt.label}
                </option>
              ))}
          </select>
        );

      default:
        return (
          <Input
            value={value || ""}
            onChange={(e) =>
              setValues((prev) => ({
                ...prev,
                [field.key]: e.target.value,
              }))
            }
            placeholder={field.description || ""}
          />
        );
    }
  }

  if (loading) {
    return (
              <div className="flex flex-col items-center justify-center py-20">
          <Loader2 className="h-8 w-8 animate-spin text-primary mb-4" />
          <p className="text-sm text-muted-foreground">Cargando registro...</p>
        </div>
    );
  }

  if (!entry) {
    return (
              <div className="max-w-5xl mx-auto px-4 py-20 text-center">
          <FileText className="h-12 w-12 mx-auto text-muted-foreground/50 mb-3" />
          <h2 className="text-xl font-semibold text-foreground">No se encontró el registro</h2>
          <p className="text-sm text-muted-foreground mt-2">
            El registro que buscas no existe o fue eliminado.
          </p>
          <Button variant="outline" onClick={() => router.back()} className="mt-4">
            <ArrowLeft className="h-4 w-4 mr-2" />
            Volver
          </Button>
        </div>
    );
  }

  return (
          <div className="max-w-5xl mx-auto px-4 py-6 space-y-6">
        <div className="flex items-center justify-between">
          <Button variant="ghost" onClick={() => router.back()} className="gap-2">
            <ArrowLeft className="h-4 w-4" />
            Volver
          </Button>
          <Button onClick={handleSave} disabled={saving} className="gap-2" data-demo-write="">
            {saving ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin" />
                {isNew ? "Creando..." : "Guardando..."}
              </>
            ) : (
              <>
                <Save className="h-4 w-4" />
                {isNew ? "Crear registro" : "Guardar cambios"}
              </>
            )}
          </Button>
        </div>

        <div className="space-y-2">
          <h1 className="text-3xl font-bold text-foreground">
            {readOnly ? "Consultar registro" : isNew ? "Nuevo Registro" : "Editar Registro"}
          </h1>
          {!isNew && (
            <div className="flex items-center gap-4 text-sm text-muted-foreground">
              <div className="flex items-center gap-1.5">
                <Calendar className="h-4 w-4" />
                Creado:{" "}
                {new Date(entry.createdAt).toLocaleDateString("es-CL", {
                  day: "2-digit",
                  month: "2-digit",
                  year: "numeric",
                  hour: "2-digit",
                  minute: "2-digit",
                })}
              </div>
              {entry.creatorName && (
                <div className="flex items-center gap-1.5">
                  <User className="h-4 w-4" />
                  Por: {entry.creatorName}
                </div>
              )}
            </div>
          )}
        </div>

        <Card className="border-2">
          <CardHeader>
            <CardTitle className="text-lg">Campos del registro</CardTitle>
          </CardHeader>
          <CardContent>
            <fieldset disabled={readOnly} className="grid min-w-0 grid-cols-1 gap-6 md:grid-cols-2">
              {campos.map((campo) => (
                <div
                  key={campo.id}
                  className={campo.fieldType === "textarea" ? "md:col-span-2" : ""}
                >
                  <FormField label={campo.name} required={!readOnly && campo.isRequired}>
                    {renderField(campo)}
                  </FormField>
                </div>
              ))}
            </fieldset>
          </CardContent>
        </Card>
      </div>
  );
}
