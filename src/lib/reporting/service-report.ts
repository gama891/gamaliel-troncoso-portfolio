import { sql } from "drizzle-orm";
import { PDFDocument, rgb, StandardFonts } from "pdf-lib";
import { db } from "@/lib/db";

type ServiceRow = {
  id: number;
  parent_id: number | null;
  title: string;
  key: string;
  type_id: number | null;
  patient_id: number | null;
  created_at: Date | string | null;
  depth: number;
  type_definition?: any;
};

type EntryRow = {
  id: number;
  service_id: number;
  values: Record<string, any> | null;
  schema_snapshot: any | null;
  created_at: Date | string | null;
  created_by: string | null;
  creator_name?: string | null;
  creator_email?: string | null;
};

type MappedEntry = {
  id: number;
  serviceId: number;
  values: Record<string, any> | null;
  schemaSnapshot: any | null;
  createdAt: Date | null;
  createdBy: string | null;
  creatorName?: string | null;
  creatorEmail?: string | null;
};

type FieldRow = {
  id: number;
  key: string;
  name: string;
  field_type: string;
  service_type_id: number | null;
  is_required: boolean | null;
  order_idx: number | null;
  config: any | null;
};

type FieldOptionRow = {
  field_id: number;
  key: string;
  label: string;
  order_idx: number | null;
  is_active: boolean | null;
};

export type ReportFilters = {
  from?: Date;
  to?: Date;
  fromDay?: string;
  toDay?: string;
  patientId?: number;
};

