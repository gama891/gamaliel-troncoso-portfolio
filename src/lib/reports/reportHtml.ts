import type { ReportData } from "./renderServiceReportPdfKit";

const esc = (s: any) =>
  String(s ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");

/** Soporta Date | string | number */
const toDate = (d: any): Date | null => {
  if (!d) return null;
  if (d instanceof Date) return Number.isNaN(d.getTime()) ? null : d;
  const dt = new Date(d);
  return Number.isNaN(dt.getTime()) ? null : dt;
};

const formatDate = (d: any) => {
  const dt = toDate(d);
  if (!dt) return "—";
  return dt.toLocaleString("es-CL", {
    dateStyle: "medium",
    timeStyle: "short",
  });
};

const formatRange = (from: Date | null, to: Date | null) => {
  if (!from || !to) return "—";
  return `${formatDate(from)} → ${formatDate(to)}`;
};

const formatDateShort = (d: any) => {
  const dt = toDate(d);
  if (!dt) return "—";
  const dd = String(dt.getDate()).padStart(2, "0");
  const mm = String(dt.getMonth() + 1).padStart(2, "0");
  const yyyy = dt.getFullYear();
  return `${dd}-${mm}-${yyyy}`;
};

const calculateAge = (dateOfBirth: any): string => {
  const dob = toDate(dateOfBirth);
  if (!dob) return "—";
  const today = new Date();
  let age = today.getFullYear() - dob.getFullYear();
  const monthDiff = today.getMonth() - dob.getMonth();
  if (monthDiff < 0 || (monthDiff === 0 && today.getDate() < dob.getDate())) {
    age--;
  }
  return age >= 0 ? `${age} años` : "—";
};

const normalize = (s: string) =>
  String(s ?? "")
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "");

const titleCase = (s: string) =>
  String(s ?? "")
    .toLowerCase()
    .replace(/\b\w/g, (m) => m.toUpperCase());

const cleanLabel = (raw: any) => {
  const s = String(raw ?? "").trim();
  if (!s) return "-";
  const isDemo = s.startsWith("demo_") || s.includes("_");
  const base = isDemo
    ? s
        .replace(/^demo_/, "")
        .split("_")
        .pop() || s
    : s;
  const fixed = base
    .replace(/\bNro\.?\b/gi, "N°")
    .replace(/\bNro De\b/gi, "N°")
    .replace(/\bMedico\b/gi, "Médico")
    .replace(/\bDiagnostico\b/gi, "Diagnóstico")
    .replace(/\bObservacion\b/gi, "Observación")
    .replace(/\bSesion\b/gi, "Sesión");
  return isDemo ? titleCase(fixed.replace(/_/g, " ")) : fixed;
};

const cleanValue = (v: any) =>
  String(v ?? "")
    .replace(/^TODO:\s*/i, "")
    .trim();

const isJsonLike = (v: string) => {
  const s = String(v ?? "").trim();
  if (!s) return false;
  if (!s.startsWith("{") && !s.startsWith("[")) return false;
  try {
    JSON.parse(s);
    return true;
  } catch {
    return false;
  }
};

const isMeaningfulEntry = (e: any) =>
  !(e?.isEmpty === true || ((!e?.fields || e.fields.length === 0) && !e?.fallbackNote));

type FieldItem = {
  label: string;
  value: string;
  orderIdx: number | null;
  nlabel: string;
};

const buildSchemaLabelIndex = (typeDef: any): Map<string, string> => {
  const map = new Map<string, string>();

  const add = (k: any, v: any) => {
    const key = String(k ?? "").trim();
    const val = String(v ?? "").trim();
    if (!key || !val) return;
    if (!map.has(key)) map.set(key, val);
  };

  const scanFields = (fields: any[]) => {
    for (const f of fields || []) {
      add(f?.key, f?.label || f?.name || f?.title);
    }
  };

  // Soporta:
  // - typeDefinition.definition.fields
  // - typeDefinition.fields
  // - typeDefinition.sections[].fields (tu ejemplo)
  const td = typeDef || {};
  scanFields(td?.definition?.fields || []);
  scanFields(td?.fields || []);

  for (const s of td?.sections || []) {
    scanFields(s?.fields || []);
  }

  return map;
};

/** Lista de etiquetas de campos en orden (para columnas) desde typeDefinition.sections[].fields */
const getFieldLabelsFromTypeDef = (typeDef: any): { nlabel: string; label: string }[] => {
  const out: { nlabel: string; label: string }[] = [];
  const seen = new Set<string>();
  const td = typeDef || {};
  const sections = td?.definition?.sections ?? td?.sections ?? [];
  for (const sec of sections) {
    for (const f of sec?.fields ?? []) {
      const label = String(f?.label ?? f?.name ?? f?.title ?? f?.key ?? "").trim();
      const nlabel = normalize(label);
      if (label && !seen.has(nlabel)) {
        seen.add(nlabel);
        out.push({ nlabel, label });
      }
    }
  }
  return out;
};

const resolveFieldLabel = (rawLabel: any, labelIndex?: Map<string, string>) => {
  const raw = String(rawLabel ?? "").trim();
  if (!raw) return "-";

  const fromSchema = labelIndex?.get(raw);
  if (fromSchema) return fromSchema;

  // keys sin label en schema: humanizar "medico_cabecera" -> "Medico Cabecera"
  if (raw.includes("_")) return raw.replace(/_/g, " ");
  return raw;
};

const buildFields = (e: any, labelIndex?: Map<string, string>): FieldItem[] =>
  (e?.fields || []).map((f: { label?: string; valueText?: string; orderIdx?: number }) => {
    const resolvedLabel = resolveFieldLabel(f.label, labelIndex);

    return {
      label: cleanLabel(resolvedLabel),
      value: cleanValue(f.valueText ?? ""),
      orderIdx: typeof f.orderIdx === "number" ? f.orderIdx : null,
      nlabel: normalize(cleanLabel(resolvedLabel)),
    };
  });

const getFieldValue = (fields: FieldItem[], keys: string[]) => {
  const found = fields.find((f) => keys.some((k) => f.nlabel.includes(k)));
  return found?.value || "";
};

/** Parsea fechas tipo CL: dd-mm-yyyy, dd/mm/yyyy, dd-mm-yyyy hh:mm, etc. + ISO */
const parseDateSmart = (raw: any): Date | null => {
  const s0 = String(raw ?? "").trim();
  if (!s0) return null;

  // ISO u otros parseables directamente
  const direct = new Date(s0);
  if (!Number.isNaN(direct.getTime())) return direct;

  // dd-mm-yyyy [hh:mm]
  // dd/mm/yyyy [hh:mm]
  const m = s0.match(
    /^(\d{1,2})[/-](\d{1,2})[/-](\d{2,4})(?:[,\sT]+(\d{1,2}):(\d{2})(?::(\d{2}))?)?$/i
  );
  if (!m) return null;
  const dd = Number(m[1]);
  const mm = Number(m[2]);
  let yyyy = Number(m[3]);
  if (yyyy < 100) yyyy += 2000;
  const hh = m[4] ? Number(m[4]) : 0;
  const mi = m[5] ? Number(m[5]) : 0;
  const ss = m[6] ? Number(m[6]) : 0;

  // Date(year, monthIndex, day...)
  const dt = new Date(yyyy, mm - 1, dd, hh, mi, ss);
  return Number.isNaN(dt.getTime()) ? null : dt;
};

