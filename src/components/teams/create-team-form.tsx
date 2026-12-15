"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { Loader2 } from "lucide-react";
import { useCallback, useEffect, useState } from "react";
import { useForm } from "react-hook-form";
import { Button } from "@/components/ui/button";
import { FormField } from "@/components/ui/form-field";
import { Input } from "@/components/ui/input";
import { useToast } from "@/components/ui/use-toast";
import { type TeamFormData, teamFormSchema } from "@/lib/validations";
import { WorkerSelector } from "./worker-selector";

interface CreateTeamFormProps {
  serviceTypeId?: number | null;
  onSuccess: (team: any) => void;
  onCancel: () => void;
}

export function CreateTeamForm({ serviceTypeId, onSuccess, onCancel }: CreateTeamFormProps) {
  const { toast } = useToast();
  const [selectedWorkers, setSelectedWorkers] = useState<number[]>([]);
  const [submitting, setSubmitting] = useState(false);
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
  } = useForm<TeamFormData>({
    resolver: zodResolver(teamFormSchema),
    defaultValues: {
      name: "",
      description: "",
      serviceTypeId: serviceTypeId || undefined,
      members: [],
    },
    mode: "onChange",
  });

  const onSubmit = async (data: TeamFormData) => {
    // Validar trabajadores seleccionados
    if (selectedWorkers.length === 0) {
      toast({
        title: "Error",
        description: "Debe seleccionar al menos un trabajador",
        variant: "destructive",
      });
      return;
    }

    // Validar nombre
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

      // Construir payload con los miembros seleccionados
      const payload = {
        name: data.name.trim(),
        description: data.description?.trim() || null,
        serviceTypeId: data.serviceTypeId || null,
        members: selectedWorkers.map((userId, idx) => ({
          userId,
          orderIdx: idx,
        })),
      };

      const response = await fetch("/api/teams", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });

      const responseData = await response.json();

      if (!response.ok) {
        const errorMessage =
          responseData.error ||
          responseData.message ||
          responseData.details ||
          "Error al crear equipo";
        throw new Error(errorMessage);
      }

      toast({
        title: "Equipo creado",
        description: `El equipo "${responseData.name}" ha sido creado exitosamente`,
      });
      onSuccess(responseData);
    } catch (error) {
      console.error("Error creating team:", error);
      toast({
        title: "Error",
        description: error instanceof Error ? error.message : "Error al crear equipo",
        variant: "destructive",
      });
    } finally {
      setSubmitting(false);
    }
  };

  const handleFormSubmit = handleSubmit(onSubmit, (_errors) => {
    toast({
      title: "Error de validación",
      description: "Por favor, completa todos los campos requeridos correctamente",
      variant: "destructive",
    });
  });

  return (
    <form onSubmit={handleFormSubmit} className="space-y-6">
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
          Crear Equipo
        </Button>
      </div>
    </form>
  );
}
