"use client";

import { ChevronDown, ChevronRight, FileText, FolderTree, Layers3 } from "lucide-react";
import Link from "next/link";
import { useId, useState } from "react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Progress } from "@/components/ui/progress";
import { prefetchServiceView } from "@/lib/service-view-cache";

export type ServiceTreeItem = {
  id: number;
  key: string;
  title: string;
  typeName?: string;
  statusName?: string;
  statusKey?: string;
  priorityName?: string;
  parentId?: number | null;
  createdAt?: string | Date;
  workflowId?: number | null;
  progressValue?: number | null;
};

type ServiceNode = ServiceTreeItem & { children: ServiceNode[] };
type RecordSelection = { activeId: number; onSelect: (id: number) => void; panelId: string };

const statusColors: Record<string, string> = {
  open: "bg-blue-100 text-blue-800 dark:bg-blue-950 dark:text-blue-300",
  in_progress: "bg-amber-100 text-amber-900 dark:bg-amber-950 dark:text-amber-300",
  closed: "bg-emerald-100 text-emerald-900 dark:bg-emerald-950 dark:text-emerald-300",
  cancelled: "bg-red-100 text-red-900 dark:bg-red-950 dark:text-red-300",
};

function compareServices(a: ServiceTreeItem, b: ServiceTreeItem) {
  if (a.createdAt && b.createdAt) {
    return new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime() || b.id - a.id;
  }
  return b.id - a.id;
}

function buildTree(services: ServiceTreeItem[]) {
  const byId = new Map<number, ServiceNode>();
  for (const service of [...services].sort(compareServices)) {
    byId.set(service.id, { ...service, children: [] });
  }

  const roots: ServiceNode[] = [];
  for (const service of byId.values()) {
    const parent = service.parentId == null ? undefined : byId.get(service.parentId);
    if (parent && parent !== service) parent.children.push(service);
    else roots.push(service);
  }
  const branches = [...byId.values()].filter(({ children }) => children.length > 0).map(({ id }) => id);
  return { roots, branches };
}

function ServiceBranch({ service, root, collapsed, toggle, selection }: {
  service: ServiceNode;
  root?: boolean;
  collapsed: ReadonlySet<number>;
  toggle: (id: number) => void;
  selection?: RecordSelection;
}) {
  const branchId = useId();
  const hasChildren = service.children.length > 0;
  const expanded = hasChildren && !collapsed.has(service.id);
  const progress = service.workflowId != null ? service.progressValue : null;
  const statusColor = statusColors[service.statusKey ?? ""] ?? "bg-muted text-muted-foreground";
  const selected = selection?.activeId === service.id;
  const titleClass = "block break-words text-left text-sm font-semibold text-primary underline-offset-4 hover:underline sm:text-base";

  return (
    <li className={selection
      ? root ? "" : "relative before:absolute before:top-4 before:-left-3 before:w-3 before:border-t before:border-border"
      : root ? "rounded-xl border bg-card p-2 sm:p-3" : "relative before:absolute before:top-6 before:-left-3 before:w-3 before:border-t before:border-primary/35 sm:before:-left-5 sm:before:w-5"}>
      <div className={selection
        ? `flex min-w-0 items-center gap-1 rounded-md ${selected ? "bg-secondary text-secondary-foreground" : "hover:bg-muted/50"}`
        : `flex min-w-0 items-start gap-2 rounded-lg px-1.5 py-2 sm:gap-3 sm:px-2 ${root ? "bg-secondary/65" : "hover:bg-muted/50"}`}>
        {hasChildren ? (
          <Button type="button" size="icon-sm" variant={selection ? "ghost" : "outline"} aria-expanded={expanded} aria-controls={branchId}
            aria-label={`${expanded ? "Contraer" : "Expandir"} ${service.title}`} onClick={() => toggle(service.id)}>
            {expanded ? <ChevronDown aria-hidden="true" /> : <ChevronRight aria-hidden="true" />}
          </Button>
        ) : (
          <span aria-hidden="true" className={selection ? "grid size-8 shrink-0 place-items-center text-muted-foreground" : "grid size-8 shrink-0 place-items-center rounded-md bg-muted text-muted-foreground"}><FileText className={selection ? "size-3.5" : "size-4"} /></span>
        )}
        {selection ? (
          <button type="button" className={`min-h-8 min-w-0 flex-1 break-words rounded-md py-1 pr-2 text-left text-sm ${selected || root ? "font-semibold" : "font-medium"}`} aria-pressed={selected} aria-controls={selection.panelId} onClick={() => selection.onSelect(service.id)}>
            {service.title}
          </button>
        ) : (
          <div className="min-w-0 flex-1 space-y-1.5">
          <Link
            href={`/servicios/${service.id}`}
            className={titleClass}
            onMouseEnter={() => prefetchServiceView(service.id)}
            onFocus={() => prefetchServiceView(service.id)}
          >
            {service.title}
          </Link>
          <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-muted-foreground">
            <span className="font-medium">{root ? "Atención principal" : service.typeName ?? "Servicio asociado"}</span>
            {hasChildren && <span>· {service.children.length} {service.children.length === 1 ? "servicio directo" : "servicios directos"}</span>}
            <span className="break-all font-mono">{service.key}</span>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            {service.statusName && <Badge variant="outline" className={statusColor}>{service.statusName}</Badge>}
            {service.priorityName && <Badge variant="outline" title="Prioridad">{service.priorityName}</Badge>}
            {progress != null && (
              <div className="flex items-center gap-1.5 text-xs tabular-nums text-muted-foreground">
                <Progress aria-label="Avance del flujo" value={progress} className="h-1.5 w-10 sm:w-14" />
                <span>{progress}%</span>
              </div>
            )}
          </div>
          </div>
        )}
      </div>
      {hasChildren && (
        <ul id={branchId} hidden={!expanded} className={selection ? "ml-4 border-l pl-3" : "ml-4 mt-1 space-y-1 border-l border-primary/35 pl-3 sm:ml-5 sm:pl-5"}>
          {expanded && service.children.map((child) => <ServiceBranch key={child.id} service={child} collapsed={collapsed} toggle={toggle} selection={selection} />)}
        </ul>
      )}
    </li>
  );
}

