import { createAccessControl } from "better-auth/plugins/access";

// Configuración mínima para Better Auth organizations (sin RBAC)
const ACCESS_STATEMENTS = {} as const;

export const ac = createAccessControl(ACCESS_STATEMENTS);

export const organizationRoles = {
  owner: ac.newRole({}),
  admin: ac.newRole({}),
  member: ac.newRole({}),
} as const;
