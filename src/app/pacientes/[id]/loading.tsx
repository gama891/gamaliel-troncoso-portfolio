export default function PacienteDetalleLoading() {
  return (
    <div className="mx-auto max-w-4xl space-y-4" aria-busy="true" aria-live="polite">
      <div className="h-8 w-56 animate-pulse rounded bg-muted" />
      <div className="min-h-96 animate-pulse rounded-2xl border bg-muted/40" />
      <span className="sr-only">Cargando ficha del paciente</span>
    </div>
  );
}
