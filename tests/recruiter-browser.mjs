import { chromium, firefox, webkit } from "playwright";

export function launchBrowser() {
  const browser = process.env.DEMO_BROWSER ?? "chromium";
  const engines = { chromium, firefox, webkit, edge: chromium };
  if (!Object.hasOwn(engines, browser)) throw new Error(`Navegador desconocido: ${browser}`);
  return engines[browser].launch({
    headless: true,
    ...(browser === "edge" ? { channel: "msedge" } : {}),
  });
}
