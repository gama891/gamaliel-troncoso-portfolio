import "dotenv/config";
import { drizzle } from "drizzle-orm/node-postgres";
import pg from "pg";

const { Pool } = pg;

// Base de datos de prueba - usa DATABASE_URL o construye desde DATABASE_URL
const testDbUrl =
  process.env.DATABASE_URL ||
  process.env.DATABASE_URL?.replace(/:\d+\//, ":5434/").replace(/\/[^/]+$/, "/pabellon_test");

console.log("testDbUrl", testDbUrl);

const pool = new Pool({
  connectionString: testDbUrl,
});

export const dbTest = drizzle(pool);