export function ServiceTree({ servicios, selection }: { servicios: ServiceTreeItem[]; selection?: RecordSelection }) {
  const { roots, branches } = buildTree(servicios);
  const [collapsed, setCollapsed] = useState<Set<number>>(() => new Set());
  const headingId = useId();

  function toggle(id: number) {
    setCollapsed((current) => {
      const next = new Set(current);
      if (!next.delete(id)) next.add(id);
      return next;
    });
  }

  if (roots.length === 0) return <p className="py-8 text-center text-muted-foreground">No hay atenciones para mostrar.</p>;

  if (selection) {
    return (
      <nav aria-labelledby={headingId} className="space-y-2">
        <h2 id={headingId} className="text-sm font-semibold text-muted-foreground">Árbol de esta atención</h2>
        <ul>
          {roots.map((service) => <ServiceBranch key={service.id} service={service} root collapsed={collapsed} toggle={toggle} selection={selection} />)}
        </ul>
      </nav>
    );
  }

  return (
    <section aria-labelledby={headingId} className="space-y-4">
      <div className="flex flex-wrap items-start justify-between gap-3 rounded-xl bg-muted/70 p-3 sm:p-4">
        <div className="max-w-lg space-y-1">
          <h2 id={headingId} className="flex items-center gap-2 text-base font-semibold"><FolderTree aria-hidden="true" className="size-4 text-primary" /> Árbol de servicios</h2>
          <p className="text-sm text-muted-foreground">
            Cada tarjeta empieza por la atención principal. Las ramas conectan los servicios con la atención o el examen al que pertenecen. Pulsa el nombre para abrir su ficha.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Button size="sm" variant="outline" onClick={() => setCollapsed(new Set())} disabled={branches.every((id) => !collapsed.has(id))}>Expandir todo</Button>
          <Button size="sm" variant="outline" onClick={() => setCollapsed(new Set(branches))} disabled={branches.every((id) => collapsed.has(id))}>Contraer todo</Button>
        </div>
      </div>
      <ul className="space-y-3">
        {roots.map((service) => <ServiceBranch key={service.id} service={service} root collapsed={collapsed} toggle={toggle} />)}
      </ul>
      <p className="flex items-center gap-2 text-xs text-muted-foreground"><Layers3 aria-hidden="true" className="size-4" /> {roots.length} {roots.length === 1 ? "atención principal" : "atenciones principales"} · {servicios.length} servicios en total</p>
    </section>
  );
}
