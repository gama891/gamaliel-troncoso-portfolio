"use client";

export const dynamic = "force-dynamic";

import { Download, Plus, Trash2 } from "lucide-react";
import { useMemo, useRef, useState } from "react";
import { AppLayout } from "@/components/app-layout";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { useToast } from "@/components/ui/use-toast";

type Step = {
  editorId: number;
  key: string;
  title: string;
  type: "task" | "decision" | "wait" | "notification";
  description?: string;
  order: number;
};

export default function WorkflowsPage() {
  const { toast } = useToast();
  const [key, setKey] = useState("ingreso-ambulatorio");
  const [name, setName] = useState("Ingreso ambulatorio");
  const [description, setDescription] = useState("Flujo ficticio para confirmar el ingreso y revisar los antecedentes de una atención ambulatoria.");
  const nextStepId = useRef(3);
  const [steps, setSteps] = useState<Step[]>([
    {
      editorId: 1,
      key: "confirmar-ingreso",
      title: "Confirmar ingreso",
      type: "task",
      description: "Revisar los datos de la ficha de demostración.",
      order: 1,
    },
    {
      editorId: 2,
      key: "revisar-antecedentes",
      title: "Revisar antecedentes",
      type: "decision",
      description: "Confirmar si la información registrada está completa.",
      order: 2,
    },
  ]);
  const keys = steps.map((step) => step.key.trim());
  const validationMessage = steps.some((step) => !step.key.trim() || !step.title.trim())
    ? "Completa el título y la clave de cada paso."
    : new Set(keys).size !== keys.length
      ? "Cada paso necesita una clave distinta."
      : steps.some((step) => !Number.isInteger(step.order) || step.order < 1)
        ? "El orden de cada paso debe ser un número entero mayor que cero."
        : "";

  const workflowPreview = useMemo(() => {
    const cleanedSteps = steps
      .filter((s) => s.key.trim() && s.title.trim())
      .map((s, idx) => ({
        id: s.key.trim(),
        name: s.title.trim(),
        type: s.type,
        description: s.description?.trim() || undefined,
        order: s.order || idx + 1,
      }));

    return {
      $schema: "https://json-schema.org/draft/2020-12/schema",
      standard: "bpmn-lite",
      key: key.trim() || "workflow",
      name: name.trim() || "Borrador sin nombre",
      description: description.trim() || undefined,
      steps: cleanedSteps.sort((a, b) => a.order - b.order),
    };
  }, [key, name, description, steps]);

  function addStep() {
    const editorId = nextStepId.current++;
    const nextOrder = Math.max(0, ...steps.map((step) => step.order)) + 1;
    setSteps([
      ...steps,
      {
        editorId,
        key: `step-${editorId}`,
        title: "Nuevo paso",
        type: "task",
        description: "",
        order: nextOrder,
      },
    ]);
  }

  function removeStep(idx: number) {
    if (steps.length === 1) return;
    setSteps(steps.filter((_, i) => i !== idx));
  }

  function updateStep(idx: number, updated: Partial<Step>) {
    const copy = [...steps];
    copy[idx] = { ...copy[idx], ...updated };
    setSteps(copy);
  }

  function exportDraft() {
    if (validationMessage) return;
    const url = URL.createObjectURL(new Blob([JSON.stringify(workflowPreview, null, 2)], {
      type: "application/json",
    }));
    const link = document.createElement("a");
    link.href = url;
    link.download = "flujo-hilo-asistencial.json";
    link.click();
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
    toast({ title: "Borrador exportado", description: "Descargaste el flujo en formato JSON." });
  }

  return (
    <AppLayout>
      <div className="mx-auto max-w-7xl space-y-6">
        <header className="flex flex-wrap items-end justify-between gap-4">
          <div className="space-y-2">
            <h1 className="text-3xl font-semibold sm:text-4xl">Diseñador de flujos</h1>
            <p className="max-w-xl text-muted-foreground">Organiza los pasos de una atención y descarga el borrador cuando esté listo.</p>
          </div>
          <div className="space-y-2">
            <Button onClick={exportDraft} disabled={Boolean(validationMessage)}>
              <Download aria-hidden="true" /> Descargar borrador JSON
            </Button>
            {validationMessage && <p role="status" className="text-sm text-destructive">{validationMessage}</p>}
          </div>
        </header>

        <div className="grid items-start gap-5 xl:grid-cols-[minmax(0,3fr)_minmax(0,2fr)]">
          <div className="min-w-0 space-y-5">
            <Card>
              <CardHeader><CardTitle>Información del flujo</CardTitle></CardHeader>
              <CardContent className="grid gap-4 sm:grid-cols-2">
                <label className="grid gap-2 text-sm font-medium">
                  Nombre
                  <Input value={name} onChange={(e) => setName(e.target.value)} placeholder="Ingreso ambulatorio" />
                </label>
                <label className="grid gap-2 text-sm font-medium">
                  Clave
                  <Input value={key} onChange={(e) => setKey(e.target.value)} placeholder="ingreso-ambulatorio" />
                </label>
                <label className="grid gap-2 text-sm font-medium sm:col-span-2">
                  Descripción
                  <textarea value={description} onChange={(e) => setDescription(e.target.value)} className="min-h-20 rounded-lg border border-input px-3 py-2" />
                </label>
              </CardContent>
            </Card>

            <Card>
              <CardHeader className="flex flex-wrap items-center justify-between gap-3">
                <CardTitle>Pasos del flujo</CardTitle>
                <Button variant="outline" size="sm" onClick={addStep}><Plus aria-hidden="true" /> Añadir paso</Button>
              </CardHeader>
              <CardContent className="space-y-4">
                {steps.map((step, idx) => (
                  <fieldset key={step.editorId} className="min-w-0 rounded-xl border bg-muted/35 p-3 sm:p-4">
                    <legend className="px-2 text-sm font-semibold">Paso {idx + 1}</legend>
                    <div className="grid gap-3 sm:grid-cols-2">
                      <label className="grid gap-2 text-sm font-medium">
                        Título
                        <Input value={step.title} onChange={(e) => updateStep(idx, { title: e.target.value })} />
                      </label>
                      <label className="grid gap-2 text-sm font-medium">
                        Clave del paso
                        <Input value={step.key} onChange={(e) => updateStep(idx, { key: e.target.value })} />
                      </label>
                      <label className="grid gap-2 text-sm font-medium">
                        Tipo
                        <select value={step.type} onChange={(e) => updateStep(idx, { type: e.target.value as Step["type"] })} className="h-10 rounded-lg border border-input px-3">
                          <option value="task">Tarea</option>
                          <option value="decision">Decisión</option>
                          <option value="wait">Espera</option>
                          <option value="notification">Notificación</option>
                        </select>
                      </label>
                      <label className="grid gap-2 text-sm font-medium">
                        Orden
                        <Input type="number" min={1} value={step.order} onChange={(e) => updateStep(idx, { order: Number(e.target.value) })} />
                      </label>
                      <label className="grid gap-2 text-sm font-medium sm:col-span-2">
                        Descripción del paso
                        <Input value={step.description ?? ""} onChange={(e) => updateStep(idx, { description: e.target.value })} placeholder="Opcional" />
                      </label>
                    </div>
                    <div className="mt-3 flex justify-end">
                      <Button type="button" variant="ghost" size="sm" aria-label={`Quitar paso ${idx + 1}`} onClick={() => removeStep(idx)} disabled={steps.length === 1}>
                        <Trash2 aria-hidden="true" /> Quitar paso
                      </Button>
                    </div>
                  </fieldset>
                ))}
              </CardContent>
            </Card>
          </div>

          <Card className="min-w-0 xl:sticky xl:top-24">
            <CardHeader><CardTitle>Vista previa del flujo</CardTitle></CardHeader>
            <CardContent className="space-y-4">
              <h2 className="break-words text-lg font-semibold">{workflowPreview.name}</h2>
              {workflowPreview.steps.length > 0 ? (
                <ol className="list-decimal space-y-2 pl-5 text-sm">
                  {workflowPreview.steps.map((step, index) => <li className="break-words" key={step.id + "-" + index}>{step.name}</li>)}
                </ol>
              ) : <p className="text-sm text-muted-foreground">Completa el título y la clave de un paso para verlo aquí.</p>}
              <details className="rounded-xl border bg-muted/40 p-3">
                <summary className="cursor-pointer text-sm font-medium">Ver JSON</summary>
                <pre className="mt-3 max-h-72 overflow-auto rounded-lg bg-card p-3 text-xs">{JSON.stringify(workflowPreview, null, 2)}</pre>
              </details>
            </CardContent>
          </Card>
        </div>
      </div>
    </AppLayout>
  );
}
