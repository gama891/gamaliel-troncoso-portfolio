"use client";

export const dynamic = "force-dynamic";

import { Plus } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useState } from "react";
import { Button } from "@/components/ui/button";
import type { patients } from "@/db/schema";
import { authClient } from "@/lib/auth-client";

type Paciente = typeof patients.$inferSelect;

export default function PacientesPage() {
  const router = useRouter();
  const { data: session, isPending } = authClient.useSession();
  const [pacientes, setPacientes] = useState<Paciente[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState(false);

  const fetchPacientes = useCallback(async () => {
    try {
      setLoading(true);
      setLoadError(false);
      const res = await fetch("/api/pacientes", { cache: "no-store" });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const data = await res.json();
      setPacientes(data);
    } catch (error) {
      console.error("Error al cargar pacientes:", error);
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
      fetchPacientes();
    }
  }, [session, fetchPacientes]);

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
    <div className="max-w-7xl mx-auto">
        <div className="mb-6 flex flex-wrap items-center justify-between gap-4">
          <div>
            <h1 className="text-3xl font-bold">Pacientes</h1>
            <p className="text-muted-foreground mt-1">Gestión de pacientes del sistema</p>
          </div>
          <div className="flex items-center gap-4">
            {!loading && !loadError && (
              <div className="text-sm text-muted-foreground">Total: {pacientes.length}</div>
            )}
            <Button asChild className="inline-flex items-center gap-2">
              <Link href="/pacientes/nuevo" data-demo-write="">
                <Plus className="h-4 w-4" />
                Nuevo Paciente
              </Link>
            </Button>
          </div>
        </div>

        {loading ? (
          <div className="flex items-center justify-center py-12">
            <p className="text-muted-foreground">Cargando pacientes...</p>
          </div>
        ) : loadError ? (
          <div className="space-y-3 rounded-lg border bg-card p-8 text-center">
            <p role="alert">No se pudo cargar la lista de pacientes.</p>
            <Button variant="outline" onClick={fetchPacientes}>Reintentar</Button>
          </div>
        ) : pacientes.length === 0 ? (
          <div className="bg-card border rounded-lg p-8 text-center">
            <p className="text-muted-foreground">No hay pacientes registrados aún.</p>
          </div>
        ) : (
          <div className="bg-card border rounded-lg overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full">
                <thead className="bg-muted/50 border-b">
                  <tr>
                    <th className="text-left p-4 font-semibold">RUT</th>
                    <th className="text-left p-4 font-semibold">Nombre</th>
                    <th className="text-left p-4 font-semibold">Email</th>
                    <th className="text-left p-4 font-semibold">Teléfono</th>
                    <th className="text-left p-4 font-semibold">N° Ficha</th>
                    <th className="text-left p-4 font-semibold">Previsión</th>
                  </tr>
                </thead>
                <tbody>
                  {pacientes.map((paciente) => (
                    <tr
                      key={paciente.id}
                      className="border-b hover:bg-muted/50 transition-colors"
                    >
                      <td className="p-4">{paciente.rut || paciente.identifier || "-"}</td>
                      <td className="p-4">
                        <Link href={`/pacientes/${paciente.id}`} className="font-medium text-primary hover:underline">
                          {paciente.firstName} {paciente.lastName}
                        </Link>
                      </td>
                      <td className="p-4">{paciente.email || "-"}</td>
                      <td className="p-4">{paciente.phoneMobile || "-"}</td>
                      <td className="p-4">{paciente.medicalRecordNumber || "-"}</td>
                      <td className="p-4">{paciente.insurance || "-"}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}
      </div>
  );
}
