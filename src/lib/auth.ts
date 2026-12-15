import { betterAuth } from "better-auth";
import { drizzleAdapter } from "better-auth/adapters/drizzle";
import { sql } from "drizzle-orm";
// Temporalmente deshabilitado para debug
// import { organization } from "better-auth/plugins";
// import { ac, organizationRoles } from "@/auth/permissions";
// Importar tablas de Better Auth desde el schema
import {
  account,
  // invitation,
  // member,
  // organization as orgTable,
  session,
  user,
  verification,
} from "../db/schema";
import { db } from "./db";


const baseURL =
  process.env.DEMO_PUBLIC_URL ||
  process.env.BETTER_AUTH_URL ||
  process.env.NEXT_PUBLIC_BETTER_AUTH_URL ||
  "http://localhost:3000";

const adapter = drizzleAdapter(db, {
  provider: "pg",
  schema: {
    user,
    session,
    account,
    verification,
    // organization: orgTable,
    // member,
    // invitation,
  },
});


export const auth = betterAuth({
  baseURL,
  basePath: "/api/auth",
  database: adapter,
  emailAndPassword: {
    enabled: true,
  },
  // Permitir múltiples orígenes para desarrollo
  trustedOrigins: process.env.DEMO_PUBLIC_URL
    ? [new URL(baseURL).origin]
    : ["http://localhost:3000", "http://localhost:3002", "http://localhost:3001", "http://localhost:5173", "http://127.0.0.1:5173"],
  // Temporalmente deshabilitado para debug
  // plugins: [
  // 	organization({
  // 		ac,
  // 		roles: organizationRoles as any,
  // 		allowUserToCreateOrganization: true,
  // 	}),
  // ],
});


