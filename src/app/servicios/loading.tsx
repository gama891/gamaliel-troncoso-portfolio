export default function ServiciosLoading() {
  return (
    <div className="mx-auto max-w-7xl space-y-4" aria-busy="true" aria-live="polite">
      <div className="h-8 w-48 animate-pulse rounded bg-muted" />
      <div className="min-h-80 animate-pulse rounded-2xl border bg-muted/40" />
      <span className="sr-only">Cargando listado de servicios</span>
    </div>
  );
}
