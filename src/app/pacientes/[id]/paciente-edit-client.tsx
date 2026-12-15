"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { ArrowLeft, Loader2, Save, Trash2 } from "lucide-react";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { useCallback, useEffect, useState } from "react";
import { useForm } from "react-hook-form";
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
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { FormField } from "@/components/ui/form-field";
import { Input } from "@/components/ui/input";
import { useToast } from "@/components/ui/use-toast";
import type { patients } from "@/db/schema";
import { authClient } from "@/lib/auth-client";
import { type PacienteFormData, pacienteSchema } from "@/lib/validations";

type Paciente = typeof patients.$inferSelect;

export default function PacienteEditClient() {
  const router = useRouter();
  const params = useParams();
  const isNew = params.id === "nuevo";
  const { data: session, isPending } = authClient.useSession();
  const [paciente, setPaciente] = useState<Paciente | null>(null);
  const [loading, setLoading] = useState(!isNew);
  const [loadError, setLoadError] = useState("");
  const [showDeleteDialog, setShowDeleteDialog] = useState(false);
  const [isDeleting, setIsDeleting] = useState(false);
  const { toast } = useToast();

  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
    reset,
  } = useForm<PacienteFormData>({
    resolver: zodResolver(pacienteSchema),
  });

  const fetchPaciente = useCallback(async () => {
    try {
      setLoading(true);
      setLoadError("");
      const res = await fetch(`/api/pacientes/${params.id}`);
      if (res.ok) {
        const data: Paciente = await res.json();
        setPaciente(data);
        const lastName = data.lastName ?? "";
        const maternalSuffix = data.maternalLastName ? ` ${data.maternalLastName}` : "";
        reset({
          rut: data.rut || "",
          pasaporte: data.pasaporte || "",
          nombres: data.firstName || "",
          apellidoPaterno: maternalSuffix && lastName.endsWith(maternalSuffix)
            ? lastName.slice(0, -maternalSuffix.length)
            : lastName,
          apellidoMaterno: data.maternalLastName ?? "",
          fechaNacimiento: data.dateOfBirth
            ? new Date(data.dateOfBirth).toISOString().split("T")[0]
            : "",
          sexo: pacienteSchema.shape.sexo.safeParse(data.gender).data ?? "",
          estadoCivil: pacienteSchema.shape.estadoCivil.safeParse(data.maritalStatus).data ?? "",
          telefonoMovil: data.phoneMobile || "",
          telefonoFijo: data.phoneFixed || "",
          email: data.email || "",
          direccion: data.address || "",
          comuna: data.district ?? "",
          ciudad: data.city || "",
          region: data.region || "",
          numeroFicha: data.medicalRecordNumber || "",
          prevision: pacienteSchema.shape.prevision.safeParse(data.insurance).data ?? "",
          grupoSanguineo: pacienteSchema.shape.grupoSanguineo.safeParse(data.bloodType).data ?? "",
          alergias: data.allergies || "",
          antecedentes: data.medicalHistory || "",
          contactoEmergenciaNombre: data.emergencyContactName || "",
          contactoEmergenciaTelefono: data.emergencyContactPhone || "",
        });
      } else {
        const errorData = await res.json().catch(() => ({}));
        console.error("Error al cargar paciente:", errorData);
        setLoadError(res.status === 404 ? "Paciente no encontrado" : "No se pudo cargar la ficha del paciente");
      }
    } catch (error) {
      console.error("Error al cargar paciente:", error);
      setLoadError("No se pudo cargar la ficha del paciente");
    } finally {
      setLoading(false);
    }
  }, [params.id, reset]);

  useEffect(() => {
    if (!isPending && !session?.user) {
      router.push("/sign-in");
    }
  }, [session, isPending, router]);

  useEffect(() => {
    if (session?.user && params.id && !isNew) {
      fetchPaciente();
    }
  }, [session, params.id, isNew, fetchPaciente]);

  async function onSubmit(data: PacienteFormData) {
    if (!isNew && !paciente) return;

    try {
      const res = await fetch(isNew ? "/api/pacientes" : `/api/pacientes/${paciente?.id}`, {
        method: isNew ? "POST" : "PATCH",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify(data),
      });

      if (res.ok) {
        const updated = await res.json();
        if (isNew) {
          router.replace(`/pacientes/${updated.id}`);
        } else {
          setPaciente(updated);
        }
        toast({
          title: "Éxito",
          description: isNew ? "Paciente creado exitosamente" : "Paciente actualizado exitosamente",
        });
      } else {
        const errorData = await res.json().catch(() => ({}));
        toast({
          variant: "destructive",
          title: "Error",
          description: errorData.error || "No se pudo guardar el paciente",
        });
      }
    } catch (error) {
      console.error("Error al guardar:", error);
      toast({
        variant: "destructive",
        title: "Error",
        description: "Error al guardar los cambios",
      });
    }
  }

  async function handleDelete() {
    if (!paciente) return;

    try {
      setIsDeleting(true);
      const res = await fetch(`/api/pacientes/${paciente.id}`, {
        method: "DELETE",
      });

      if (res.ok) {
        toast({
          title: "Éxito",
          description: "Paciente eliminado exitosamente",
        });
        router.push("/pacientes");
      } else {
        const errorData = await res.json().catch(() => ({}));
        toast({
          variant: "destructive",
          title: "Error",
          description: errorData.error || "Error al eliminar el paciente",
        });
      }
    } catch (error) {
      console.error("Error al eliminar:", error);
      toast({
        variant: "destructive",
        title: "Error",
        description: "Error al eliminar el paciente",
      });
    } finally {
      setIsDeleting(false);
      setShowDeleteDialog(false);
    }
  }

  if (isPending || loading) {
    return (
              <div className="flex items-center justify-center py-12">
          <p className="text-muted-foreground">Cargando...</p>
        </div>
    );
  }

  if (!session?.user) {
    return null;
  }

  if (!isNew && (!paciente || loadError)) {
    return (
      <div>
        <h1 className="mb-4 text-2xl font-bold">{loadError || "Cargando ficha del paciente..."}</h1>
        <Link href="/pacientes" className="text-primary underline">
          Volver a Pacientes
        </Link>
      </div>
    );
  }

  return (
          <div className="max-w-7xl mx-auto">
        {/* Header */}
        <div className="mb-6">
          <Button asChild variant="ghost" className="mb-4">
            <Link href="/pacientes">
              <ArrowLeft className="h-4 w-4 mr-2" />
              Volver
            </Link>
          </Button>
          <h1 className="text-3xl font-bold mb-2">
            {paciente ? `${paciente.firstName} ${paciente.lastName}` : "Nuevo Paciente"}
          </h1>
          {paciente && <p className="text-muted-foreground">
            Ficha: {paciente.medicalRecordNumber || "Sin número"} • Creado{" "}
            {paciente.createdAt &&
              new Date(paciente.createdAt).toLocaleDateString("es-CL", {
                year: "numeric",
                month: "long",
                day: "numeric",
              })}
          </p>}
        </div>

        {/* Layout de dos columnas */}
        <div className="flex flex-col lg:flex-row gap-6 items-start">
          {/* Columna izquierda: Formulario */}
          <div className="flex-1 min-w-0 w-full lg:w-auto">
            <form onSubmit={handleSubmit(onSubmit)}>
              <fieldset disabled={process.env.NEXT_PUBLIC_DEMO_READ_ONLY === "1"} className="min-w-0 space-y-6">
              {/* Información Personal */}
              <Card>
                <CardHeader>
                  <CardTitle>Información Personal</CardTitle>
                </CardHeader>
                <CardContent className="space-y-4">
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    <FormField label="RUT" error={errors.rut?.message}>
                      <Input
                        {...register("rut")}
                        placeholder="12.345.678-9"
                        aria-invalid={errors.rut ? "true" : "false"}
                      />
                    </FormField>
                    <FormField label="Pasaporte" error={errors.pasaporte?.message}>
                      <Input
                        {...register("pasaporte")}
                        placeholder="AB123456"
                        aria-invalid={errors.pasaporte ? "true" : "false"}
                      />
                    </FormField>
                    <FormField label="Nombres" required error={errors.nombres?.message}>
                      <Input
                        {...register("nombres")}
                        aria-invalid={errors.nombres ? "true" : "false"}
                      />
                    </FormField>
                    <FormField
                      label="Apellido Paterno"
                      required
                      error={errors.apellidoPaterno?.message}
                    >
                      <Input
                        {...register("apellidoPaterno")}
                        aria-invalid={errors.apellidoPaterno ? "true" : "false"}
                      />
                    </FormField>
                    <FormField label="Apellido Materno" error={errors.apellidoMaterno?.message}>
                      <Input
                        {...register("apellidoMaterno")}
                        aria-invalid={errors.apellidoMaterno ? "true" : "false"}
                      />
                    </FormField>
                    <FormField
                      label="Fecha de Nacimiento"
                      required
                      error={errors.fechaNacimiento?.message}
                    >
                      <Input
                        type="date"
                        {...register("fechaNacimiento")}
                        aria-invalid={errors.fechaNacimiento ? "true" : "false"}
                      />
                    </FormField>
                    <FormField label="Sexo" error={errors.sexo?.message}>
                      <select
                        {...register("sexo")}
                        className="w-full rounded-md border border-input bg-background px-3 py-2 text-sm aria-invalid:border-destructive"
                        aria-invalid={errors.sexo ? "true" : "false"}
                      >
                        <option value="">Seleccionar...</option>
                        <option value="masculino">Masculino</option>
                        <option value="femenino">Femenino</option>
                        <option value="otro">Otro</option>
                      </select>
                    </FormField>
                    <FormField label="Estado Civil" error={errors.estadoCivil?.message}>
                      <select
                        {...register("estadoCivil")}
                        className="w-full rounded-md border border-input bg-background px-3 py-2 text-sm aria-invalid:border-destructive"
                        aria-invalid={errors.estadoCivil ? "true" : "false"}
                      >
                        <option value="">Seleccionar...</option>
                        <option value="soltero">Soltero</option>
                        <option value="casado">Casado</option>
                        <option value="divorciado">Divorciado</option>
                        <option value="viudo">Viudo</option>
                      </select>
                    </FormField>
                  </div>
                </CardContent>
              </Card>

              {/* Contacto */}
              <Card>
                <CardHeader>
                  <CardTitle>Información de Contacto</CardTitle>
                </CardHeader>
                <CardContent className="space-y-4">
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    <FormField label="Teléfono Móvil" error={errors.telefonoMovil?.message}>
                      <Input
                        {...register("telefonoMovil")}
                        placeholder="+56912345678"
                        aria-invalid={errors.telefonoMovil ? "true" : "false"}
                      />
                    </FormField>
                    <FormField label="Teléfono Fijo" error={errors.telefonoFijo?.message}>
                      <Input
                        {...register("telefonoFijo")}
                        placeholder="+5621234567"
                        aria-invalid={errors.telefonoFijo ? "true" : "false"}
                      />
                    </FormField>
                    <FormField
                      label="Email"
                      error={errors.email?.message}
                      className="md:col-span-2"
                    >
                      <Input
                        type="email"
                        {...register("email")}
                        placeholder="paciente@example.com"
                        aria-invalid={errors.email ? "true" : "false"}
                      />
                    </FormField>
                    <FormField
                      label="Dirección"
                      error={errors.direccion?.message}
                      className="md:col-span-2"
                    >
                      <Input
                        {...register("direccion")}
                        placeholder="Calle y número"
                        aria-invalid={errors.direccion ? "true" : "false"}
                      />
                    </FormField>
                    <FormField label="Comuna" error={errors.comuna?.message}>
                      <Input
                        {...register("comuna")}
                        aria-invalid={errors.comuna ? "true" : "false"}
                      />
                    </FormField>
                    <FormField label="Ciudad" error={errors.ciudad?.message}>
                      <Input
                        {...register("ciudad")}
                        aria-invalid={errors.ciudad ? "true" : "false"}
                      />
                    </FormField>
                    <FormField label="Región" error={errors.region?.message}>
                      <Input
                        {...register("region")}
                        aria-invalid={errors.region ? "true" : "false"}
                      />
                    </FormField>
                  </div>
                </CardContent>
              </Card>

              {/* Información Médica */}
              <Card>
                <CardHeader>
                  <CardTitle>Información Médica</CardTitle>
                </CardHeader>
                <CardContent className="space-y-4">
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    <FormField label="Número de Ficha" error={errors.numeroFicha?.message}>
                      <Input
                        {...register("numeroFicha")}
                        placeholder="FCH-0001"
                        aria-invalid={errors.numeroFicha ? "true" : "false"}
                      />
                    </FormField>
                    <FormField label="Previsión" error={errors.prevision?.message}>
                      <select
                        {...register("prevision")}
                        className="w-full rounded-md border border-input bg-background px-3 py-2 text-sm aria-invalid:border-destructive"
                        aria-invalid={errors.prevision ? "true" : "false"}
                      >
                        <option value="">Seleccionar...</option>
                        <option value="FONASA">FONASA</option>
                        <option value="ISAPRE">ISAPRE</option>
                        <option value="PARTICULAR">Particular</option>
                      </select>
                    </FormField>
                    <FormField label="Grupo Sanguíneo" error={errors.grupoSanguineo?.message}>
                      <select
                        {...register("grupoSanguineo")}
                        className="w-full rounded-md border border-input bg-background px-3 py-2 text-sm aria-invalid:border-destructive"
                        aria-invalid={errors.grupoSanguineo ? "true" : "false"}
                      >
                        <option value="">Seleccionar...</option>
                        <option value="A+">A+</option>
                        <option value="A-">A-</option>
                        <option value="B+">B+</option>
                        <option value="B-">B-</option>
                        <option value="AB+">AB+</option>
                        <option value="AB-">AB-</option>
                        <option value="O+">O+</option>
                        <option value="O-">O-</option>
                      </select>
                    </FormField>
                    <FormField
                      label="Alergias"
                      error={errors.alergias?.message}
                      className="md:col-span-2"
                    >
                      <textarea
                        {...register("alergias")}
                        className="w-full rounded-md border border-input bg-background px-3 py-2 text-sm min-h-[80px] aria-invalid:border-destructive"
                        placeholder="Lista de alergias conocidas..."
                        aria-invalid={errors.alergias ? "true" : "false"}
                      />
                    </FormField>
                    <FormField
                      label="Antecedentes"
                      error={errors.antecedentes?.message}
                      className="md:col-span-2"
                    >
                      <textarea
                        {...register("antecedentes")}
                        className="w-full rounded-md border border-input bg-background px-3 py-2 text-sm min-h-[80px] aria-invalid:border-destructive"
                        placeholder="Antecedentes médicos relevantes..."
                        aria-invalid={errors.antecedentes ? "true" : "false"}
                      />
                    </FormField>
                  </div>
                </CardContent>
              </Card>

              {/* Contacto de Emergencia */}
              <Card>
                <CardHeader>
                  <CardTitle>Contacto de Emergencia</CardTitle>
                </CardHeader>
                <CardContent className="space-y-4">
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    <FormField label="Nombre" error={errors.contactoEmergenciaNombre?.message}>
                      <Input
                        {...register("contactoEmergenciaNombre")}
                        placeholder="Nombre completo"
                        aria-invalid={errors.contactoEmergenciaNombre ? "true" : "false"}
                      />
                    </FormField>
                    <FormField label="Teléfono" error={errors.contactoEmergenciaTelefono?.message}>
                      <Input
                        {...register("contactoEmergenciaTelefono")}
                        placeholder="+56912345678"
                        aria-invalid={errors.contactoEmergenciaTelefono ? "true" : "false"}
                      />
                    </FormField>
                  </div>
                </CardContent>
              </Card>

              {/* Actions */}
              <div className="flex justify-end gap-4" data-demo-write="">
                {paciente && <Button
                  type="button"
                  variant="destructive"
                  onClick={() => setShowDeleteDialog(true)}
                  disabled={isSubmitting}
                >
                  <Trash2 className="h-4 w-4 mr-2" />
                  Eliminar
                </Button>}
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => router.push("/pacientes")}
                  disabled={isSubmitting}
                >
                  Cancelar
                </Button>
                <Button type="submit" disabled={isSubmitting}>
                  {isSubmitting ? (
                    <>
                      <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                      Guardando...
                    </>
                  ) : (
                    <>
                      <Save className="h-4 w-4 mr-2" />
                      {isNew ? "Crear Paciente" : "Guardar Cambios"}
                    </>
                  )}
                </Button>
              </div>
              </fieldset>
            </form>
          </div>
        </div>

        {/* Diálogo de confirmación de eliminación */}
        <AlertDialog open={showDeleteDialog} onOpenChange={setShowDeleteDialog}>
          <AlertDialogContent>
            <AlertDialogHeader>
              <AlertDialogTitle>¿Eliminar paciente?</AlertDialogTitle>
              <AlertDialogDescription>
                Esta acción no se puede deshacer. El paciente "{paciente?.firstName}{" "}
                {paciente?.lastName}" será eliminado permanentemente.
              </AlertDialogDescription>
            </AlertDialogHeader>
            <AlertDialogFooter>
              <AlertDialogCancel disabled={isDeleting}>Cancelar</AlertDialogCancel>
              <AlertDialogAction
                onClick={handleDelete}
                disabled={isDeleting}
                className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
              >
                {isDeleting ? (
                  <>
                    <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                    Eliminando...
                  </>
                ) : (
                  "Eliminar"
                )}
              </AlertDialogAction>
            </AlertDialogFooter>
          </AlertDialogContent>
        </AlertDialog>
      </div>
  );
}
