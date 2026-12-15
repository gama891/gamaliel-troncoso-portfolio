import { createRequire } from "node:module";

export type ReportFilters = {
  from?: Date;
  to?: Date;
  patientId?: number;
};

type PrintableField = {
  label: string;
  valueText: string;
  orderIdx: number;
};

type PrintableEntry = {
  id: number | null;
  createdAt: Date | null;
  createdBy: string | null;
  creatorName?: string | null;
  creatorEmail?: string | null;
  fields: PrintableField[];
  isEmpty?: boolean;
  fallbackNote?: string | null;
};

export type ReportServiceNode = {
  id: number;
  parentId: number | null;
  title: string;
  key: string;
  typeId: number | null;
  patientId: number | null;
  createdAt: Date | null;
  depth: number;
};

export type ReportSection = {
  service: ReportServiceNode;
  entries: PrintableEntry[];
};

export type ReportData = {
  root: ReportServiceNode;
  patient?: {
    id: number;
    firstName?: string | null;
    lastName?: string | null;
    rut?: string | null;
    identifier?: string | null;
    medicalRecordNumber?: string | null;
  } | null;
  sections: ReportSection[];
  generatedAt: Date;
};

const formatDate = (d: Date) =>
  d.toLocaleString("es-CL", { dateStyle: "medium", timeStyle: "short" });

const cleanLabel = (raw: string) => {
  const s = String(raw ?? "").trim();
  const parts = s.split("_").filter(Boolean);
  const last = parts.slice(-2).join("_") || parts[parts.length - 1] || s;
  return last
    .replace(/^demo_/, "")
    .replace(/_/g, " ")
    .toLowerCase()
    .replace(/\b\w/g, (m) => m.toUpperCase());
};

