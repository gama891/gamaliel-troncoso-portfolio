import "dotenv/config";
import { betterAuth } from "better-auth";
import { drizzleAdapter } from "better-auth/adapters/drizzle";
// Importar tablas de Better Auth desde el schema
import {
  account,
  invitation,
  member,
  organization as orgTable,
  session,
  user,
  verification,
} from "../db/schema";
import { dbTest } from "./db-test";

const adapter = drizzleAdapter(dbTest, {
  provider: "pg",
  schema: {
    user,
    session,
    account,
    verification,
    organization: orgTable,
    member,
    invitation,
  },
});

export const authTest = betterAuth({
  baseURL:
    process.env.BETTER_AUTH_URL ||
    process.env.NEXT_PUBLIC_BETTER_AUTH_URL ||
    "http://localhost:3000",
  basePath: "/api/auth",
  database: adapter,
  emailAndPassword: {
    enabled: true,
  },
});
