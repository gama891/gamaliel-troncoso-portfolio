"use client";

import { useRouter } from "next/navigation";
import { useEffect } from "react";
import { prefetchServiceView } from "@/lib/service-view-cache";

/** Precarga selectiva de rutas frecuentes del recorrido del reclutador. */
export function DemoRoutePrefetch({ hrefs }: { hrefs: string[] }) {
  const router = useRouter();

  useEffect(() => {
    for (const href of hrefs) {
      if (!href) continue;
      router.prefetch(href);
      const match = href.match(/^\/servicios\/(\d+)/);
      if (match) prefetchServiceView(match[1]);
    }
  }, [hrefs, router]);

  return null;
}
