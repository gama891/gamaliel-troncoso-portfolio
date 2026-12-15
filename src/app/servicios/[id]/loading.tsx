export default function ServicioDetalleLoading() {
  return (
    <div className="mx-auto max-w-7xl space-y-4" aria-busy="true" aria-live="polite">
      <div className="h-4 w-40 animate-pulse rounded bg-muted" />
      <div className="h-8 w-2/3 max-w-xl animate-pulse rounded bg-muted" />
      <div className="grid gap-4 lg:grid-cols-[1.4fr_1fr]">
        <div className="min-h-72 animate-pulse rounded-2xl border bg-muted/40" />
        <div className="min-h-72 animate-pulse rounded-2xl border bg-muted/40" />
      </div>
      <div className="min-h-48 animate-pulse rounded-2xl border bg-muted/40" />
      <span className="sr-only">Cargando ficha del servicio</span>
    </div>
  );
}
