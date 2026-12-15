"use client";

import {
  AlertCircle,
  ArrowLeft,
  Calendar,
  CheckCircle2,
  ChevronRight,
  Circle,
  CircleDot,
  Clock,
  Clock3,
  Download,
  FileText,
  Hash,
  List,
  Loader2,
  Settings,
  ToggleLeft,
  Type,
  User,
} from "lucide-react";
import Link from "next/link";
import { useParams, usePathname, useRouter, useSearchParams } from "next/navigation";
import { useCallback, useEffect, useRef, useState } from "react";
import { TeamDisplay, type DisplayTeam } from "@/components/teams/team-display";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { ServiceTree, type ServiceTreeItem } from "@/components/service-tree";
import { Input } from "@/components/ui/input";
import { Sheet, SheetContent, SheetHeader, SheetTitle, SheetTrigger } from "@/components/ui/sheet";
import { useToast } from "@/components/ui/use-toast";
import type { serviceFields, services as servicesTable } from "@/db/schema";
import { useLiveData } from "@/hooks/use-live-data";
import {
  cacheServiceView,
  takeServiceView,
  type ServiceViewPayload,
} from "@/lib/service-view-cache";
import { isCompletedServiceStatus } from "@/lib/service-status";

type Servicio = typeof servicesTable.$inferSelect & {
  typeName?: string;
  statusName?: string;
  statusKey?: string;
  priorityName?: string;
  priorityKey?: string;
  typeId?: number | null;
  patient?: {
    id?: number;
    firstName?: string;
    lastName?: string;
    rut?: string;
    identifier?: string;
    dateOfBirth?: string | Date;
    gender?: string;
    email?: string;
    phoneMobile?: string;
    medicalRecordNumber?: string;
    bloodType?: string;
    allergies?: string;
    medicalHistory?: string;
    insurance?: string;
  };
};

type ServiceField = typeof serviceFields.$inferSelect & {
  options?: Array<{
    id: number;
    key: string;
    label: string;
    orderIdx: number;
    isActive: boolean;
  }>;
  config?: {
    min?: number | null;
    max?: number | null;
  } | null;
};

type Estado = {
  id: number;
  key: string;
  name: string;
  category?: string;
};

function _getStatusBadgeClass(statusKey?: string) {
  switch (statusKey) {
    case "open":
      return "bg-blue-500/15 text-blue-700 dark:bg-blue-500/20 dark:text-blue-400 border border-blue-500/20";
    case "in_progress":
      return "bg-yellow-500/15 text-yellow-700 dark:bg-yellow-500/20 dark:text-yellow-400 border border-yellow-500/20";
    case "resolved":
    case "closed":
      return "bg-green-500/15 text-green-700 dark:bg-green-500/20 dark:text-green-400 border border-green-500/20";
    case "cancelled":
      return "bg-red-500/15 text-red-700 dark:bg-red-500/20 dark:text-red-400 border border-red-500/20";
    default:
      return "bg-gray-500/15 text-gray-700 dark:bg-gray-500/20 dark:text-gray-400 border border-gray-500/20";
  }
}

function getPriorityBadgeClass(priorityKey?: string) {
  switch (priorityKey) {
    case "low":
      return "bg-gray-500/15 text-gray-600 dark:bg-gray-500/20 dark:text-gray-400 border border-gray-500/20";
    case "medium":
      return "bg-blue-500/15 text-blue-600 dark:bg-blue-500/20 dark:text-blue-400 border border-blue-500/20";
    case "high":
      return "bg-orange-500/15 text-orange-600 dark:bg-orange-500/20 dark:text-orange-400 border border-orange-500/20";
    case "urgent":
      return "bg-red-500/15 text-red-600 dark:bg-red-500/20 dark:text-red-400 border border-red-500/20";
    default:
      return "bg-gray-500/15 text-gray-600 dark:bg-gray-500/20 dark:text-gray-400 border border-gray-500/20";
  }
}

function normalizeText(value: string): string {
  return value
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-z0-9/_\s]+/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

function hasKeyword(text: string, keyword: string) {
  const normalizedText = normalizeText(text);
  const normalizedKeyword = normalizeText(keyword);
  return normalizedText.includes(normalizedKeyword);
}

// Helper: Contar campos con datos
function contarCamposConDatos(campos: ServiceField[], values: Record<string, any>): number {
  return campos.filter((campo) => {
    const valor = values[campo.key];
    return (
      valor !== undefined &&
      valor !== null &&
      valor !== "" &&
      !(Array.isArray(valor) && valor.length === 0)
    );
  }).length;
}

// Helper: Calcular estado de completitud
function _calcularEstadoServicio(
  campos: ServiceField[],
  values: Record<string, any>
): {
  estado: "sin_datos" | "en_progreso" | "completado";
  icono: typeof AlertCircle | typeof Clock3 | typeof CheckCircle2;
  clase: string;
  texto: string;
} {
  const totalCampos = campos.length;
  const camposConDatos = contarCamposConDatos(campos, values);
  const camposObligatorios = campos.filter((c) => c.isRequired);
  const camposObligatoriosCompletos = camposObligatorios.filter((campo) => {
    const valor = values[campo.key];
    return (
      valor !== undefined &&
      valor !== null &&
      valor !== "" &&
      !(Array.isArray(valor) && valor.length === 0)
    );
  }).length;

  if (totalCampos === 0) {
    return {
      estado: "sin_datos",
      icono: AlertCircle,
      clase:
        "bg-gray-500/15 text-gray-600 dark:bg-gray-500/20 dark:text-gray-400 border border-gray-500/20",
      texto: "Sin campos",
    };
  }

  if (camposConDatos === 0) {
    return {
      estado: "sin_datos",
      icono: AlertCircle,
      clase:
        "bg-gray-500/15 text-gray-600 dark:bg-gray-500/20 dark:text-gray-400 border border-gray-500/20",
      texto: "Sin datos",
    };
  }

  if (camposObligatorios.length > 0 && camposObligatoriosCompletos === camposObligatorios.length) {
    return {
      estado: "completado",
      icono: CheckCircle2,
      clase:
        "bg-green-500/15 text-green-600 dark:bg-green-500/20 dark:text-green-400 border border-green-500/20",
      texto: "Completo",
    };
  }

  return {
    estado: "en_progreso",
    icono: Clock3,
    clase:
      "bg-yellow-500/15 text-yellow-600 dark:bg-yellow-500/20 dark:text-yellow-400 border border-yellow-500/20",
    texto: "En progreso",
  };
}

// Helper: Obtener icono según tipo de campo
function _getFieldIcon(fieldType: string) {
  switch (fieldType) {
    case "text":
    case "textarea":
      return Type;
    case "number":
      return Hash;
    case "date":
    case "datetime":
      return Calendar;
    case "boolean":
      return ToggleLeft;
    case "select":
    case "multiselect":
      return List;
    case "radio":
      return Circle;
    default:
      return FileText;
  }
}

const NUMERIC_RANGES: Array<{
  keywords: string[];
  min: number;
  max: number;
  step?: number;
  label: string;
}> = [
  {
    keywords: ["temp", "temperatura", "temp_ax"],
    min: 30,
    max: 45,
    step: 0.1,
    label: "Temperatura",
  },
  {
    keywords: ["sat", "saturacion"],
    min: 50,
    max: 100,
    step: 1,
    label: "Saturación",
  },
  {
    keywords: ["fc", "frecuencia", "pulso"],
    min: 30,
    max: 220,
    step: 1,
    label: "Frecuencia cardíaca",
  },
  {
    keywords: ["fr", "resp", "frecuencia respiratoria"],
    min: 5,
    max: 60,
    step: 1,
    label: "Frecuencia respiratoria",
  },
  {
    keywords: ["dolor", "eva"],
    min: 0,
    max: 10,
    step: 1,
    label: "Dolor/EVA",
  },
  { keywords: ["glicemia"], min: 40, max: 600, step: 1, label: "Glicemia" },
  { keywords: ["peso"], min: 1, max: 300, step: 0.1, label: "Peso" },
  {
    keywords: ["talla", "altura"],
    min: 30,
    max: 250,
    step: 1,
    label: "Talla",
  },
  {
    keywords: ["ta", "presion", "p/a", "pa"],
    min: 40,
    max: 250,
    step: 1,
    label: "Presión",
  },
];

function getNumericConstraints(campo: ServiceField) {
  if (campo.fieldType !== "number") return null;
  if (campo.config?.min !== null || campo.config?.max !== null) {
    return {
      min: campo.config?.min ?? undefined,
      max: campo.config?.max ?? undefined,
      step: 0.1,
      label: campo.name || "Rango",
    };
  }
  const fieldText = `${campo.key} ${campo.name || ""}`;
  return (
    NUMERIC_RANGES.find((range) => range.keywords.some((kw) => hasKeyword(fieldText, kw))) || null
  );
}

// Helper: Calcular progreso de campos
function _calcularProgresoCampos(
  campos: ServiceField[],
  values: Record<string, any>
): {
  total: number;
  completados: number;
  obligatoriosTotal: number;
  obligatoriosCompletados: number;
  porcentaje: number;
  porcentajeObligatorios: number;
} {
  const total = campos.length;
  const completados = contarCamposConDatos(campos, values);

  const camposObligatorios = campos.filter((c) => c.isRequired);
  const obligatoriosTotal = camposObligatorios.length;
  const obligatoriosCompletados = camposObligatorios.filter((campo) => {
    const valor = values[campo.key];
    return (
      valor !== undefined &&
      valor !== null &&
      valor !== "" &&
      !(Array.isArray(valor) && valor.length === 0)
    );
  }).length;

  const porcentaje = total > 0 ? Math.round((completados / total) * 100) : 0;
  const porcentajeObligatorios =
    obligatoriosTotal > 0 ? Math.round((obligatoriosCompletados / obligatoriosTotal) * 100) : 100;

  return {
    total,
    completados,
    obligatoriosTotal,
    obligatoriosCompletados,
    porcentaje,
    porcentajeObligatorios,
  };
}

// Helper: Validar campo en tiempo real
function validarCampo(campo: ServiceField, value: any): string | null {
  // Campo obligatorio vacío
  if (campo.isRequired) {
    if (
      value === undefined ||
      value === null ||
      value === "" ||
      (Array.isArray(value) && value.length === 0)
    ) {
      return "Este campo es obligatorio";
    }
  }

  // Validaciones por tipo
  if (value && value !== "") {
    switch (campo.fieldType) {
      case "number":
        if (Number.isNaN(Number(value))) {
          return "Debe ser un número válido";
        }
        {
          const constraints = getNumericConstraints(campo);
          if (constraints) {
            const min = constraints.min;
            const max = constraints.max;
            if (
              (min !== undefined && Number(value) < min) ||
              (max !== undefined && Number(value) > max)
            ) {
              if (min !== undefined && max !== undefined) {
                return `Debe estar entre ${min} y ${max}`;
              }
              if (min !== undefined) return `Debe ser mayor o igual a ${min}`;
              if (max !== undefined) return `Debe ser menor o igual a ${max}`;
            }
          }
        }
        break;
      case "date":
      case "datetime":
        if (value && Number.isNaN(new Date(value).getTime())) {
          return "Fecha inválida";
        }
        break;
    }
  }

  return null;
}

