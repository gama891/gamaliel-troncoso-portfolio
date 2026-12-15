"use client";

import type { ServiceViewPayload } from "@/lib/service-view-types";

export type { ServiceViewPayload };

type CacheEntry = { data: ServiceViewPayload; at: number };

const cache = new Map<string, CacheEntry>();
const TTL_MS = 30_000;
const inflight = new Map<string, Promise<ServiceViewPayload | null>>();

export function cacheServiceView(id: number | string, data: ServiceViewPayload) {
  cache.set(String(id), { data, at: Date.now() });
}

export function takeServiceView(id: number | string): ServiceViewPayload | null {
  const key = String(id);
  const hit = cache.get(key);
  if (!hit) return null;
  if (Date.now() - hit.at > TTL_MS) {
    cache.delete(key);
    return null;
  }
  return hit.data;
}

/** Precarga selectiva al pasar el cursor por un hijo del árbol. */
export function prefetchServiceView(id: number | string) {
  const key = String(id);
  if (cache.has(key) || inflight.has(key) || typeof window === "undefined") return;

  const request = fetch(`/api/servicios/${key}/view?tree=1`, { cache: "no-store" })
    .then(async (response) => {
      if (!response.ok) return null;
      const data = (await response.json()) as ServiceViewPayload;
      cacheServiceView(key, data);
      return data;
    })
    .catch(() => null)
    .finally(() => {
      inflight.delete(key);
    });

  inflight.set(key, request);
}