/**
 * Elegir fecha representativa de un entry:
 * 1) Campo Fecha Registro / Fecha Carga / Fecha
 * 2) createdAt
 */
const getEntryDate = (e: any, fields: FieldItem[]) => {
  const dateField =
    fields.find((f) => f.nlabel.includes("fecha registro")) ||
    fields.find((f) => f.nlabel.includes("fecha carga")) ||
    fields.find((f) => f.nlabel.includes("fecha"));

  const fromField = dateField ? parseDateSmart(dateField.value) : null;
  if (fromField) return fromField;

  const fromCreated = e?.createdAt ? toDate(e.createdAt) : null;
  if (fromCreated) return fromCreated;

  return null;
};

const shortText = (s: string, max = 160) => {
  const t = String(s ?? "").trim();
  return t.length > max ? `${t.slice(0, max - 1)}…` : t;
};

const serviceKind = (title: string) => {
  const t = normalize(title);
  if (t.includes("laboratorio")) return "laboratorio";
  if (t.includes("insumo") || t.includes("medicamento")) return "insumos";
  if (t.includes("registro medico") || t.includes("registro médico")) return "registro_medico";
  if (t.includes("enfermer")) return "enfermeria";
  if (t.includes("prestacion") || t.includes("bateria")) return "prestaciones";
  return "otros";
};

const fingerprintEntry = (serviceTitle: string, fields: FieldItem[]) => {
  const kind = serviceKind(serviceTitle);
  const v = (k: string[]) => getFieldValue(fields, k);
  const pick = (parts: string[]) =>
    parts
      .map((p) => normalize(p))
      .filter(Boolean)
      .join("|");

  if (kind === "laboratorio") {
    return pick([
      v(["fecha registro", "fecha"]),
      v(["orden laboratorio", "orden"]),
      v(["resultado"]),
      v(["diagnostico", "diagnóstico"]),
    ]);
  }
  if (kind === "insumos") {
    return pick([
      v(["insumo", "medicamento"]),
      v(["cantidad"]),
      v(["fecha carga", "fecha"]),
      v(["estado"]),
      v(["n°", "nro", "sesion", "sesión"]),
    ]);
  }
  if (kind === "registro_medico") {
    return pick([
      v(["fecha"]),
      v(["tipo de indicacion", "indicacion"]),
      v(["descripcion", "descripción"]),
    ]);
  }
  if (kind === "enfermeria") {
    return pick([v(["fecha"]), v(["descripcion", "descripción"])]);
  }
  if (kind === "prestaciones") {
    return pick([
      v(["prestacion", "prestación"]),
      v(["estado"]),
      v(["fecha carga", "fecha"]),
      v(["cantidad"]),
      v(["n°", "nro", "sesion", "sesión"]),
    ]);
  }

  return fields
    .slice(0, 6)
    .map((f) => `${normalize(f.label)}=${normalize(f.value)}`)
    .join("|");
};

type ColDef = { key: string; label: string; class?: string };

const IMPORTANT_KEYS = [
  "diagnostico",
  "diagnóstico",
  "cie",
  "cie10",
  "anamnesis",
  "motivo",
  "alerg",
  "presion",
  "p/a",
  "ta",
  "fc",
  "frecuencia cardiaca",
  "pulso",
  "fr",
  "temperatura",
  "temp",
  "sat",
  "saturacion",
  "spo2",
  "dolor",
  "eva",
  "medic",
  "farmaco",
  "indicacion",
  "tratamiento",
  "resultado",
  "hallazgo",
  "sala",
  "cama",
  "medico",
  "médico",
];

function getHighlightsForSection(
  section: { service: any; entries: any[] },
  labelIndex: Map<string, string> | undefined
): { serviceTitle: string; highlights: { label: string; value: string }[] } {
  const svcTitle = section.service?.title || section.service?.key || "Servicio";
  const meaningful = (section.entries || []).filter(isMeaningfulEntry);
  const groups = new Map<string, { entry: any; date: Date | null; fieldsAll: FieldItem[] }>();
  meaningful.forEach((e) => {
    const fieldsAll = buildFields(e, labelIndex);
    const fields = fieldsAll.filter((f) => !f.nlabel.includes("resumen") && !isJsonLike(f.value));
    const fp = fingerprintEntry(svcTitle, fields);
    const date = getEntryDate(e, fieldsAll);
    const cur = groups.get(fp);
    if (!cur) groups.set(fp, { entry: e, date, fieldsAll });
    else if ((date?.getTime() || 0) > (cur.date?.getTime() || 0)) {
      groups.set(fp, { entry: e, date, fieldsAll });
    }
  });
  const ordered = Array.from(groups.values()).sort(
    (a, b) => (b.date?.getTime() || 0) - (a.date?.getTime() || 0)
  );
  const latest = ordered[0];
  if (!latest) return { serviceTitle: svcTitle, highlights: [] };
  const fieldsAll = latest.fieldsAll || buildFields(latest.entry, labelIndex);
  const isNoise = (n: string) =>
    n === "fecha" ||
    n.includes("creado") ||
    n.includes("updated") ||
    n.includes("rep") ||
    n.includes("sesion") ||
    n.includes("sesión") ||
    n === "id" ||
    n.includes("clave");
  const fieldScore = (f: FieldItem) => {
    if (!f.value || f.value === "—") return -999;
    if (isNoise(f.nlabel)) return -50;
    let s = 0;
    if (IMPORTANT_KEYS.some((k) => f.nlabel.includes(k))) s += 6;
    if (/%|mmhg|°c|bpm|lpm|rpm|mg|ml|ev|vo|sc|im/.test(normalize(f.value))) s += 2;
    if (
      /(positivo|negativo|alto|bajo|critico|crítico|severo|grave|urgente|alterado)/.test(
        normalize(f.value)
      )
    )
      s += 3;
    if (/\d/.test(normalize(f.value))) s += 1;
    if (f.value.length > 40) s += 1;
    return s;
  };
  const candidates = fieldsAll
    .filter((f) => !isJsonLike(f.value))
    .map((f) => ({ f, score: fieldScore(f) }))
    .filter((x) => x.score > 0)
    .sort((a, b) => b.score - a.score)
    .slice(0, 6)
    .map(({ f }) => ({ label: f.label, value: shortText(f.value, 120) }));
  const seen = new Set<string>();
  const highlights: { label: string; value: string }[] = [];
  for (const c of candidates) {
    const k = normalize(c.label);
    if (seen.has(k)) continue;
    seen.add(k);
    highlights.push(c);
  }
  return { serviceTitle: svcTitle, highlights };
}

