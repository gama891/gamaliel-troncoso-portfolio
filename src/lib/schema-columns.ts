import { sql } from "drizzle-orm";
import { db } from "@/lib/db";

const columnCache = new Map<string, Set<string>>();

/** Columnas de una tabla pública, cacheadas por proceso (el esquema no cambia en runtime). */
export async function getPublicTableColumns(tableName: string): Promise<Set<string>> {
  const cached = columnCache.get(tableName);
  if (cached) return cached;

  const result = await db.execute(sql`
    SELECT column_name
    FROM information_schema.columns
    WHERE table_schema = 'public'
      AND table_name = ${tableName}
  `);
  const rows =
    (result as unknown as { rows?: { column_name: string }[] }).rows ?? [];
  const columns = new Set(rows.map((row) => row.column_name));
  columnCache.set(tableName, columns);
  return columns;
}
