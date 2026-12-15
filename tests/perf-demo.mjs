/**
 * Medición histórica de recorrido (compilación de producción).
 * Usa networkidle en varios tramos: útil como referencia, no como tiempo de
 * «interfaz usable». Para disponibilidad de UI ver tests/perf-usable.mjs.
 *
 * Uso: node tests/perf-demo.mjs --url http://127.0.0.1:3010 --label before|after
 */
import { mkdir, writeFile } from "node:fs/promises";
import { launchBrowser } from "./recruiter-browser.mjs";

const args = Object.fromEntries(
  process.argv.slice(2).flatMap((part, index, all) =>
    part.startsWith("--") ? [[part.slice(2), all[index + 1] ?? "true"]] : []
  )
);
const baseURL = (args.url ?? process.env.PLAYWRIGHT_BASE_URL ?? "http://127.0.0.1:3010").replace(/\/$/, "");
const label = args.label ?? "run";
const runs = Math.max(3, Number(args.runs ?? 5));

function median(values) {
  const sorted = [...values].sort((a, b) => a - b);
  const mid = Math.floor(sorted.length / 2);
  return sorted.length % 2 ? sorted[mid] : (sorted[mid - 1] + sorted[mid]) / 2;
}

function pct(values, p) {
  const sorted = [...values].sort((a, b) => a - b);
  const index = Math.min(sorted.length - 1, Math.max(0, Math.ceil((p / 100) * sorted.length) - 1));
  return sorted[index];
}

async function measureOnce(browser) {
  const context = await browser.newContext({ viewport: { width: 1366, height: 900 } });
  const page = await context.newPage();
  const apiTimings = [];
  const requests = [];

  page.on("request", (request) => {
    const url = request.url();
    if (url.includes("/api/") || url.includes("/_next/")) {
      requests.push({ url, type: request.resourceType(), method: request.method() });
    }
  });
  page.on("response", async (response) => {
    const url = response.url();
    if (!url.includes("/api/")) return;
    const timing = response.request().timing();
    apiTimings.push({
      path: new URL(url).pathname + new URL(url).search,
      status: response.status(),
      responseEnd: timing.responseEnd,
    });
  });

  const mark = async (name, action) => {
    const start = performance.now();
    await action();
    return { name, ms: performance.now() - start };
  };

  const nav = [];
  nav.push(await mark("entrada_sign_in", async () => {
    await page.goto(`${baseURL}/sign-in?caso=consulta`, { waitUntil: "networkidle" });
  }));

  // Guided demo may land on servicio detail; go dashboard explicitly for stable path.
  nav.push(await mark("dashboard", async () => {
    await page.goto(`${baseURL}/dashboard`, { waitUntil: "networkidle" });
    await page.getByRole("heading", { name: "Hilo Asistencial" }).first().waitFor();
  }));

  nav.push(await mark("listado_servicios", async () => {
    await page.locator('[data-sidebar="menu-button"][href="/servicios"]').click();
    await page.waitForURL(/\/servicios\/?$/);
    await page.waitForLoadState("networkidle");
  }));

  const listCallsBefore = apiTimings.filter((item) => item.path.split("?")[0] === "/api/servicios").length;
  await page.waitForTimeout(6500);
  const listCallsAfter = apiTimings.filter((item) => item.path.split("?")[0] === "/api/servicios").length;
  const pollingExtra = Math.max(0, listCallsAfter - listCallsBefore);

  nav.push(await mark("detalle_servicio", async () => {
    await page.goto(`${baseURL}/servicios/1`, { waitUntil: "networkidle" });
    await page.getByRole("heading").first().waitFor();
  }));

  nav.push(await mark("hijo_hemograma", async () => {
    const child = page.getByRole("link", { name: /Hemograma|Análisis de Sangre/i }).first();
    if (await child.count()) {
      await child.click();
      await page.waitForLoadState("networkidle");
    } else {
      await page.goto(`${baseURL}/servicios/2`, { waitUntil: "networkidle" });
    }
  }));

  nav.push(await mark("listado_pacientes", async () => {
    await page.locator('[data-sidebar="menu-button"][href="/pacientes"]').click();
    await page.waitForURL(/\/pacientes\/?$/);
    await page.waitForLoadState("networkidle");
  }));

  nav.push(await mark("detalle_paciente", async () => {
    const first = page.locator('a[href^="/pacientes/"]').first();
    if (await first.count()) {
      await first.click();
      await page.waitForLoadState("networkidle");
    } else {
      await page.goto(`${baseURL}/pacientes/1`, { waitUntil: "networkidle" });
    }
  }));

  nav.push(await mark("reportes", async () => {
    await page.locator('[data-sidebar="menu-button"][href="/reportes"]').click();
    await page.waitForURL(/\/reportes\/?$/);
    await page.waitForLoadState("networkidle");
  }));

  nav.push(await mark("pdf_consulta", async () => {
    const response = await page.request.get(`${baseURL}/api/servicios/1/report/pdf`);
    if (!response.ok()) throw new Error(`PDF failed: ${response.status()}`);
    await response.body();
  }));

  nav.push(await mark("dashboard_caliente", async () => {
    await page.locator('[data-sidebar="menu-button"][href="/dashboard"]').click();
    await page.waitForURL(/\/dashboard/);
    await page.waitForLoadState("domcontentloaded");
    await page.getByRole("heading", { name: "Hilo Asistencial" }).first().waitFor();
  }));

  const apiByPath = {};
  for (const item of apiTimings) {
    const key = item.path.split("?")[0];
    (apiByPath[key] ??= []).push(item.responseEnd);
  }

  const summary = {
    navigation: Object.fromEntries(nav.map((item) => [item.name, Math.round(item.ms)])),
    apiMedianMs: Object.fromEntries(
      Object.entries(apiByPath).map(([path, values]) => [path, Math.round(median(values.filter((v) => v >= 0)))])
    ),
    requestCount: requests.length,
    apiRequestCount: apiTimings.length,
    serviciosListPollExtraIn6s: pollingExtra,
  };

  await context.close();
  return summary;
}