type PrintableField = {
  label: string;
  valueText: string;
  orderIdx: number;
  fieldType?: string | null;
  config?: any | null;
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
  typeDefinition?: any;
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

const MAX_DEPTH = 50;

const toDate = (value: Date | string | null | undefined) => {
  if (!value) return null;
  const parsed = value instanceof Date ? value : new Date(value);
  return Number.isNaN(parsed.getTime()) ? null : parsed;
};

const isEmptyValue = (value: any) =>
  value === null ||
  value === undefined ||
  value === "" ||
  (Array.isArray(value) && value.length === 0);

const looksLikeDateString = (value: string) => /^\d{4}-\d{2}-\d{2}/.test(value);

export const formatDate = (value: Date) =>
  value.toLocaleString("es-CL", { dateStyle: "medium", timeStyle: "short", timeZone: "America/Santiago" });

const formatValue = (value: any, _field?: any) => {
  if (value === null || value === undefined) return "";
  if (typeof value === "boolean") return value ? "Sí" : "No";
  if (typeof value === "number") return String(value);
  if (typeof value === "string") {
    if (looksLikeDateString(value)) {
      const parsed = new Date(value);
      if (!Number.isNaN(parsed.getTime())) {
        const hasTime = value.includes("T") || value.includes(":");
        return hasTime ? formatDate(parsed) : parsed.toLocaleDateString("es-CL", { timeZone: "UTC" });
      }
    }
    return value;
  }
  if (Array.isArray(value)) {
    if (value.every((item) => typeof item !== "object")) {
      return value.join(", ");
    }
    const preview = value.slice(0, 4).map((item) => {
      if (typeof item !== "object" || item === null) return String(item);
      const keys = Object.keys(item);
      const firstKey = keys[0];
      return firstKey ? `${firstKey}: ${String(item[firstKey])}` : JSON.stringify(item);
    });
    return `${preview.join(" | ")}${value.length > 4 ? " …" : ""}`;
  }
  if (typeof value === "object") {
    const json = JSON.stringify(value);
    return json.length > 180 ? `${json.slice(0, 177)}…` : json;
  }
  return String(value);
};

const extractFieldsFromSchema = (schema: any): any[] => {
  if (!schema) return [];
  if (Array.isArray(schema)) return schema;
  if (Array.isArray(schema.fields)) return schema.fields;
  if (Array.isArray(schema.definition)) return schema.definition;
  if (schema.definition && Array.isArray(schema.definition.fields)) {
    return schema.definition.fields;
  }
  // service_type.definition con sections: { definition: { sections: [ { fields: [...] } ] } }
  if (schema.definition && Array.isArray(schema.definition.sections)) {
    const fromSections = (schema.definition.sections as any[]).flatMap((sec: any) =>
      Array.isArray(sec?.fields) ? sec.fields : []
    );
    if (fromSections.length > 0) return fromSections;
  }
  if (Array.isArray(schema.sections)) {
    const fromSections = (schema.sections as any[]).flatMap((sec: any) =>
      Array.isArray(sec?.fields) ? sec.fields : []
    );
    if (fromSections.length > 0) return fromSections;
  }
  return [];
};

const normalizeField = (field: any) => ({
  key: field.key,
  label: field.label || field.name || field.title || field.key,
  fieldType: field.fieldType || field.field_type || field.type,
  orderIdx: typeof field.orderIdx === "number" ? field.orderIdx : (field.order_idx ?? 0),
  config: field.config || null,
  options: field.options || field.choices || field.config?.options || null,
  id: field.id,
});

const buildOptionsMap = (options: any) => {
  if (!options) return new Map<string, string>();
  const list = Array.isArray(options) ? options : [];
  return new Map(
    list
      .filter((opt) => opt && (opt.key !== undefined || opt.value !== undefined))
      .map((opt) => [String(opt.key ?? opt.value), String(opt.label ?? opt.name ?? opt.value)])
  );
};

const extractPrintableFields = (
  schema: any,
  values: Record<string, any> | null,
  fallbackLabel: string,
  fieldOptionsById: Map<number, FieldOptionRow[]>
) => {
  const result: PrintableField[] = [];
  const fields = extractFieldsFromSchema(schema).map(normalizeField);

  if (!values) {
    return { fields: result, fallbackNote: null };
  }

  if (fields.length === 0) {
    const humanizeKey = (key: string) =>
      key
        .replace(/_\d+$/, "")
        .replace(/_/g, " ")
        .replace(/\b\w/g, (char) => char.toUpperCase());
    const entries = Object.entries(values).filter(([, v]) => !isEmptyValue(v));
    const limited = entries.slice(0, 12);
    limited.forEach(([key, value], index) => {
      result.push({
        label: humanizeKey(key),
        valueText: formatValue(value),
        orderIdx: index,
        fieldType: "text",
        config: null,
      });
    });
    return {
      fields: result,
      // Keep the report readable for recruiters even without a schema catalog.
      fallbackNote: null,
    };
  }

  const sorted = fields.sort((a, b) => (a.orderIdx ?? 0) - (b.orderIdx ?? 0));

  sorted.forEach((field, index) => {
    if (!field.key) return;
    const rawValue = values[field.key];
    if (isEmptyValue(rawValue)) return;

    const optionsFromSchema = buildOptionsMap(field.options);
    const optionsFromDb = field.id
      ? buildOptionsMap(fieldOptionsById.get(field.id) || [])
      : new Map();
    const options = optionsFromSchema.size > 0 ? optionsFromSchema : optionsFromDb;

    let formatted = rawValue;
    if (options.size > 0) {
      if (Array.isArray(rawValue)) {
        formatted = rawValue.map((item) => options.get(String(item)) ?? item);
      } else {
        formatted = options.get(String(rawValue)) ?? rawValue;
      }
    }

    const valueText = formatValue(formatted, field);
    if (!valueText) return;

    const unit = field.config?.unit ? ` ${field.config.unit}` : "";
    result.push({
      label: field.label || field.key,
      valueText: `${valueText}${unit}`,
      orderIdx: typeof field.orderIdx === "number" ? field.orderIdx : index,
      fieldType: field.fieldType || null,
      config: field.config || null,
    });
  });

  return { fields: result, fallbackNote: null };
};

const buildServiceOrder = (services: ReportServiceNode[], rootId: number) => {
  const byId = new Map<number, ReportServiceNode>();
  const children = new Map<number, ReportServiceNode[]>();
  services.forEach((service) => {
    byId.set(service.id, service);
    if (service.parentId !== null) {
      if (!children.has(service.parentId)) children.set(service.parentId, []);
      children.get(service.parentId)?.push(service);
    }
  });
  children.forEach((list) => {
    list.sort((a, b) => {
      const aTime = a.createdAt ? a.createdAt.getTime() : 0;
      const bTime = b.createdAt ? b.createdAt.getTime() : 0;
      if (aTime !== bTime) return aTime - bTime;
      return a.id - b.id;
    });
  });

  const ordered: ReportServiceNode[] = [];
  const visit = (id: number) => {
    const node = byId.get(id);
    if (!node) return;
    ordered.push(node);
    (children.get(id) || []).forEach((child) => {
      visit(child.id);
    });
  };
  visit(rootId);
  return ordered;
};

const sqlIntList = (values: number[]) =>
  sql.join(
    values.map((v) => sql`${v}`),
    sql`, `
  );

export const getServiceReportData = async (
  serviceId: number,
  filters: ReportFilters
): Promise<ReportData> => {
  const rootResult = await db.execute(sql`
    WITH RECURSIVE ancestors AS (
      SELECT id, parent_id, title, key, type_id, patient_id, created_at, 1 as depth
      FROM service
      WHERE id = ${serviceId}
      UNION ALL
      SELECT s.id, s.parent_id, s.title, s.key, s.type_id, s.patient_id, s.created_at, a.depth + 1
      FROM service s
      JOIN ancestors a ON s.id = a.parent_id
      WHERE a.depth < ${MAX_DEPTH}
    )
    SELECT * FROM ancestors
    ORDER BY depth DESC
    LIMIT 1;
  `);

  const rootRow = (rootResult.rows as ServiceRow[])[0];
  if (!rootRow) {
    throw new Error("Servicio no encontrado");
  }

  const root: ReportServiceNode = {
    id: Number(rootRow.id),
    parentId: rootRow.parent_id ? Number(rootRow.parent_id) : null,
    title: rootRow.title,
    key: rootRow.key,
    typeId: rootRow.type_id ? Number(rootRow.type_id) : null,
    patientId: rootRow.patient_id ? Number(rootRow.patient_id) : null,
    createdAt: toDate(rootRow.created_at),
    depth: 0,
  };

  const treeResult = await db.execute(sql`
    WITH RECURSIVE tree AS (
      SELECT id, parent_id, title, key, type_id, patient_id, created_at, 0 as depth
      FROM service
      WHERE id = ${root.id}
      UNION ALL
      SELECT s.id, s.parent_id, s.title, s.key, s.type_id, s.patient_id, s.created_at, t.depth + 1
      FROM service s
      JOIN tree t ON s.parent_id = t.id
      WHERE t.depth < ${MAX_DEPTH}
    )
    SELECT t.*, st.definition as type_definition
    FROM tree t
    LEFT JOIN service_type st ON st.id = t.type_id
    ORDER BY t.depth ASC, t.created_at ASC, t.id ASC;
  `);

  const services = (treeResult.rows as ServiceRow[]).map((row) => ({
    id: Number(row.id),
    parentId: row.parent_id ? Number(row.parent_id) : null,
    title: row.title,
    key: row.key,
    typeId: row.type_id ? Number(row.type_id) : null,
    patientId: row.patient_id ? Number(row.patient_id) : null,
    createdAt: toDate(row.created_at),
    depth: Number(row.depth || 0),
    typeDefinition: row.type_definition ?? null,
  }));

  const serviceIds = services.map((service) => service.id);
  const typeIds = Array.from(
    new Set(services.map((service) => service.typeId).filter(Boolean))
  ) as number[];

  const entriesResult = await db.execute(sql`
    SELECT
      e.id,
      e.service_id,
      e.values,
      e.schema_snapshot,
      e.created_at,
      e.created_by,
      u.name as creator_name,
      u.email as creator_email
    FROM service_entry e
    LEFT JOIN "user" u ON u.id = e.created_by
    WHERE e.service_id IN (${sqlIntList(serviceIds)})
    ${
      filters.patientId
        ? sql`AND EXISTS (
      SELECT 1 FROM service s WHERE s.id = e.service_id AND s.patient_id = ${filters.patientId}
    )`
        : sql``
    }
    ${filters.from ? sql`AND e.created_at >= ${filters.from}` : sql``}
    ${filters.to ? sql`AND e.created_at <= ${filters.to}` : sql``}
    ${filters.fromDay ? sql`AND e.created_at >= (${filters.fromDay}::date::timestamp AT TIME ZONE 'America/Santiago')` : sql``}
    ${filters.toDay ? sql`AND e.created_at < ((${filters.toDay}::date + 1)::timestamp AT TIME ZONE 'America/Santiago')` : sql``}
    ORDER BY e.created_at ASC, e.id ASC;
  `);

  const entries = (entriesResult.rows as EntryRow[]).map((entry) => ({
    id: Number(entry.id),
    serviceId: Number(entry.service_id),
    values: entry.values ?? null,
    schemaSnapshot: entry.schema_snapshot ?? null,
    createdAt: toDate(entry.created_at),
    createdBy: entry.created_by ?? null,
    creatorName: entry.creator_name ?? null,
    creatorEmail: entry.creator_email ?? null,
  }));

  const filteredEntries = entries.filter((entry) => {
    if (filters.from && entry.createdAt && entry.createdAt < filters.from) return false;
    if (filters.to && entry.createdAt && entry.createdAt > filters.to) return false;
    return true;
  });

  const fieldsResult = typeIds.length
    ? await db.execute(sql`
        SELECT id, key, name, field_type, service_type_id, is_required, order_idx, config
        FROM service_field
        WHERE service_type_id IN (${sqlIntList(typeIds)})
        ORDER BY service_type_id ASC, order_idx ASC, id ASC;
      `)
    : { rows: [] as FieldRow[] };

  const fieldRows = fieldsResult.rows as FieldRow[];
  const fieldIds = fieldRows.map((field) => field.id);

  const optionsResult = fieldIds.length
    ? await db.execute(sql`
        SELECT field_id, key, label, order_idx, is_active
        FROM service_field_option
        WHERE field_id IN (${sqlIntList(fieldIds)})
        ORDER BY field_id ASC, order_idx ASC, id ASC;
      `)
    : { rows: [] as FieldOptionRow[] };

  const optionsByFieldId = new Map<number, FieldOptionRow[]>();
  (optionsResult.rows as FieldOptionRow[]).forEach((option) => {
    const fieldId = Number(option.field_id);
    if (!Number.isFinite(fieldId)) return;
    if (!optionsByFieldId.has(fieldId)) optionsByFieldId.set(fieldId, []);
    optionsByFieldId.get(fieldId)?.push(option);
  });

  // pg may return int columns as strings; Map keys must match Number(service.typeId).
  const fieldsByTypeId = new Map<number, any[]>();
  fieldRows.forEach((field) => {
    const typeId = field.service_type_id != null ? Number(field.service_type_id) : NaN;
    if (!Number.isFinite(typeId)) return;
    if (!fieldsByTypeId.has(typeId)) fieldsByTypeId.set(typeId, []);
    fieldsByTypeId.get(typeId)?.push({
      id: Number(field.id),
      key: field.key,
      name: field.name,
      label: field.name,
      fieldType: field.field_type,
      orderIdx: Number(field.order_idx ?? 0),
      config: field.config,
    });
  });

  const orderedServices = buildServiceOrder(services, root.id);

  const entriesByServiceId = new Map<number, MappedEntry[]>();
  filteredEntries.forEach((entry) => {
    if (!entriesByServiceId.has(entry.serviceId)) entriesByServiceId.set(entry.serviceId, []);
    entriesByServiceId.get(entry.serviceId)?.push(entry as any);
  });

  const sections: ReportSection[] = orderedServices.map((service) => {
    const serviceEntries = entriesByServiceId.get(service.id) || [];
    const entriesData = serviceEntries.length
      ? serviceEntries.map((entry) => {
          const catalog = service.typeId != null ? fieldsByTypeId.get(service.typeId) ?? null : null;
          const schemaCandidates = [entry.schemaSnapshot, service.typeDefinition, catalog];
          const effectiveSchema =
            schemaCandidates.find((candidate) => extractFieldsFromSchema(candidate).length > 0) ??
            catalog ??
            entry.schemaSnapshot ??
            service.typeDefinition ??
            null;
          const { fields, fallbackNote } = extractPrintableFields(
            effectiveSchema,
            entry.values || null,
            `Servicio ${service.key}`,
            optionsByFieldId
          );
          return {
            id: entry.id,
            createdAt: entry.createdAt,
            createdBy: entry.createdBy,
            creatorName: entry.creatorName ?? null,
            creatorEmail: entry.creatorEmail ?? null,
            fields,
            fallbackNote,
          } as PrintableEntry;
        })
      : [
          {
            id: null,
            createdAt: null,
            createdBy: null,
            creatorName: null,
            creatorEmail: null,
            fields: [],
            isEmpty: true,
          } as PrintableEntry,
        ];

    return { service, entries: entriesData };
  });

  const patientResult =
    root.patientId && (!filters.patientId || filters.patientId === root.patientId)
      ? await db.execute(sql`
          SELECT id, first_name, last_name, rut, identifier, medical_record_number
          FROM patient
          WHERE id = ${root.patientId}
          LIMIT 1;
        `)
      : { rows: [] as any[] };

  const patientRow = (patientResult.rows as any[])[0];

  return {
    root,
    patient: patientRow
      ? {
          id: Number(patientRow.id),
          firstName: patientRow.first_name ?? null,
          lastName: patientRow.last_name ?? null,
          rut: patientRow.rut ?? null,
          identifier: patientRow.identifier ?? null,
          medicalRecordNumber: patientRow.medical_record_number ?? null,
        }
      : null,
    sections,
    generatedAt: new Date(),
  };
};

export const renderServiceReportPdf = async (data: ReportData): Promise<Buffer> => {
  const pdfDoc = await PDFDocument.create();
  const fonts = {
    regular: await pdfDoc.embedFont(StandardFonts.Helvetica),
    bold: await pdfDoc.embedFont(StandardFonts.HelveticaBold),
    italic: await pdfDoc.embedFont(StandardFonts.HelveticaOblique),
  };

  const hex = (value: string) => {
    const raw = value.replace("#", "");
    return rgb(
      parseInt(raw.slice(0, 2), 16) / 255,
      parseInt(raw.slice(2, 4), 16) / 255,
      parseInt(raw.slice(4, 6), 16) / 255
    );
  };

  const isDemoReport =
    /^demo[-_]/i.test(data.root.key || "") ||
    (data.sections || []).some((section) => /^demo[-_]/i.test(section.service.key || ""));

  const DESIGN = {
    page: { width: 595.28, height: 841.89 },
    margin: 40,
    footerBand: 18,
    contentLeading: 14,
    indentPerLevel: 12,
    maxIndent: 36,
    serviceBandPad: 8,
    serviceTopGap: 16,
    rowPadY: 5,
    labelRatio: 0.32,
    valueRatio: 0.68,
    type: {
      brand: 11,
      docTitle: 20,
      serviceTitle: 13,
      recordTitle: 11,
      label: 10,
      value: 11,
      meta: 9,
      footer: 9,
    },
    colors: {
      primary: hex("#244B80"),
      text: hex("#1E293B"),
      secondary: hex("#475569"),
      headerFill: hex("#EAF0F8"),
      rule: hex("#CBD5E1"),
    },
  } as const;

  const pageSize = DESIGN.page;
  const margin = DESIGN.margin;
  const contentWidth = pageSize.width - margin * 2;
  const contentBottom = margin + DESIGN.footerBand;

  type FontRole = keyof typeof fonts;
  type TextStyle = {
    size: number;
    role: FontRole;
    color: ReturnType<typeof rgb>;
    align?: "left" | "center";
  };

  const fontMetrics = (style: TextStyle) => {
    const font = fonts[style.role];
    const ascent = font.heightAtSize(style.size, { descender: false });
    const lineHeight = font.heightAtSize(style.size, { descender: true });
    return { font, ascent, lineHeight, step: DESIGN.contentLeading as number };
  };

  const wrapText = (text: string, style: TextStyle, maxWidth: number) => {
    const { font } = fontMetrics(style);
    const raw = (text || "").replace(/\s+/g, " ").trim();
    if (!raw) return [] as string[];
    if (maxWidth <= 0) return [raw];
    const splitLongToken = (token: string) => {
      const parts: string[] = [];
      let chunk = "";
      for (const char of token) {
        const next = chunk + char;
        if (font.widthOfTextAtSize(next, style.size) <= maxWidth || chunk.length === 0) chunk = next;
        else {
          parts.push(chunk);
          chunk = char;
        }
      }
      if (chunk) parts.push(chunk);
      return parts;
    };
    const tokens = raw.split(" ").flatMap((token) =>
      font.widthOfTextAtSize(token, style.size) <= maxWidth ? [token] : splitLongToken(token)
    );
    const lines: string[] = [];
    let current = "";
    for (const token of tokens) {
      const next = current ? `${current} ${token}` : token;
      if (font.widthOfTextAtSize(next, style.size) <= maxWidth) current = next;
      else {
        if (current) lines.push(current);
        current = token;
      }
    }
    if (current) lines.push(current);
    return lines;
  };

  const measureTextBlock = (text: string, style: TextStyle, maxWidth: number) => {
    const lines = wrapText(text, style, maxWidth);
    const { ascent, lineHeight, step } = fontMetrics(style);
    const height =
      lines.length === 0
        ? 0
        : ascent + Math.max(0, lines.length - 1) * step + (lineHeight - ascent);
    return { lines, height, step, ascent, lineHeight };
  };

  let page = pdfDoc.addPage([pageSize.width, pageSize.height]);
  let cursorY = pageSize.height - margin;
  let activeServiceLabel = data.root.title || "Servicio";
  let activeServiceNumber = "01";
  let serviceStartedOnPage = false;

  const remainingSpace = () => cursorY - contentBottom;
  const pageCapacity = () => pageSize.height - margin - contentBottom;

  const drawTextBlock = (
    text: string,
    style: TextStyle,
    x: number,
    maxWidth: number,
    top: number
  ) => {
    const measured = measureTextBlock(text, style, maxWidth);
    const { font } = fontMetrics(style);
    measured.lines.forEach((line, index) => {
      const lineWidth = font.widthOfTextAtSize(line, style.size);
      const drawX = style.align === "center" ? x + (maxWidth - lineWidth) / 2 : x;
      page.drawText(line, {
        x: drawX,
        y: top - measured.ascent - index * measured.step,
        size: style.size,
        font,
        color: style.color,
      });
    });
    return measured;
  };

  const startPage = (mode: "blank" | "continue" = "blank") => {
    page = pdfDoc.addPage([pageSize.width, pageSize.height]);
    cursorY = pageSize.height - margin;
    if (mode === "continue" && serviceStartedOnPage) {
      const style: TextStyle = {
        size: DESIGN.type.meta,
        role: "italic",
        color: DESIGN.colors.secondary,
      };
      const text = `${activeServiceNumber} — ${activeServiceLabel} · continuación`;
      const measured = measureTextBlock(text, style, contentWidth);
      drawTextBlock(text, style, margin, contentWidth, cursorY);
      cursorY -= measured.height + 6;
      page.drawRectangle({
        x: margin,
        y: cursorY,
        width: contentWidth,
        height: 0.6,
        color: DESIGN.colors.rule,
      });
      cursorY -= 10;
    } else {
      serviceStartedOnPage = false;
    }
  };

  const ensureSpace = (needed: number, mode: "blank" | "continue" = "blank") => {
    if (needed <= remainingSpace()) return;
    startPage(mode);
  };

  const styles = {
    brand: {
      size: DESIGN.type.brand,
      role: "bold" as const,
      color: DESIGN.colors.primary,
      align: "left" as const,
    },
    docTitle: {
      size: DESIGN.type.docTitle,
      role: "bold" as const,
      color: DESIGN.colors.text,
      align: "left" as const,
    },
    meta: {
      size: DESIGN.type.meta,
      role: "regular" as const,
      color: DESIGN.colors.secondary,
      align: "left" as const,
    },
    infoLabel: {
      size: DESIGN.type.meta,
      role: "bold" as const,
      color: DESIGN.colors.secondary,
      align: "left" as const,
    },
    infoValue: {
      size: DESIGN.type.meta,
      role: "regular" as const,
      color: DESIGN.colors.text,
      align: "left" as const,
    },
    serviceTitle: {
      size: DESIGN.type.serviceTitle,
      role: "bold" as const,
      color: DESIGN.colors.primary,
      align: "left" as const,
    },
    recordTitle: {
      size: DESIGN.type.recordTitle,
      role: "bold" as const,
      color: DESIGN.colors.text,
      align: "left" as const,
    },
    recordMeta: {
      size: DESIGN.type.meta,
      role: "regular" as const,
      color: DESIGN.colors.secondary,
      align: "left" as const,
    },
    label: {
      size: DESIGN.type.label,
      role: "bold" as const,
      color: DESIGN.colors.secondary,
      align: "left" as const,
    },
    value: {
      size: DESIGN.type.value,
      role: "regular" as const,
      color: DESIGN.colors.text,
      align: "left" as const,
    },
    empty: {
      size: DESIGN.type.meta,
      role: "italic" as const,
      color: DESIGN.colors.secondary,
      align: "left" as const,
    },
  };

  const assignHierarchyNumbers = (sections: ReportSection[]) => {
    const counters = [0, 0, 0, 0, 0];
    return sections.map((section) => {
      const depth = Math.max(0, Math.min(section.service.depth || 0, counters.length - 1));
      counters[depth] += 1;
      for (let i = depth + 1; i < counters.length; i += 1) counters[i] = 0;
      const parts = counters
        .slice(0, depth + 1)
        .map((n, index) => (index === 0 ? String(n).padStart(2, "0") : String(n)));
      return parts.join(".");
    });
  };

  const hierarchyNumbers = assignHierarchyNumbers(data.sections);

  // Document header + identification block (two columns when possible)
  {
    drawTextBlock("Hilo Asistencial", styles.brand, margin, contentWidth, cursorY);
    cursorY -= measureTextBlock("Hilo Asistencial", styles.brand, contentWidth).height + 8;
    const title = data.root.title || "Informe clínico consolidado";
    drawTextBlock(title, styles.docTitle, margin, contentWidth, cursorY);
    cursorY -= measureTextBlock(title, styles.docTitle, contentWidth).height + 10;

    const patientName = data.patient
      ? `${data.patient.firstName || ""} ${data.patient.lastName || ""}`.trim() || "Paciente"
      : "—";
    const patientId = data.patient
      ? data.patient.rut || data.patient.identifier || data.patient.medicalRecordNumber || "—"
      : "—";

    const infoItems: { label: string; value: string }[] = [
      { label: "Identificación", value: data.root.key || "—" },
      { label: "Emitido", value: formatDate(data.generatedAt) },
      { label: "Paciente", value: `${patientName} · ID ${patientId}` },
    ];
    if (isDemoReport) {
      infoItems.push({ label: "Nota", value: "Datos ficticios · entorno de demostración" });
    }

    const padX = 10;
    const padY = 8;
    const gapX = 16;
    const gapY = 6;
    const innerWidth = contentWidth - padX * 2;
    const useTwoColumns = infoItems.length >= 2;
    const colWidth = useTwoColumns ? (innerWidth - gapX) / 2 : innerWidth;

    type InfoCell = { label: string; value: string; height: number };
    const cells: InfoCell[] = infoItems.map((item) => {
      const labelM = measureTextBlock(item.label, styles.infoLabel, colWidth);
      const valueM = measureTextBlock(item.value, styles.infoValue, colWidth);
      return {
        label: item.label,
        value: item.value,
        height: labelM.height + 2 + valueM.height,
      };
    });

    const rows: InfoCell[][] = [];
    if (useTwoColumns) {
      for (let i = 0; i < cells.length; i += 2) {
        rows.push(cells.slice(i, i + 2));
      }
    } else {
      cells.forEach((cell) => rows.push([cell]));
    }

    const rowHeights = rows.map((row) => Math.max(...row.map((cell) => cell.height)));
    const blockHeight =
      padY * 2 +
      rowHeights.reduce((sum, h) => sum + h, 0) +
      gapY * Math.max(0, rows.length - 1);

    ensureSpace(blockHeight + 12, "blank");
    const blockTop = cursorY;
    page.drawRectangle({
      x: margin,
      y: blockTop - blockHeight,
      width: contentWidth,
      height: blockHeight,
      color: DESIGN.colors.headerFill,
    });

    let rowY = blockTop - padY;
    rows.forEach((row, rowIndex) => {
      row.forEach((cell, colIndex) => {
        const x = margin + padX + colIndex * (colWidth + gapX);
        drawTextBlock(cell.label, styles.infoLabel, x, colWidth, rowY);
        const labelH = measureTextBlock(cell.label, styles.infoLabel, colWidth).height;
        drawTextBlock(cell.value, styles.infoValue, x, colWidth, rowY - labelH - 2);
      });
      rowY -= rowHeights[rowIndex] + (rowIndex < rows.length - 1 ? gapY : 0);
    });
    cursorY = blockTop - blockHeight - 8;
  }

  const EXCEPTIONAL_LONG_TYPES = new Set([
    "richtext",
    "rich_text",
    "markdown",
    "long_text",
    "longtext",
  ]);

  const normalizeType = (fieldType?: string | null) =>
    String(fieldType || "")
      .trim()
      .toLowerCase()
      .replace(/[\s-]+/g, "_");

  /**
   * Full-width only for exceptionally large text widgets (schema/config).
   * All other fields use the unified 32%/68% label–value table row.
   */
  const isExceptionalLongField = (field: PrintableField) => {
    const type = normalizeType(field.fieldType);
    if (EXCEPTIONAL_LONG_TYPES.has(type) || type.includes("rich")) return true;
    if (Number(field.config?.rows) >= 4) return true;
    return false;
  };

  type FieldBlock =
    | {
        kind: "row";
        label: string;
        value: string;
        height: number;
        atomic: true;
      }
    | {
        kind: "full";
        label: string;
        value: string;
        height: number;
        atomic: true;
      }
    | { kind: "note"; text: string; height: number; atomic: true };

  const measureRow = (label: string, value: string, width: number): FieldBlock => {
    const labelW = width * DESIGN.labelRatio;
    const valueW = width * DESIGN.valueRatio - 8;
    const labelM = measureTextBlock(label, styles.label, labelW);
    const valueM = measureTextBlock(value, styles.value, valueW);
    const inner = Math.max(labelM.height, valueM.height);
    return {
      kind: "row",
      label,
      value,
      height: DESIGN.rowPadY * 2 + inner,
      atomic: true,
    };
  };

  const measureFull = (label: string, value: string, width: number): FieldBlock => {
    const labelM = measureTextBlock(label, styles.label, width);
    const valueM = measureTextBlock(value, styles.value, width);
    return {
      kind: "full",
      label,
      value,
      height: DESIGN.rowPadY * 2 + labelM.height + 3 + valueM.height,
      atomic: true,
    };
  };

  const buildFieldBlocks = (entry: PrintableEntry, width: number): FieldBlock[] => {
    const blocks: FieldBlock[] = [];
    if (entry.fallbackNote) {
      blocks.push({
        kind: "note",
        text: entry.fallbackNote,
        height: measureTextBlock(entry.fallbackNote, styles.empty, width).height + DESIGN.rowPadY,
        atomic: true,
      });
    }
    if (entry.isEmpty || entry.fields.length === 0) {
      if (entry.isEmpty) {
        const text = "Sin registros para este servicio.";
        blocks.push({
          kind: "note",
          text,
          height: measureTextBlock(text, styles.empty, width).height + DESIGN.rowPadY,
          atomic: true,
        });
      }
      return blocks;
    }

    entry.fields.forEach((field) => {
      if (isExceptionalLongField(field)) {
        blocks.push(measureFull(field.label, field.valueText, width));
      } else {
        blocks.push(measureRow(field.label, field.valueText, width));
      }
    });
    return blocks;
  };

  const drawFieldBlocks = (blocks: FieldBlock[], x: number, width: number, top: number) => {
    let y = top;
    blocks.forEach((block, index) => {
      const pad = DESIGN.rowPadY;
      if (block.kind === "note") {
        drawTextBlock(block.text, styles.empty, x, width, y - pad);
      } else if (block.kind === "row") {
        const labelW = width * DESIGN.labelRatio;
        const valueW = width * DESIGN.valueRatio - 8;
        drawTextBlock(block.label, styles.label, x, labelW, y - pad);
        drawTextBlock(block.value, styles.value, x + labelW + 8, valueW, y - pad);
      } else {
        const labelM = drawTextBlock(block.label, styles.label, x, width, y - pad);
        drawTextBlock(block.value, styles.value, x, width, y - pad - labelM.height - 3);
      }
      y -= block.height;
      if (index < blocks.length - 1) {
        page.drawRectangle({
          x,
          y: y + 0.3,
          width,
          height: 0.6,
          color: DESIGN.colors.rule,
        });
      }
    });
    return y;
  };

  type MeasuredRecord = {
    title: string;
    detail: string;
    continuationTitle: string;
    titleM: ReturnType<typeof measureTextBlock>;
    detailM: ReturnType<typeof measureTextBlock>;
    headerHeight: number;
    blocks: FieldBlock[];
    width: number;
    height: number;
  };

  const measureRecord = (
    entry: PrintableEntry,
    width: number,
    recordIndex: number
  ): MeasuredRecord => {
    const recordNo = String(recordIndex + 1).padStart(2, "0");
    const title = entry.isEmpty ? "Sin registros" : `Registro ${recordNo}`;
    const detail = entry.isEmpty
      ? ""
      : [
          entry.createdAt ? formatDate(entry.createdAt) : "sin fecha",
          entry.creatorName || null,
        ]
          .filter(Boolean)
          .join(" · ");
    const continuationTitle = entry.isEmpty
      ? "Sin registros · continuación"
      : `Registro ${recordNo} · continuación`;
    const titleM = measureTextBlock(title, styles.recordTitle, width);
    const detailM = detail
      ? measureTextBlock(detail, styles.recordMeta, width)
      : { height: 0, lines: [] as string[], step: 0, ascent: 0, lineHeight: 0 };
    const headerHeight = titleM.height + (detail ? 3 + detailM.height : 0) + 8;
    const blocks = buildFieldBlocks(entry, width);
    const fieldsHeight = blocks.reduce((sum, block) => sum + block.height, 0);
    return {
      title,
      detail,
      continuationTitle,
      titleM,
      detailM,
      headerHeight,
      blocks,
      width,
      height: headerHeight + fieldsHeight + 8,
    };
  };

  const drawRecordHeader = (
    record: MeasuredRecord,
    x: number,
    continued: boolean
  ) => {
    const heading = continued ? record.continuationTitle : record.title;
    const headingM = measureTextBlock(heading, styles.recordTitle, record.width);
    drawTextBlock(heading, styles.recordTitle, x, record.width, cursorY);
    cursorY -= headingM.height;
    if (record.detail) {
      cursorY -= 3;
      drawTextBlock(record.detail, styles.recordMeta, x, record.width, cursorY);
      cursorY -= record.detailM.height;
    }
    cursorY -= 8;
  };

  const drawRecordChunk = (
    record: MeasuredRecord,
    x: number,
    blocks: FieldBlock[],
    options: { continued: boolean; gapAfter: number }
  ) => {
    const headerH = options.continued
      ? measureTextBlock(record.continuationTitle, styles.recordTitle, record.width).height +
        (record.detail ? 3 + record.detailM.height : 0) +
        8
      : record.headerHeight;
    const bodyH = blocks.reduce((sum, block) => sum + block.height, 0);
    const need = headerH + bodyH + options.gapAfter;
    ensureSpace(need, serviceStartedOnPage ? "continue" : "blank");
    drawRecordHeader(record, x, options.continued);
    cursorY = drawFieldBlocks(blocks, x, record.width, cursorY);
    cursorY -= options.gapAfter;
  };

  const drawEntry = (
    entry: PrintableEntry,
    x: number,
    width: number,
    recordIndex: number,
    isLast: boolean
  ) => {
    const record = measureRecord(entry, width, recordIndex);
    const gapAfter = isLast ? 10 : 19;

    if (record.height <= remainingSpace()) {
      drawRecordChunk(record, x, record.blocks, { continued: false, gapAfter });
      return;
    }

    // Fits on an empty page but not in remaining space → move whole record.
    if (record.height <= pageCapacity()) {
      startPage(serviceStartedOnPage ? "continue" : "blank");
      drawRecordChunk(record, x, record.blocks, { continued: false, gapAfter });
      return;
    }

    // Only split when taller than a full useful page. Keep atomic blocks intact.
    let index = 0;
    let first = true;
    while (index < record.blocks.length || first) {
      const headerH = first
        ? record.headerHeight
        : measureTextBlock(record.continuationTitle, styles.recordTitle, record.width).height +
          (record.detail ? 3 + record.detailM.height : 0) +
          8;
      if (headerH + (record.blocks[index]?.height || 0) > remainingSpace()) {
        startPage(serviceStartedOnPage ? "continue" : "blank");
      }

      const slice: FieldBlock[] = [];
      let used = headerH;
      while (index < record.blocks.length) {
        const next = record.blocks[index];
        if (slice.length && used + next.height > remainingSpace()) break;
        if (!slice.length && used + next.height > remainingSpace()) {
          startPage(serviceStartedOnPage ? "continue" : "blank");
          used = headerH;
        }
        slice.push(next);
        used += next.height;
        index += 1;
      }

      if (first && slice.length === 0 && record.blocks.length === 0) {
        drawRecordChunk(record, x, [], { continued: false, gapAfter });
        break;
      }
      if (slice.length === 0 && index < record.blocks.length) {
        startPage(serviceStartedOnPage ? "continue" : "blank");
        slice.push(record.blocks[index]);
        index += 1;
      }

      const last = index >= record.blocks.length;
      drawRecordChunk(record, x, slice, {
        continued: !first,
        gapAfter: last ? gapAfter : 10,
      });
      first = false;
    }
  };

  const drawServiceBand = (number: string, title: string, x: number, width: number) => {
    const label = `${number} — ${title}`;
    const pad = DESIGN.serviceBandPad;
    const textWidth = width - pad * 2;
    const textM = measureTextBlock(label, styles.serviceTitle, textWidth);
    const bandHeight = pad * 2 + textM.height;
    ensureSpace(DESIGN.serviceTopGap + bandHeight + 8, "blank");
    cursorY -= DESIGN.serviceTopGap;
    page.drawRectangle({
      x,
      y: cursorY - bandHeight,
      width,
      height: bandHeight,
      color: DESIGN.colors.headerFill,
    });
    drawTextBlock(label, styles.serviceTitle, x + pad, textWidth, cursorY - pad);
    cursorY -= bandHeight + 8;
  };

  data.sections.forEach((section, sectionIndex) => {
    const depth = Math.max(0, section.service.depth || 0);
    const indent = Math.min(depth * DESIGN.indentPerLevel, DESIGN.maxIndent);
    const width = contentWidth - indent;
    const x = margin + indent;
    const number = hierarchyNumbers[sectionIndex] || "01";
    const title = section.service.title || "Servicio";

    activeServiceLabel = title;
    activeServiceNumber = number;

    const firstRecord = section.entries[0]
      ? measureRecord(section.entries[0], width, 0)
      : null;
    const bandProbe = measureTextBlock(
      `${number} — ${title}`,
      styles.serviceTitle,
      width - DESIGN.serviceBandPad * 2
    );
    const bandHeight = DESIGN.serviceBandPad * 2 + bandProbe.height;
    // Keep service band with its first record when that record fits on a full page.
    const firstRecordKeep =
      firstRecord == null
        ? 0
        : firstRecord.height <= pageCapacity()
          ? firstRecord.height
          : firstRecord.headerHeight + (firstRecord.blocks[0]?.height || 0);
    const minNeed = DESIGN.serviceTopGap + bandHeight + 8 + firstRecordKeep;

    // New service must not show continuation of a previous one.
    if (minNeed > remainingSpace()) {
      startPage("blank");
    }

    drawServiceBand(number, title, x, width);
    serviceStartedOnPage = true;

    section.entries.forEach((entry, entryIndex) => {
      drawEntry(entry, x, width, entryIndex, entryIndex === section.entries.length - 1);
    });
  });

  const pages = pdfDoc.getPages();
  pages.forEach((p, index) => {
    const footerParts = [
      "Hilo Asistencial",
      isDemoReport ? "Datos ficticios" : null,
      `Página ${index + 1} de ${pages.length}`,
    ].filter(Boolean);
    const footer = footerParts.join(" · ");
    const textWidth = fonts.regular.widthOfTextAtSize(footer, DESIGN.type.footer);
    p.drawText(footer, {
      x: margin + (contentWidth - textWidth) / 2,
      y: margin / 2,
      size: DESIGN.type.footer,
      font: fonts.regular,
      color: DESIGN.colors.secondary,
    });
  });

  return Buffer.from(await pdfDoc.save());
};

const escapeHtml = (value: string) =>
  value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");

const renderHtmlReport = (data: ReportData) => {
  const patient = data.patient
    ? `<div class="patient"><strong>Paciente:</strong> ${escapeHtml(
        `${data.patient.firstName || ""} ${data.patient.lastName || ""}`.trim() || "Paciente"
      )} | ID: ${escapeHtml(
        data.patient.rut || data.patient.identifier || data.patient.medicalRecordNumber || "-"
      )}</div>`
    : "";

  const sections = data.sections
    .map((section) => {
      const entries = section.entries
        .map((entry) => {
          const header = entry.isEmpty
            ? "Sin registros"
            : `Registro: ${entry.createdAt ? formatDate(entry.createdAt) : "sin fecha"}${entry.creatorName ? ` | ${entry.creatorName}` : ""}`;
          const fields = entry.isEmpty
            ? `<div class="empty">Sin registros para este servicio.</div>`
            : `<ul>${entry.fields
                .map(
                  (field) =>
                    `<li><strong>${escapeHtml(field.label)}:</strong> ${escapeHtml(field.valueText)}</li>`
                )
                .join("")}</ul>`;
          const note = entry.fallbackNote
            ? `<div class="note">${escapeHtml(entry.fallbackNote)}</div>`
            : "";
          return `
            <div class="entry">
              <div class="entry-header">${escapeHtml(header)}</div>
              ${note}
              ${fields}
            </div>
          `;
        })
        .join("");
      return `
        <section class="service">
          <h2>${escapeHtml(section.service.title || "Servicio")} <span>(${escapeHtml(section.service.key)})</span></h2>
          ${entries}
        </section>
      `;
    })
    .join("");

  return `
    <!doctype html>
    <html>
      <head>
        <meta charset="utf-8" />
        <style>
          body { font-family: Arial, sans-serif; margin: 40px; color: #1f1f1f; }
          h1 { text-align: center; margin-bottom: 4px; color: #294f8f; }
          .meta { text-align: center; color: #666; font-size: 12px; }
          .patient { text-align: center; margin: 8px 0 16px; font-size: 12px; }
          .service { margin-top: 24px; }
          .service h2 { font-size: 16px; margin-bottom: 8px; border-bottom: 1px solid #e1e4ea; padding-bottom: 6px; }
          .entry { border: 1px solid #e1e4ea; padding: 10px 12px; border-radius: 8px; margin-bottom: 10px; background: #fafbfc; }
          .entry-header { font-weight: 700; font-size: 12px; margin-bottom: 6px; }
          ul { margin: 0; padding-left: 18px; }
          li { margin-bottom: 4px; font-size: 12px; }
          .note { font-size: 11px; color: #666; margin-bottom: 6px; }
          .empty { font-size: 12px; color: #666; }
        </style>
      </head>
      <body>
        <h1>${escapeHtml(data.root.title || "Reporte Clínico")}</h1>
        <div class="meta">Servicio raíz: ${escapeHtml(data.root.key)} | Fecha emisión: ${escapeHtml(
          formatDate(data.generatedAt)
        )}</div>
        ${patient}
        ${sections}
      </body>
    </html>
  `;
};

export const renderServiceReportPlaywright = async (data: ReportData): Promise<Buffer> => {
  const { chromium } = await import("playwright");
  // En Docker necesitamos --no-sandbox y --disable-setuid-sandbox
  // Usar Chromium regular en lugar de headless-shell para mejor compatibilidad con Alpine
  const browser = await chromium.launch({
    args: ["--no-sandbox", "--disable-setuid-sandbox", "--headless"],
    headless: true,
  });
  try {
    const page = await browser.newPage();
    const html = renderHtmlReport(data);
    await page.setContent(html, { waitUntil: "load" });
    const pdf = await page.pdf({
      format: "A4",
      printBackground: true,
      margin: {
        top: "40px",
        right: "40px",
        bottom: "40px",
        left: "40px",
      },
    });
    return Buffer.from(pdf);
  } finally {
    await browser.close();
  }
};