// Helper: Verificar si un campo está completado
function _estaCampoCompletado(campo: ServiceField, values: Record<string, any>): boolean {
  const valor = values[campo.key];
  return (
    valor !== undefined &&
    valor !== null &&
    valor !== "" &&
    !(Array.isArray(valor) && valor.length === 0)
  );
}

// Helper: Obtener clase de columna según tipo de campo
function _getFieldColumnClass(fieldType: string): string {
  switch (fieldType) {
    case "textarea":
      return "md:col-span-2"; // Ancho completo
    case "boolean":
    case "date":
    case "number":
      return "md:col-span-1"; // Una columna
    default:
      return "md:col-span-1"; // Por defecto una columna
  }
}

export default function ServicioDetailClient({
  initialView = null,
}: {
  initialView?: ServiceViewPayload | null;
}) {
  const params = useParams();
  const router = useRouter();
  const { toast } = useToast();
  const [servicio, setServicio] = useState<Servicio | null>(
    (initialView?.service as Servicio | undefined) ?? null
  );
  const [campos, setCampos] = useState<ServiceField[]>(
    (initialView?.campos as ServiceField[] | undefined) ?? []
  );
  const [estados, setEstados] = useState<Estado[]>(
    (initialView?.estados as Estado[] | undefined) ?? []
  );
  const [values, setValues] = useState<Record<string, any>>(
    (initialView?.service?.values as Record<string, any> | undefined) ?? {}
  );
  const [loading, setLoading] = useState(!initialView);
  const [saving, setSaving] = useState(false);
  const [subservicios, setSubservicios] = useState<ServiceTreeItem[]>(
    (initialView?.children as ServiceTreeItem[] | undefined) ?? []
  );
  const [loadingSubservicios, setLoadingSubservicios] = useState(!initialView);
  const [subservicesError, setSubservicesError] = useState(false);
  const searchParams = useSearchParams();
  const pathname = usePathname();
  const requestedTab = searchParams.get("tab");
  const readOnly = process.env.NEXT_PUBLIC_DEMO_READ_ONLY === "1";
  const guided = searchParams.get("recorrido") === "1";
  const portfolioPath = searchParams.get("idioma") === "en" ? "/en/" : "/";
  const hemogram = guided ? subservicios.find(({ key }) => key.startsWith("DEMO-LAB-SANGRE-")) : undefined;
  const activeTab = requestedTab && subservicios.some((item) => `sub-${item.id}` === requestedTab)
    ? requestedTab
    : "principal";

  useEffect(() => {
    if (!guided || !requestedTab || activeTab !== requestedTab) return;
    document.getElementById("registros-del-servicio")?.focus();
  }, [activeTab, guided, requestedTab]);

  const onTabChange = (next: string) => {
    const nextUrl = new URL(window.location.href);
    if (next === "principal") nextUrl.searchParams.delete("tab");
    else nextUrl.searchParams.set("tab", next);
    router.replace(nextUrl.pathname + nextUrl.search, { scroll: false });
  };
  const [logOpen, setLogOpen] = useState(false);
  const [subserviciosCampos, setSubserviciosCampos] = useState<Record<number, ServiceField[]>>({});
  const [subserviciosValues, setSubserviciosValues] = useState<Record<number, Record<string, any>>>(
    {}
  );
  const [_loadingSubservicioCampos, setLoadingSubservicioCampos] = useState<
    Record<number, boolean>
  >({});
  const [_expandedSections, _setExpandedSections] = useState<Record<string, boolean>>({
    allergies: false,
    medicalHistory: false,
    contact: false,
    medical: false,
  });
  const [_savingSubservicio, setSavingSubservicio] = useState<Record<number, boolean>>({});
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  type ServiceEntryItem = {
    id: number;
    serviceId?: number;
    serviceTitle?: string | null;
    serviceKey?: string | null;
    typeId?: number | null;
    values: Record<string, any>;
    createdAt: string;
    creatorName: string | null;
  };
  const [entries, setEntries] = useState<ServiceEntryItem[]>(
    (initialView?.entries as ServiceEntryItem[] | undefined) ?? []
  );
  const [historyEntries, setHistoryEntries] = useState<ServiceEntryItem[]>([]);
  const [loadingEntries, setLoadingEntries] = useState(false);
  const [loadingHistory, setLoadingHistory] = useState(false);
  const [visibleFields, setVisibleFields] = useState<Record<string, boolean>>({});
  const [showFieldSelector, setShowFieldSelector] = useState(false);
  const [visibleFieldsByService, setVisibleFieldsByService] = useState<
    Record<number, Record<string, boolean>>
  >({});
  const [showFieldSelectorByService, setShowFieldSelectorByService] = useState<
    Record<number, boolean>
  >({});
  const [parentChain, setParentChain] = useState<Servicio[]>([]);
  const [subserviciosEntries, setSubserviciosEntries] = useState<
    Record<
      number,
      Array<{
        id: number;
        values: Record<string, any>;
        createdAt: string;
        creatorName: string | null;
      }>
    >
  >({});
  const [loadingSubserviciosEntries, setLoadingSubserviciosEntries] = useState<
    Record<number, boolean>
  >({});
  const [bootTeam, setBootTeam] = useState<DisplayTeam | null>(
    (initialView?.team as DisplayTeam | null | undefined) ?? null
  );
  const {
    data: liveTeam,
    loading: liveTeamLoading,
    error: liveTeamError,
  } = useLiveData<DisplayTeam | null>(
    !readOnly && params.id ? `/api/servicios/${params.id}/team` : null,
  );
  const team = readOnly ? bootTeam : liveTeam;
  const loadingTeam = readOnly ? false : liveTeamLoading;
  const teamError = readOnly ? false : liveTeamError;
  const [expandedEntryChanges, setExpandedEntryChanges] = useState<Record<number, boolean>>({});

  const entriesSorted = [...entries].sort(
    (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
  );
  const historySorted = [...historyEntries].sort(
    (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
  );
  const previousEntryById = new Map<number, ServiceEntryItem | null>();
  historySorted.forEach((entry) => {
    const serviceId = Number(entry.serviceId ?? params.id);
    const previousSameService = historySorted.find(
      (candidate) =>
        candidate.id !== entry.id &&
        Number(candidate.serviceId ?? params.id) === serviceId &&
        new Date(candidate.createdAt).getTime() < new Date(entry.createdAt).getTime()
    );
    previousEntryById.set(entry.id, previousSameService || null);
  });

  const RELEVANT_FIELD_KEYWORDS = [
    "temp",
    "temperatura",
    "ta",
    "presion",
    "p/a",
    "sat",
    "saturacion",
    "fc",
    "frecuencia",
    "pulso",
    "fr",
    "resp",
    "dolor",
    "eva",
    "peso",
    "talla",
    "glicemia",
    "medic",
    "medicacion",
    "farmaco",
    "dosis",
    "mg",
    "ml",
    "horario",
    "via",
    "posologia",
    "diagn",
    "cie",
    "anamnesis",
    "examen",
    "resultado",
    "alerg",
    "proced",
    "indicacion",
    "tratamiento",
  ];

  const EXCLUDED_FIELD_KEYWORDS = [
    "fecha",
    "datetime",
    "session",
    "sesion",
    "nro_sesion",
    "numero_sesion",
    "id_",
    "created",
    "updated",
    "user",
    "medico",
    "profesional",
    "firma",
    "timestamp",
    "box",
    "sala",
    "cama",
    "ordenidx",
    "orden",
    "folio",
    "correlativo",
    "tracking",
    "hora",
    "registro",
    "carga",
  ];

  const isRelevantField = (campo: ServiceField) => {
    const fieldText = `${campo.key} ${campo.name || ""}`;
    if (EXCLUDED_FIELD_KEYWORDS.some((kw) => hasKeyword(fieldText, kw))) return false;
    if (RELEVANT_FIELD_KEYWORDS.some((kw) => hasKeyword(fieldText, kw))) return true;
    if (
      campo.fieldType === "number" &&
      [
        "temp",
        "temperatura",
        "ta",
        "presion",
        "sat",
        "fc",
        "fr",
        "resp",
        "pulso",
        "dolor",
        "eva",
        "glicemia",
      ].some((kw) => hasKeyword(fieldText, kw))
    ) {
      return true;
    }
    if (
      (campo.fieldType === "select" || campo.fieldType === "radio") &&
      RELEVANT_FIELD_KEYWORDS.some((kw) => hasKeyword(fieldText, kw))
    ) {
      return true;
    }
    if (
      (campo.fieldType === "date" || campo.fieldType === "datetime") &&
      !RELEVANT_FIELD_KEYWORDS.some((kw) => hasKeyword(fieldText, kw))
    ) {
      return false;
    }
    return false;
  };

  const normalizeValue = (value: any): unknown => {
    if (value === null || value === undefined || value === "" || value === "-") return "";
    if (Array.isArray(value)) {
      return value
        .map((item) => normalizeValue(item))
        .filter((item) => item !== "")
        .sort();
    }
    if (typeof value === "number") return Number(value);
    if (typeof value === "boolean") return value;
    if (typeof value === "string") {
      const trimmed = value.trim();
      if (!trimmed || trimmed === "-") return "";
      const asNumber = Number(trimmed);
      if (!Number.isNaN(asNumber) && trimmed.match(/^-?\d+(\.\d+)?$/)) return asNumber;
      const asDate = new Date(trimmed);
      if (!Number.isNaN(asDate.getTime())) return asDate.toISOString();
      return normalizeText(trimmed);
    }
    return normalizeText(JSON.stringify(value));
  };

  const shouldIgnoreChange = (campo: ServiceField, prevValue: any, currValue: any) => {
    if (campo.fieldType === "date" || campo.fieldType === "datetime") {
      const prevDate = prevValue ? new Date(prevValue) : null;
      const currDate = currValue ? new Date(currValue) : null;
      if (
        prevDate &&
        currDate &&
        !Number.isNaN(prevDate.getTime()) &&
        !Number.isNaN(currDate.getTime()) &&
        prevDate.getTime() === currDate.getTime()
      ) {
        return true;
      }
    }
    const prevNormalized = normalizeValue(prevValue);
    const currNormalized = normalizeValue(currValue);
    if (prevNormalized === "" && currNormalized === "") return true;
    return JSON.stringify(prevNormalized) === JSON.stringify(currNormalized);
  };

  const formatFieldValue = (campo: ServiceField, value: any) => {
    if (value === undefined || value === null || value === "") return "-";
    if (campo.fieldType === "boolean") return value ? "Sí" : "No";
    if (campo.fieldType === "date") {
      const date = new Date(value);
      return Number.isNaN(date.getTime()) ? String(value) : date.toLocaleDateString("es-CL");
    }
    if (campo.fieldType === "datetime") {
      const date = new Date(value);
      return Number.isNaN(date.getTime())
        ? String(value)
        : date.toLocaleString("es-CL", {
            hour: "2-digit",
            minute: "2-digit",
          });
    }
    if (campo.fieldType === "select" || campo.fieldType === "radio") {
      const option = campo.options?.find((opt) => opt.key === value);
      return option?.label || String(value);
    }
    return String(value);
  };

  // Inicializar campos visibles (primeros 7 por defecto)
  useEffect(() => {
    if (campos.length > 0 && Object.keys(visibleFields).length === 0) {
      const initialVisible: Record<string, boolean> = {};
      campos.forEach((campo, index) => {
        initialVisible[campo.key] = index < 7;
      });
      setVisibleFields(initialVisible);
    }
  }, [campos, visibleFields]);

  const fetchSubservicios = useCallback(async () => {
    if (!params.id) return;
    try {
      setLoadingSubservicios(true);
      setSubservicesError(false);
      const res = await fetch(`/api/servicios/${params.id}/children?tree=1`);
      if (!res.ok) throw new Error("No se pudo cargar el árbol.");
      setSubservicios(await res.json());
    } catch (error) {
      console.error("Error al cargar subservicios:", error);
      setSubservicesError(true);
    } finally {
      setLoadingSubservicios(false);
    }
  }, [params.id]);

  // Usar ref para rastrear qué subservicios ya se cargaron
  const loadedCamposRef = useRef<Set<number>>(new Set());

  const fetchSubservicioCampos = useCallback(
    async (subservicioId: number) => {
      // Verificar en ref si ya se cargó
      if (loadedCamposRef.current.has(subservicioId)) return;

      // Marcar como cargado inmediatamente para evitar duplicados
      loadedCamposRef.current.add(subservicioId);

      try {
        setLoadingSubservicioCampos((prev) => ({
          ...prev,
          [subservicioId]: true,
        }));

        // Cargar el servicio completo para obtener typeId y values
        const resServicio = await fetch(`/api/servicios/${subservicioId}`);
        if (!resServicio.ok) return;

        const servicioData = await resServicio.json();
        setSubserviciosValues((prev) => ({
          ...prev,
          [subservicioId]: servicioData.values || {},
        }));

        if (servicioData.typeId) {
          const resCampos = await fetch(
            `/api/configuracion/servicios/tipos/${servicioData.typeId}/campos`
          );
          if (resCampos.ok) {
            const camposData = await resCampos.json();
            const camposUnicos = camposData.filter(
              (campo: ServiceField, index: number, self: ServiceField[]) =>
                index === self.findIndex((c) => c.id === campo.id && c.key === campo.key)
            );
            setSubserviciosCampos((prev) => ({
              ...prev,
              [subservicioId]: camposUnicos,
            }));
          }
        }
      } catch (error) {
        console.error("Error al cargar campos del subservicio:", error);
        // Si falla, remover de la ref para poder reintentarlo
        loadedCamposRef.current.delete(subservicioId);
      } finally {
        setLoadingSubservicioCampos((prev) => ({
          ...prev,
          [subservicioId]: false,
        }));
      }
    },
    [] // Sin dependencias
  );

  useEffect(() => {
    let cancelled = false;

    const loadParents = async () => {
      if (!params.id || !servicio?.parentId) {
        setParentChain([]);
        return;
      }

      const cached = takeServiceView(String(params.id));
      const fromView =
        cached?.ancestors ??
        (initialView &&
        Number((initialView.service as { id?: number } | undefined)?.id) === Number(params.id)
          ? initialView.ancestors
          : undefined);

      if (fromView) {
        const parents = fromView
          .filter((item) => Number(item.id) !== Number(params.id))
          .reverse()
          .map((item) => ({ id: item.id, title: item.title, key: item.key }) as Servicio);
        if (!cancelled) setParentChain(parents);
        return;
      }

      const res = await fetch(`/api/servicios/${params.id}/ancestors`);
      if (!res.ok) {
        if (!cancelled) setParentChain([]);
        return;
      }

      const ancestors = (await res.json()) as Array<{ id: number; title: string; key: string }>;
      const parents = ancestors
        .filter((item) => Number(item.id) !== Number(params.id))
        .reverse()
        .map((item) => ({ id: item.id, title: item.title, key: item.key }) as Servicio);

      if (!cancelled) setParentChain(parents);
    };

    void loadParents();
    return () => {
      cancelled = true;
    };
  }, [params.id, servicio?.parentId, initialView]);

  const fetchEntries = useCallback(async () => {
    if (!params.id) return;
    try {
      setLoadingEntries(true);
      const res = await fetch(`/api/servicios/${params.id}/entries`, { cache: "no-store" });
      if (res.ok) {
        const data = await res.json();
        setEntries(data);
      }
    } catch (error) {
      console.error("Error al cargar registros:", error);
    } finally {
      setLoadingEntries(false);
    }
  }, [params.id]);

  const fetchHistoryEntries = useCallback(async () => {
    if (!params.id) return;
    try {
      setLoadingHistory(true);
      const res = await fetch(`/api/servicios/${params.id}/entries?scope=tree`, {
        cache: "no-store",
      });
      if (!res.ok) throw new Error("No se pudo cargar el historial.");
      const data = (await res.json()) as ServiceEntryItem[];
      setHistoryEntries(data);

      const childIds = Array.from(
        new Set(
          data
            .map((entry) => Number(entry.serviceId))
            .filter((serviceId) => serviceId && serviceId !== Number(params.id))
        )
      );
      await Promise.all(childIds.map((serviceId) => fetchSubservicioCampos(serviceId)));
    } catch (error) {
      console.error("Error al cargar historial de registros:", error);
    } finally {
      setLoadingHistory(false);
    }
  }, [params.id, fetchSubservicioCampos]);

  // Usar ref para rastrear qué entries ya se cargaron
  const loadedEntriesRef = useRef<Set<number>>(new Set());

  const fetchSubservicioEntries = useCallback(async (subservicioId: number) => {
    // Verificar en ref si ya se cargó
    if (loadedEntriesRef.current.has(subservicioId)) return;

    // Marcar como cargado inmediatamente para evitar duplicados
    loadedEntriesRef.current.add(subservicioId);

    try {
      setLoadingSubserviciosEntries((prev) => ({
        ...prev,
        [subservicioId]: true,
      }));
      const res = await fetch(`/api/servicios/${subservicioId}/entries`);
      if (res.ok) {
        const data = await res.json();
        setSubserviciosEntries((prev) => ({
          ...prev,
          [subservicioId]: data,
        }));
      }
    } catch (error) {
      console.error("Error al cargar registros del subservicio:", error);
      // Si falla, remover de la ref para poder reintentarlo
      loadedEntriesRef.current.delete(subservicioId);
    } finally {
      setLoadingSubserviciosEntries((prev) => ({
        ...prev,
        [subservicioId]: false,
      }));
    }
  }, []);

  const fetchEstados = useCallback(async () => {
    try {
      const res = await fetch("/api/configuracion/servicios/estados");
      if (res.ok) {
        const data = await res.json();
        // Eliminar duplicados por ID y key
        const estadosUnicos = data.filter(
          (estado: Estado, index: number, self: Estado[]) =>
            index === self.findIndex((e) => e.id === estado.id && e.key === estado.key)
        );
        setEstados(estadosUnicos);
      }
    } catch (error) {
      console.error("Error al cargar estados:", error);
    }
  }, []);

  const fetchCampos = useCallback(
    async (typeId: number) => {
      try {
        const res = await fetch(`/api/configuracion/servicios/tipos/${typeId}/campos`);
        if (res.ok) {
          const data = await res.json();
          // Eliminar duplicados por ID y key como medida adicional
          const camposUnicos = data.filter(
            (campo: ServiceField, index: number, self: ServiceField[]) =>
              index === self.findIndex((c) => c.id === campo.id && c.key === campo.key)
          );
          setCampos(camposUnicos);

          // Log si hay duplicados
          if (data.length !== camposUnicos.length) {
            console.warn(
              `[Campos duplicados] Servicio ${servicio?.id}, Tipo ${typeId}: ${data.length} campos recibidos, ${camposUnicos.length} únicos`
            );
          }
        }
      } catch (error) {
        console.error("Error al cargar campos:", error);
      }
    },
    [servicio?.id]
  );

  const fetchServicio = useCallback(async () => {
    if (!params.id) return;
    try {
      setLoading(true);
      const res = await fetch(`/api/servicios/${params.id}`);
      if (!res.ok) throw new Error("No se pudo cargar el servicio");
      const data = await res.json();
      setServicio(data);
      setValues(data.values || {});

      if (data.typeId) {
        fetchCampos(data.typeId);
      }
    } catch (error) {
      console.error("Error al cargar servicio:", error);
    } finally {
      setLoading(false);
    }
  }, [params.id, fetchCampos]);

  useEffect(() => {
    if (!params.id) return;
    let cancelled = false;
    const serviceId = String(params.id);

    function applyView(data: ServiceViewPayload) {
      setServicio(data.service as Servicio);
      setValues((data.service?.values as Record<string, any>) || {});
      setSubservicios((data.children as ServiceTreeItem[]) || []);
      setEntries((data.entries as ServiceEntryItem[]) || []);
      setEstados((data.estados as Estado[]) || []);
      if (Array.isArray(data.campos)) {
        const camposUnicos = (data.campos as ServiceField[]).filter(
          (campo, index, self) =>
            index === self.findIndex((item) => item.id === campo.id && item.key === campo.key)
        );
        setCampos(camposUnicos);
      }
      if (readOnly) setBootTeam((data.team as DisplayTeam | null) ?? null);
      if (Array.isArray(data.ancestors)) {
        const parents = data.ancestors
          .filter((item) => Number(item.id) !== Number(serviceId))
          .reverse()
          .map((item) => ({ id: item.id, title: item.title, key: item.key }) as Servicio);
        setParentChain(parents);
      }
      cacheServiceView(serviceId, data);
    }

    async function loadView() {
      // Soft-nav / precarga: reutiliza payload reciente sin segunda petición.
      const cached = takeServiceView(serviceId);
      if (cached) {
        applyView(cached);
        setLoading(false);
        setLoadingSubservicios(false);
        setLoadingEntries(false);
        return;
      }

      // Primera pintura con RSC: ya hay datos; no vuelvas a pedirlos.
      if (
        initialView &&
        Number((initialView.service as { id?: number } | undefined)?.id) === Number(serviceId)
      ) {
        applyView(initialView);
        setLoading(false);
        setLoadingSubservicios(false);
        setLoadingEntries(false);
        return;
      }

      try {
        setLoading(true);
        setLoadingSubservicios(true);
        setLoadingEntries(true);
        setSubservicesError(false);
        const res = await fetch(`/api/servicios/${serviceId}/view?tree=1`, { cache: "no-store" });
        if (!res.ok) throw new Error("No se pudo cargar la ficha");
        const data = (await res.json()) as ServiceViewPayload;
        if (cancelled) return;
        applyView(data);
      } catch (error) {
        console.error("Error al cargar vista de servicio:", error);
        if (!cancelled) {
          await Promise.all([fetchServicio(), fetchEstados(), fetchSubservicios(), fetchEntries()]);
        }
      } finally {
        if (!cancelled) {
          setLoading(false);
          setLoadingSubservicios(false);
          setLoadingEntries(false);
        }
      }
    }

    void loadView();
    return () => {
      cancelled = true;
    };
    // Evitar deps de callbacks (provocaban doble /view). initialView cubre soft-nav RSC.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [params.id, initialView]);

  useEffect(() => {
    if (activeTab.startsWith("sub-")) {
      const subservicioId = parseInt(activeTab.replace("sub-", ""), 10);
      if (!Number.isNaN(subservicioId)) {
        fetchSubservicioCampos(subservicioId);
        fetchSubservicioEntries(subservicioId);
      }
    }
  }, [
    activeTab,
    fetchSubservicioCampos,
    fetchSubservicioEntries,
    // Removido: subserviciosEntries
    // La verificación ahora se hace con ref dentro de fetchSubservicioEntries
  ]);

  useEffect(() => {
    // En demo de solo lectura los registros no cambian; evita refetch al volver el foco.
    if (!params.id || readOnly) return;
    const refresh = () => {
      fetchEntries();
      if (activeTab.startsWith("sub-")) {
        const subservicioId = parseInt(activeTab.replace("sub-", ""), 10);
        if (!Number.isNaN(subservicioId)) {
          fetchSubservicioEntries(subservicioId);
        }
      }
    };
    const handleVisibility = () => {
      if (document.visibilityState === "visible") {
        refresh();
      }
    };
    window.addEventListener("focus", refresh);
    document.addEventListener("visibilitychange", handleVisibility);
    return () => {
      window.removeEventListener("focus", refresh);
      document.removeEventListener("visibilitychange", handleVisibility);
    };
  }, [activeTab, params.id, fetchEntries, fetchSubservicioEntries, readOnly]);

  useEffect(() => {
    if (!logOpen) return;
    fetchHistoryEntries();
  }, [logOpen, fetchHistoryEntries]);

  function validarCamposObligatorios(): {
    valido: boolean;
    camposFaltantes: string[];
  } {
    const camposObligatorios = campos.filter((c) => c.isRequired);
    const camposFaltantes: string[] = [];

    camposObligatorios.forEach((campo) => {
      const valor = values[campo.key];
      if (
        valor === undefined ||
        valor === null ||
        valor === "" ||
        (Array.isArray(valor) && valor.length === 0)
      ) {
        camposFaltantes.push(campo.name);
      }
    });

    return {
      valido: camposFaltantes.length === 0,
      camposFaltantes,
    };
  }

  function esEstadoCompletado(statusId: number): boolean {
    const estado = estados.find((e) => e.id === statusId);
    return isCompletedServiceStatus(estado);
  }

  async function _handleSave() {
    if (!servicio) return;

    try {
      setSaving(true);

      // Validar campos obligatorios si el servicio está en estado completado
      const estadoActualId = servicio.statusId ? Number(servicio.statusId) : null;
      if (estadoActualId && esEstadoCompletado(estadoActualId)) {
        const validacion = validarCamposObligatorios();
        if (!validacion.valido) {
          toast({
            variant: "destructive",
            title: "No se puede completar el servicio",
            description: `Debe completar los siguientes campos obligatorios:\n\n${validacion.camposFaltantes.map((campo) => `• ${campo}`).join("\n")}`,
          });
          setSaving(false);
          return;
        }
      }

      const res = await fetch(`/api/servicios/${servicio.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          title: servicio.title,
          description: servicio.description,
          statusId: servicio.statusId,
          priorityId: servicio.priorityId,
          patientId: servicio.patientId,
          values,
        }),
      });

      if (!res.ok) {
        const errorData = await res.json().catch(() => ({}));
        const errorMessage = errorData.error || "Error al guardar";
        let errorDescription = errorData.message || "";

        // Si hay hijos incompletos, mostrarlos como lista
        if (
          errorData.hijosIncompletos &&
          Array.isArray(errorData.hijosIncompletos) &&
          errorData.hijosIncompletos.length > 0
        ) {
          errorDescription =
            errorDescription ||
            "Debe completar todos los servicios hijos antes de completar este servicio.";
          errorDescription +=
            "\n\nServicios pendientes:\n" +
            errorData.hijosIncompletos.map((hijo: string) => `• ${hijo}`).join("\n");
        }

        // Si hay campos faltantes, mostrarlos como lista
        if (
          errorData.camposFaltantes &&
          Array.isArray(errorData.camposFaltantes) &&
          errorData.camposFaltantes.length > 0
        ) {
          if (errorDescription) errorDescription += "\n\n";
          errorDescription +=
            "Campos obligatorios faltantes:\n" +
            errorData.camposFaltantes.map((campo: string) => `• ${campo}`).join("\n");
        }

        toast({
          variant: "destructive",
          title: errorMessage,
          description: errorDescription || undefined,
        });
        setSaving(false);
        return;
      }

      const data = await res.json();
      setServicio((current) => current?.id === data.id ? { ...current, ...data } : current);
      toast({
        title: "Guardado",
        description: "Los cambios se han guardado correctamente",
      });
    } catch (error) {
      console.error("Error al guardar:", error);
      toast({
        variant: "destructive",
        title: "Error",
        description: error instanceof Error ? error.message : "No se pudieron guardar los cambios",
      });
    } finally {
      setSaving(false);
    }
  }

  async function handleStatusChange(newStatusId: number) {
    if (!servicio || newStatusId === servicio.statusId) return;

    try {
      setSaving(true);
      const res = await fetch(`/api/servicios/${servicio.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ statusId: newStatusId }),
      });

      if (!res.ok) {
        const errorData = await res.json().catch(() => ({}));
        const errorMessage = errorData.error || "Error al cambiar estado";
        let errorDescription = errorData.message || "";

        // Si hay hijos incompletos, mostrarlos como lista
        if (
          errorData.hijosIncompletos &&
          Array.isArray(errorData.hijosIncompletos) &&
          errorData.hijosIncompletos.length > 0
        ) {
          errorDescription =
            errorDescription ||
            "Debe completar todos los servicios hijos antes de completar este servicio.";
          errorDescription +=
            "\n\nServicios pendientes:\n" +
            errorData.hijosIncompletos.map((hijo: string) => `• ${hijo}`).join("\n");
        }

        toast({
          variant: "destructive",
          title: errorMessage,
          description: errorDescription || undefined,
        });
        setSaving(false);
        return;
      }

      const updated: Pick<Servicio, "id" | "statusId" | "updatedAt"> = await res.json();
      const status = estados.find((item) => item.id === updated.statusId);
      setServicio((current) => current?.id === updated.id
        ? { ...current, statusId: updated.statusId, updatedAt: updated.updatedAt, statusName: status?.name, statusKey: status?.key }
        : current);
      toast({
        title: "Estado actualizado",
        description: "El estado del servicio se ha actualizado correctamente",
      });
    } catch (error) {
      console.error("Error al cambiar estado:", error);
      // El error ya se maneja arriba si es un error de respuesta HTTP
      if (error instanceof Error && !error.message.includes("Error al cambiar estado")) {
        toast({
          variant: "destructive",
          title: "Error",
          description: error.message || "No se pudo cambiar el estado",
        });
      }
    } finally {
      setSaving(false);
    }
  }

  async function _handleSaveSubservicio(subservicioId: number) {
    try {
      setSavingSubservicio((prev) => ({
        ...prev,
        [subservicioId]: true,
      }));

      const subValues = subserviciosValues[subservicioId] || {};

      const res = await fetch(`/api/servicios/${subservicioId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          values: subValues,
        }),
      });

      if (!res.ok) {
        const errorData = await res.json().catch(() => ({}));
        toast({
          variant: "destructive",
          title: errorData.error || "Error al guardar",
          description: errorData.message || "No se pudieron guardar los cambios del subservicio",
        });
        return;
      }

      toast({
        title: "Guardado",
        description: "Los cambios del subservicio se han guardado correctamente",
      });
    } catch (error) {
      console.error("Error al guardar subservicio:", error);
      toast({
        variant: "destructive",
        title: "Error",
        description: error instanceof Error ? error.message : "No se pudieron guardar los cambios",
      });
    } finally {
      setSavingSubservicio((prev) => ({
        ...prev,
        [subservicioId]: false,
      }));
    }
  }

  function _renderField(
    field: ServiceField,
    customValues?: Record<string, any>,
    customSetValues?: (newValues: Record<string, any>) => void,
    disabled: boolean = false,
    fieldPrefix?: string
  ) {
    const fieldValues = customValues || values;
    const setFieldValues = customSetValues || setValues;
    const value = fieldValues[field.key] ?? "";
    const fieldId = fieldPrefix ? `${fieldPrefix}-${field.key}` : `field-${field.key}`;

    const handleChange = (newValue: any) => {
      setFieldValues({ ...fieldValues, [field.key]: newValue });

      // Validación en tiempo real (solo para el servicio principal, no subservicios)
      if (!fieldPrefix) {
        const error = validarCampo(field, newValue);
        setFieldErrors((prev) => {
          if (error) {
            return { ...prev, [field.key]: error };
          } else {
            const { [field.key]: _, ...rest } = prev;
            return rest;
          }
        });
      }
    };

    switch (field.fieldType) {
      case "text":
        return (
          <Input
            id={fieldId}
            value={value}
            onChange={(e) => handleChange(e.target.value)}
            placeholder={field.description || ""}
            disabled={disabled}
            className={
              fieldErrors[field.key] && !fieldPrefix
                ? "border-red-500 focus-visible:ring-red-500"
                : ""
            }
          />
        );

      case "textarea":
        return (
          <textarea
            id={fieldId}
            value={value}
            onChange={(e) => handleChange(e.target.value)}
            placeholder={field.description || ""}
            className={`min-h-[80px] w-full rounded-md border border-input bg-transparent px-3 py-2 text-sm shadow-xs transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:cursor-not-allowed disabled:opacity-50 ${
              fieldErrors[field.key] && !fieldPrefix
                ? "border-red-500 focus-visible:ring-red-500"
                : ""
            }`}
            disabled={disabled}
          />
        );

      case "number": {
        const constraints = getNumericConstraints(field);
        return (
          <Input
            id={fieldId}
            type="text"
            value={value}
            inputMode="decimal"
            pattern="^-?\\d*(\\.\\d+)?$"
            min={constraints?.min}
            max={constraints?.max}
            step={constraints?.step}
            onKeyDown={(e) => {
              if (["e", "E", "+", "-"].includes(e.key) && value !== "") {
                e.preventDefault();
              }
              if (["e", "E", "+"].includes(e.key)) {
                e.preventDefault();
              }
            }}
            onChange={(e) => {
              const raw = e.target.value.replace(",", ".");
              if (raw === "" || /^-?\d*(\.\d*)?$/.test(raw)) {
                const nextValue = raw === "" ? "" : Number(raw);
                if (constraints && nextValue !== "") {
                  const min = constraints.min;
                  const max = constraints.max;
                  if (
                    (min !== undefined && nextValue < min) ||
                    (max !== undefined && nextValue > max)
                  ) {
                    if (!fieldPrefix) {
                      const message =
                        min !== undefined && max !== undefined
                          ? `Debe estar entre ${min} y ${max}`
                          : min !== undefined
                            ? `Debe ser mayor o igual a ${min}`
                            : `Debe ser menor o igual a ${max}`;
                      setFieldErrors((prev) => ({
                        ...prev,
                        [field.key]: message,
                      }));
                    }
                    return;
                  }
                }
                handleChange(nextValue);
              }
            }}
            placeholder={field.description || ""}
            disabled={disabled}
            className={
              fieldErrors[field.key] && !fieldPrefix
                ? "border-red-500 focus-visible:ring-red-500"
                : ""
            }
          />
        );
      }

      case "date":
        return (
          <Input
            id={fieldId}
            type="date"
            value={
              value
                ? typeof value === "string"
                  ? value.split("T")[0]
                  : new Date(value).toISOString().split("T")[0]
                : ""
            }
            onChange={(e) => handleChange(e.target.value)}
            disabled={disabled}
            className={
              fieldErrors[field.key] && !fieldPrefix
                ? "border-red-500 focus-visible:ring-red-500"
                : ""
            }
          />
        );

      case "datetime":
        return (
          <Input
            id={fieldId}
            type="datetime-local"
            value={
              value
                ? typeof value === "string"
                  ? value.slice(0, 16)
                  : new Date(value).toISOString().slice(0, 16)
                : ""
            }
            onChange={(e) => handleChange(e.target.value)}
            disabled={disabled}
            className={
              fieldErrors[field.key] && !fieldPrefix
                ? "border-red-500 focus-visible:ring-red-500"
                : ""
            }
          />
        );

      case "boolean":
        return (
          <div className="flex items-center gap-2">
            <input
              id={fieldId}
              type="checkbox"
              checked={!!value}
              onChange={(e) => handleChange(e.target.checked)}
              className="h-4 w-4 rounded border-input bg-background dark:bg-input/30 text-primary accent-primary focus:ring-2 focus:ring-ring focus:ring-offset-2"
              disabled={disabled}
            />
            <label htmlFor={fieldId} className="text-sm text-foreground cursor-pointer">
              {value ? "Sí" : "No"}
            </label>
          </div>
        );

      case "select":
        return (
          <select
            id={fieldId}
            value={value}
            onChange={(e) => handleChange(e.target.value)}
            disabled={disabled}
            className={`flex h-9 w-full rounded-md border border-input bg-background dark:bg-input/30 px-3 py-1 text-sm text-foreground shadow-xs transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:cursor-not-allowed disabled:opacity-50 [&>option]:bg-background [&>option]:text-foreground dark:[&>option]:bg-card dark:[&>option]:text-foreground ${
              fieldErrors[field.key] && !fieldPrefix
                ? "border-red-500 focus-visible:ring-red-500"
                : ""
            }`}
          >
            <option value="">Seleccionar...</option>
            {field.options
              ?.filter((opt) => opt.isActive)
              .map((opt) => (
                <option key={opt.id} value={opt.key}>
                  {opt.label}
                </option>
              ))}
          </select>
        );

      case "multiselect": {
        const selectedValues = Array.isArray(value) ? value : value ? [value] : [];
        return (
          <div className="space-y-2">
            {field.options
              ?.filter((opt) => opt.isActive)
              .map((opt) => (
                <label key={opt.id} className="flex items-center gap-2 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={selectedValues.includes(opt.key)}
                    onChange={(e) => {
                      const newValues = e.target.checked
                        ? [...selectedValues, opt.key]
                        : selectedValues.filter((v: string) => v !== opt.key);
                      handleChange(newValues);
                    }}
                    className="h-4 w-4 rounded border-input bg-background dark:bg-input/30 text-primary accent-primary focus:ring-2 focus:ring-ring focus:ring-offset-2"
                    disabled={disabled}
                  />
                  <span className="text-sm text-foreground">{opt.label}</span>
                </label>
              ))}
          </div>
        );
      }

      case "radio":
        return (
          <div className="space-y-2">
            {field.options
              ?.filter((opt) => opt.isActive)
              .map((opt) => (
                <label key={opt.id} className="flex items-center gap-2 cursor-pointer">
                  <input
                    type="radio"
                    name={fieldId}
                    value={opt.key}
                    checked={value === opt.key}
                    onChange={(e) => handleChange(e.target.value)}
                    className="h-4 w-4 border-input bg-background dark:bg-input/30 text-primary accent-primary focus:ring-2 focus:ring-ring focus:ring-offset-2"
                    disabled={disabled}
                  />
                  <span className="text-sm text-foreground">{opt.label}</span>
                </label>
              ))}
          </div>
        );

      default:
        return (
          <Input
            id={fieldId}
            value={value}
            onChange={(e) => handleChange(e.target.value)}
            placeholder={field.description || ""}
            disabled={disabled}
            className={
              fieldErrors[field.key] && !fieldPrefix
                ? "border-red-500 focus-visible:ring-red-500"
                : ""
            }
          />
        );
    }
  }

  if (loading) {
    return (
      <div className="flex flex-col items-center justify-center py-20">
        <Loader2 className="h-8 w-8 animate-spin text-primary mb-4" />
        <p className="text-sm text-muted-foreground">Cargando servicio...</p>
      </div>
    );
  }

  if (!servicio) {
    return (
      <div className="max-w-7xl mx-auto px-4 py-20 text-center">
        <div className="space-y-3">
          <FileText className="h-12 w-12 mx-auto text-muted-foreground/50" />
          <h2 className="text-xl font-semibold text-foreground">No se encontró el servicio</h2>
          <p className="text-sm text-muted-foreground">
            El servicio que buscas no existe o fue eliminado.
          </p>
          <Button variant="outline" onClick={() => router.back()} className="mt-4">
            <ArrowLeft className="h-4 w-4 mr-2" />
            Volver
          </Button>
        </div>
      </div>
    );
  }

  return (
      <div className="max-w-7xl mx-auto px-4 py-6 space-y-6">
        <div className="flex items-center justify-between gap-2">
          <Button variant="ghost" onClick={() => router.back()} className="gap-2">
            <ArrowLeft className="h-4 w-4" />
            Volver
          </Button>
        </div>

        <div className="mb-2 flex min-w-0 flex-wrap items-center justify-between gap-x-4 gap-y-2">
          <nav
            className="flex min-w-0 flex-wrap items-center gap-2 text-sm text-muted-foreground"
            aria-label="Ruta del servicio"
          >
            <Link href="/servicios" className="hover:text-foreground transition-colors font-medium">
              Servicios
            </Link>
            {parentChain
              .slice()
              .reverse()
              .map((parent) => (
                <span key={parent.id} className="flex min-w-0 items-center gap-2">
                  <ChevronRight aria-hidden="true" className="h-4 w-4 shrink-0 text-muted-foreground/50" />
                  <Link
                    href={`/servicios/${parent.id}`}
                    className="min-w-0 max-w-md wrap-anywhere font-medium transition-colors hover:text-foreground"
                    title={parent.title}
                  >
                    {parent.title}
                  </Link>
                </span>
              ))}
            <span className="flex min-w-0 items-center gap-2">
              <ChevronRight aria-hidden="true" className="h-4 w-4 shrink-0 text-muted-foreground/50" />
              <span
                className="min-w-0 max-w-md wrap-anywhere font-medium text-foreground"
                title={servicio.title}
              >
                {servicio.title}
              </span>
            </span>
          </nav>
          <div className="flex min-w-0 flex-wrap items-center gap-x-2 gap-y-1 text-xs text-muted-foreground">
            <span className="min-w-0 wrap-anywhere font-mono">{servicio.key}</span>
            {servicio.createdAt && (
              <>
                <span aria-hidden="true">·</span>
                <span className="whitespace-nowrap">
                  {new Date(servicio.createdAt).toLocaleDateString("es-CL", {
                    day: "2-digit",
                    month: "2-digit",
                    year: "numeric",
                  })}
                </span>
              </>
            )}
          </div>
        </div>

        {guided && (
          <section aria-label="Recorrido del caso" className="space-y-3 rounded-xl border bg-secondary/50 p-4">
            <p className="text-sm font-semibold">Caso de demostración · datos ficticios</p>
            <p className="text-sm text-muted-foreground">
              La consulta reúne varios servicios. Abre el hemograma para ver sus registros y descarga el informe de la atención completa.
            </p>
            <div className="flex flex-wrap gap-2">
              {hemogram && (
                <Button asChild size="sm">
                  <Link scroll={false} href={`?recorrido=1&tab=sub-${hemogram.id}${portfolioPath === "/en/" ? "&idioma=en" : ""}`}>
                    Ver registros del hemograma
                  </Link>
                </Button>
              )}
              <Button asChild size="sm" variant="outline">
                <a href={`/api/servicios/${servicio.id}/report/pdf`}>Descargar informe consolidado</a>
              </Button>
              <Button asChild size="sm" variant="ghost">
                <Link href={portfolioPath === "/en/" ? "/dashboard?idioma=en#aporte-tecnico" : "/dashboard#aporte-tecnico"}>
                  {portfolioPath === "/en/" ? "Back to technical contribution" : "Volver al aporte técnico"}
                </Link>
              </Button>
            </div>
          </section>
        )}
        <div className="space-y-4 pb-2">
          <div className="flex flex-col gap-4 lg:flex-row lg:items-start lg:justify-between">
            <div className="min-w-0 flex-1">
              <h1 className="mb-3 wrap-anywhere text-3xl font-bold text-foreground">{servicio.title}</h1>
              <div className="flex gap-2 items-center flex-wrap mb-3">
                {servicio.priorityName && (
                  <span
                    className={`px-3 py-1 rounded-full text-xs font-medium ${getPriorityBadgeClass(servicio.priorityKey)}`}
                  >
                    {servicio.priorityName}
                  </span>
                )}
                {servicio.typeName && (
                  <span className="px-3 py-1 rounded-full text-xs font-medium bg-muted text-muted-foreground">
                    {servicio.typeName}
                  </span>
                )}
              </div>
              {servicio.description && (
                <p className="text-sm text-muted-foreground line-clamp-2">{servicio.description}</p>
              )}
            </div>
            <div className="flex min-w-0 flex-col gap-3 sm:flex-row sm:flex-wrap sm:items-end">
              <Button asChild variant="outline" className="self-start sm:self-end">
                <a href={`/api/servicios/${servicio.id}/report/pdf`}>
                  <Download aria-hidden="true" /> Descargar PDF
                </a>
              </Button>
              <div className="space-y-1.5">
                <label
                  className="text-xs font-semibold text-foreground flex items-center gap-1.5"
                  htmlFor="servicio-estado"
                >
                  <CircleDot className="h-3.5 w-3.5" />
                  Estado
                </label>
                <select
                  id="servicio-estado"
                  value={servicio.statusId ? Number(servicio.statusId) : ""}
                  onChange={(e) => {
                    const newStatusId = parseInt(e.target.value, 10);
                    if (!Number.isNaN(newStatusId)) {
                      handleStatusChange(newStatusId);
                    }
                  }}
                  disabled={saving || readOnly}
                  className="flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm text-foreground shadow-sm transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-50 [&>option]:bg-background [&>option]:text-foreground dark:[&>option]:bg-card dark:[&>option]:text-foreground"
                >
                  {estados.map((estado) => (
                    <option key={estado.id} value={estado.id}>
                      {estado.name}
                    </option>
                  ))}
                </select>
              </div>
              <div className="flex items-end gap-2">
                <div className="space-y-1.5">
                  <p className="text-xs font-medium text-muted-foreground">Acciones</p>


                  <Sheet open={logOpen} onOpenChange={setLogOpen}>
                    <SheetTrigger asChild>
                      <Button
                        variant="outline"
                        className="gap-2 h-9 shadow-sm hover:shadow transition-shadow"
                      >
                        <FileText className="h-4 w-4" />
                        Historial
                        <span className="ml-1 hidden sm:inline text-muted-foreground">
                          de registros
                        </span>
                        <span className="ml-auto hidden sm:inline-flex items-center rounded-md bg-muted px-2 py-0.5 text-[11px] text-muted-foreground">
                          {historySorted.length || entriesSorted.length}
                        </span>
                      </Button>
                    </SheetTrigger>

                    <SheetContent side="right" className="w-full sm:max-w-lg p-0">
                      {/* Header sticky + limpio */}
                      <div className="sticky top-0 z-10 bg-background/80 backdrop-blur border-b">
                        <SheetHeader className="px-6 py-5">
                          <SheetTitle className="flex items-center justify-between gap-3">
                            <div className="flex items-center gap-2 text-lg sm:text-xl">
                              <span className="inline-flex h-9 w-9 items-center justify-center rounded-lg bg-primary/10">
                                <FileText className="h-4 w-4 text-primary" />
                              </span>
                              <span>Historial de registros</span>
                            </div>
                            <span className="inline-flex items-center rounded-md bg-muted px-2 py-1 text-xs text-muted-foreground">
                              {historySorted.length}{" "}
                              {historySorted.length === 1 ? "registro" : "registros"}
                            </span>
                          </SheetTitle>

                          <p className="text-sm text-muted-foreground mt-1">
                            Incluye este servicio y sus servicios hijos. Abre un registro para ver su detalle.
                          </p>
                        </SheetHeader>
                      </div>

                      <div className="px-6 py-5">
                        {loadingHistory ? (
                          <div className="flex flex-col items-center justify-center py-16">
                            <Loader2 className="h-8 w-8 animate-spin text-primary mb-3" />
                            <p className="text-sm text-muted-foreground">Cargando registros…</p>
                          </div>
                        ) : historySorted.length === 0 ? (
                          <div className="text-center py-16">
                            <div className="mx-auto inline-flex items-center justify-center w-14 h-14 rounded-full bg-muted mb-4">
                              <FileText className="h-7 w-7 text-muted-foreground/60" />
                            </div>
                            <p className="text-sm font-medium text-foreground mb-1">
                              No hay registros
                            </p>
                            <p className="text-xs text-muted-foreground">
                              Los registros aparecerán aquí cuando se creen.
                            </p>
                          </div>
                        ) : (
                          <div className="max-h-[calc(100vh-210px)] overflow-y-auto pr-1">
                            <div className="space-y-3">
                              {historySorted.map((entry) => {
                                const entryServiceId = Number(entry.serviceId ?? params.id);
                                const isCurrentService = entryServiceId === Number(params.id);
                                const entryCampos = isCurrentService
                                  ? campos
                                  : subserviciosCampos[entryServiceId] || [];
                                const previousEntry = previousEntryById.get(entry.id);
                                const comparableChanges = previousEntry
                                  ? entryCampos
                                      .filter((campo) => isRelevantField(campo))
                                      .map((campo) => {
                                        const currentValue = entry.values?.[campo.key];
                                        const previousValue = previousEntry.values?.[campo.key];
                                        if (
                                          shouldIgnoreChange(campo, previousValue, currentValue)
                                        ) {
                                          return null;
                                        }
                                        const currentLabel = formatFieldValue(campo, currentValue);
                                        const previousLabel = formatFieldValue(
                                          campo,
                                          previousValue
                                        );
                                        if (currentLabel === previousLabel) return null;
                                        return {
                                          key: campo.key,
                                          name: campo.name,
                                          previousLabel,
                                          currentLabel,
                                        };
                                      })
                                      .filter(
                                        (item): item is NonNullable<typeof item> => item !== null
                                      )
                                  : [];

                                const camposCompletos = contarCamposConDatos(
                                  entryCampos,
                                  entry.values || {}
                                );
                                const fecha = new Date(entry.createdAt);
                                const isExpanded = expandedEntryChanges[entry.id];
                                const visibleChanges = isExpanded
                                  ? comparableChanges
                                  : comparableChanges.slice(0, 3);

                                const openEntry = () => {
                                  setLogOpen(false);
                                  router.push(`/servicios/${entryServiceId}/registros/${entry.id}`);
                                };

                                return (
                                  <div
                                    key={entry.id}
                                    role="link"
                                    tabIndex={0}
                                    onClick={openEntry}
                                    onKeyDown={(event) => {
                                      if (event.key !== "Enter" && event.key !== " ") return;
                                      event.preventDefault();
                                      openEntry();
                                    }}
                                    className="group w-full cursor-pointer text-left rounded-xl border bg-card p-4 transition
                                              hover:shadow-sm hover:border-muted-foreground/20
                                              focus:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                                  >
                                    <div className="space-y-3">
                                      <div className="flex items-start justify-between gap-3">
                                        <div className="min-w-0">
                                          <p className="font-semibold text-foreground">
                                            Registro agregado
                                          </p>
                                          <p className="mt-1 text-xs text-muted-foreground truncate">
                                            {entry.serviceTitle || servicio?.title || "Servicio"}
                                          </p>
                                          <p className="mt-1 text-xs text-muted-foreground">
                                            {camposCompletos}{" "}
                                            {camposCompletos === 1
                                              ? "campo con datos"
                                              : "campos con datos"}
                                          </p>
                                        </div>
                                        <span className="text-xs text-muted-foreground">
                                          {comparableChanges.length}{" "}
                                          {comparableChanges.length === 1 ? "cambio" : "cambios"}
                                        </span>
                                      </div>

                                      {previousEntry ? (
                                        comparableChanges.length > 0 ? (
                                          <div className="space-y-2">
                                            {visibleChanges.map((change) => (
                                              <div
                                                key={change.key}
                                                className="rounded-lg border bg-muted/30 p-3 text-xs"
                                              >
                                                <p className="font-semibold text-foreground">
                                                  {change.name}
                                                </p>
                                                <div className="mt-1 flex items-center gap-2 text-muted-foreground">
                                                  <span className="line-through truncate max-w-[150px]">
                                                    {change.previousLabel}
                                                  </span>
                                                  <span>→</span>
                                                  <span className="font-medium text-foreground truncate max-w-[160px]">
                                                    {change.currentLabel}
                                                  </span>
                                                </div>
                                              </div>
                                            ))}

                                            {comparableChanges.length > 3 && (
                                              <div className="pt-1">
                                                <Button
                                                  type="button"
                                                  variant="ghost"
                                                  size="sm"
                                                  className="h-7 px-2 text-xs"
                                                  onClick={(event) => {
                                                    event.preventDefault();
                                                    event.stopPropagation();
                                                    setExpandedEntryChanges((prev) => ({
                                                      ...prev,
                                                      [entry.id]: !prev[entry.id],
                                                    }));
                                                  }}
                                                >
                                                  {isExpanded
                                                    ? "Ver menos"
                                                    : `Ver ${comparableChanges.length - 3} más`}
                                                </Button>
                                              </div>
                                            )}
                                          </div>
                                        ) : (
                                          <p className="text-xs text-muted-foreground">
                                            Sin cambios clínicamente relevantes
                                          </p>
                                        )
                                      ) : (
                                        <p className="text-xs text-muted-foreground">
                                          Primer registro del servicio
                                        </p>
                                      )}

                                      <div className="mt-4 flex flex-wrap items-center gap-x-4 gap-y-2 border-t pt-3">
                                        <div className="flex items-center gap-2 text-xs">
                                          <Clock className="h-3.5 w-3.5 text-muted-foreground" />
                                          <span className="font-medium text-foreground">
                                            {fecha.toLocaleDateString("es-CL", {
                                              day: "2-digit",
                                              month: "2-digit",
                                              year: "numeric",
                                            })}{" "}
                                            •{" "}
                                            {fecha.toLocaleTimeString("es-CL", {
                                              hour: "2-digit",
                                              minute: "2-digit",
                                            })}
                                          </span>
                                        </div>

                                        <div className="flex items-center gap-2 text-xs min-w-0">
                                          <User className="h-3.5 w-3.5 text-muted-foreground" />
                                          <span className="font-medium text-foreground truncate">
                                            {entry.creatorName || "Usuario desconocido"}
                                          </span>
                                        </div>
                                      </div>
                                    </div>
                                  </div>
                                );
                              })}
                            </div>
                          </div>
                        )}
                      </div>
                    </SheetContent>
                  </Sheet>
                </div>
              </div>
            </div>
          </div>
          <Card className="border-2">
            <CardContent className="pt-4 pb-4">
              {(() => {
                // Priorizar datos del resumen si están disponibles
                const resumenPaciente = (servicio.values as any)?.resumen?.paciente;
                const pacienteData = resumenPaciente || servicio.patient;

                if (!pacienteData && !servicio.patient) {
                  return (
                    <div className="text-center py-4">
                      <p className="text-sm text-muted-foreground">No hay paciente asignado</p>
                    </div>
                  );
                }

                // Helper para obtener valor, priorizando resumen pero manejando "-" correctamente
                const getValue = (resumenVal: any, patientVal: any) => {
                  if (resumenVal !== null && resumenVal !== undefined) return resumenVal;
                  return patientVal ?? null;
                };

                // Helper para mostrar valor, manejando "-" explícitamente
                const displayValue = (val: any) => {
                  if (val === null || val === undefined || val === "") return "-";
                  return val;
                };

                const nombre = getValue(
                  resumenPaciente?.nombre,
                  servicio.patient
                    ? `${servicio.patient.firstName ?? ""} ${servicio.patient.lastName ?? ""}`.trim()
                    : null
                );
                const rut = getValue(resumenPaciente?.rut, servicio.patient?.rut);
                const fechaNacimiento = getValue(
                  resumenPaciente?.fechaNacimiento,
                  servicio.patient?.dateOfBirth
                );
                const genero = getValue(resumenPaciente?.genero, servicio.patient?.gender);
                const telefono = getValue(resumenPaciente?.telefono, servicio.patient?.phoneMobile);
                const email = getValue(resumenPaciente?.email, servicio.patient?.email);
                const numeroHistoria = getValue(
                  resumenPaciente?.numeroHistoria,
                  servicio.patient?.medicalRecordNumber
                );
                const tipoSangre = getValue(
                  resumenPaciente?.tipoSangre,
                  servicio.patient?.bloodType
                );
                const prevision = getValue(resumenPaciente?.prevision, servicio.patient?.insurance);
                const alergias = getValue(resumenPaciente?.alergias, servicio.patient?.allergies);
                const antecedentes = getValue(
                  resumenPaciente?.antecedentes,
                  servicio.patient?.medicalHistory
                );

                return (
                  <div className="space-y-3">
                    {/* Fila 1: Datos básicos (4 columnas) */}
                    <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
                      <div className="space-y-1">
                        <p className="text-xs font-semibold text-muted-foreground uppercase tracking-wide">
                          Paciente
                        </p>
                        <p className="text-sm text-foreground font-medium">
                          {nombre || "No disponible"}
                        </p>
                      </div>
                      <div className="space-y-1">
                        <p className="text-xs font-semibold text-muted-foreground uppercase tracking-wide">
                          RUT
                        </p>
                        <p className="text-sm text-foreground">{displayValue(rut)}</p>
                      </div>
                      <div className="space-y-1">
                        <p className="text-xs font-semibold text-muted-foreground uppercase tracking-wide">
                          Fecha Nac.
                        </p>
                        <p className="text-sm text-foreground">
                          {fechaNacimiento && fechaNacimiento !== "-"
                            ? (() => {
                                const fechaNac = new Date(fechaNacimiento);
                                if (Number.isNaN(fechaNac.getTime())) return "-";
                                const hoy = new Date();
                                const edad = hoy.getFullYear() - fechaNac.getFullYear();
                                const mesDiff = hoy.getMonth() - fechaNac.getMonth();
                                const edadAjustada =
                                  mesDiff < 0 ||
                                  (mesDiff === 0 && hoy.getDate() < fechaNac.getDate())
                                    ? edad - 1
                                    : edad;
                                return `${fechaNac.toLocaleDateString("es-CL")} (${edadAjustada} años)`;
                              })()
                            : displayValue(fechaNacimiento)}
                        </p>
                      </div>
                      <div className="space-y-1">
                        <p className="text-xs font-semibold text-muted-foreground uppercase tracking-wide">
                          Género
                        </p>
                        <p className="text-sm text-foreground capitalize">{displayValue(genero)}</p>
                      </div>
                    </div>

                    {/* Fila 2: Contacto y datos médicos (6 columnas) */}
                    <div className="grid grid-cols-2 md:grid-cols-6 gap-4 pt-2 border-t">
                      <div className="space-y-1">
                        <p className="text-xs font-semibold text-muted-foreground uppercase tracking-wide">
                          Teléfono
                        </p>
                        <p className="text-sm text-foreground">{displayValue(telefono)}</p>
                      </div>
                      <div className="space-y-1 md:col-span-2">
                        <p className="text-xs font-semibold text-muted-foreground uppercase tracking-wide">
                          Email
                        </p>
                        <p className="text-sm text-foreground truncate">{displayValue(email)}</p>
                      </div>
                      <div className="space-y-1">
                        <p className="text-xs font-semibold text-muted-foreground uppercase tracking-wide">
                          N° Historia
                        </p>
                        <p className="text-sm text-foreground">{displayValue(numeroHistoria)}</p>
                      </div>
                      <div className="space-y-1">
                        <p className="text-xs font-semibold text-muted-foreground uppercase tracking-wide">
                          Tipo sangre
                        </p>
                        <p className="text-sm text-foreground">{displayValue(tipoSangre)}</p>
                      </div>
                      <div className="space-y-1">
                        <p className="text-xs font-semibold text-muted-foreground uppercase tracking-wide">
                          Previsión
                        </p>
                        <p className="text-sm text-foreground">{displayValue(prevision)}</p>
                      </div>
                    </div>

                    {/* Fila 3: Información adicional (2 columnas) */}
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4 pt-2 border-t">
                      <div className="space-y-1">
                        <p className="text-xs font-semibold text-muted-foreground uppercase tracking-wide">
                          Alergias
                        </p>
                        <p className="text-sm text-foreground line-clamp-2">
                          {displayValue(alergias)}
                        </p>
                      </div>
                      <div className="space-y-1">
                        <p className="text-xs font-semibold text-muted-foreground uppercase tracking-wide">
                          Antecedentes
                        </p>
                        <p className="text-sm text-foreground line-clamp-2">
                          {displayValue(antecedentes)}
                        </p>
                      </div>
                    </div>
                  </div>
                );
              })()}
            </CardContent>
          </Card>

          {/* Equipo de Trabajo */}
          <Card className="border-2">
            <CardContent className="pt-4 pb-4">
              {loadingTeam ? (
                <div className="flex items-center justify-center py-4">
                  <Loader2 className="h-4 w-4 animate-spin text-muted-foreground" />
                </div>
              ) : (
                teamError && team === undefined ? (
                  <output className="text-sm text-muted-foreground">No se pudo cargar el equipo. Se volverá a intentar automáticamente.</output>
                ) : <TeamDisplay team={team ?? null} />
              )}
            </CardContent>
          </Card>
        </div>

        {/* Árbol de selección y registros de la atención */}
        <div className="w-full">
          <Card className="border-2">
            <CardHeader id="arbol-de-servicios" className="scroll-mt-24 border-b pb-5">
              {loadingSubservicios ? (
                <output className="text-sm text-muted-foreground">Cargando el árbol de servicios…</output>
              ) : subservicesError ? (
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <output className="text-sm text-muted-foreground">El árbol de servicios no pudo cargarse.</output>
                  <Button type="button" variant="outline" size="sm" onClick={fetchSubservicios}>Volver a intentar</Button>
                </div>
              ) : (
                <ServiceTree
                  key={servicio.id}
                  servicios={[{ ...servicio, parentId: null }, ...subservicios]}
                  selection={{
                    activeId: activeTab === "principal" ? servicio.id : Number(activeTab.slice(4)),
                    onSelect: (id) => onTabChange(id === servicio.id ? "principal" : `sub-${id}`),
                    panelId: "registros-del-servicio",
                  }}
                />
              )}
            </CardHeader>
            {activeTab === "principal" && (
            <section aria-label="Registros de la atención" id="registros-del-servicio" className="mt-0 scroll-mt-24" tabIndex={-1}>
              <CardHeader className="pb-3 pt-0">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <CardTitle className="text-lg flex items-center gap-2">
                    <FileText className="h-5 w-5" />
                    Registros ({entries.length})
                  </CardTitle>
                  <div className="flex flex-wrap gap-2">
                    <Button
                      variant="default"
                      size="sm"
                      data-demo-write=""
                      onClick={() => router.push(`/servicios/${params.id}/registros/nuevo`)}
                      className="gap-2"
                    >
                      <FileText className="h-4 w-4" />
                      Agregar registro
                    </Button>
                    {entries.length > 0 && campos.length > 0 && (
                      <Sheet open={showFieldSelector} onOpenChange={setShowFieldSelector}>
                        <SheetTrigger asChild>
                          <Button variant="outline" size="sm" className="gap-2">
                            <Settings className="h-4 w-4" />
                            Ajustar columnas
                          </Button>
                        </SheetTrigger>
                        <SheetContent side="right" className="w-full sm:max-w-md">
                          <SheetHeader className="pb-3 border-b">
                            <SheetTitle className="flex items-center gap-2">
                              <Settings className="h-5 w-5 text-primary" />
                              Ajustar columnas
                            </SheetTitle>
                          </SheetHeader>

                          <div className="mt-4 space-y-4 px-1">
                            <div className="flex gap-2 pb-3 border-b px-2">
                              <Button
                                variant="outline"
                                size="sm"
                                onClick={() => {
                                  const allSelected: Record<string, boolean> = {};
                                  campos.forEach((campo) => {
                                    allSelected[campo.key] = true;
                                  });
                                  setVisibleFields(allSelected);
                                }}
                                className="flex-1"
                              >
                                Seleccionar todo
                              </Button>
                              <Button
                                variant="outline"
                                size="sm"
                                onClick={() => {
                                  const allUnselected: Record<string, boolean> = {};
                                  campos.forEach((campo) => {
                                    allUnselected[campo.key] = false;
                                  });
                                  setVisibleFields(allUnselected);
                                }}
                                className="flex-1"
                              >
                                Limpiar todo
                              </Button>
                            </div>

                            <div className="text-xs text-muted-foreground px-2">
                              {Object.values(visibleFields).filter(Boolean).length} de{" "}
                              {campos.length} campos seleccionados
                            </div>

                            <div className="space-y-1 max-h-[calc(100vh-280px)] overflow-y-auto pr-1">
                              {campos.map((campo) => (
                                <label
                                  key={campo.id}
                                  className="flex items-start gap-3 cursor-pointer px-3 py-2 rounded-md hover:bg-muted/50 transition-colors group"
                                >
                                  <input
                                    type="checkbox"
                                    checked={visibleFields[campo.key] || false}
                                    onChange={(e) => {
                                      setVisibleFields((prev) => ({
                                        ...prev,
                                        [campo.key]: e.target.checked,
                                      }));
                                    }}
                                    className="h-4 w-4 mt-0.5 rounded border-input bg-background dark:bg-input/30 text-primary accent-primary focus:ring-2 focus:ring-ring focus:ring-offset-2"
                                  />
                                  <div className="flex-1 min-w-0">
                                    <p className="text-sm font-medium text-foreground truncate">
                                      {campo.name}
                                    </p>
                                    {campo.description && (
                                      <p className="text-xs text-muted-foreground line-clamp-1 mt-0.5">
                                        {campo.description}
                                      </p>
                                    )}
                                  </div>
                                </label>
                              ))}
                            </div>
                          </div>
                        </SheetContent>
                      </Sheet>
                    )}
                  </div>
                </div>
              </CardHeader>
              {entries.length > 0 && (
                <CardContent>
                  <div className="overflow-x-auto">
                    <table className="w-full text-sm table-fixed">
                      <colgroup>
                        <col className="w-24" />
                        {campos
                          .filter((campo) => visibleFields[campo.key])
                          .map((campo, idx) => (
                            <col
                              key={`col-${campo.id}-${idx}`}
                              className="w-[150px] min-w-[120px] max-w-[200px]"
                            />
                          ))}
                        <col className="w-[140px]" />
                        <col className="w-[140px]" />
                      </colgroup>
                      <thead>
                        <tr className="border-b">
                          <th className="text-left py-2 px-3 font-semibold text-muted-foreground">
                            Registro
                          </th>
                          {campos
                            .filter((campo) => visibleFields[campo.key])
                            .map((campo) => (
                              <th
                                key={campo.id}
                                className="text-left py-2 px-3 font-semibold text-muted-foreground truncate"
                                title={campo.name}
                              >
                                {campo.name}
                              </th>
                            ))}
                          <th className="text-left py-2 px-3 font-semibold text-muted-foreground">
                            Fecha
                          </th>
                          <th className="text-left py-2 px-3 font-semibold text-muted-foreground">
                            Creado por
                          </th>
                        </tr>
                      </thead>
                      <tbody>
                        {entries.map((entry, index) => (
                          <tr
                            key={entry.id}
                            onClick={() =>
                              router.push(`/servicios/${params.id}/registros/${entry.id}`)
                            }
                            className="border-b hover:bg-muted/50 cursor-pointer transition-colors"
                          >
                            <td className="py-2 px-3">
                              <Link href={`/servicios/${params.id}/registros/${entry.id}`}
                                onClick={(event) => event.stopPropagation()} aria-label={`${readOnly ? "Ver" : "Editar"} registro ${index + 1}`}
                                className="whitespace-nowrap font-medium text-primary underline-offset-4 hover:underline">
                                {readOnly ? "Ver" : "Editar"} {index + 1}
                              </Link>
                            </td>
                            {campos
                              .filter((campo) => visibleFields[campo.key])
                              .map((campo) => {
                                const valor = entry.values?.[campo.key];
                                const valorMostrar =
                                  valor !== undefined && valor !== null && valor !== ""
                                    ? String(valor)
                                    : "-";
                                return (
                                  <td
                                    key={campo.id}
                                    className="py-2 px-3 text-foreground truncate overflow-hidden"
                                    title={valorMostrar}
                                  >
                                    {valorMostrar}
                                  </td>
                                );
                              })}
                            <td className="py-2 px-3 text-foreground whitespace-nowrap">
                              {new Date(entry.createdAt).toLocaleDateString("es-CL", {
                                day: "2-digit",
                                month: "2-digit",
                                year: "numeric",
                                hour: "2-digit",
                                minute: "2-digit",
                              })}
                            </td>
                            <td
                              className="py-2 px-3 text-foreground truncate overflow-hidden"
                              title={entry.creatorName || "-"}
                            >
                              {entry.creatorName || "-"}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </CardContent>
              )}
              {entries.length === 0 && !loadingEntries && (
                <CardContent>
                  <div className="text-center py-8">
                    <FileText className="h-12 w-12 mx-auto text-muted-foreground/50 mb-3" />
                    <p className="text-sm font-medium text-foreground">No hay registros</p>
                    <p className="text-xs text-muted-foreground mt-1">
                      Los registros aparecerán aquí cuando se creen
                    </p>
                  </div>
                </CardContent>
              )}
              {loadingEntries && (
                <CardContent>
                  <div className="text-center py-8">
                    <Loader2 className="h-8 w-8 animate-spin text-primary mx-auto mb-3" />
                    <p className="text-sm text-muted-foreground">Cargando registros...</p>
                  </div>
                </CardContent>
              )}
            </section>
            )}

            {subservicios.filter((sub) => activeTab === `sub-${sub.id}`).map(({ id: serviceId, title: serviceTitle }) => {
                const subCampos = subserviciosCampos[serviceId] || [];
                const subEntries = subserviciosEntries[serviceId] || [];
                const isLoadingEntries = loadingSubserviciosEntries[serviceId];
                const visibleSubFields = visibleFieldsByService[serviceId];
                const subCamposVisible = visibleSubFields
                  ? subCampos.filter((campo) => visibleSubFields[campo.key])
                  : subCampos.slice(0, 5);
                const selectedCount = visibleSubFields
                  ? Object.values(visibleSubFields).filter(Boolean).length
                  : Math.min(5, subCampos.length);

                return (
                  <section key={serviceId} aria-label={`Registros de ${serviceTitle}`} id="registros-del-servicio" className="mt-0 scroll-mt-24" tabIndex={-1}>
                    <CardHeader className="pb-3 pt-0">
                      <div className="flex flex-wrap items-center justify-between gap-3">
                        <CardTitle className="text-lg flex items-center gap-2">
                          <FileText className="h-5 w-5" />
                          Registros de {serviceTitle} ({subEntries.length})
                        </CardTitle>
                        <div className="flex flex-wrap gap-2">
                          <Button asChild variant="outline" size="sm">
                            <Link href={`/servicios/${serviceId}`}>Abrir ficha del servicio</Link>
                          </Button>
                          <Button
                            variant="default"
                            size="sm"
                            data-demo-write=""
                            onClick={() => router.push(`/servicios/${serviceId}/registros/nuevo`)}
                            className="gap-2"
                          >
                            <FileText className="h-4 w-4" />
                            Agregar registro
                          </Button>
                          {subEntries.length > 0 && subCampos.length > 0 && (
                            <Sheet
                              open={!!showFieldSelectorByService[serviceId]}
                              onOpenChange={(open) => {
                                setShowFieldSelectorByService((prev) => ({
                                  ...prev,
                                  [serviceId]: open,
                                }));
                                if (open && !visibleFieldsByService[serviceId]) {
                                  const initialVisible: Record<string, boolean> = {};
                                  subCampos.forEach((campo, index) => {
                                    initialVisible[campo.key] = index < 5;
                                  });
                                  setVisibleFieldsByService((prev) => ({
                                    ...prev,
                                    [serviceId]: initialVisible,
                                  }));
                                }
                              }}
                            >
                              <SheetTrigger asChild>
                                <Button variant="outline" size="sm" className="gap-2">
                                  <Settings className="h-4 w-4" />
                                  Ajustar columnas
                                </Button>
                              </SheetTrigger>
                              <SheetContent side="right" className="w-full sm:max-w-md">
                                <SheetHeader className="pb-3 border-b">
                                  <SheetTitle className="flex items-center gap-2">
                                    <Settings className="h-5 w-5 text-primary" />
                                    Ajustar columnas
                                  </SheetTitle>
                                </SheetHeader>
                                <div className="mt-4 space-y-4 px-1">
                                  <div className="flex gap-2 pb-3 border-b px-2">
                                    <Button
                                      variant="outline"
                                      size="sm"
                                      onClick={() => {
                                        const allSelected: Record<string, boolean> = {};
                                        subCampos.forEach((campo) => {
                                          allSelected[campo.key] = true;
                                        });
                                        setVisibleFieldsByService((prev) => ({
                                          ...prev,
                                          [serviceId]: allSelected,
                                        }));
                                      }}
                                      className="flex-1"
                                    >
                                      Seleccionar todo
                                    </Button>
                                    <Button
                                      variant="outline"
                                      size="sm"
                                      onClick={() => {
                                        const allUnselected: Record<string, boolean> = {};
                                        subCampos.forEach((campo) => {
                                          allUnselected[campo.key] = false;
                                        });
                                        setVisibleFieldsByService((prev) => ({
                                          ...prev,
                                          [serviceId]: allUnselected,
                                        }));
                                      }}
                                      className="flex-1"
                                    >
                                      Limpiar todo
                                    </Button>
                                  </div>
                                  <div className="text-xs text-muted-foreground px-2">
                                    {selectedCount} de {subCampos.length} campos seleccionados
                                  </div>
                                  <div className="space-y-1 max-h-[calc(100vh-280px)] overflow-y-auto pr-1">
                                    {subCampos.map((campo, index) => {
                                      const checked =
                                        visibleFieldsByService[serviceId]?.[campo.key] ?? index < 5;
                                      return (
                                        <label
                                          key={campo.id}
                                          className="flex items-start gap-3 cursor-pointer px-3 py-2 rounded-md hover:bg-muted/50 transition-colors group"
                                        >
                                          <input
                                            type="checkbox"
                                            checked={checked}
                                            onChange={(e) => {
                                              setVisibleFieldsByService((prev) => ({
                                                ...prev,
                                                [serviceId]: {
                                                  ...(prev[serviceId] || {}),
                                                  [campo.key]: e.target.checked,
                                                },
                                              }));
                                            }}
                                            className="h-4 w-4 mt-0.5 rounded border-input bg-background dark:bg-input/30 text-primary accent-primary focus:ring-2 focus:ring-ring focus:ring-offset-2"
                                          />
                                          <div className="flex-1 min-w-0">
                                            <p className="text-sm font-medium text-foreground truncate">
                                              {campo.name}
                                            </p>
                                            {campo.description && (
                                              <p className="text-xs text-muted-foreground line-clamp-1 mt-0.5">
                                                {campo.description}
                                              </p>
                                            )}
                                          </div>
                                        </label>
                                      );
                                    })}
                                  </div>
                                </div>
                              </SheetContent>
                            </Sheet>
                          )}
                          <Button variant="outline" size="sm" asChild>
                            <Link href={`/servicios/${serviceId}`}>Ver servicio completo</Link>
                          </Button>
                        </div>
                      </div>
                    </CardHeader>
                    {subEntries.length > 0 && (
                      <CardContent>
                        <div className="overflow-x-auto">
                          <table className="w-full text-sm table-fixed">
                            <colgroup>
                              <col className="w-24" />
                              {subCamposVisible.map((campo, idx) => (
                                <col
                                  key={`col-${campo.id}-${idx}`}
                                  className="w-[150px] min-w-[120px] max-w-[200px]"
                                />
                              ))}
                              <col className="w-[140px]" />
                              <col className="w-[140px]" />
                            </colgroup>
                            <thead>
                              <tr className="border-b">
                                <th className="text-left py-2 px-3 font-semibold text-muted-foreground">
                                  Registro
                                </th>
                                {subCamposVisible.map((campo) => (
                                  <th
                                    key={campo.id}
                                    className="text-left py-2 px-3 font-semibold text-muted-foreground truncate"
                                    title={campo.name}
                                  >
                                    {campo.name}
                                  </th>
                                ))}
                                <th className="text-left py-2 px-3 font-semibold text-muted-foreground">
                                  Fecha
                                </th>
                                <th className="text-left py-2 px-3 font-semibold text-muted-foreground">
                                  Creado por
                                </th>
                              </tr>
                            </thead>
                            <tbody>
                              {subEntries.map((entry, index) => (
                                <tr
                                  key={entry.id}
                                  onClick={() =>
                                    router.push(`/servicios/${serviceId}/registros/${entry.id}`)
                                  }
                                  className="border-b hover:bg-muted/50 cursor-pointer transition-colors"
                                >
                                  <td className="py-2 px-3">
                                    <Link href={`/servicios/${serviceId}/registros/${entry.id}`}
                                      onClick={(event) => event.stopPropagation()} aria-label={`${readOnly ? "Ver" : "Editar"} registro ${index + 1}`}
                                      className="whitespace-nowrap font-medium text-primary underline-offset-4 hover:underline">
                                      {readOnly ? "Ver" : "Editar"} {index + 1}
                                    </Link>
                                  </td>
                                  {subCamposVisible.map((campo) => {
                                    const valor = entry.values?.[campo.key];
                                    const valorMostrar =
                                      valor !== undefined && valor !== null && valor !== ""
                                        ? String(valor)
                                        : "-";
                                    return (
                                      <td
                                        key={campo.id}
                                        className="py-2 px-3 text-foreground truncate overflow-hidden"
                                        title={valorMostrar}
                                      >
                                        {valorMostrar}
                                      </td>
                                    );
                                  })}
                                  <td className="py-2 px-3 text-foreground whitespace-nowrap">
                                    {new Date(entry.createdAt).toLocaleDateString("es-CL", {
                                      day: "2-digit",
                                      month: "2-digit",
                                      year: "numeric",
                                      hour: "2-digit",
                                      minute: "2-digit",
                                    })}
                                  </td>
                                  <td
                                    className="py-2 px-3 text-foreground truncate overflow-hidden"
                                    title={entry.creatorName || "-"}
                                  >
                                    {entry.creatorName || "-"}
                                  </td>
                                </tr>
                              ))}
                            </tbody>
                          </table>
                        </div>
                      </CardContent>
                    )}
                    {subEntries.length === 0 && !isLoadingEntries && (
                      <CardContent>
                        <div className="text-center py-8">
                          <FileText className="h-12 w-12 mx-auto text-muted-foreground/50 mb-3" />
                          <p className="text-sm font-medium text-foreground">No hay registros</p>
                          <p className="text-xs text-muted-foreground mt-1">
                            Los registros aparecerán aquí cuando se creen
                          </p>
                        </div>
                      </CardContent>
                    )}
                    {isLoadingEntries && (
                      <CardContent>
                        <div className="text-center py-8">
                          <Loader2 className="h-8 w-8 animate-spin text-primary mx-auto mb-3" />
                          <p className="text-sm text-muted-foreground">Cargando registros...</p>
                        </div>
                      </CardContent>
                    )}
                  </section>
                );
            })}
          </Card>
        </div>
      </div>
  );
}
