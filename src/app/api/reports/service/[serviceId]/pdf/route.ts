import { type NextRequest, NextResponse } from "next/server";
import { getServiceReportData } from "@/lib/reports/getServiceReportData";
import { renderServiceReportPdfKit } from "@/lib/reports/renderServiceReportPdfKit";

export const runtime = "nodejs";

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

    const data = await getServiceReportData(serviceIdNum, {
      from,
      to,
      patientId,
    });
    const pdf = await renderServiceReportPdfKit(data);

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
    console.error("PDFKit error:", error);
    return NextResponse.json({ error: "Error al generar PDF", details: message }, { status: 500 });
  }
}
