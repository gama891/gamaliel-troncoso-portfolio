"use client";

export const dynamic = "force-dynamic";

import { Loader2, Plus, Search, Trash2, UsersRound } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { AppLayout } from "@/components/app-layout";
import { MemberAvatar } from "@/components/teams/member-avatar";
import { useLiveData } from "@/hooks/use-live-data";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { useToast } from "@/components/ui/use-toast";
import { authClient } from "@/lib/auth-client";

type Team = {
  id: number;
  name: string;
  description?: string | null;
  serviceTypeId?: number | null;
  serviceTypeName?: string | null;
  isActive: boolean;
  members: Array<{
    userId: number;
    fullName: string | null;
    specialty: string | null;
    role: string | null;
  }>;
};

export default function EquiposPage() {
  const router = useRouter();
  const { data: session, isPending } = authClient.useSession();
  const { toast } = useToast();
  const { data: teams = [], loading, error, refresh } = useLiveData<Team[]>(
    session?.user ? "/api/teams?isActive=true" : null,
  );
  const [search, setSearch] = useState("");
  const [deletingTeamId, setDeletingTeamId] = useState<number | null>(null);

  useEffect(() => {
    if (!isPending && !session?.user) {
      router.push("/sign-in");
    }
  }, [session, isPending, router]);

  const handleDelete = async (teamId: number, e: React.MouseEvent<HTMLButtonElement>) => {
    e.stopPropagation();
    if (!confirm("¿Estás seguro de que deseas eliminar este equipo?")) {
      return;
    }

    try {
      setDeletingTeamId(teamId);
      const res = await fetch(`/api/teams/${teamId}`, {
        method: "DELETE",
      });

      if (res.ok) {
        toast({
          title: "Equipo eliminado",
          description: "El equipo ha sido eliminado exitosamente",
        });
        refresh();
      } else {
        const error = await res.json();
        if (res.status === 409) {
          // Equipo está asignado a servicios
          const servicesCount = error.servicesCount || 0;
          const servicesList =
            error.services
              ?.slice(0, 3)
              .map((s: any) => s.title || s.key)
              .join(", ") || "";
          const moreText = servicesCount > 3 ? ` y ${servicesCount - 3} más` : "";
          throw new Error(
            `No se puede eliminar el equipo porque está asignado a ${servicesCount} servicio${servicesCount !== 1 ? "s" : ""}. ` +
              `Primero debes desasignar el equipo de los servicios${servicesList ? `: ${servicesList}${moreText}` : ""}.`
          );
        }
        throw new Error(error.error || error.message || "Error al eliminar equipo");
      }
    } catch (error) {
      console.error("Error al eliminar equipo:", error);
      toast({
        title: "Error",
        description: error instanceof Error ? error.message : "Error al eliminar equipo",
        variant: "destructive",
      });
    } finally {
      setDeletingTeamId(null);
    }
  };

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

  const query = search.trim().toLocaleLowerCase("es");
  const filteredTeams = teams.filter((team) =>
    [team.name, team.description, team.serviceTypeName, ...team.members.map((member) => member.fullName)]
      .some((value) => value?.toLocaleLowerCase("es").includes(query)),
  );

  return (
    <AppLayout>
      <div className="max-w-7xl mx-auto">
        {/* Breadcrumb */}
        <nav className="mb-4 flex items-center gap-2 text-sm text-muted-foreground">
          <Link href="/configuracion" className="hover:text-foreground">
            Configuración
          </Link>
          <span>/</span>
          <span className="text-foreground">Equipos de Trabajo</span>
        </nav>

        <div className="mb-6 flex flex-wrap items-center justify-between gap-4">
          <div>
            <h1 className="text-3xl font-bold">Equipos de Trabajo</h1>
            <p className="text-muted-foreground mt-1">
              Gestiona los equipos de trabajo asignados a los servicios
            </p>
          </div>
          <Button asChild>
            <Link href="/configuracion/equipos/nuevo" data-demo-write="">
              <Plus className="h-4 w-4 mr-2" />
              Crear Equipo
            </Link>
          </Button>
        </div>

        {/* Search */}
        <div className="mb-6">
          <div className="relative max-w-md">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
            <Input
              type="search" aria-label="Buscar equipos o integrantes" placeholder="Buscar equipos o integrantes"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="pl-9"
            />
          </div>
        </div>

        {loading ? (
          <div className="flex items-center justify-center py-12">
            <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
          </div>
        ) : error && teams.length === 0 ? (
          <Card><CardContent className="text-sm text-muted-foreground" role="status">No se pudieron cargar los equipos. Se volverá a intentar automáticamente.</CardContent></Card>
        ) : filteredTeams.length === 0 ? (
          <Card>
            <CardContent className="py-12 text-center">
              <p className="text-muted-foreground mb-4">
                {search
                  ? "No se encontraron equipos con esa búsqueda"
                  : "No hay equipos definidos aún"}
              </p>
              {!search && (
                <Link href="/configuracion/equipos/nuevo">
                  <Button>
                    <Plus className="h-4 w-4 mr-2" />
                    Crear primer equipo
                  </Button>
                </Link>
              )}
            </CardContent>
          </Card>
        ) : (
          <ul className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
            {filteredTeams.map((team) => (
              <li key={team.id}>
                <article className="flex h-full flex-col gap-4 rounded-2xl border bg-card p-5 shadow-xs">
                  <header className="flex items-start gap-3">
                    <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-accent text-accent-foreground">
                      <UsersRound aria-hidden="true" className="size-5" />
                    </span>
                    <div className="min-w-0">
                      <h2 className="break-words text-base font-semibold leading-snug">{team.name}</h2>
                      <Badge variant="secondary" className="mt-1">{team.serviceTypeName ?? "Todos los tipos"}</Badge>
                    </div>
                  </header>
                  {team.description && <p className="break-words text-sm leading-relaxed text-muted-foreground">{team.description}</p>}
                  <div className="mt-auto flex flex-wrap items-center gap-2">
                    <div className="flex items-center gap-1">
                      {team.members.slice(0, 3).map((member) => <MemberAvatar key={member.userId} name={member.fullName} />)}
                    </div>
                    <span className="text-sm text-muted-foreground">{team.members.length} {team.members.length === 1 ? "integrante" : "integrantes"}</span>
                  </div>
                  <footer className="flex items-center justify-between gap-2 border-t pt-3">
                    <Button asChild size="sm" variant="outline">
                      <Link href={`/configuracion/equipos/${team.id}`} aria-label={`Ver equipo: ${team.name}`}>Ver equipo</Link>
                    </Button>
                    <Button type="button" variant="ghost" size="icon-sm" aria-label={`Eliminar equipo: ${team.name}`} onClick={(event) => handleDelete(team.id, event)} disabled={deletingTeamId === team.id}>
                      {deletingTeamId === team.id ? <Loader2 aria-hidden="true" className="animate-spin" /> : <Trash2 aria-hidden="true" className="text-destructive" />}
                    </Button>
                  </footer>
                </article>
              </li>
            ))}
          </ul>
        )}
      </div>
    </AppLayout>
  );
}
