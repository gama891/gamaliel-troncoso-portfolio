/**
 * Medición histórica de soft-nav. Incluye waitUntil/networkidle tras el heading:
 * útil como referencia, no como tiempo de interfaz usable.
 * Ver tests/perf-usable.mjs para criterios de disponibilidad de UI.
 */
import { chromium } from "playwright";

const baseURL = process.argv[2] ?? "http://127.0.0.1:3010";
const runs = 5;
const browser = await chromium.launch({ headless: true });

function median(values) {
  const sorted = [...values].sort((a, b) => a - b);
  const mid = Math.floor(sorted.length / 2);
  return sorted.length % 2 ? sorted[mid] : (sorted[mid - 1] + sorted[mid]) / 2;
}

async function once() {
  const page = await (await browser.newContext({ viewport: { width: 1366, height: 900 } })).newPage();
  const viewCalls = [];
  page.on("request", (request) => {
    const path = new URL(request.url()).pathname;
    if (path.endsWith("/view")) viewCalls.push(path);
  });

  await page.goto(`${baseURL}/sign-in`, { waitUntil: "networkidle" });
  await page.goto(`${baseURL}/dashboard`, { waitUntil: "networkidle" });

  const mark = async (name, action) => {
    const start = performance.now();
    await action();
    return { name, ms: performance.now() - start };
  };

  const nav = [];
  nav.push(
    await mark("detalle_soft", async () => {
      await page.locator('a[href="/servicios/1"]').first().click();
      await page.waitForURL("**/servicios/1**");
      await page.getByRole("heading").first().waitFor();
      await page.waitForLoadState("networkidle");
    })
  );

  // Hover child to prefetch, then navigate
  const child = page.locator('a[href^="/servicios/"]').filter({ hasText: /Hemograma|Sangre|Análisis/i }).first();
  if (await child.count()) {
    await child.hover();
    await page.waitForTimeout(120);
    nav.push(
      await mark("hijo_soft", async () => {
        await child.click();
        await page.waitForURL(/\/servicios\/\d+/);
        await page.getByRole("heading").first().waitFor();
        await page.waitForLoadState("networkidle");
      })
    );
  } else {
    nav.push(
      await mark("hijo_soft", async () => {
        await page.goto(`${baseURL}/servicios/2`, { waitUntil: "networkidle" });
      })
    );
  }

  nav.push(
    await mark("detalle_repetido_soft", async () => {
      await page.locator('[data-sidebar="menu-button"][href="/servicios"]').click();
      await page.waitForURL(/\/servicios\/?$/);
      await page.locator('a[href="/servicios/1"]').first().click();
      await page.waitForURL("**/servicios/1**");
      await page.getByRole("heading").first().waitFor();
      await page.waitForLoadState("networkidle");
    })
  );

  nav.push(
    await mark("paciente_soft", async () => {
      await page.locator('[data-sidebar="menu-button"][href="/pacientes"]').click();
      await page.waitForURL(/\/pacientes\/?$/);
      await page.locator('a[href^="/pacientes/"]:not([href$="/nuevo"])').first().click();
      await page.waitForURL(/\/pacientes\/\d+/);
      await page.getByRole("heading").first().waitFor();
      await page.waitForLoadState("networkidle");
    })
  );

  await page.context().close();
  return {
    navigation: Object.fromEntries(nav.map((item) => [item.name, Math.round(item.ms)])),
    viewCalls: viewCalls.length,
  };
}

const samples = [];
for (let i = 0; i < runs; i++) samples.push(await once());
await browser.close();

const report = {
  runs,
  measuredAt: new Date().toISOString(),
  medians: Object.fromEntries(
    Object.keys(samples[0].navigation).map((key) => [
      key,
      Math.round(median(samples.map((sample) => sample.navigation[key]))),
    ])
  ),
  viewCallsMedian: Math.round(median(samples.map((sample) => sample.viewCalls))),
  samples,
};

console.log(JSON.stringify(report, null, 2));
