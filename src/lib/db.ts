import { drizzle } from "drizzle-orm/node-postgres";
import pg from "pg";

const { Pool } = pg;
const isDevelopment = process.env.NODE_ENV === "development";
const globalForDb = globalThis as typeof globalThis & { appDatabasePool?: pg.Pool };

const pool =
  globalForDb.appDatabasePool ??
  new Pool({
    connectionString: process.env.DATABASE_URL!,
    connectionTimeoutMillis: 5000,
    max: isDevelopment ? 5 : 10,
  });

globalForDb.appDatabasePool = pool;

export const db = drizzle(pool);

// Exportar pool para poder cerrarlo en scripts
export { pool };
