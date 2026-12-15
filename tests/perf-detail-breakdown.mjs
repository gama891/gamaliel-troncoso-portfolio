import { chromium } from "playwright";

const baseURL = process.argv[2] ?? "http://127.0.0.1:3010";
const browser = await chromium.launch({ headless: true });
const context = await browser.newContext({ viewport: { width: 1366, height: 900 } });
const page = await context.newPage();

await page.goto(`${baseURL}/sign-in`, { waitUntil: "networkidle" });
await page.goto(`${baseURL}/dashboard`, { waitUntil: "networkidle" });

async function measure(label, href) {
  const resources = [];
  const onResponse = async (response) => {
    const url = response.url();
    if (!url.includes("/_next/") && !url.includes("/api/")) return;
    const headers = response.headers();
    const len = Number(headers["content-length"] || 0);
    resources.push({
      url: url.replace(baseURL, ""),
      type: response.request().resourceType(),
      status: response.status(),
      bytes: len,
    });
  };
  page.on("response", onResponse);
  const t0 = performance.now();
  await page.goto(`${baseURL}${href}`, { waitUntil: "domcontentloaded" });
  const dcl = performance.now() - t0;
  await page.waitForLoadState("networkidle");
  const idle = performance.now() - t0;
  page.off("response", onResponse);

  const js = resources.filter((r) => r.url.includes("/_next/static/chunks") || r.type === "script");
  const api = resources.filter((r) => r.url.includes("/api/"));
  const jsBytes = js.reduce((sum, r) => sum + (r.bytes || 0), 0);
  return {
    label,
    dclMs: Math.round(dcl),
    idleMs: Math.round(idle),
    jsFiles: js.length,
    jsBytes,
    apiCalls: api.map((r) => r.url),
  };
}

const results = [];
results.push(await measure("servicio_1_cold", "/servicios/1"));
results.push(await measure("servicio_2_from_1", "/servicios/2"));
results.push(await measure("servicio_1_warm", "/servicios/1"));
results.push(await measure("paciente_1", "/pacientes/1"));
results.push(await measure("paciente_1_warm", "/pacientes/1"));

console.log(JSON.stringify(results, null, 2));
await browser.close();
