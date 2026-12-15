// lib/auth-client.ts
"use client";

// Temporalmente deshabilitado para debug
// import { organizationClient } from "better-auth/client/plugins";
import { createAuthClient } from "better-auth/react";
// import { ac, organizationRoles } from "@/auth/permissions";

export const authClient = createAuthClient({
  basePath: "/api/auth",
  // Temporalmente deshabilitado para debug
  // plugins: [
  // 	organizationClient({
  // 		ac,
  // 		roles: organizationRoles as any,
  // 	}),
  // ],
});
