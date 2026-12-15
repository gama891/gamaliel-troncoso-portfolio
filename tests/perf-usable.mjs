/**
 * Medición de disponibilidad de UI (sin networkidle como criterio).
 * Conserva cold vs warm. No comparar con métricas históricas basadas en networkidle.
 *
 * Criterios concretos:
 * - Contenido principal: heading del caso visible tras el clic / goto
 * - Controles: «Árbol de esta atención» + enlace PDF
 * - Endpoints: page.request a /view, /pacientes, PDF
 * - Long tasks: PerformanceObserver (si el runtime lo expone)
 *
 * Uso: node tests/perf-usable.mjs --url http://127.0.0.1:3010 --label usable --runs 5
 */
import { mkdir, writeFile } from "node:fs/promises";
import { launchBrowser } from "./recruiter-browser.mjs";

const args = Object.fromEntries(
  process.argv.slice(2).flatMap((part, index, all) =>
    part.startsWith("--") ? [[part.slice(2), all[index + 1] ?? "true"]] : []
  )
);
const baseURL = (args.url ?? process.env.PLAYWRIGHT_BASE_URL ?? "http://127.0.0.1:3010").replace(
  /\/$/,
  ""
);
const label = args.label ?? "usable";
const runs = Math.max(3, Number(args.runs ?? 5));

function median(values) {
  const sorted = [...values].filter((value) => Number.isFinite(value)).sort((a, b) => a - b);
  if (!sorted.length) return null;
  const mid = Math.floor(sorted.length / 2);
  return sorted.length % 2 ? sorted[mid] : (sorted[mid - 1] + sorted[mid]) / 2;
}

function round(value) {
  return value == null ? null : Math.round(value);
}

async function measureLongTasks(page, durationMs = 1500) {
  return page.evaluate(async (ms) => {
    const entries = [];
    try {
      await new Promise((resolve) => {
        const observer = new PerformanceObserver((list) => {
          for (const entry of list.getEntries()) {
            if (entry.duration >= 50) entries.push(entry.duration);
          }
        });
        observer.observe({ type: "longtask", buffered: true });
        setTimeout(() => {
          observer.disconnect();
          resolve(undefined);
        }, ms);
      });
    } catch {
      return { supported: false, count: 0, totalMs: 0, maxMs: 0 };
    }
    return {
      supported: true,
      count: entries.length,
      totalMs: entries.reduce((sum, value) => sum + value, 0),
      maxMs: entries.length ? Math.max(...entries) : 0,
    };
  }, durationMs);
}

async function apiTiming(page, path) {
  const started = performance.now();
  const response = await page.request.get(`${baseURL}${path}`);
  const elapsed = performance.now() - started;
  const body = await response.body();
  return {
    path,
    status: response.status(),
    ms: elapsed,
    bytes: body.byteLength,
  };
}

async function signInToDashboard(page) {
  await page.goto(`${baseURL}/sign-in`, { waitUntil: "domcontentloaded" });
  await page.waitForURL(/\/(dashboard|servicios)/, { timeout: 30000 });
  await page.goto(`${baseURL}/dashboard`, { waitUntil: "domcontentloaded" });
  await page.getByRole("heading", { name: "Hilo Asistencial" }).first().waitFor({
    state: "visible",
  });
  await page.locator('a[href="/servicios/1"]').first().waitFor({ state: "visible" });
  await page.waitForTimeout(400);
}

async function waitCaseContent(page, timeout = 15000) {
  await page.getByRole("heading", { name: /Consulta Médica/i }).waitFor({
    state: "visible",
    timeout,
  });
}

async function waitCaseControls(page) {
  await page.getByRole("navigation", { name: "Árbol de esta atención" }).waitFor({
    state: "visible",
  });
  await page.locator('a[href*="/api/servicios/"][href$="/report/pdf"]').first().waitFor({
    state: "visible",
  });
}

async function softOpenCase(page) {
  const start = performance.now();
  await page.locator('a[href="/servicios/1"]').first().click();
  await page.waitForURL(/\/servicios\/1(?:\?|$)/, { timeout: 15000 });
  await waitCaseContent(page);
  const contentMs = performance.now() - start;
  const controlsStart = performance.now();
  await waitCaseControls(page);
  return {
    clickToContentMs: contentMs,
    clickToControlsMs: performance.now() - start,
    controlsWaitMs: performance.now() - controlsStart,
  };
}

