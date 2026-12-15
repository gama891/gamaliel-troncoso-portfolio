"use client";

import { Download } from "lucide-react";
import Link from "next/link";
import { useEffect, useState } from "react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";

type ReportCase = {
  id: number;
  title: string;
  key: string;
  patientId: number | null;
  patientName: string;
  typeId: number | null;
  typeName: string | null;
  statusId: number | null;
  statusName: string | null;
};

function options(idsAndNames: Array<[number | null, string | null]>) {
  const names = new Map<string, string>();
  for (const [id, name] of idsAndNames) {
    if (id !== null && name) names.set(String(id), name);
  }
  return Array.from(names).sort((a, b) => a[1].localeCompare(b[1], "es-CL"));
}

function searchable(value: string) {
  return value.normalize("NFD").replace(/\p{Diacritic}/gu, "").toLocaleLowerCase("es-CL");
}

function ReportSelect({ label, placeholder, value, onChange, choices }: {
  label: string;
  placeholder: string;
  value: string;
  onChange: (value: string) => void;
  choices: Array<[string, string]>;
}) {
  return (
    <label className="grid gap-1.5 text-sm font-medium">
      {label}
      <select
        className="h-9 w-full rounded-md border border-input bg-background px-3 text-sm"
        value={value}
        onChange={(event) => onChange(event.target.value)}
      >
        <option value="">{placeholder}</option>
        {choices.map(([id, name]) => <option key={id} value={id}>{name}</option>)}
      </select>
    </label>
  );
}

const emptyFilters = { query: "", patient: "", type: "", status: "", from: "", to: "" };

export function ReportCatalog({ cases }: { cases: ReportCase[] }) {
  const [filters, setFilters] = useState(emptyFilters);
  const [ready, setReady] = useState(false);
  useEffect(() => setReady(true), []);
  const update = (key: keyof typeof emptyFilters, value: string) =>
    setFilters((current) => ({ ...current, [key]: value }));
  const terms = searchable(filters.query.trim()).split(/\s+/).filter(Boolean);
  const visible = cases.filter((item) => {
    const content = searchable(`${item.title} ${item.key} ${item.patientName}`);
    return terms.every((term) => content.includes(term)) &&
      (!filters.patient || String(item.patientId) === filters.patient) &&
      (!filters.type || String(item.typeId) === filters.type) &&
      (!filters.status || String(item.statusId) === filters.status);
  });
  const invalidRange = Boolean(filters.from && filters.to && filters.from > filters.to);
  const pdfParams = new URLSearchParams();
  if (filters.from) pdfParams.set("from", filters.from);
  if (filters.to) pdfParams.set("to", filters.to);
  const query = pdfParams.size ? `?${pdfParams}` : "";

  if (!cases.length) {
    return <p className="rounded-xl border p-5 text-muted-foreground">Aún no hay atenciones para reportar.</p>;
  }

  return (
    <>
      <section aria-label="Filtros de reportes" className="space-y-4 rounded-xl border bg-card p-4 sm:p-5">
        <fieldset disabled={!ready} className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <legend className="sr-only">Buscar y filtrar atenciones</legend>
          <label className="grid gap-1.5 text-sm font-medium">
            Buscar atención
            <Input value={filters.query} onChange={(event) => update("query", event.target.value)}
              placeholder="Título, código o paciente" />
          </label>
          <ReportSelect label="Paciente" placeholder="Todos los pacientes" value={filters.patient}
            onChange={(value) => update("patient", value)}
            choices={options(cases.map((item) => [item.patientId, item.patientName]))} />
          <ReportSelect label="Tipo de servicio" placeholder="Todos los tipos" value={filters.type}
            onChange={(value) => update("type", value)}
            choices={options(cases.map((item) => [item.typeId, item.typeName]))} />
          <ReportSelect label="Estado" placeholder="Todos los estados" value={filters.status}
            onChange={(value) => update("status", value)}
            choices={options(cases.map((item) => [item.statusId, item.statusName]))} />
        </fieldset>
        <fieldset disabled={!ready} className="space-y-2 border-t pt-4">
          <legend className="sr-only">Fechas de los registros del PDF</legend>
          <p className="text-sm text-muted-foreground">Fechas de registro para el PDF · Hora de Chile continental</p>
          <div className="flex flex-wrap items-end gap-3">
            <label className="grid gap-1.5 text-sm font-medium">
              Desde
              <Input type="date" value={filters.from} aria-invalid={invalidRange}
                onChange={(event) => update("from", event.target.value)} />
            </label>
            <label className="grid gap-1.5 text-sm font-medium">
              Hasta
              <Input type="date" value={filters.to} aria-invalid={invalidRange}
                onChange={(event) => update("to", event.target.value)} />
            </label>
            <Button variant="ghost" onClick={() => setFilters(emptyFilters)}>Limpiar filtros</Button>
          </div>
          {invalidRange && <p role="alert" className="text-sm text-destructive">La fecha final debe ser igual o posterior a la inicial.</p>}
        </fieldset>
      </section>
      <p role="status" className="text-sm text-muted-foreground">
        {visible.length} de {cases.length} {cases.length === 1 ? "atención" : "atenciones"}
      </p>
      {visible.length ? (
        <ul aria-label="Atenciones para reportar" className="divide-y rounded-xl border bg-card">
          {visible.map((item) => (
            <li key={item.id} className="flex flex-wrap items-center justify-between gap-4 p-5">
              <div className="space-y-1">
                <p className="text-xs text-muted-foreground">{item.key}</p>
                <Link href={`/servicios/${item.id}`} className="font-semibold underline-offset-4 hover:underline">
                  {item.title}
                </Link>
                <div className="flex flex-wrap items-center gap-2 text-sm text-muted-foreground">
                  <span>{item.patientName || "Sin paciente asignado"}</span>
                  {item.typeName && <Badge variant="outline">{item.typeName}</Badge>}
                  {item.statusName && <Badge variant="secondary">{item.statusName}</Badge>}
                </div>
              </div>
              {invalidRange ? (
                <Button variant="outline" disabled><Download aria-hidden="true" /> Descargar PDF</Button>
              ) : (
                <Button variant="outline" asChild>
                  <a href={`/api/servicios/${item.id}/report/pdf${query}`} aria-label={`Descargar PDF: ${item.title}`}>
                    <Download aria-hidden="true" /> Descargar PDF
                  </a>
                </Button>
              )}
            </li>
          ))}
        </ul>
      ) : (
        <p className="rounded-xl border p-5 text-muted-foreground">No hay atenciones que coincidan con los filtros.</p>
      )}
    </>
  );
}
