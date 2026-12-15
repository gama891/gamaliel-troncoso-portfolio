import { type NextRequest, NextResponse } from "next/server";
import { getServiceReportData } from "@/lib/reports/getServiceReportData";
import { renderServiceReportPdfPlaywright } from "@/lib/reports/renderServiceReportPlaywright";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const parseDate = (v: string | null) => {
  if (!v) return undefined;
  const d = new Date(v);
  return Number.isNaN(d.getTime()) ? undefined : d;
};

export async function GET(req: NextRequest, ctx: { params: Promise<{ serviceId: string }> }) {
  try {
    const { serviceId } = await ctx.params;
    const serviceIdNum = Number(serviceId);
    if (!serviceIdNum) return NextResponse.json({ error: "serviceId inválido" }, { status: 400 });

    const url = new URL(req.url);
    const from = parseDate(url.searchParams.get("from"));
    const to = parseDate(url.searchParams.get("to"));
    const patientIdRaw = url.searchParams.get("patientId");
    const patientId = patientIdRaw ? Number(patientIdRaw) : undefined;
    const debug = url.searchParams.get("debug") === "1";

    const data = await getServiceReportData(serviceIdNum, {
      from,
      to,
      patientId,
    });
    if (debug) {
      const filename = `reporte-servicio-${serviceIdNum}-data.json`;
      return new NextResponse(JSON.stringify(data, null, 2), {
        status: 200,
        headers: {
          "Content-Type": "application/json",
          "Content-Disposition": `attachment; filename="${filename}"`,
        },
      });
    }
    const pdf = await renderServiceReportPdfPlaywright(data);

    const filename = `reporte-servicio-${serviceIdNum}.pdf`;
    return new NextResponse(new Uint8Array(pdf), {
      status: 200,
      headers: {
        "Content-Type": "application/pdf",
        "Content-Disposition": `attachment; filename="${filename}"`,
      },
    });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Error desconocido";
    console.error("Playwright PDF error:", error);
    return NextResponse.json({ error: "Error al generar PDF", details: message }, { status: 500 });
  }
}
