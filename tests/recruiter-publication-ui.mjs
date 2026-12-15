import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { parseArgs } from "node:util";
import { expect } from "@playwright/test";
import { launchBrowser } from "./recruiter-browser.mjs";

const { values } = parseArgs({ options: { url: { type: "string" } } });
const base = new URL(values.url ?? process.env.DEMO_BASE_URL ?? "http://127.0.0.1:5180");
assert.ok(!base.username && !base.password && base.pathname === "/" && !base.search && !base.hash,
  "Indica el origen del portafolio sin ruta, parámetros ni credenciales.");
const loopback = ["127.0.0.1", "localhost"].includes(base.hostname);
if (values.url || !loopback) assert.equal(base.protocol, "https:", "La aceptación remota requiere HTTPS válido.");
const browser = await launchBrowser();
const errors = [];

async function downloadPdf(page, link) {
  const download = page.waitForEvent("download");
  await link.click();
  const file = await download;
  assert.equal(await file.failure(), null);
  assert.equal((await readFile(await file.path())).subarray(0, 5).toString(), "%PDF-");
  return file.suggestedFilename();
}

async function fits(page, width, section) {
  const size = await page.evaluate(() => document.documentElement.scrollWidth);
  assert.ok(size <= width + 1, `${section}: ${size} px para un viewport de ${width} px`);
}

try {
  for (const width of [360, 390, 768]) {
    const page = await browser.newPage({ viewport: { width, height: 844 }, reducedMotion: "reduce" });
    page.setDefaultTimeout(30000);
    page.on("pageerror", (error) => errors.push(error.message));
    const role = (type, name) => page.getByRole(type, { name, exact: typeof name === "string" });
    const english = width === 390;
    const start = performance.now();

    const response = await page.goto(base.href, { timeout: 90000 });
    assert.equal(response.status(), 200);
    await expect(page).toHaveTitle(/Gamaliel Troncoso/);
    await fits(page, width, "Portafolio");
    if (english) {
      await role("link", "English").click();
      await expect(page.locator("html")).toHaveAttribute("lang", "en");
      await fits(page, width, "Portafolio inglés");
    }
    const cv = await downloadPdf(page, role("link", english ? "Download résumé" : "Descargar CV"));
    assert.ok(cv.includes(english ? "_EN.pdf" : "_ES.pdf"));
    await role("link", english ? "Open the Hilo Asistencial demo" : "Abrir demo de Hilo Asistencial").click();
    await expect(role("heading", /Consulta Médica General/)).toBeVisible();
    assert.equal(new URL(page.url()).origin, base.origin);
    const tour = page.getByRole("region", { name: "Recorrido del caso" });
    await expect(tour.getByText("Caso de demostración · datos ficticios")).toBeVisible();
    await expect(page.getByText("Demo de solo lectura", { exact: true })).toBeVisible();
    await expect(role("combobox", "Estado")).toBeDisabled();
    await expect(role("button", "Agregar registro")).toHaveCount(0);
    await expect(page.getByRole("navigation", { name: "Árbol de esta atención" })).toBeVisible();
    await expect(page.getByText("Equipo Prueba", { exact: true }).first()).toBeVisible();
    await expect(page.getByText("2 integrantes", { exact: true })).toBeVisible();
    await fits(page, width, "Ficha principal");

    await tour.getByRole("link", { name: "Ver registros del hemograma" }).click();
    const records = page.getByRole("region", { name: /Registros de Análisis de Sangre/ });
    await expect(records.getByRole("row")).toHaveCount(3);
    await fits(page, width, "Hemograma");
    const table = records.locator(".overflow-x-auto");
    const overflow = await table.evaluate((element) => {
      element.scrollLeft = element.scrollWidth;
      return { clipped: element.scrollWidth > element.clientWidth, canScroll: element.scrollLeft > 0 };
    });
    if (width < 768) assert.ok(overflow.clipped && overflow.canScroll, "La tabla debe desplazar sus columnas por separado.");
    await expect(records.getByRole("link", { name: /Editar registro/ })).toHaveCount(0);
    await records.getByRole("link", { name: "Ver registro 1" }).click();
    await expect(role("heading", "Consultar registro")).toBeVisible();
    await expect(page.locator("fieldset[disabled]")).toHaveCount(1);
    await expect(role("button", "Guardar cambios")).toHaveCount(0);
    await fits(page, width, "Consulta del registro");
    // Las sondas deben ser inválidas incluso si falla el bloqueo de escritura.
    for (const [method, path] of [["POST", "/api/pacientes"], ["PATCH", "/api/servicios/-1/entries/-1"], ["DELETE", "/api/servicios/-1"]]) {
      const response = await page.request.fetch(new URL(path, base).href, { method, data: {} });
      assert.equal(response.status(), 403);
    }

    await role("button", "Volver").click();
    await expect(records.getByRole("row")).toHaveCount(3);
    const pdf = await downloadPdf(page, tour.getByRole("link", { name: "Descargar informe consolidado" }));
    assert.match(pdf, /^reporte-DEMO-CONSULTA-/);
    await tour
      .getByRole("link", {
        name: english ? "Back to technical contribution" : "Volver al aporte técnico",
      })
      .click();
    await page.waitForURL(/\/dashboard/);
    await expect(page.locator("#aporte-tecnico")).toBeVisible();
    // En móvil el pie del sidebar está colapsado.
    const portfolioLink = page.locator('a[href="/#experiencia"]');
    if (!(await portfolioLink.isVisible().catch(() => false))) {
      await role("button", "Mostrar u ocultar menú").click();
    }
    await portfolioLink.click();
    await page.waitForURL((url) => url.pathname === "/" && url.hash === "#experiencia");
    await expect(page.locator('a[href^="mailto:"]').first()).toBeAttached();
    const seconds = ((performance.now() - start) / 1000).toFixed(1);
    console.log(`${width} px: recorrido público ${english ? "EN" : "ES"} verificado en ${seconds} s de automatización.`);
    await page.close();
  }
  const health = await fetch(new URL("/api/health", base), { redirect: "error", signal: AbortSignal.timeout(15000) });
  assert.equal(health.status, 200);
  assert.equal((await health.json()).status, "ok");
  assert.deepEqual(errors, []);
} finally {
  await browser.close();
}
