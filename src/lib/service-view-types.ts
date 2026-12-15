export type ServiceViewPayload = {
  service: Record<string, unknown> & {
    id?: number;
    values?: Record<string, unknown>;
    parentId?: number | null;
    typeId?: number | null;
  };
  children: unknown[];
  entries: unknown[];
  estados: unknown[];
  campos: unknown[];
  team: unknown;
  ancestors?: Array<{ id: number; title: string; key: string }>;
};
