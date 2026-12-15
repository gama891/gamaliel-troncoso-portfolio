export type ServiceStatusLike = {
  key?: string | null;
  category?: string | null;
};

/**
 * Estados terminales de cierre exitoso.
 * `category` puede ser null en instalaciones demo; en ese caso basta la key.
 */
export function isCompletedServiceStatus(status: ServiceStatusLike | null | undefined): boolean {
  if (!status?.key) return false;
  if (status.key === "cancelled") return false;
  return (
    status.category === "closed" ||
    status.key === "completado" ||
    status.key === "resolved" ||
    status.key === "closed"
  );
}
