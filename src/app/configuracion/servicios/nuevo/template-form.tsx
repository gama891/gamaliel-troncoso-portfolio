"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { type FormEvent, useEffect, useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";

type Choice = { id: number; name: string };

export function TemplateForm({ types, parents }: { types: Choice[]; parents: Choice[] }) {
  const router = useRouter();
  const [ready, setReady] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  useEffect(() => setReady(true), []);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const fields = new FormData(event.currentTarget);
    const name = String(fields.get("name") ?? "").trim();
    if (!name) {
      setError("Ingresa el nombre de la plantilla.");
      return;
    }

    setSaving(true);
    setError("");
    try {
      const response = await fetch("/api/configuracion/servicios/templates", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name,
          defaultTitle: String(fields.get("defaultTitle") ?? "").trim(),
          serviceTypeId: Number(fields.get("serviceTypeId")),
          parentId: Number(fields.get("parentId")) || null,
        }),
      });
      if (!response.ok) {
        const data = await response.json().catch(() => ({}));
        setError(data.error || "No se pudo crear la plantilla.");
        return;
      }
      router.replace("/configuracion/servicios");
    } catch {
      setError("No se pudo conectar para guardar la plantilla.");
    } finally {
      setSaving(false);
    }
  }

  const selectClass = "h-10 w-full rounded-md border border-input bg-background px-3";

  return (
    <form onSubmit={submit} className="space-y-4">
      <fieldset disabled={!ready || saving} className="space-y-4">
        <label className="grid gap-1.5 text-sm font-medium">
          Nombre de la plantilla
          <Input name="name" maxLength={100} required />
        </label>
        <label className="grid gap-1.5 text-sm font-medium">
          Título por defecto
          <Input name="defaultTitle" maxLength={255} />
        </label>
        <label className="grid gap-1.5 text-sm font-medium">
          Tipo de servicio
          <select name="serviceTypeId" className={selectClass} defaultValue="" required>
            <option value="" disabled>Selecciona un tipo</option>
            {types.map(({ id, name }) => <option key={id} value={id}>{name}</option>)}
          </select>
        </label>
        <label className="grid gap-1.5 text-sm font-medium">
          Plantilla padre
          <select name="parentId" className={selectClass} defaultValue="">
            <option value="">Ninguna</option>
            {parents.map(({ id, name }) => <option key={id} value={id}>{name}</option>)}
          </select>
        </label>
        <div className="flex flex-wrap justify-end gap-2">
          <Button asChild variant="outline"><Link href="/configuracion/servicios">Cancelar</Link></Button>
          <Button type="submit">{saving ? "Guardando…" : "Crear plantilla"}</Button>
        </div>
      </fieldset>
      {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
    </form>
  );
}
