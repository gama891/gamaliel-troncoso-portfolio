"use client";

import { ArrowRightLeft, Pencil, Stethoscope, UsersRound } from "lucide-react";
import Link from "next/link";
import { MemberAvatar } from "@/components/teams/member-avatar";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";

export type TeamMember = {
  userId: number;
  fullName: string | null;
  specialty: string | null;
  email: string | null;
  role: string | null;
};

export type DisplayTeam = {
  id: number;
  name: string;
  description?: string | null;
  members: TeamMember[];
};

export function TeamDisplay({ team, onEdit, onChange }: {
  team: DisplayTeam | null;
  onEdit?: () => void;
  onChange?: () => void;
}) {
  const count = team?.members.length ?? 0;
  return (
    <section aria-label="Equipo asignado" className="space-y-4">
      <header className="flex flex-wrap items-start justify-between gap-3">
        <div className="flex min-w-0 items-start gap-3">
          <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-accent text-accent-foreground">
            <UsersRound aria-hidden="true" className="size-5" />
          </span>
          <div className="min-w-0">
            <p className="text-xs font-semibold text-muted-foreground">Equipo asignado</p>
            <h2 className="break-words text-lg font-semibold">{team?.name ?? "Sin equipo asignado"}</h2>
            {team?.description && <p className="mt-1 text-sm leading-relaxed text-muted-foreground">{team.description}</p>}
          </div>
        </div>
        <div className="flex flex-wrap gap-2">
          {team && <Button asChild size="sm" variant="outline"><Link href={`/configuracion/equipos/${team.id}`}>Ver equipo</Link></Button>}
          {onEdit && <Button type="button" size="sm" variant="ghost" onClick={onEdit}><Pencil aria-hidden="true" /> Editar</Button>}
          {onChange && <Button type="button" size="sm" variant="ghost" onClick={onChange}><ArrowRightLeft aria-hidden="true" /> {team ? "Cambiar" : "Asignar equipo"}</Button>}
        </div>
      </header>
      {team && (
        <div className="space-y-2">
          <p className="text-xs font-semibold text-muted-foreground">{count} {count === 1 ? "integrante" : "integrantes"}</p>
          {count > 0 && (
            <ul className="grid grid-cols-[repeat(auto-fit,minmax(min(100%,14rem),1fr))] gap-3">
              {team.members.map((member) => (
                <li key={member.userId} className="flex min-w-0 flex-col gap-3 rounded-xl border bg-card p-3.5 shadow-xs">
                  <div className="flex min-w-0 items-center gap-3">
                    <MemberAvatar name={member.fullName} className="size-10 text-sm" />
                    <div className="min-w-0">
                      <p className="break-words text-sm font-semibold leading-snug">{member.fullName?.trim() || "Sin nombre"}</p>
                      {member.role && (
                        <Badge variant="secondary" className="mt-1 max-w-full whitespace-normal break-words">
                          <span className="sr-only">Rol en el equipo: </span>{member.role}
                        </Badge>
                      )}
                    </div>
                  </div>
                  {member.specialty && (
                    <div className="mt-auto flex items-start gap-2 border-t pt-2.5">
                      <Stethoscope aria-hidden="true" className="mt-0.5 size-4 shrink-0 text-accent-foreground" />
                      <dl className="min-w-0">
                        <dt className="text-xs text-muted-foreground">Especialidad</dt>
                        <dd className="break-words text-sm font-medium">{member.specialty}</dd>
                      </dl>
                    </div>
                  )}
                </li>
              ))}
            </ul>
          )}
        </div>
      )}
    </section>
  );
}
