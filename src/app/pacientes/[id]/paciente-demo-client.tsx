"use client";

import { ArrowLeft } from "lucide-react";
import Link from "next/link";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import type { patients } from "@/db/schema";

type Paciente = typeof patients.$inferSelect;

function Field({ label, value }: { label: string; value?: string | null }) {
  return (
    <div className="min-w-0">
      <dt className="text-xs font-medium text-muted-foreground">{label}</dt>
      <dd className="mt-1 wrap-anywhere text-sm text-foreground">{value?.trim() ? value : "—"}</dd>
    </div>
  );
}

export default function PacienteDemoClient({ paciente }: { paciente: Paciente }) {
  return (
    <div className="mx-auto max-w-7xl">
      <div className="mb-6">
        <Button asChild variant="ghost" className="mb-4">
          <Link href="/pacientes">
            <ArrowLeft className="mr-2 h-4 w-4" />
            Volver
          </Link>
        </Button>
        <h1 className="mb-2 text-3xl font-bold">
          {paciente.firstName} {paciente.lastName}
        </h1>
        <p className="text-muted-foreground">
          Ficha: {paciente.medicalRecordNumber || "Sin número"}
          {paciente.createdAt
            ? ` • Creado ${new Date(paciente.createdAt).toLocaleDateString("es-CL", {
                year: "numeric",
                month: "long",
                day: "numeric",
              })}`
            : ""}
        </p>
      </div>

      <div className="space-y-6">
        <Card>
          <CardHeader>
            <CardTitle>Información Personal</CardTitle>
          </CardHeader>
          <CardContent>
            <dl className="grid grid-cols-1 gap-4 md:grid-cols-2">
              <Field label="RUT" value={paciente.rut} />
              <Field label="Pasaporte" value={paciente.pasaporte} />
              <Field label="Nombres" value={paciente.firstName} />
              <Field label="Apellidos" value={paciente.lastName} />
              <Field
                label="Fecha de nacimiento"
                value={
                  paciente.dateOfBirth
                    ? new Date(paciente.dateOfBirth).toLocaleDateString("es-CL")
                    : null
                }
              />
              <Field label="Sexo" value={paciente.gender} />
              <Field label="Estado civil" value={paciente.maritalStatus} />
            </dl>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Contacto</CardTitle>
          </CardHeader>
          <CardContent>
            <dl className="grid grid-cols-1 gap-4 md:grid-cols-2">
              <Field label="Teléfono móvil" value={paciente.phoneMobile} />
              <Field label="Teléfono fijo" value={paciente.phoneFixed} />
              <Field label="Correo" value={paciente.email} />
              <Field label="Dirección" value={paciente.address} />
            </dl>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Información Médica</CardTitle>
          </CardHeader>
          <CardContent>
            <dl className="grid grid-cols-1 gap-4 md:grid-cols-2">
              <Field label="Número de ficha" value={paciente.medicalRecordNumber} />
              <Field label="Previsión" value={paciente.insurance} />
              <Field label="Grupo sanguíneo" value={paciente.bloodType} />
              <Field label="Alergias" value={paciente.allergies} />
              <Field label="Antecedentes" value={paciente.medicalHistory} />
            </dl>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Contacto de Emergencia</CardTitle>
          </CardHeader>
          <CardContent>
            <dl className="grid grid-cols-1 gap-4 md:grid-cols-2">
              <Field label="Nombre" value={paciente.emergencyContactName} />
              <Field label="Teléfono" value={paciente.emergencyContactPhone} />
            </dl>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
