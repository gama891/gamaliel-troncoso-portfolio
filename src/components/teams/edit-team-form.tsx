"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { Loader2 } from "lucide-react";
import { useCallback, useEffect, useState } from "react";
import { useForm } from "react-hook-form";
import { Button } from "@/components/ui/button";
import { FormField } from "@/components/ui/form-field";
import { Input } from "@/components/ui/input";
import { useToast } from "@/components/ui/use-toast";
import { type UpdateTeamFormData, updateTeamSchema } from "@/lib/validations";
import { WorkerSelector } from "./worker-selector";

type Team = {
  id: number;
  name: string;
  description?: string | null;
  serviceTypeId?: number | null;
  members: Array<{
    userId: number;
    fullName: string | null;
    specialty: string | null;
    role: string | null;
  }>;
};

interface EditTeamFormProps {
  team: Team;
  onSuccess: () => void;
  onCancel: () => void;
}

export function EditTeamForm({ team, onSuccess, onCancel }: EditTeamFormProps) {
  const { toast } = useToast();
  const [selectedWorkers, setSelectedWorkers] = useState<number[]>([]);
  const [submitting, setSubmitting] = useState(false);
  const [loading, setLoading] = useState(true);
  const [serviceTypes, setServiceTypes] = useState<Array<{ id: number; name: string }>>([]);

  const fetchServiceTypes = useCallback(async () => {
    try {
      const res = await fetch("/api/configuracion/servicios/tipos");
      if (res.ok) {
        const data = await res.json();
        setServiceTypes(data.filter((t: any) => t.isActive));
      }
    } catch (error) {
      console.error("Error al cargar tipos de servicio:", error);
    }
  }, []);

  useEffect(() => {
    fetchServiceTypes();
  }, [fetchServiceTypes]);

  const {
    register,
    handleSubmit,
    formState: { errors },
    reset,
  } = useForm<UpdateTeamFormData>({
    resolver: zodResolver(updateTeamSchema),
    defaultValues: {
      name: team.name,
      description: team.description || "",
      serviceTypeId: team.serviceTypeId || undefined,
      members: [],
    },
  });

  useEffect(() => {
    if (team) {
      reset({
        name: team.name,
        description: team.description || "",
        serviceTypeId: team.serviceTypeId || undefined,
        members: [],
      });
      setSelectedWorkers(team.members.map((m) => m.userId));
      setLoading(false);
    }
  }, [team, reset]);

  const onSubmit = async (data: UpdateTeamFormData) => {
    if (selectedWorkers.length === 0) {
      toast({
        title: "Error",
        description: "Debe seleccionar al menos un trabajador",
        variant: "destructive",
      });
      return;
    }

    if (!data.name || data.name.trim() === "") {
      toast({
        title: "Error",
        description: "El nombre del equipo es requerido",
        variant: "destructive",
      });
      return;
    }

    try {
      setSubmitting(true);

      const payload: any = {
        name: data.name.trim(),
        members: selectedWorkers.map((userId, idx) => ({
          userId,
          orderIdx: idx,
        })),
      };

      if (data.description !== undefined && data.description !== null) {
        payload.description = data.description.trim() || null;
      }

      if (data.serviceTypeId !== undefined) {
        payload.serviceTypeId = data.serviceTypeId || null;
      }

      const response = await fetch(`/api/teams/${team.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });

      const responseData = await response.json();

      if (!response.ok) {
        const errorMessage =
          responseData.error || responseData.message || "Error al actualizar equipo";
        throw new Error(errorMessage);
      }

      toast({
        title: "Equipo actualizado",
        description: `El equipo "${responseData.name}" ha sido actualizado exitosamente`,
      });
      onSuccess();
    } catch (error) {
      console.error("Error updating team:", error);
      toast({
        title: "Error",
        description: error instanceof Error ? error.message : "Error al actualizar equipo",
        variant: "destructive",
      });
    } finally {
      setSubmitting(false);
    }
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center py-8">
        <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
      </div>
    );
  }

  return (
    <form onSubmit={handleSubmit(onSubmit)}>
      <fieldset disabled={process.env.NEXT_PUBLIC_DEMO_READ_ONLY === "1"} className="min-w-0 space-y-6">
      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        <FormField label="Nombre del Equipo" required error={errors.name?.message}>
          <Input
            {...register("name")}
            placeholder="Ej: Equipo Quirúrgico A"
            disabled={submitting}
          />
        </FormField>

        <FormField label="Tipo de Servicio" error={errors.serviceTypeId?.message}>
          <select
            {...register("serviceTypeId", { setValueAs: (value) => value === "" ? null : Number(value) })}
            className="w-full rounded-md border border-input bg-background px-3 py-2 text-sm aria-invalid:border-destructive"
            disabled={submitting}
            aria-invalid={errors.serviceTypeId ? "true" : "false"}
          >
            <option value="">Sin tipo específico</option>
            {serviceTypes.map((type) => (
              <option key={type.id} value={type.id}>
                {type.name}
              </option>
            ))}
          </select>
        </FormField>
      </div>

      <FormField label="Descripción" error={errors.description?.message}>
        <Input
          {...register("description")}
          placeholder="Descripción opcional del equipo"
          disabled={submitting}
        />
      </FormField>

      <div>
        <p className="text-sm font-medium mb-2 block">
          Miembros del Equipo <span className="text-destructive">*</span>
        </p>
        <WorkerSelector selectedWorkers={selectedWorkers} onSelectionChange={setSelectedWorkers} />
        {selectedWorkers.length === 0 && (
          <p className="text-destructive text-sm mt-2">Debe seleccionar al menos un trabajador</p>
        )}
      </div>

      <div className="flex justify-end gap-2">
        <Button type="button" variant="outline" onClick={onCancel} disabled={submitting}>
          Cancelar
        </Button>
        <Button type="submit" disabled={submitting || selectedWorkers.length === 0}>
          {submitting && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
          Guardar Cambios
        </Button>
      </div>
      </fieldset>
    </form>
  );
}