const colsByKind = (kind: string): ColDef[] => {
  if (kind === "laboratorio")
    return [
      { key: "fecha_registro", label: "Fecha registro", class: "w-date" },
      { key: "orden", label: "Orden", class: "w-small" },
      { key: "medico", label: "Médico", class: "w-who" },
      { key: "resultado", label: "Resultado", class: "clamp3" },
      { key: "diagnostico", label: "Diagnóstico", class: "clamp2" },
      { key: "registrado", label: "Registrado por", class: "w-who" },
      { key: "rep", label: "Rep", class: "w-small" },
    ];
  if (kind === "insumos")
    return [
      { key: "fecha_carga", label: "Fecha carga", class: "w-date" },
      { key: "insumo", label: "Insumo/Medicamento", class: "clamp2" },
      { key: "cantidad", label: "Cant", class: "w-small" },
      { key: "estado", label: "Estado", class: "w-state" },
      { key: "sesion", label: "Sesión", class: "w-sesion" },
      { key: "motivo", label: "Motivo", class: "clamp2" },
      { key: "registrado", label: "Registrado por", class: "w-who" },
      { key: "rep", label: "Rep", class: "w-small" },
    ];
  if (kind === "registro_medico")
    return [
      { key: "fecha", label: "Fecha", class: "w-date" },
      {
        key: "tipo_indicacion",
        label: "Tipo indicación",
        class: "clamp2",
      },
      { key: "descripcion", label: "Descripción", class: "clamp3" },
      { key: "registrado", label: "Registrado por", class: "w-who" },
      { key: "rep", label: "Rep", class: "w-small" },
    ];
  if (kind === "enfermeria")
    return [
      { key: "fecha", label: "Fecha", class: "w-date" },
      { key: "descripcion", label: "Descripción", class: "clamp3" },
      { key: "registrado", label: "Registrado por", class: "w-who" },
      { key: "rep", label: "Rep", class: "w-small" },
    ];
  if (kind === "prestaciones")
    return [
      { key: "fecha_carga", label: "Fecha carga", class: "w-date" },
      { key: "prestacion", label: "Prestación", class: "clamp2" },
      { key: "tipo", label: "Tipo", class: "w-state" },
      { key: "cantidad", label: "Cant", class: "w-small" },
      { key: "estado", label: "Estado", class: "w-state" },
      { key: "sesion", label: "Sesión", class: "w-sesion" },
      { key: "motivo", label: "Motivo", class: "clamp2" },
      { key: "rep", label: "Rep", class: "w-small" },
    ];
  return [
    { key: "fecha", label: "Fecha", class: "w-date" },
    { key: "descripcion", label: "Descripción", class: "clamp3" },
    { key: "registrado", label: "Registrado por", class: "w-who" },
    { key: "rep", label: "Rep", class: "w-small" },
  ];
};

type HighlightAtom = {
  serviceTitle: string;
  label: string;
  value: string;
  date: Date | null;
};

type HighlightBucketKey =
  | "diagnostico"
  | "esi"
  | "estado_clinico"
  | "vitales"
  | "dolor"
  | "laboratorio"
  | "notas"
  | "pendientes"
  | "otros";

const bucketLabel: Record<HighlightBucketKey, string> = {
  diagnostico: "Diagnóstico / Motivo",
  esi: "Triage (ESI / Box)",
  estado_clinico: "Estado clínico",
  vitales: "Signos vitales",
  dolor: "Dolor",
  laboratorio: "Laboratorio",
  notas: "Indicaciones / Evolución",
  pendientes: "Pendientes",
  otros: "Otros",
};

/** Detecta si el valor es "pendiente" / "orden recibida" etc. para mandarlo al panel Pendientes */
const isPendienteValue = (value: string) =>
  /^(pendiente|en proceso|orden recibida|en espera|solicitado)$/i.test(normalize(value));

const bucketOf = (label: string, value?: string): HighlightBucketKey => {
  const nl = normalize(label);
  const nv = value ? normalize(value) : "";
  if (/(diagnostico|diagnóstico|cie|motivo de consulta|anamnesis)/.test(nl)) return "diagnostico";
  if (/(esi|triage|box|nivel de urgencia)/.test(nl)) return "esi";
  if (/(detalle|observacion|observación|alta|estado del paciente|evolucion|evolución)/.test(nl))
    return "estado_clinico";
  if (
    /(temp|temperatura|sat|saturacion|spo2|pulso|fc|frecuencia cardiaca|fr|frecuencia respiratoria|pa|p\/a|presion|ta)/.test(
      nl
    )
  )
    return "vitales";
  if (/(dolor|eva)/.test(nl)) return "dolor";
  if (
    /(orden|resultado|interpretacion|interpretación|fecha toma|hemograma|bioquim|bioquím|perfil|rx|imagen|examen)/.test(
      nl
    )
  ) {
    if (isPendienteValue(value ?? "")) return "pendientes";
    return "laboratorio";
  }
  if (/(indicacion|indicación|tratamiento|nota|descripcion|descripción)/.test(nl)) return "notas";
  if (isPendienteValue(value ?? "")) return "pendientes";
  return "otros";
};

function collectAtomsFromAllServices(
  data: ReportData,
  labelIndexByServiceId: Map<number, Map<string, string>>
): HighlightAtom[] {
  const atoms: HighlightAtom[] = [];

  for (const section of data.sections) {
    const svcTitle = section.service?.title || section.service?.key || "Servicio";
    const labelIndex = labelIndexByServiceId.get(section.service.id);

    const meaningful = (section.entries || []).filter(isMeaningfulEntry);
    const groups = new Map<string, { entry: any; date: Date | null; fieldsAll: FieldItem[] }>();

    for (const e of meaningful) {
      const fieldsAll = buildFields(e, labelIndex);
      const fieldsFiltered = fieldsAll.filter(
        (f) => !f.nlabel.includes("resumen") && !isJsonLike(f.value)
      );
      const fp = fingerprintEntry(svcTitle, fieldsFiltered);
      const date = getEntryDate(e, fieldsAll);
      const cur = groups.get(fp);
      if (!cur) groups.set(fp, { entry: e, date, fieldsAll });
      else if ((date?.getTime() || 0) > (cur.date?.getTime() || 0))
        groups.set(fp, { entry: e, date, fieldsAll });
    }

    const ordered = Array.from(groups.values()).sort(
      (a, b) => (b.date?.getTime() || 0) - (a.date?.getTime() || 0)
    );
    const take = ordered.slice(0, 1);

    for (const g of take) {
      const fieldsAll = g.fieldsAll || buildFields(g.entry, labelIndex);

      const isNoise = (n: string) =>
        n === "fecha" ||
        n.includes("creado") ||
        n.includes("updated") ||
        n.includes("rep") ||
        n.includes("sesion") ||
        n.includes("sesión") ||
        n === "id" ||
        n.includes("clave");

      const fieldScore = (f: FieldItem) => {
        const nl = f.nlabel;
        const nv = normalize(f.value);
        if (!f.value || f.value === "—") return -999;
        if (isNoise(nl)) return -50;
        let s = 0;
        if (IMPORTANT_KEYS.some((k) => nl.includes(k))) s += 6;
        if (/%|mmhg|°c|bpm|lpm|rpm|mg|ml|ev|vo|sc|im/.test(nv)) s += 2;
        if (/(positivo|negativo|alto|bajo|critico|crítico|severo|grave|urgente|alterado)/.test(nv))
          s += 3;
        if (/\d/.test(nv)) s += 1;
        if (f.value.length > 40) s += 1;
        return s;
      };

      const candidates = fieldsAll
        .filter((f) => !isJsonLike(f.value))
        .map((f) => ({ f, score: fieldScore(f) }))
        .filter((x) => x.score > 0)
        .sort((a, b) => b.score - a.score)
        .slice(0, 8);

      const seen = new Set<string>();
      for (const { f } of candidates) {
        const k = f.nlabel;
        if (seen.has(k)) continue;
        seen.add(k);
        atoms.push({
          serviceTitle: svcTitle,
          label: f.label,
          value: shortText(f.value, 120),
          date: g.date,
        });
      }
    }
  }

  return atoms;
}

