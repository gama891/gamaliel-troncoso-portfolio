"use client";

export const dynamic = "force-dynamic";

import { ArrowLeft } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect } from "react";
import { AppLayout } from "@/components/app-layout";
import { CreateTeamForm } from "@/components/teams/create-team-form";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { authClient } from "@/lib/auth-client";

export default function NuevoEquipoPage() {
  const router = useRouter();
  const { data: session, isPending } = authClient.useSession();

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

  const handleSuccess = (_team: any) => {
    router.push("/configuracion/equipos");
  };

  const handleCancel = () => {
    router.push("/configuracion/equipos");
  };

  return (
    <AppLayout>
      <div className="max-w-7xl mx-auto">
        {/* Breadcrumb */}
        <nav className="mb-4 flex items-center gap-2 text-sm text-muted-foreground">
          <Link href="/configuracion" className="hover:text-foreground">
            Configuración
          </Link>
          <span>/</span>
          <Link href="/configuracion/equipos" className="hover:text-foreground">
            Equipos de Trabajo
          </Link>
          <span>/</span>
          <span className="text-foreground">Nuevo Equipo</span>
        </nav>

        <div className="mb-6">
          <Button variant="ghost" onClick={handleCancel} className="mb-4">
            <ArrowLeft className="h-4 w-4 mr-2" />
            Volver
          </Button>
          <h1 className="text-3xl font-bold">Crear Nuevo Equipo</h1>
          <p className="text-muted-foreground mt-2">
            Define un nuevo equipo de trabajo con sus miembros
          </p>
        </div>

        <Card>
          <CardHeader>
            <CardTitle>Información del Equipo</CardTitle>
          </CardHeader>
          <CardContent>
            <CreateTeamForm onSuccess={handleSuccess} onCancel={handleCancel} />
          </CardContent>
        </Card>
      </div>
    </AppLayout>
  );
}