async function once(browser, mode) {
  const context = await browser.newContext({ viewport: { width: 1366, height: 900 } });
  const page = await context.newPage();
  page.setDefaultTimeout(20000);
  const apiFromNav = [];

  page.on("response", (response) => {
    const url = response.url();
    if (!url.includes("/api/")) return;
    const timing = response.request().timing();
    apiFromNav.push({
      path: new URL(url).pathname,
      status: response.status(),
      responseEnd: timing.responseEnd,
      mode,
    });
  });

  await signInToDashboard(page);
  const results = { mode };

  if (mode === "cold") {
    // Navegación fría: goto completo → criterios de UI (sin networkidle).
    const start = performance.now();
    await page.goto(`${baseURL}/servicios/1`, { waitUntil: "domcontentloaded" });
    await waitCaseContent(page);
    const contentMs = performance.now() - start;
    const controlsStart = performance.now();
    await waitCaseControls(page);
    results.detalle = {
      nav: "goto",
      clickToContentMs: contentMs,
      clickToControlsMs: performance.now() - start,
      controlsWaitMs: performance.now() - controlsStart,
      longTasks: await measureLongTasks(page, 1500),
    };
  } else {
    // Navegación con caché: visita previa + soft clic desde dashboard.
    await page.goto(`${baseURL}/servicios/1`, { waitUntil: "domcontentloaded" });
    await waitCaseContent(page);
    await page.locator('[data-sidebar="menu-button"][href="/dashboard"]').click();
    await page.waitForURL(/\/dashboard/);
    await page.getByRole("heading", { name: "Hilo Asistencial" }).first().waitFor({
      state: "visible",
    });
    await page.locator('a[href="/servicios/1"]').first().waitFor({ state: "visible" });
    await page.waitForTimeout(200);

    const soft = await softOpenCase(page);
    results.detalle = {
      nav: "soft",
      ...soft,
      longTasks: await measureLongTasks(page, 1500),
    };
  }

  // Subservicio: el árbol in-page usa botones; la ficha hija se abre por enlace concreto.
  {
    const tree = page.getByRole("navigation", { name: "Árbol de esta atención" });
    const childTab = tree.getByRole("button", { name: /Análisis|Sangre|Hemograma/i }).first();
    if ((await childTab.count()) > 0) {
      await childTab.click();
      const openChild = page.getByRole("link", { name: /Abrir ficha del servicio|Ver servicio completo/i }).first();
      await openChild.waitFor({ state: "visible" });
      await openChild.hover();
      await page.waitForTimeout(80);
      const start = performance.now();
      await openChild.click();
      await page.waitForURL(/\/servicios\/\d+/);
      await page.locator("h1").first().waitFor({ state: "visible" });
      const contentMs = performance.now() - start;
      await page.getByRole("navigation", { name: "Árbol de esta atención" }).waitFor({
        state: "visible",
      });
      results.hijo = {
        clickToContentMs: contentMs,
        clickToControlsMs: performance.now() - start,
      };
    }
  }

  // Paciente.
  {
    await page.locator('[data-sidebar="menu-button"][href="/pacientes"]').click();
    await page.waitForURL(/\/pacientes\/?$/);
    await page.locator('a[href^="/pacientes/"]:not([href$="/nuevo"])').first().waitFor({
      state: "visible",
    });
    const start = performance.now();
    await page.locator('a[href^="/pacientes/"]:not([href$="/nuevo"])').first().click();
    await page.waitForURL(/\/pacientes\/\d+/);
    await page.locator("h1").first().waitFor({ state: "visible" });
    const contentMs = performance.now() - start;
    await page
      .getByText(/Información Personal|Contacto|Datos del paciente|Ficha/i)
      .first()
      .waitFor({ state: "visible" });
    results.paciente = {
      clickToContentMs: contentMs,
      clickToControlsMs: performance.now() - start,
    };
  }

  const endpoints = {
    view: await apiTiming(page, "/api/servicios/1/view?tree=1"),
    pacientes: await apiTiming(page, "/api/pacientes"),
    pdf: await apiTiming(page, "/api/servicios/1/report/pdf"),
  };

  await context.close();
  return {
    ...results,
    endpoints,
    apiFromNav: apiFromNav
      .filter((item) => item.responseEnd >= 0)
      .map((item) => ({ path: item.path, ms: item.responseEnd, status: item.status })),
  };
}

const browser = await launchBrowser();
const samples = [];
const errors = [];
try {
  for (let i = 0; i < runs; i++) {
    for (const mode of /** @type {const} */ (["cold", "warm"])) {
      try {
        samples.push(await once(browser, mode));
      } catch (error) {
        errors.push({ run: i + 1, mode, message: String(error?.message ?? error) });
        console.error(`run ${i + 1} ${mode} failed:`, error?.message ?? error);
      }
    }
  }
} finally {
  await browser.close();
}

function aggregate(getter) {
  const cold = samples.filter((sample) => sample.mode === "cold").map(getter);
  const warm = samples.filter((sample) => sample.mode === "warm").map(getter);
  return {
    coldMedianMs: round(median(cold)),
    warmMedianMs: round(median(warm)),
    coldSamples: cold.map(round),
    warmSamples: warm.map(round),
  };
}

const report = {
  methodology:
    "cold=goto→heading/árbol/PDF; warm=soft-clic tras visita previa; API page.request; longtasks PerformanceObserver. Sin networkidle como disponibilidad. No comparar con perf-demo/soft-nav históricos.",
  label,
  baseURL,
  runs,
  measuredAt: new Date().toISOString(),
  completed: samples.length,
  errors,
  ui: {
    detalle_toContent: aggregate((sample) => sample.detalle?.clickToContentMs),
    detalle_toControls: aggregate((sample) => sample.detalle?.clickToControlsMs),
    hijo_toContent: aggregate((sample) => sample.hijo?.clickToContentMs),
    hijo_toControls: aggregate((sample) => sample.hijo?.clickToControlsMs),
    paciente_toContent: aggregate((sample) => sample.paciente?.clickToContentMs),
    paciente_toControls: aggregate((sample) => sample.paciente?.clickToControlsMs),
  },
  endpoints: {
    view: aggregate((sample) => sample.endpoints.view.ms),
    pacientes: aggregate((sample) => sample.endpoints.pacientes.ms),
    pdf: aggregate((sample) => sample.endpoints.pdf.ms),
  },
  longTasksDetalle: {
    coldMaxMedianMs: round(
      median(samples.filter((s) => s.mode === "cold").map((s) => s.detalle?.longTasks?.maxMs))
    ),
    warmMaxMedianMs: round(
      median(samples.filter((s) => s.mode === "warm").map((s) => s.detalle?.longTasks?.maxMs))
    ),
    supported: samples.some((sample) => sample.detalle?.longTasks?.supported),
  },
  samples,
};

await mkdir("outputs", { recursive: true });
const out = `outputs/perf-${label}.json`;
await writeFile(out, JSON.stringify(report, null, 2));
console.log(JSON.stringify(report, null, 2));
console.log(`\nWrote ${out}`);
if (errors.length) process.exitCode = 1;