export function buildReportHtml(data: ReportData) {
  const patientName = data.patient
    ? `${data.patient.firstName || ""} ${data.patient.lastName || ""}`.trim() || "Paciente"
    : null;
  const patientRut = data.patient?.rut || null;
  const patientHcl = data.patient?.medicalRecordNumber || data.patient?.identifier || null;

  const labelIndexByServiceId = new Map<number, Map<string, string>>();
  for (const s of data.sections) {
    labelIndexByServiceId.set(
      s.service.id,
      buildSchemaLabelIndex((s.service as any)?.typeDefinition)
    );
  }

  // Rango real del episodio: inicio = root.createdAt, fin = último evento (cap para evitar fechas erróneas)
  const rootCreated = data.root?.createdAt ? toDate(data.root.createdAt) : null;
  const allEntryDates = data.sections
    .flatMap((s) =>
      (s.entries || []).filter(isMeaningfulEntry).map((e) => ({
        e,
        section: s,
        fields: buildFields(e, labelIndexByServiceId.get(s.service.id)),
      }))
    )
    .map(({ e, fields, section }) => ({ date: getEntryDate(e, fields), e, fields, section }));
  const validEntryDates = allEntryDates.filter((x) => x.date).map((x) => x.date as Date);
  const capDays = 120;
  const rangeFrom =
    rootCreated ??
    (validEntryDates.length
      ? new Date(Math.min(...validEntryDates.map((d) => d.getTime())))
      : null);
  const maxEnd = rootCreated
    ? new Date(rootCreated.getTime() + capDays * 24 * 60 * 60 * 1000)
    : null;
  const inRange = (d: Date) =>
    !rangeFrom ||
    (d.getTime() >= rangeFrom.getTime() && (!maxEnd || d.getTime() <= maxEnd.getTime()));
  const cappedDates = validEntryDates.filter(inRange);
  const rangeTo = cappedDates.length
    ? new Date(Math.max(...cappedDates.map((d) => d.getTime())))
    : rangeFrom;

  // Último registro del episodio (servicio + fecha + texto representativo)
  let lastEvent: { date: Date; serviceTitle: string; text: string } | null = null;
  const withDate = allEntryDates.filter((x): x is typeof x & { date: Date } => !!x.date);
  if (withDate.length) {
    const sorted = [...withDate].sort((a, b) => (b.date.getTime() ?? 0) - (a.date.getTime() ?? 0));
    const last = inRange(sorted[0].date)
      ? sorted[0]
      : (sorted.find((x) => inRange(x.date)) ?? sorted[0]);
    const svcTitle = last.section?.service?.title || last.section?.service?.key || "Servicio";
    const detalle = getFieldValue(last.fields, [
      "detalle",
      "observacion",
      "observación",
      "estado",
      "descripcion",
      "descripción",
    ]);
    lastEvent = {
      date: last.date,
      serviceTitle: svcTitle,
      text: shortText(detalle || "Registro clínico", 80),
    };
  }

  return `<!doctype html>
<html lang="es">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width,initial-scale=1" />
  <title>Informe médico del servicio</title>
  <style>
    :root{
      --primary:#1F3A5F;
      --text:#1A1A1A;
      --muted:#5E6470;
      --border:#D9DDE3;
      --soft:#FAFBFC;
    }
    *{ box-sizing:border-box; }
    body{
      margin:0;
      font-family: ui-sans-serif, system-ui, -apple-system, Segoe UI, Roboto, Helvetica, Arial;
      color:var(--text);
      background:#fff;
      font-size:11.5px;
      line-height:1.35;
      text-align:justify;
    }
    .page{ padding:0; }
    .rest-pages{ break-before: page; }
    .title{ font-size:16px; font-weight:800; color:var(--primary); margin:0 0 4px 0; text-align:left; }
    .sub{ font-size:11px; color:var(--muted); }
    .meta{ font-size:11px; color:var(--muted); text-align:right; }
    .section{ margin:12px 0; page-break-inside: avoid; }
    .section-title{
      font-size:11px;
      font-weight:800;
      color:var(--primary);
      text-transform:uppercase;
      letter-spacing:.3px;
      border-bottom:1px solid var(--border);
      padding-bottom:4px;
      margin-bottom:6px;
      text-align:left;
    }
    .kv{ display:grid; grid-template-columns: 135px 1fr; gap:4px 10px; }
    .k{ color:var(--muted); font-weight:700; }
    .v{ color:var(--text); }

    table{ width:100%; border-collapse:collapse; table-layout:fixed; }
    th{ white-space:nowrap; font-size:9px; text-transform:uppercase; letter-spacing:.3px; color:var(--muted); text-align:left; background:#fff; }
    td{ overflow-wrap:anywhere; vertical-align:top; }
    th, td{ border-bottom:1px solid #EEF1F4; padding:4px 5px; }
    tbody tr:nth-child(even){ background:var(--soft); }
    tr{ break-inside:avoid; }

    .cmp{ border:1px solid var(--border); border-radius:6px; overflow:hidden; }

    /* Lista de registros: hace que se entienda "items" */
    .record-list{ margin-top: 10px; }
    .record-list .hint{ font-size: 10.5px; color: var(--muted); margin: 6px 0 10px 0; }

    /* Caja por registro */
    .record-ficha{
      border:1px solid var(--border);
      border-radius:8px;
      padding:10px 12px;
      margin:0 0 10px 0;
      break-inside:avoid;
      background:#fff;
    }

    /* Cabecera de cada registro */
    .record-head{
      display:flex;
      align-items:flex-start;
      justify-content:space-between;
      gap:10px;
      margin-bottom:8px;
      padding-bottom:8px;
      border-bottom:1px solid #EEF1F4;
    }
    .record-head .left{ display:flex; align-items:flex-start; gap:8px; }
    .badge{
      display:inline-block;
      min-width:22px;
      padding:2px 6px;
      border:1px solid var(--border);
      border-radius:999px;
      font-size:9px;
      font-weight:800;
      color:var(--primary);
      text-align:center;
      line-height:1.2;
      background:var(--soft);
    }
    .record-title{ font-size:11px; font-weight:800; color:var(--primary); line-height:1.2; text-align:left; }
    .record-meta{ font-size:10px; color:var(--muted); margin-top:2px; line-height:1.2; }
    .record-tags{ display:flex; gap:6px; flex-wrap:wrap; justify-content:flex-end; text-align:right; }
    .tag{
      display:inline-block;
      padding:2px 6px;
      border-radius:999px;
      font-size:9px;
      border:1px solid var(--border);
      color:var(--muted);
      background:#fff;
    }

    /* grid de campos */
    .record-ficha .ficha-grid{ column-count:2; column-gap:14px; }
    .record-ficha .ficha-row{ display:grid; grid-template-columns: 120px 1fr; gap:6px 10px; margin-bottom:3px; break-inside:avoid; }
    .record-ficha .ficha-row .k{ font-size:10px; color:var(--muted); }
    .record-ficha .ficha-row .v{ font-size:11px; color:var(--text); }
    .record-ficha .ficha-section-title{ font-size:9px; font-weight:800; text-transform:uppercase; letter-spacing:.3px; color:var(--primary); margin:10px 0 6px 0; padding-top:8px; border-top:1px solid var(--border); text-align:left; }
    .record-ficha .ficha-section-title:first-of-type{ margin-top:0; padding-top:0; border-top:none; }
    .w-date{ width:92px; }
    .w-small{ width:56px; }
    .w-state{ width:78px; }
    .w-sesion{ width:54px; }
    .w-who{ width:110px; }
    .w-dyn{ width:90px; }

    .clamp2, .clamp3{
      display:block;
      overflow:hidden;
      text-overflow:ellipsis;
      white-space:nowrap;
    }

    /* Signos vitales (compacto para PDF) */
    .vital-card{
      border:1px solid var(--border);
      border-radius:8px;
      padding:7px 8px;
      text-align:center;
      background:#fff;
    }
    .vital-card .label{
      font-size:8.5px;
      text-transform:uppercase;
      letter-spacing:.35px;
      color:var(--muted);
      margin-bottom:1px;
      line-height:1.1;
    }
    .vital-card .value{
      font-size:12.5px;
      font-weight:800;
      color:var(--primary);
      line-height:1.1;
      white-space:nowrap;
    }
    .vital-card .value[data-len="m"]{ font-size:11.5px; }
    .vital-card .value[data-len="l"]{ font-size:10.5px; }

    .small{ font-size:10.5px; color:var(--muted); }
    .service{
      margin:14px 0;
      page-break-inside: avoid;
      border-top:1px solid var(--border);
      padding-top:10px;
    }
    .service-title{ font-size:14px; font-weight:800; color:var(--primary); margin:0 0 6px 0; text-align:left; }

    .notes{
      margin-top:8px;
      padding:6px 8px;
      border:1px solid var(--border);
      border-radius:6px;
      background:#FFF9E6;
      color:#7A5B00;
      font-size:10.5px;
      page-break-inside: avoid;
    }
    .notes ul{ margin:6px 0 0 16px; padding:0; }
    .compact{ margin:6px 0; }

    @page { margin: 12mm 14mm 14mm 14mm; }
  </style>
</head>
<body>
  <div class="page">
    <!-- Header: Informe clínico, paciente, fecha emisión -->
    <div class="section" style="margin-bottom:14px;">
      <div class="title" style="text-align:center;">Informe clínico del episodio</div>
    </div>

    ${(() => {
      const atoms = collectAtomsFromAllServices(data, labelIndexByServiceId);
      const bucketMap = new Map<HighlightBucketKey, Map<string, HighlightAtom>>();
      for (const a of atoms) {
        const b = bucketOf(a.label, a.value);
        const key = normalize(a.label);
        if (!bucketMap.has(b)) bucketMap.set(b, new Map());
        const m = bucketMap.get(b)!;
        const cur = m.get(key);
        const aT = a.date?.getTime() || 0;
        const curT = cur?.date?.getTime() || 0;
        if (!cur || aT >= curT) m.set(key, a);
      }

      const getBucketItems = (b: HighlightBucketKey) => {
        const itemsAll = Array.from(bucketMap.get(b)?.values() ?? []);
        itemsAll.sort(
          (x, y) =>
            (y.date?.getTime() || 0) - (x.date?.getTime() || 0) || x.label.localeCompare(y.label)
        );
        return b === "notas" ? itemsAll.slice(0, 6) : itemsAll;
      };

      // Card de información del paciente
      const renderPatientCard = () => {
        const p = data.patient;
        const name = p ? `${p.firstName || ""} ${p.lastName || ""}`.trim() || "Paciente" : "Paciente";
        const dateOfBirth = (p as any)?.dateOfBirth || null;
        const age = dateOfBirth ? calculateAge(dateOfBirth) : "—";
        const doctor = (p as any)?.doctor || (p as any)?.medicoEncargado || "—";
        const phone = (p as any)?.phoneMobile || (p as any)?.phoneFixed || "—";
        const admissionDate = rootCreated;

        return `
          <div class="cmp" style="margin-bottom:10px;">
            <div style="padding:8px 10px; display:grid; grid-template-columns: 1fr 1fr; gap:4px 20px;">
              <div class="kv" style="margin-bottom:4px;">
                <div class="k">Nombre</div>
                <div class="v">${esc(name)}</div>
              </div>
              <div class="kv" style="margin-bottom:4px;">
                <div class="k">Fecha de nacimiento</div>
                <div class="v">${esc(dateOfBirth ? formatDateShort(dateOfBirth) : "—")}</div>
              </div>
              <div class="kv" style="margin-bottom:4px;">
                <div class="k">Edad</div>
                <div class="v">${esc(age)}</div>
              </div>
              <div class="kv" style="margin-bottom:4px;">
                <div class="k">Médico encargado</div>
                <div class="v">${esc(doctor)}</div>
              </div>
              <div class="kv" style="margin-bottom:4px;">
                <div class="k">Fecha de ingreso</div>
                <div class="v">${esc(admissionDate ? formatDate(admissionDate) : "—")}</div>
              </div>
              <div class="kv" style="margin-bottom:4px;">
                <div class="k">Teléfono</div>
                <div class="v">${esc(phone)}</div>
              </div>
            </div>
          </div>
        `;
      };

      // Panel Estado actual: diagnóstico, ESI, estado clínico (solo primeros), último registro
      const estadoItems = [
        ...getBucketItems("diagnostico").slice(0, 2),
        ...getBucketItems("esi").slice(0, 2),
        ...getBucketItems("estado_clinico").slice(0, 3),
      ];
      const renderEstadoPanel = () => {
        // Buscar valores completos sin truncar desde los datos originales
        const getFullValue = (atom: HighlightAtom): string => {
          const atomNLabel = normalize(atom.label);
          for (const section of data.sections) {
            const labelIndex = labelIndexByServiceId.get(section.service.id);
            const meaningful = (section.entries || []).filter(isMeaningfulEntry);
            for (const e of meaningful) {
              const fieldsAll = buildFields(e, labelIndex);
              const field = fieldsAll.find((f) => normalize(cleanLabel(f.label)) === atomNLabel);
              if (field && field.value && !isJsonLike(field.value)) {
                return field.value;
              }
            }
          }
          return atom.value;
        };
        const lines = estadoItems
          .map(
            (it) => {
              const fullValue = getFullValue(it);
              return `<div class="kv" style="margin-bottom:4px;"><div class="k">${esc(it.label)}</div><div class="v">${esc(fullValue || "—")}</div></div>`;
            }
          )
          .join("");
        const ultimo = lastEvent
          ? `<div class="small" style="margin-top:8px; padding-top:8px; border-top:1px solid var(--border);"><strong>Último registro:</strong> ${esc(formatDate(lastEvent.date))} — ${esc(lastEvent.serviceTitle)} → ${esc(lastEvent.text)}</div>`
          : "";
        return `<div class="cmp" style="margin-bottom:10px;"><div style="padding:6px 8px; border-bottom:1px solid var(--border); font-weight:800; color:var(--primary);">Estado actual del episodio</div><div style="padding:8px 10px;">${lines || '<div class="small">Sin datos</div>'}${ultimo}</div></div>`;
      };

      // Signos vitales como tarjetas (grid) - solo campos con números
      const vitales = getBucketItems("vitales");
      const dolor = getBucketItems("dolor");
      const hasNumbers = (value: string): boolean => {
        const v = String(value ?? "").trim();
        if (!v || v === "—") return false;
        // Debe contener al menos un dígito
        return /\d/.test(v);
      };
      const vitalCards = [...vitales, ...dolor]
        .filter((it) => hasNumbers(it.value))
        .slice(0, 8);
      const renderVitalCards = () => {
        if (!vitalCards.length) return "";
        const lenClass = (v: string) => {
          const n = String(v ?? "").trim().length;
          if (n >= 12) return "l";
          if (n >= 8) return "m";
          return "s";
        };
        const cards = vitalCards
          .map((it) => {
            const v = String(it.value ?? "—");
            return `
    <div class="vital-card">
      <div class="label">${esc(it.label)}</div>
      <div class="value" data-len="${lenClass(v)}">${esc(v)}</div>
    </div>
  `;
          })
          .join("");
        return `<div class="cmp" style="margin-bottom:10px;"><div style="padding:6px 8px; border-bottom:1px solid var(--border); font-weight:800; color:var(--primary);">Signos vitales actuales</div><div style="padding:8px 10px; display:grid; grid-template-columns:repeat(3, 1fr); gap:6px;">${cards}</div></div>`;
      };

      // Panel Pendientes
      const pendientes = getBucketItems("pendientes");
      const renderPendientes = () => {
        if (!pendientes.length) return "";
        const lines = pendientes
          .map(
            (it) =>
              `<div style="margin-bottom:4px;"><span class="small">${esc(it.label)}:</span> ${esc(it.value || "—")}</div>`
          )
          .join("");
        return `<div class="cmp" style="margin-bottom:10px;"><div style="padding:6px 8px; border-bottom:1px solid var(--border); font-weight:800; color:var(--primary);">Pendientes detectados</div><div style="padding:8px 10px;">${lines}</div></div>`;
      };

      // Laboratorio (órdenes + estado) — solo resumen en página 1
      const labItems = getBucketItems("laboratorio").slice(0, 6);
      const renderLabPanel = () => {
        if (!labItems.length) return "";
        const lines = labItems
          .map(
            (it) =>
              `<div style="margin-bottom:4px;"><span class="small">${esc(it.label)}:</span> ${esc(it.value || "—")}</div>`
          )
          .join("");
        return `<div class="cmp" style="margin-bottom:10px;"><div style="padding:6px 8px; border-bottom:1px solid var(--border); font-weight:800; color:var(--primary);">Laboratorio (órdenes + estado)</div><div style="padding:8px 10px;">${lines}</div></div>`;
      };

      return `
    <div style="display:flex; flex-direction:column; gap:10px;">
      ${renderPatientCard()}
      ${renderEstadoPanel()}
      ${renderVitalCards()}
      ${renderPendientes()}
      ${renderLabPanel()}
    </div>
    `;
    })()}
  </div>
  <div class="page rest-pages" style="break-before: page;">
    ${data.sections
      .map((section, idx) => {
        const svc = section.service;
        const svcTitle = svc.title || svc.key;
        const kind = serviceKind(svcTitle);
        const labelIndex = buildSchemaLabelIndex((svc as any)?.typeDefinition);
        const meaningful = (section.entries || []).filter(isMeaningfulEntry);

        // Dedupe + última versión por fingerprint
        const groups = new Map<
          string,
          {
            entry: any;
            date: Date | null;
            count: number;
            fieldsAll: FieldItem[];
          }
        >();
        meaningful.forEach((e) => {
          const fieldsAll = buildFields(e, labelIndex);
          const fieldsFiltered = fieldsAll.filter(
            (f) => !(f.nlabel.includes("resumen") || isJsonLike(f.value))
          );
          const fp = fingerprintEntry(svcTitle, fieldsFiltered);
          const date = getEntryDate(e, fieldsAll);
          const cur = groups.get(fp);
          if (!cur) groups.set(fp, { entry: e, date, count: 1, fieldsAll });
          else {
            cur.count += 1;
            if ((date?.getTime() || 0) > (cur.date?.getTime() || 0)) {
              cur.entry = e;
              cur.date = date;
              cur.fieldsAll = fieldsAll;
            }
          }
        });

        const ordered = Array.from(groups.values()).sort(
          (a, b) => (b.date?.getTime() || 0) - (a.date?.getTime() || 0)
        );
        const lastDate = ordered[0]?.date || null;

        const IMPORTANT_KEYS = [
          "diagnostico",
          "diagnóstico",
          "cie",
          "cie10",
          "anamnesis",
          "motivo",
          "alerg",
          "presion",
          "p/a",
          "ta",
          "fc",
          "frecuencia cardiaca",
          "pulso",
          "fr",
          "frecuencia respiratoria",
          "temperatura",
          "temp",
          "sat",
          "saturacion",
          "spo2",
          "dolor",
          "eva",
          "medic",
          "farmaco",
          "indicacion",
          "tratamiento",
          "resultado",
          "hallazgo",
          "sala",
          "cama",
          "medico",
          "médico",
        ];

        const isNoiseLabel = (nlabel: string) =>
          nlabel === "fecha" ||
          nlabel.includes("creado") ||
          nlabel.includes("updated") ||
          nlabel.includes("rep") ||
          nlabel.includes("sesion") ||
          nlabel.includes("sesión") ||
          nlabel === "id" ||
          nlabel.includes("clave");

        const fieldScore = (f: FieldItem) => {
          const nl = f.nlabel;
          const nv = normalize(f.value);

          if (!f.value || f.value === "—") return -999;
          if (isNoiseLabel(nl)) return -50;

          let s = 0;

          if (IMPORTANT_KEYS.some((k) => nl.includes(k))) s += 6;

          // valores con unidades típicas
          if (/%|mmhg|°c|bpm|lpm|rpm|mg|ml|ev|vo|sc|im/.test(nv)) s += 2;

          // palabras de alerta
          if (
            /(positivo|negativo|alto|bajo|critico|crítico|severo|grave|urgente|alterado)/.test(nv)
          )
            s += 3;

          // valores numéricos (ej signos vitales)
          if (/\d/.test(nv)) s += 1;

          // textos largos suelen ser anamnesis/observación
          if (f.value.length > 40) s += 1;

          return s;
        };

        const pickServiceHighlights = () => {
          const latestEntry = ordered[0]?.entry;
          if (!latestEntry) return [];

          const fieldsAll = ordered[0]?.fieldsAll || buildFields(latestEntry, labelIndex);

          const candidates = fieldsAll
            .filter((f) => !isJsonLike(f.value))
            .map((f) => ({ f, score: fieldScore(f) }))
            .filter((x) => x.score > 0)
            .sort((a, b) => b.score - a.score)
            .slice(0, 6)
            .map(({ f }) => ({ label: f.label, value: shortText(f.value, 120) }));

          // dedupe por label
          const seen = new Set<string>();
          const out: { label: string; value: string }[] = [];
          for (const c of candidates) {
            const k = normalize(c.label);
            if (seen.has(k)) continue;
            seen.add(k);
            out.push(c);
          }
          return out;
        };

        const highlights = pickServiceHighlights();

        // Top Dx / estado (igual a lo tuyo, pero basado en meaningful)
        const diagnosisCounts = new Map<string, number>();
        if (kind === "laboratorio") {
          meaningful.forEach((e) => {
            const fields = buildFields(e, labelIndex);
            const dx = getFieldValue(fields, ["diagnostico", "diagnóstico"]);
            const key = shortText(dx.split(/[|,;]/)[0] || "", 40).trim();
            if (key) diagnosisCounts.set(key, (diagnosisCounts.get(key) || 0) + 1);
          });
        }
        const estadoCounts = new Map<string, number>();
        if (kind === "insumos" || kind === "prestaciones") {
          meaningful.forEach((e) => {
            const fields = buildFields(e, labelIndex);
            const st = getFieldValue(fields, ["estado"]);
            const key = shortText(st, 30).trim();
            if (key) estadoCounts.set(key, (estadoCounts.get(key) || 0) + 1);
          });
        }
        const topDx = Array.from(diagnosisCounts.entries())
          .sort((a, b) => b[1] - a[1])
          .slice(0, 3)
          .map(([k, v]) => `${k} (${v})`)
          .join(", ");
        const topEstado = Array.from(estadoCounts.entries())
          .sort((a, b) => b[1] - a[1])
          .map(([k, v]) => `${k} (${v})`)
          .join(", ");

        // 1) columnas desde schema (orden estable)
        const schemaCols = getFieldLabelsFromTypeDef((svc as any)?.typeDefinition).map(
          ({ nlabel, label }) => ({
            key: nlabel,
            label: cleanLabel(label),
            class: "w-dyn" as const,
          })
        );

        // 2) columnas extra detectadas en registros (por si hay campos fuera del schema)
        const extras = new Map<string, string>();
        ordered.forEach((g) => {
          const fa = g.fieldsAll || buildFields(g.entry, labelIndex);
          for (const f of fa) {
            if (f.nlabel.includes("resumen") || isJsonLike(f.value)) continue;
            if (!extras.has(f.nlabel)) extras.set(f.nlabel, f.label);
          }
        });

        // fusion (schema primero, extras después)
        const seen = new Set<string>();
        const dynamicCols: ColDef[] = [];
        for (const c of schemaCols) {
          if (seen.has(c.key)) continue;
          seen.add(c.key);
          dynamicCols.push(c);
        }
        for (const [nlabel, label] of extras.entries()) {
          if (seen.has(nlabel)) continue;
          seen.add(nlabel);
          dynamicCols.push({ key: nlabel, label, class: "w-dyn" });
        }

        // siempre agrega Fecha
        const cols: ColDef[] =
          dynamicCols.length > 0
            ? [{ key: "fecha", label: "Fecha", class: "w-date" }, ...dynamicCols]
            : colsByKind(kind);

        const chunkCols = (colList: ColDef[], chunkSize = 6) => {
          const fecha = colList.find((c) => c.key === "fecha") ?? {
            key: "fecha",
            label: "Fecha",
          };
          const rest = colList.filter((c) => c.key !== "fecha");
          const chunks: ColDef[][] = [];
          for (let i = 0; i < rest.length; i += chunkSize) {
            chunks.push([fecha, ...rest.slice(i, i + chunkSize)]);
          }
          return chunks.length ? chunks : [[fecha]];
        };
        const colChunks = chunkCols(cols, 6);

        const valueByKey = (
          fieldsAll: FieldItem[],
          key: string,
          date: Date | null,
          who: string,
          count: number
        ) => {
          const fields = fieldsAll.filter(
            (f) => !(f.nlabel.includes("resumen") || isJsonLike(f.value))
          );
          const v = (k: string[]) => getFieldValue(fields, k) || "—";

          if (key === "fecha") return date ? formatDate(date) : "—";

          // Laboratorio: fecha registro preferente de campo
          if (key === "fecha_registro") {
            const raw =
              getFieldValue(fieldsAll, ["fecha registro"]) || getFieldValue(fieldsAll, ["fecha"]);
            const parsed = parseDateSmart(raw);
            return parsed ? formatDate(parsed) : date ? formatDate(date) : "—";
          }

          if (key === "fecha_carga") {
            const raw =
              getFieldValue(fieldsAll, ["fecha carga"]) || getFieldValue(fieldsAll, ["fecha"]);
            const parsed = parseDateSmart(raw);
            return parsed ? formatDate(parsed) : raw ? raw : date ? formatDate(date) : "—";
          }

          if (key === "orden") return v(["orden laboratorio", "orden"]);
          if (key === "medico") return v(["medico", "médico"]);
          if (key === "resultado") return v(["resultado"]);
          if (key === "diagnostico") return v(["diagnostico", "diagnóstico"]);
          if (key === "insumo") return v(["insumo", "medicamento"]);
          if (key === "cantidad") return v(["cantidad"]);
          if (key === "estado") return v(["estado"]);
          if (key === "sesion") return v(["n°", "nro", "sesion", "sesión"]);
          if (key === "motivo") return v(["motivo"]);
          if (key === "registrado") return who || "—";
          if (key === "tipo") return v(["tipo"]);
          if (key === "prestacion") return v(["prestacion", "prestación"]);
          if (key === "tipo_indicacion") return v(["tipo de indicacion", "indicacion"]);
          if (key === "descripcion") {
            const direct = v(["descripcion", "descripción"]);
            if (direct && direct !== "—") return direct;
            const alt = v(["detalle", "resultado", "observaciones", "nota"]);
            if (alt && alt !== "—") return alt;
            return "—";
          }
          if (key === "rep") return count > 1 ? `×${count}` : "—";
          // Columna dinámica: key = nlabel
          const dyn = fields.find((f) => f.nlabel === key);
          if (dyn) return dyn.value || "—";
          return "—";
        };

        const notesSet = new Set<string>();

        const useFicha = cols.length > 8 || dynamicCols.length > 10;

        const rowsHtml =
          ordered.length === 0
            ? `<div class="small compact">Sin registros clínicos en esta sección.</div>`
            : (() => {
                for (const g of ordered) {
                  const fieldsAll = g.fieldsAll || buildFields(g.entry, labelIndex);
                  const jsonHidden = fieldsAll.some(
                    (f) => f.nlabel.includes("resumen") || isJsonLike(f.value)
                  );
                  const date = g.date;
                  if (g.entry.fallbackNote) {
                    notesSet.add(
                      `${date ? formatDate(date) : "Sin fecha"}: ${cleanValue(g.entry.fallbackNote)}`
                    );
                  }
                  if (jsonHidden) {
                    notesSet.add("Algunos campos internos (JSON) fueron omitidos por legibilidad.");
                  }
                }
                const notes = Array.from(notesSet);

                if (useFicha) {
                  const allCols = cols.filter((c) => c.key !== "fecha");
                  const renderFichaRows = (colList: ColDef[], g: (typeof ordered)[0]) => {
                    const fieldsAll = g.fieldsAll || buildFields(g.entry, labelIndex);
                    const who =
                      g.entry.creatorName || g.entry.createdBy || g.entry.creatorEmail || "";
                    return colList
                      .map((c) => {
                        const val = valueByKey(fieldsAll, c.key, g.date, who, g.count);
                        return `<div class="ficha-row"><span class="k">${esc(c.label)}</span><span class="v">${esc(val)}</span></div>`;
                      })
                      .join("");
                  };
                  const fichas = ordered
                    .map((g, i) => {
                      const allRows = renderFichaRows(allCols, g);

                      return `
<div class="record-ficha">
  <div class="record-head">
    <div class="record-title">${g.date ? esc(formatDate(g.date)) : "Sin fecha"}</div>
  </div>

  <div class="ficha-grid">${allRows}</div>
</div>
`;
                    })
                    .join("");

                  return `
<div class="record-list">
  <div class="section-title">Registros del servicio (${ordered.length}) · ordenados por fecha</div>
  ${fichas}
</div>
${notes.length ? `<div class="notes"><strong>Notas del sistema</strong><ul>${notes.map((n) => `<li>${esc(n)}</li>`).join("")}</ul></div>` : ""}
`;
                }

                const tables = colChunks
                  .map((chunk, idxChunk) => {
                    const thead = `
              <thead>
                <tr>
                  ${chunk.map((c) => `<th${c.class && !["clamp2", "clamp3"].includes(c.class) ? ` class="${c.class}"` : ""}>${esc(c.label)}</th>`).join("")}
                </tr>
              </thead>
            `;

                    const tbody = `
              <tbody>
                ${ordered
                  .map((g) => {
                    const fieldsAll = g.fieldsAll || buildFields(g.entry, labelIndex);
                    const date = g.date;
                    const who =
                      g.entry.creatorName || g.entry.createdBy || g.entry.creatorEmail || "";

                    return `
                      <tr>
                        ${chunk
                          .map((c) => {
                            const val = valueByKey(fieldsAll, c.key, date, who, g.count);
                            const tdClass =
                              c.class && !["clamp2", "clamp3"].includes(c.class)
                                ? ` class="${c.class}"`
                                : "";
                            const innerClass = (
                              c.class && ["clamp2", "clamp3"].includes(c.class) ? c.class : "clamp2"
                            ) as string;
                            return `<td${tdClass}><div class="${innerClass}">${esc(val)}</div></td>`;
                          })
                          .join("")}
                      </tr>
                    `;
                  })
                  .join("")}
              </tbody>
            `;

                    return `
              <table class="cmp" style="${idxChunk ? "margin-top:8px;" : ""}">
                ${thead}
                ${tbody}
              </table>
            `;
                  })
                  .join("");

                return `
          ${tables}
          ${
            notes.length
              ? `<div class="notes"><strong>Notas del sistema</strong><ul>${notes.map((n) => `<li>${esc(n)}</li>`).join("")}</ul></div>`
              : ""
          }
        `;
              })();

        return `
          <div class="service" style="break-before: page; page-break-before: always;">
            <div class="service-title">${esc(svcTitle)}</div>
            <div>
              <div style="display:grid; grid-template-columns: 1fr 1fr; gap:4px 20px; margin-bottom:4px;">
                <div class="kv" style="margin-bottom:0;">
                  <div class="k">Creado</div><div class="v">${esc(formatDate(svc.createdAt))}</div>
                </div>
                <div class="kv" style="margin-bottom:0;">
                  <div class="k">Último registro</div><div class="v">${lastDate ? esc(formatDate(lastDate)) : "—"}</div>
                </div>
              </div>
              ${topDx ? `<div class="kv" style="margin-bottom:4px;"><div class="k">Diagnóstico (top)</div><div class="v">${esc(topDx)}</div></div>` : ""}
              ${topEstado ? `<div class="kv" style="margin-bottom:4px;"><div class="k">Estado</div><div class="v">${esc(topEstado)}</div></div>` : ""}
            </div>

            ${
              highlights.length
                ? (
                    () => {
                      const mid = Math.ceil(highlights.length / 2);
                      const left = highlights.slice(0, mid);
                      const right = highlights.slice(mid);
                      const col = (arr: { label: string; value: string }[]) =>
                        `<div class="kv">${arr.map((h) => `<div class="k" style="text-align:left;">${esc(h.label)}</div><div class="v">${esc(h.value)}</div>`).join("")}</div>`;
                      return `
                <div class="section" style="margin-top:10px;">
                    <div class="section-title">Datos relevantes detectados</div>
                    <div style="display:grid; grid-template-columns: 1fr 1fr; gap:12px;">
                        ${col(left)}
                        ${col(right)}
                    </div>
                </div>
                `;
                    }
                  )()
                : ""
            }

            ${rowsHtml}
          </div>
        `;
      })
      .join("")}
  </div>
</body>
</html>`;
}