export async function renderServiceReportPdfKit(data: ReportData): Promise<Buffer> {
  const require = createRequire(import.meta.url);
  const pdfkit = require("pdfkit");
  const PDFDocument = (pdfkit as any).default || (pdfkit as any);
  return await new Promise<Buffer>((resolve, reject) => {
    try {
      const doc = new PDFDocument({
        size: "A4",
        margins: { top: 48, bottom: 48, left: 48, right: 48 },
        bufferPages: true,
      });

      const chunks: Buffer[] = [];
      doc.on("data", (c: Buffer) => chunks.push(c));
      doc.on("end", () => resolve(Buffer.concat(chunks)));

      const colors = {
        primary: "#294F8F",
        text: "#181818",
        muted: "#5C5C5C",
        border: "#D2D6DC",
        light: "#F2F4F7",
        card: "#FAFAFC",
      };

      const pageWidth = doc.page.width;
      const pageHeight = doc.page.height;
      const left = doc.page.margins.left;
      const right = doc.page.margins.right;
      const contentWidth = pageWidth - left - right;

      const drawHeader = () => {
        const y0 = 18;
        doc.save();
        doc.rect(0, 0, pageWidth, 28).fill(colors.light);
        doc
          .fillColor(colors.primary)
          .font("Helvetica-Bold")
          .fontSize(9)
          .text("Informe médico del servicio", left, y0);
        doc.fillColor(colors.muted).font("Helvetica").fontSize(8);
        const now = new Date().toLocaleString("es-CL");
        doc.text(now, left, y0, {
          width: contentWidth,
          align: "right",
        });
        doc.restore();
        doc.moveDown(0.5);
      };

      const ensureSpace = (minHeight: number) => {
        if (doc.y + minHeight > pageHeight - doc.page.margins.bottom) {
          doc.addPage();
          drawHeader();
        }
      };

      const band = (title: string) => {
        ensureSpace(30);
        const h = 22;
        const y = doc.y;
        doc.save();
        doc.rect(left, y, contentWidth, h).fillAndStroke(colors.light, colors.border);
        doc
          .fillColor(colors.primary)
          .font("Helvetica-Bold")
          .fontSize(11)
          .text(title, left + 10, y + 6, {
            width: contentWidth - 20,
          });
        doc.restore();
        doc.y = y + h + 10;
      };

      const cardKV = (title: string, pairs: Array<{ k: string; v: string }>, clean = false) => {
        if (!pairs.length) return;
        ensureSpace(60);
        doc.fillColor(colors.primary).font("Helvetica-Bold").fontSize(11).text(title);
        doc.moveDown(0.4);

        const pad = 10;
        const colGap = 18;
        const colW = (contentWidth - colGap) / 2;
        const rows = Math.ceil(pairs.length / 2);
        const rowH = 14;
        const boxH = pad * 2 + rows * rowH + 8;

        const x = left;
        const y = doc.y;
        doc.save();
        doc.roundedRect(x, y, contentWidth, boxH, 8).fillAndStroke(colors.card, colors.border);
        doc.restore();

        let cy = y + pad + 6;

        const drawPair = (pair: { k: string; v: string }, x0: number) => {
          const k = clean ? cleanLabel(pair.k) : pair.k;
          doc
            .fillColor(colors.muted)
            .font("Helvetica-Bold")
            .fontSize(9)
            .text(`${k}:`, x0, cy, { continued: true });
          doc
            .fillColor(colors.text)
            .font("Helvetica")
            .fontSize(9)
            .text(` ${pair.v || "-"}`, {
              width: colW,
              ellipsis: true,
            });
        };

        for (let r = 0; r < rows; r++) {
          const l = pairs[r * 2];
          const rr = pairs[r * 2 + 1];
          if (l) drawPair(l, x + pad);
          if (rr) drawPair(rr, x + pad + colW + colGap);
          cy += rowH;
        }

        doc.y = y + boxH + 12;
      };

      const recordChip = (when: string, who?: string | null) => {
        ensureSpace(40);
        const x = left;
        const y = doc.y;
        const h = 18;

        doc.save();
        doc.roundedRect(x, y, contentWidth, h, 6).fillAndStroke("#FFFFFF", colors.border);
        doc.restore();

        doc
          .fillColor(colors.primary)
          .font("Helvetica-Bold")
          .fontSize(9)
          .text(when, x + 10, y + 5, {
            width: contentWidth * 0.55,
            ellipsis: true,
          });
        doc
          .fillColor(colors.muted)
          .font("Helvetica")
          .fontSize(9)
          .text(who || "", x + 10, y + 5, {
            width: contentWidth - 20,
            align: "right",
            ellipsis: true,
          });

        doc.y = y + h + 8;
      };

      drawHeader();

      doc
        .fillColor(colors.primary)
        .font("Helvetica-Bold")
        .fontSize(16)
        .text("Informe médico del servicio");
      doc.moveDown(0.2);
      doc
        .fillColor(colors.muted)
        .font("Helvetica")
        .fontSize(10)
        .text(`Fecha emisión: ${formatDate(data.generatedAt)}`);
      doc.moveDown(0.8);

      const patientName = data.patient
        ? `${data.patient.firstName || ""} ${data.patient.lastName || ""}`.trim() || "Paciente"
        : null;
      const patientId =
        data.patient?.rut || data.patient?.identifier || data.patient?.medicalRecordNumber || null;

      const summaryPairs: Array<{ k: string; v: string }> = [
        { k: "Raíz", v: data.root.title || data.root.key },
        { k: "Clave", v: data.root.key },
        { k: "Total servicios", v: String(data.sections.length) },
      ];
      if (patientName) summaryPairs.push({ k: "Paciente", v: patientName });
      if (patientId) summaryPairs.push({ k: "ID", v: patientId });

      cardKV("Resumen", summaryPairs, false);

      band("Contenido");
      doc.fillColor(colors.text).font("Helvetica").fontSize(10);
      data.sections.slice(0, 40).forEach((s, idx) => {
        ensureSpace(16);
        doc.text(`${idx + 1}. ${s.service.title} (${s.service.key})`, {
          width: contentWidth,
          ellipsis: true,
        });
      });

      data.sections.forEach((section, idx) => {
        doc.addPage();
        drawHeader();

        band(`Servicio ${idx + 1}`);
        doc
          .fillColor(colors.primary)
          .font("Helvetica-Bold")
          .fontSize(13)
          .text(`${section.service.title} (${section.service.key})`);
        doc.moveDown(0.5);

        const fichaPairs: Array<{ k: string; v: string }> = [
          { k: "ID", v: String(section.service.id) },
          { k: "Nivel", v: String(section.service.depth) },
          {
            k: "Creado",
            v: section.service.createdAt ? formatDate(section.service.createdAt) : "-",
          },
        ];
        cardKV("Ficha del servicio", fichaPairs, false);

        if (
          !section.entries.length ||
          (section.entries.length === 1 && section.entries[0].isEmpty)
        ) {
          doc.fillColor(colors.muted).font("Helvetica").fontSize(10).text("Sin registros.");
          return;
        }

        band("Registros");
        section.entries.forEach((entry) => {
          const when = entry.createdAt ? formatDate(entry.createdAt) : "Sin fecha";
          const who = entry.creatorName || entry.createdBy || "Usuario desconocido";
          recordChip(when, who);

          if (entry.fallbackNote) {
            ensureSpace(24);
            doc
              .fillColor(colors.muted)
              .font("Helvetica-Oblique")
              .fontSize(9)
              .text(entry.fallbackNote, {
                width: contentWidth,
              });
            doc.moveDown(0.3);
          }

          const pairs = (entry.fields || [])
            .sort((a, b) => (a.orderIdx ?? 0) - (b.orderIdx ?? 0))
            .map((f) => ({ k: f.label, v: f.valueText }));

          cardKV("Detalle", pairs, true);
        });
      });

      const range = doc.bufferedPageRange();
      for (let i = range.start; i < range.start + range.count; i++) {
        doc.switchToPage(i);
        const pageNum = i + 1;
        const total = range.count;
        doc
          .fillColor(colors.muted)
          .font("Helvetica")
          .fontSize(9)
          .text(`Página ${pageNum} de ${total}`, left, pageHeight - doc.page.margins.bottom + 18, {
            width: contentWidth,
            align: "center",
          });
      }

      doc.end();
    } catch (e) {
      reject(e);
    }
  });
}
