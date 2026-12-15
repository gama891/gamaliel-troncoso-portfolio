"use client";

import { Loader2, Search } from "lucide-react";
import { useCallback, useEffect, useState } from "react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { useToast } from "@/components/ui/use-toast";
import { CreateTeamForm } from "./create-team-form";

type Team = {
  id: number;
  name: string;
  description?: string | null;
  serviceTypeName?: string | null;
  members: Array<{
    userId: number;
    fullName: string | null;
    specialty: string | null;
    role: string | null;
  }>;
};

interface TeamSelectorDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onSelectTeam: (team: Team) => void;
  serviceTypeId?: number | null;
}

export function TeamSelectorDialog({
  open,
  onOpenChange,
  onSelectTeam,
  serviceTypeId,
}: TeamSelectorDialogProps) {
  const { toast } = useToast();
  const [teams, setTeams] = useState<Team[]>([]);
  const [search, setSearch] = useState("");
  const [selectedTeamId, setSelectedTeamId] = useState<number | null>(null);
  const [loading, setLoading] = useState(false);
  const [activeTab, setActiveTab] = useState("existing");

  const fetchTeams = useCallback(async () => {
    try {
      setLoading(true);
      const params = new URLSearchParams();
      if (search) params.append("search", search);
      if (serviceTypeId) {
        params.append("serviceTypeId", String(serviceTypeId));
        params.append("includeGeneral", "true");
      }
      params.append("isActive", "true");

      const res = await fetch(`/api/teams?${params}`);
      if (res.ok) {
        const data = await res.json();
        setTeams(data);
      }
    } catch (error) {
      console.error("Error fetching teams:", error);
      toast({
        title: "Error",
        description: "Error al cargar equipos",
        variant: "destructive",
      });
    } finally {
      setLoading(false);
    }
  }, [search, serviceTypeId, toast]);

  useEffect(() => {
    if (open && activeTab === "existing") {
      fetchTeams();
    }
  }, [open, activeTab, fetchTeams]);

  const handleSelectTeam = (team: Team) => {
    setSelectedTeamId(team.id);
  };

  const handleConfirmSelection = () => {
    const team = teams.find((t) => t.id === selectedTeamId);
    if (team) {
      onSelectTeam(team);
      onOpenChange(false);
      setSelectedTeamId(null);
      setSearch("");
    }
  };

  const handleTeamCreated = (team: Team) => {
    setTeams([team, ...teams]);
    setActiveTab("existing");
    setSelectedTeamId(team.id);
    onSelectTeam(team);
    onOpenChange(false);
    setSearch("");
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent
        className="max-w-5xl max-h-[90vh] flex flex-col"
        onCloseAutoFocus={(e) => {
          // Prevenir que el Dialog restaure el foco cuando se cierra
          e.preventDefault();
        }}
      >
        <DialogHeader>
          <DialogTitle>Seleccionar Equipo de Trabajo</DialogTitle>
        </DialogHeader>

        <Tabs
          value={activeTab}
          onValueChange={setActiveTab}
          className="flex-1 flex flex-col min-h-0"
        >
          <TabsList className="grid w-full grid-cols-2">
            <TabsTrigger value="existing">Equipos Existentes</TabsTrigger>
            <TabsTrigger value="create">Crear Nuevo</TabsTrigger>
          </TabsList>

          <TabsContent value="existing" className="flex-1 flex flex-col min-h-0 mt-4">
            <div className="space-y-4 flex-1 flex flex-col min-h-0">
              <div className="relative">
                <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                <Input
                  placeholder="Buscar equipo..."
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  className="pl-9"
                />
              </div>

              {loading ? (
                <div className="flex-1 flex items-center justify-center">
                  <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
                </div>
              ) : teams.length === 0 ? (
                <div className="flex-1 flex items-center justify-center text-muted-foreground">
                  No se encontraron equipos
                </div>
              ) : (
                <div className="flex-1 overflow-y-auto border rounded-lg">
                  <table className="w-full">
                    <thead className="bg-muted/50 border-b sticky top-0">
                      <tr>
                        <th className="text-left p-3 font-semibold text-sm">Nombre</th>
                        <th className="text-left p-3 font-semibold text-sm">Tipo de Servicio</th>
                        <th className="text-left p-3 font-semibold text-sm">Descripción</th>
                        <th className="text-left p-3 font-semibold text-sm">Miembros</th>
                      </tr>
                    </thead>
                    <tbody>
                      {teams.map((team) => {
                        const isSelected = selectedTeamId === team.id;
                        return (
                          <tr
                            key={team.id}
                            className={`border-b cursor-pointer transition-colors ${
                              isSelected ? "bg-primary/10 border-primary" : "hover:bg-muted/50"
                            }`}
                            onClick={() => handleSelectTeam(team)}
                          >
                            <td className="p-3">
                              <div className="flex items-center gap-2">
                                <button type="button" aria-pressed={isSelected} className="text-left font-medium underline-offset-4 hover:underline">
                                  {team.name}
                                </button>
                                {isSelected && (
                                  <Badge variant="default" className="text-xs">
                                    Seleccionado
                                  </Badge>
                                )}
                              </div>
                            </td>
                            <td className="p-3">
                              {team.serviceTypeName ? (
                                <Badge variant="secondary" className="text-xs">
                                  {team.serviceTypeName}
                                </Badge>
                              ) : (
                                  <span className="text-muted-foreground text-sm">Todos los tipos</span>
                              )}
                            </td>
                            <td className="p-3 text-sm text-muted-foreground">
                              {team.description || "-"}
                            </td>
                            <td className="p-3">
                              <div className="text-sm">
                                <span className="font-medium">{team.members.length}</span>
                                <span className="text-muted-foreground ml-1">
                                  miembro
                                  {team.members.length !== 1 ? "s" : ""}
                                </span>
                                {team.members.length > 0 && (
                                  <div className="text-xs text-muted-foreground mt-1">
                                    {team.members
                                      .slice(0, 2)
                                      .map((m) => m.fullName || "Sin nombre")
                                      .join(", ")}
                                    {team.members.length > 2 && ` +${team.members.length - 2}`}
                                  </div>
                                )}
                              </div>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              )}
            </div>

            <div className="flex justify-end gap-2 mt-4 pt-4 border-t">
              <Button variant="outline" onClick={() => onOpenChange(false)}>
                Cancelar
              </Button>
              <Button onClick={handleConfirmSelection} disabled={!selectedTeamId}>
                Asignar Equipo
              </Button>
            </div>
          </TabsContent>

          <TabsContent value="create" className="flex-1 flex flex-col min-h-0 mt-4">
            <div className="flex-1 overflow-y-auto">
              <CreateTeamForm
                serviceTypeId={serviceTypeId || undefined}
                onSuccess={handleTeamCreated}
                onCancel={() => setActiveTab("existing")}
              />
            </div>
          </TabsContent>
        </Tabs>
      </DialogContent>
    </Dialog>
  );
}
