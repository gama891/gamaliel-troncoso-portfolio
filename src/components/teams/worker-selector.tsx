"use client";

import { Check, Search } from "lucide-react";
import { useCallback, useEffect, useState } from "react";
import { MemberAvatar } from "@/components/teams/member-avatar";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";

type Worker = {
  id: number;
  fullName: string | null;
  specialty: string | null;
  email: string | null;
};

interface WorkerSelectorProps {
  selectedWorkers: number[];
  onSelectionChange: (workerIds: number[]) => void;
  specialtyFilter?: string;
}

export function WorkerSelector({
  selectedWorkers,
  onSelectionChange,
  specialtyFilter,
}: WorkerSelectorProps) {
  const [workers, setWorkers] = useState<Worker[]>([]);
  const [search, setSearch] = useState("");
  const [specialties, setSpecialties] = useState<string[]>([]);
  const [selectedSpecialty, setSelectedSpecialty] = useState<string | null>(
    specialtyFilter || null
  );
  const [loading, setLoading] = useState(true);

  const fetchWorkers = useCallback(async () => {
    try {
      setLoading(true);
      const params = new URLSearchParams();
      if (search) params.append("search", search);
      if (selectedSpecialty) params.append("specialty", selectedSpecialty);
      params.append("isActive", "true");

      const res = await fetch(`/api/workers?${params}`);
      if (res.ok) {
        const data = await res.json();
        setWorkers(data);
      }
    } catch (error) {
      console.error("Error fetching workers:", error);
    } finally {
      setLoading(false);
    }
  }, [search, selectedSpecialty]);

  const fetchSpecialties = useCallback(async () => {
    try {
      const res = await fetch("/api/workers/specialties");
      if (res.ok) {
        const data = await res.json();
        setSpecialties(data);
      }
    } catch (error) {
      console.error("Error fetching specialties:", error);
    }
  }, []);

  useEffect(() => {
    fetchWorkers();
    fetchSpecialties();
  }, [fetchSpecialties, fetchWorkers]);

  useEffect(() => {
    const timeoutId = setTimeout(() => {
      fetchWorkers();
    }, 300);
    return () => clearTimeout(timeoutId);
  }, [fetchWorkers]);

  const toggleWorker = (workerId: number) => {
    if (selectedWorkers.includes(workerId)) {
      onSelectionChange(selectedWorkers.filter((id) => id !== workerId));
    } else {
      onSelectionChange([...selectedWorkers, workerId]);
    }
  };

  return (
    <div className="space-y-4">
      <div className="space-y-2">
        <div className="relative">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
          <Input
            placeholder="Buscar trabajador..."
            type="search"
            aria-label="Buscar trabajador"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="pl-9"
          />
        </div>

        {specialties.length > 0 && (
          <div className="flex flex-wrap gap-2">
            <Button
              type="button"
              variant={selectedSpecialty === null ? "default" : "outline"}
              size="sm"
              onClick={() => setSelectedSpecialty(null)}
            >
              Todas
            </Button>
            {specialties.map((specialty) => (
              <Button
                key={specialty}
                type="button"
                variant={selectedSpecialty === specialty ? "default" : "outline"}
                size="sm"
                onClick={() => setSelectedSpecialty(specialty)}
              >
                {specialty}
              </Button>
            ))}
          </div>
        )}
      </div>

      {loading ? (
        <div className="text-center py-8 text-muted-foreground">Cargando trabajadores...</div>
      ) : workers.length === 0 ? (
        <div className="text-center py-8 text-muted-foreground">No se encontraron trabajadores</div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-3">
          {workers.map((worker) => {
            const isSelected = selectedWorkers.includes(worker.id);
            return (
              <button
                key={worker.id}
                type="button"
                aria-pressed={isSelected}
                className={`flex min-w-0 items-start gap-3 rounded-xl border p-3 text-left transition-colors hover:border-primary/40 focus-visible:ring-2 focus-visible:ring-ring ${
                  isSelected ? "border-primary/45 bg-secondary" : "bg-card"
                }`}
                onClick={() => toggleWorker(worker.id)}
              >
                <MemberAvatar name={worker.fullName} className={isSelected ? "bg-primary text-primary-foreground" : undefined} />
                <span className="min-w-0 flex-1">
                  <span className="block break-words text-sm font-semibold leading-snug">{worker.fullName?.trim() || "Sin nombre"}</span>
                  {worker.specialty && <span className="mt-1 block break-words text-xs text-muted-foreground">{worker.specialty}</span>}
                </span>
                <span aria-hidden="true" className={`grid size-5 shrink-0 place-items-center rounded-full border ${
                  isSelected ? "border-primary bg-primary text-primary-foreground" : "border-input"
                }`}>{isSelected && <Check className="size-3.5" />}</span>
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
}
