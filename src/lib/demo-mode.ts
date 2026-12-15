/** Demo pública de solo lectura (PORTFOLIO_BUNDLE). No usar para datos privados compartidos. */
export function isDemoReadOnly(): boolean {
  return process.env.NEXT_PUBLIC_DEMO_READ_ONLY === "1" || process.env.PORTFOLIO_BUNDLE === "1";
}
