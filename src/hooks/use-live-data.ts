"use client";

import { useEffect, useReducer, useState } from "react";

type Snapshot<T> = { url: string; data: T; raw: string };

const demoReadOnly = process.env.NEXT_PUBLIC_DEMO_READ_ONLY === "1";

export function useLiveData<T>(url: string | null) {
  const [snapshot, setSnapshot] = useState<Snapshot<T>>();
  const [failedUrl, setFailedUrl] = useState<string | null>(null);
  const [revision, refresh] = useReducer((value: number) => value + 1, 0);

  useEffect(() => {
    if (!url) return;

    const endpoint = url;
    const controller = new AbortController();
    let pending = false;

    async function update() {
      if (pending || controller.signal.aborted || document.visibilityState === "hidden") return;
      pending = true;
      try {
        const response = await fetch(endpoint, {
          cache: "no-store",
          signal: AbortSignal.any([controller.signal, AbortSignal.timeout(8000)]),
        });
        if (!response.ok) throw new Error("HTTP " + response.status);
        const raw = await response.text();
        const data: T = JSON.parse(raw);
        if (controller.signal.aborted) return;
        setSnapshot((previous) =>
          previous?.url === endpoint && previous.raw === raw ? previous : { url: endpoint, data, raw }
        );
        setFailedUrl(null);
      } catch {
        if (!controller.signal.aborted) setFailedUrl(endpoint);
      } finally {
        pending = false;
      }
    }

    void update();

    // En la demo pública los datos ficticios no cambian: un fetch basta.
    if (demoReadOnly) {
      return () => {
        controller.abort();
      };
    }

    const timer = window.setInterval(update, 3000);
    window.addEventListener("focus", update);
    document.addEventListener("visibilitychange", update);
    return () => {
      controller.abort();
      window.clearInterval(timer);
      window.removeEventListener("focus", update);
      document.removeEventListener("visibilitychange", update);
    };
  }, [url, revision]);

  const current = snapshot?.url === url ? snapshot : undefined;
  const error = url !== null && failedUrl === url;
  return { data: current?.data, loading: !!url && !current && !error, error, refresh };
}