const browser = await launchBrowser();
const samples = [];
try {
  for (let i = 0; i < runs; i++) {
    samples.push(await measureOnce(browser));
  }
} finally {
  await browser.close();
}

function aggregate(keyPath) {
  const values = samples.map((sample) => {
    const parts = keyPath.split(".");
    let current = sample;
    for (const part of parts) current = current?.[part];
    return Number(current) || 0;
  });
  return {
    median: Math.round(median(values)),
    p90: Math.round(pct(values, 90)),
    samples: values.map((value) => Math.round(value)),
  };
}

const report = {
  label,
  baseURL,
  runs,
  measuredAt: new Date().toISOString(),
  navigation: {
    entrada_sign_in: aggregate("navigation.entrada_sign_in"),
    dashboard: aggregate("navigation.dashboard"),
    listado_servicios: aggregate("navigation.listado_servicios"),
    detalle_servicio: aggregate("navigation.detalle_servicio"),
    hijo_hemograma: aggregate("navigation.hijo_hemograma"),
    listado_pacientes: aggregate("navigation.listado_pacientes"),
    detalle_paciente: aggregate("navigation.detalle_paciente"),
    reportes: aggregate("navigation.reportes"),
    pdf_consulta: aggregate("navigation.pdf_consulta"),
    dashboard_caliente: aggregate("navigation.dashboard_caliente"),
  },
  api: {
    "/api/servicios": aggregate("apiMedianMs./api/servicios"),
    "/api/pacientes": aggregate("apiMedianMs./api/pacientes"),
  },
  counts: {
    requestCount: aggregate("requestCount"),
    apiRequestCount: aggregate("apiRequestCount"),
    serviciosListPollExtraIn6s: aggregate("serviciosListPollExtraIn6s"),
  },
  samples,
};

await mkdir("outputs", { recursive: true });
const out = `outputs/perf-${label}.json`;
await writeFile(out, JSON.stringify(report, null, 2));
console.log(JSON.stringify(report, null, 2));
console.log(`\nWrote ${out}`);
