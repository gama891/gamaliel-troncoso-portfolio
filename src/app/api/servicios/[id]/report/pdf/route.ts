import { NextResponse } from "next/server";
import { z } from "zod";
import { auth } from "@/lib/auth";
import { isDemoReadOnly } from "@/lib/demo-mode";
import { getServiceReportData, renderServiceReportPdf } from "@/lib/reporting/service-report";
import { renderServiceReportPdfKit } from "@/lib/reports/renderServiceReportPdfKit";
import { renderServiceReportPdfPlaywright } from "@/lib/reports/renderServiceReportPlaywright";

export const runtime = "nodejs";

/** Caché breve solo en demo pública: datos ficticios inmutables, sin filtros. */
const demoPdfCache = new Map<string, { body: Buffer; expiresAt: number; filename: string }>();
const DEMO_PDF_TTL_MS = 5 * 60_000;

const parseDateParam = (value: string | null) => {
  if (!value) return {};
  if (/^\d{4}-\d{2}-\d{2}$/.test(value)) {
    return z.iso.date().safeParse(value).success ? { day: value } : { invalid: true };
  }
  const parsed = new Date(value);
  return Number.isNaN(parsed.getTime()) ? { invalid: true } : { instant: parsed };
};

export async function GET(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const session = await auth.api.getSession({ headers: request.headers });
    if (!session?.user) {
      return NextResponse.json({ error: "No autenticado" }, { status: 401 });
    }

    const resolvedParams = await Promise.resolve(params);
    const id = parseInt(resolvedParams.id, 10);
    if (Number.isNaN(id) || id <= 0) {
      return NextResponse.json({ error: "ID inválido" }, { status: 400 });
    }

    const { searchParams } = new URL(request.url);
    const from = parseDateParam(searchParams.get("from"));
    const to = parseDateParam(searchParams.get("to"));
    if (
      from.invalid || to.invalid ||
      (from.day && to.day && from.day > to.day) ||
      (from.instant && to.instant && from.instant > to.instant)
    ) {
      return NextResponse.json({ error: "Rango de fechas inválido" }, { status: 400 });
    }
    const patientIdParam = searchParams.get("patientId");
    const patientId = patientIdParam ? Number(patientIdParam) : undefined;
    if (patientId !== undefined && (!Number.isSafeInteger(patientId) || patientId <= 0)) {
      return NextResponse.json({ error: "ID de paciente inválido" }, { status: 400 });
    }
    const debug = searchParams.get("debug") === "1";
    const engine = searchParams.get("engine");
    const demoCacheable =
      isDemoReadOnly() &&
      !debug &&
      !engine &&
      !from.day &&
      !to.day &&
      !from.instant &&
      !to.instant &&
      patientId === undefined;
    const cacheKey = `service:${id}`;
    if (demoCacheable) {
      const hit = demoPdfCache.get(cacheKey);
      if (hit && hit.expiresAt > Date.now()) {
        return new NextResponse(new Uint8Array(hit.body), {
          status: 200,
          headers: {
            "Content-Type": "application/pdf",
            "Content-Disposition": `attachment; filename="${hit.filename}"`,
            "Cache-Control": "private, max-age=120",
            "X-Demo-Pdf-Cache": "HIT",
          },
        });
      }
    }

    const reportData = await getServiceReportData(id, {
      from: from.instant,
      to: to.instant,
      fromDay: from.day,
      toDay: to.day,
      patientId,
    });
    if (debug) {
      const filename = `reporte-servicio-${id}-data.json`;
      return new NextResponse(JSON.stringify(reportData, null, 2), {
        status: 200,
        headers: {
          "Content-Type": "application/json",
          "Content-Disposition": `attachment; filename="${filename}"`,
        },
      });
    }

    let pdfBuffer: Buffer;
    try {
      if (engine === "pdfkit") {
        pdfBuffer = await renderServiceReportPdfKit(reportData);
      } else if (engine === "playwright") {
        pdfBuffer = await renderServiceReportPdfPlaywright(reportData);
      } else {
        pdfBuffer = await renderServiceReportPdf(reportData);
      }
    } catch (engineError) {
      const details = engineError instanceof Error ? engineError.message : "Error desconocido";
      const hint =
        engine === "playwright" && details.includes("Executable doesn't exist")
          ? "Ejecuta: pnpm exec playwright install"
          : engine === "pdfkit" && details.includes("applyDecoratedDescriptor")
            ? "PDFKit está chocando con @swc/helpers en build. Usa engine=default o revisa versión."
            : undefined;
      return NextResponse.json(
        {
          error: "Error al generar PDF",
          engine: engine || "default",
          details,
          hint,
        },
        { status: 500 }
      );
    }
    const safeKey = reportData.root.key.replace(/[^a-zA-Z0-9-_]/g, "-");
    const filename = `reporte-${safeKey}.pdf`;
    if (demoCacheable) {
      demoPdfCache.set(cacheKey, {
        body: pdfBuffer,
        expiresAt: Date.now() + DEMO_PDF_TTL_MS,
        filename,
      });
    }

    return new NextResponse(new Uint8Array(pdfBuffer), {
      status: 200,
      headers: {
        "Content-Type": "application/pdf",
        "Content-Disposition": `attachment; filename="${filename}"`,
        ...(isDemoReadOnly() ? { "Cache-Control": "private, max-age=120" } : {}),
        ...(demoCacheable ? { "X-Demo-Pdf-Cache": "MISS" } : {}),
      },
    });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Error desconocido";
    if (message.includes("Servicio no encontrado")) {
      return NextResponse.json({ error: "Servicio no encontrado" }, { status: 404 });
    }
    console.error("Error al generar PDF:", error);
    return NextResponse.json({ error: "Error al generar PDF", details: message }, { status: 500 });
  }
}
