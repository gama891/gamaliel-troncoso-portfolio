"use client";

export const dynamic = "force-dynamic";

import { ArrowLeft, Loader2 } from "lucide-react";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { useCallback, useEffect, useState } from "react";
import { AppLayout } from "@/components/app-layout";
import { EditTeamForm } from "@/components/teams/edit-team-form";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { useToast } from "@/components/ui/use-toast";
import { authClient } from "@/lib/auth-client";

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

export default function EditarEquipoPage() {
  const router = useRouter();
  const params = useParams();
  const { data: session, isPending } = authClient.useSession();
  const { toast } = useToast();
  const [team, setTeam] = useState<Team | null>(null);
  const [loading, setLoading] = useState(true);

  const fetchTeam = useCallback(async () => {
    try {
      setLoading(true);
      const res = await fetch(`/api/teams/${params.id}`);
      if (res.ok) {
        const data = await res.json();
        setTeam(data);
      } else {
        toast({
          title: "Error",
          description: "No se pudo cargar el equipo",
          variant: "destructive",
        });
        router.push("/configuracion/equipos");
      }
    } catch (error) {
      console.error("Error al cargar equipo:", error);
      toast({
        title: "Error",
        description: "Error al cargar el equipo",
        variant: "destructive",
      });
      router.push("/configuracion/equipos");
    } finally {
      setLoading(false);
    }
  }, [params.id, router, toast]);

  useEffect(() => {
    if (!isPending && !session?.user) {
      router.push("/sign-in");
    }
  }, [session, isPending, router]);

  useEffect(() => {
    if (session?.user && params.id) {
      fetchTeam();
    }
  }, [session, params.id, fetchTeam]);

  const handleSuccess = () => {
    router.push("/configuracion/equipos");
  };

  const handleCancel = () => {
    router.push("/configuracion/equipos");
  };

  if (isPending || loading) {
    return (
      <div className="flex min-h-screen items-center justify-center">
        <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
      </div>
    );
  }

  if (!session?.user) {
    return null;
  }

  if (!team) {
    return null;
  }

  const readOnly = process.env.NEXT_PUBLIC_DEMO_READ_ONLY === "1";
  const pageTitle = readOnly ? "Consultar equipo" : "Editar Equipo";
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
          <span className="text-foreground">{pageTitle}</span>
        </nav>

        <div className="mb-6">
          <Button variant="ghost" onClick={handleCancel} className="mb-4">
            <ArrowLeft className="h-4 w-4 mr-2" />
            Volver
          </Button>
          <h1 className="text-3xl font-bold">{pageTitle}</h1>
          <p className="text-muted-foreground mt-2">
            {readOnly ? "Integrantes y roles del equipo de demostración." : "Modifica la información del equipo y sus miembros"}
          </p>
        </div>

        <Card>
          <CardHeader>
            <CardTitle>Información del Equipo</CardTitle>
          </CardHeader>
          <CardContent>
            {readOnly ? (
              <div className="space-y-3">
                <h2 className="text-lg font-semibold">{team.name}</h2>
                {team.description && <p className="text-muted-foreground">{team.description}</p>}
                <ul className="grid gap-3 sm:grid-cols-2">
                  {team.members.map((member) => (
                    <li key={member.userId} className="rounded-lg border p-3">
                      <p className="font-medium">{member.fullName}</p>
                      <p className="text-sm text-muted-foreground">{[member.role, member.specialty].filter(Boolean).join(" · ")}</p>
                    </li>
                  ))}
                </ul>
              </div>
            ) : <EditTeamForm team={team} onSuccess={handleSuccess} onCancel={handleCancel} />}
          </CardContent>
        </Card>
      </div>
    </AppLayout>
  );
}
