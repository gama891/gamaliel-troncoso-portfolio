import { chromium } from "playwright";
import type { ReportData } from "./renderServiceReportPdfKit";
import { buildReportHtml } from "./reportHtml";

export async function renderServiceReportPdfPlaywright(data: ReportData): Promise<Buffer> {
  const html = buildReportHtml(data);
  const esc = (s: any) =>
    String(s ?? "")
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;");
  const formatDate = (d: any) =>
    new Date(d).toLocaleString("es-CL", {
      dateStyle: "medium",
      timeStyle: "short",
    });
  const patientName = data.patient
    ? `${data.patient.firstName || ""} ${data.patient.lastName || ""}`.trim() || "Paciente"
    : "Paciente";
  const patientRut = data.patient?.rut || "";
  const patientHcl = data.patient?.medicalRecordNumber || data.patient?.identifier || "";

  const headerTemplate = `
      <style>
        .h{ font-family: ui-sans-serif, system-ui, -apple-system, Segoe UI, Roboto, Helvetica, Arial; font-size:9px; color:#5E6470; width:100%; padding:0 14mm; }
        .row{ display:flex; justify-content:flex-end; align-items:center; width:100%; gap:20px; }
        .logo-space{ width:60px; height:20px; }
        .header-content{ display:flex; flex-direction:column; align-items:flex-end; text-align:right; }
        .header-row{ display:flex; gap:12px; align-items:center; }
        .t{ font-weight:700; color:#1F3A5F; }
        .sep{ margin:0 6px; opacity:.6; }
      </style>
      <div class="h">
        <div class="row">
          <div class="logo-space"></div>
          <div class="header-content">
            <div class="header-row">
              <span class="t">${esc(patientName)}</span>
              ${patientRut ? `<span class="sep">•</span><span>RUT: ${esc(patientRut)}</span>` : ""}
              ${patientHcl ? `<span class="sep">•</span><span>HCL/ID: ${esc(patientHcl)}</span>` : ""}
            </div>
            <div class="header-row">
              <span class="t">${esc(data.root.title || data.root.key)}</span>
            </div>
          </div>
        </div>
      </div>
    `;

  const footerTemplate = `
      <style>
        .f{ font-family: ui-sans-serif, system-ui, -apple-system, Segoe UI, Roboto, Helvetica, Arial; font-size:9px; color:#5E6470; width:100%; padding:0 14mm; }
        .row{ display:flex; justify-content:space-between; width:100%; }
      </style>
      <div class="f">
        <div class="row">
          <div>Documento generado ${esc(formatDate(data.generatedAt))}</div>
          <div>Página <span class="pageNumber"></span> de <span class="totalPages"></span></div>
        </div>
      </div>
    `;

  // En Docker necesitamos --no-sandbox y --disable-setuid-sandbox
  // Usar Chromium regular en lugar de headless-shell para mejor compatibilidad con Alpine
  const browser = await chromium.launch({
    args: ["--no-sandbox", "--disable-setuid-sandbox", "--headless"],
    headless: true,
  });
  try {
    const page = await browser.newPage();
    await page.setContent(html, { waitUntil: "load" });

    const pdf = await page.pdf({
      format: "A4",
      printBackground: true,
      displayHeaderFooter: true,
      headerTemplate,
      footerTemplate,
      margin: {
        top: "12mm",
        right: "14mm",
        bottom: "14mm",
        left: "14mm",
      },
    });

    return Buffer.from(pdf);
  } finally {
    await browser.close();
  }
}
