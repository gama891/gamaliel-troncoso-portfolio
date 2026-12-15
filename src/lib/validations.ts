import { z } from "zod";

// Función para validar RUT chileno
function validarRUT(rut: string): boolean {
  if (!rut || rut.trim() === "") return true; // Permitir vacío si es opcional

  // Limpiar el RUT (quitar puntos y guiones)
  const rutLimpio = rut.replace(/\./g, "").replace(/-/g, "").toUpperCase();

  // Verificar formato básico (8-9 dígitos + dígito verificador)
  if (!/^\d{7,8}[0-9K]$/.test(rutLimpio)) {
    return false;
  }

  const cuerpo = rutLimpio.slice(0, -1);
  const dv = rutLimpio.slice(-1);

  // Calcular dígito verificador
  let suma = 0;
  let multiplicador = 2;

  for (let i = cuerpo.length - 1; i >= 0; i--) {
    suma += parseInt(cuerpo[i], 10) * multiplicador;
    multiplicador = multiplicador === 7 ? 2 : multiplicador + 1;
  }

  const resto = suma % 11;
  const dvCalculado = resto < 2 ? resto.toString() : (11 - resto).toString();
  const dvEsperado = dvCalculado === "10" ? "K" : dvCalculado;

  return dv === dvEsperado;
}

// Schema de validación para paciente
export const pacienteSchema = z.object({
  rut: z
    .string()
    .optional()
    .refine((val) => !val || validarRUT(val), {
      message: "RUT inválido. Formato: 12.345.678-9",
    }),
  pasaporte: z.string().max(50, "El pasaporte es demasiado largo").optional(),
  nombres: z.string().trim().min(1, "El nombre es requerido").max(100, "El nombre es demasiado largo"),
  apellidoPaterno: z
    .string()
    .trim()
    .min(1, "El apellido paterno es requerido")
    .max(100, "El apellido es demasiado largo"),
  apellidoMaterno: z.string().trim().max(100, "El apellido es demasiado largo").optional(),
  fechaNacimiento: z.iso.date("Ingresa una fecha de nacimiento válida"),
  sexo: z.enum(["", "masculino", "femenino", "otro"]).optional(),
  estadoCivil: z.enum(["", "soltero", "casado", "divorciado", "viudo"]).optional(),
  telefonoMovil: z.string().max(20, "El teléfono es demasiado largo").optional(),
  telefonoFijo: z.string().max(20, "El teléfono es demasiado largo").optional(),
  email: z
    .string()
    .max(255, "El email es demasiado largo")
    .optional()
    .refine((val) => !val || val === "" || z.string().email().safeParse(val).success, {
      message: "Email inválido",
    }),
  direccion: z.string().max(255, "La dirección es demasiado larga").optional(),
  comuna: z.string().max(100, "La comuna es demasiado larga").optional(),
  ciudad: z.string().max(100, "La ciudad es demasiado larga").optional(),
  region: z.string().max(100, "La región es demasiado larga").optional(),
  numeroFicha: z.string().max(50, "El número de ficha es demasiado largo").optional(),
  prevision: z.enum(["", "FONASA", "ISAPRE", "PARTICULAR"]).optional(),
  grupoSanguineo: z.enum(["", "A+", "A-", "B+", "B-", "AB+", "AB-", "O+", "O-"]).optional(),
  alergias: z.string().optional(),
  antecedentes: z.string().optional(),
  contactoEmergenciaNombre: z.string().max(150, "El nombre es demasiado largo").optional(),
  contactoEmergenciaTelefono: z.string().max(20, "El teléfono es demasiado largo").optional(),
});

// Schema para checklist preoperatorio
export const preOpChecklistSchema = z.object({
  casoId: z.number(),
  consentimientoFirmado: z.boolean(),
  horasAyuno: z.number().int().min(0).optional(),
  profilaxisAntibiotica: z.boolean(),
  horaProfilaxis: z.string().optional(),
  dosisProfilaxis: z.string().max(100).optional(),
  alergiasVerificadas: z.boolean(),
  sitioVerificado: z.boolean(),
  identidadVerificada: z.boolean(),
});

// Schema para safety check
export const safetyCheckSchema = z.object({
  casoId: z.number(),
  tipo: z.enum(["inicio", "final"]),
  identidadConfirmada: z.boolean(),
  sitioConfirmado: z.boolean(),
  procedimientoConfirmado: z.boolean(),
  gasasInicio: z.number().int().min(0).optional(),
  compresasInicio: z.number().int().min(0).optional(),
  gasasFinal: z.number().int().min(0).optional(),
  compresasFinal: z.number().int().min(0).optional(),
  recuentoCorrecto: z.boolean(),
});

// Schema para escala de Aldrete
export const aldreteScoreSchema = z.object({
  casoId: z.number(),
  conciencia: z.number().int().min(0).max(2),
  color: z.number().int().min(0).max(2),
  respiracion: z.number().int().min(0).max(2),
  circulacion: z.number().int().min(0).max(2),
  motilidad: z.number().int().min(0).max(2),
});

// Schema para signos vitales
export const vitalSignsSchema = z.object({
  casoId: z.number(),
  presionArterialSistolica: z.number().int().min(0).optional(),
  presionArterialDiastolica: z.number().int().min(0).optional(),
  frecuenciaCardiaca: z.number().int().min(0).optional(),
  saturacionOxigeno: z.number().int().min(0).max(100).optional(),
  temperatura: z.number().min(0).max(50).optional(),
});

// Schema para balance hídrico
export const fluidBalanceSchema = z.object({
  casoId: z.number(),
  tipo: z.enum(["ingreso", "egreso"]),
  categoria: z.string().min(1).max(100),
  cantidad: z.number().min(0),
});

// Schema para registros clínicos
export const clinicalRecordSchema = z.object({
  casoId: z.number(),
  tipo: z.enum(["evolution_note", "nursing_note", "kinesiology_note", "other"]),
  contenido: z.string().min(1),
  metadata: z.record(z.string(), z.any()).optional(),
});

// Schema para uso de inventario
export const inventoryUsageSchema = z.object({
  casoId: z.number(),
  deviceName: z.string().min(1).max(255),
  batchNumber: z.string().max(100).optional(),
  serialNumber: z.string().max(100).optional(),
  quantity: z.number().int().min(1).default(1),
});

// Schema para equipo médico
export const medicalTeamSchema = z.object({
  casoId: z.number(),
  userId: z.string().min(1),
  rol: z.enum(["Cirujano Principal", "Anestesista", "Enfermera", "Arsenalera"]),
});

// Schema de validación para caso (compatibilidad con tests)
export const casoSchema = z.object({
  titulo: z.string().min(1, "El título es requerido"),
  estado: z.string().min(1, "El estado es requerido"),
  prioridad: z.string().min(1, "La prioridad es requerida"),
  pacienteId: z
    .union([
      z.number().int().positive("ID de paciente inválido"),
      z.string().refine(
        (val) => {
          const num = parseInt(val, 10);
          return !isNaN(num) && num > 0;
        },
        { message: "ID de paciente inválido" }
      ),
    ])
    .optional(),
});

// Schema de validación para caso API (transforma pacienteId string a number)
export const casoSchemaAPI = casoSchema.extend({
  pacienteId: z
    .union([z.string(), z.number()])
    .optional()
    .transform((val) => {
      if (val === undefined || val === null || val === "") return null;
      if (typeof val === "string") {
        const num = parseInt(val, 10);
        return isNaN(num) ? null : num;
      }
      return val;
    }),
});

// Schema de validación para servicio
export const servicioSchema = z.object({
  typeId: z.number().int().positive("El tipo de servicio es requerido"),
  title: z.string().min(1, "El título es requerido").max(255, "El título es demasiado largo"),
  description: z.string().optional(),
  statusId: z.number().int().positive("El estado es requerido"),
  priorityId: z.number().int().positive().optional(),
  patientId: z.number().int().positive().optional(),
  assigneeId: z.string().optional(),
  teamId: z.number().int().positive().nullable().optional(),
  parentId: z.number().int().positive().nullable().optional(),
  dueAt: z.string().optional(),
  values: z.unknown().optional(), // Campo para datos personalizados como firmas
});

// Schema de validación para esquema de servicio
export const esquemaSchema = z.object({
  key: z.string().min(1, "La clave es requerida").max(100, "La clave es demasiado larga"),
  name: z.string().min(1, "El nombre es requerido").max(150, "El nombre es demasiado largo"),
  description: z.string().optional(),
  version: z.number().int().positive().default(1),
  definition: z.record(z.string(), z.any()).or(z.array(z.any())), // JSON object o array
  isActive: z.boolean().default(true),
});

// Schema de validación para equipo de trabajo (API)
export const teamSchema = z.object({
  name: z
    .string()
    .min(1, "El nombre del equipo es requerido")
    .max(100, "El nombre es demasiado largo"),
  description: z.string().optional().nullable(),
  serviceTypeId: z.number().int().positive().nullable().optional(),
  members: z
    .array(
      z.object({
        userId: z.number().int().positive(),
        role: z.string().max(50).optional().nullable(),
        orderIdx: z.number().int().min(0).default(0),
      })
    )
    .min(1, "El equipo debe tener al menos un miembro"),
});

// Schema de validación para formulario de equipo (sin validar miembros)
export const teamFormSchema = z.object({
  name: z
    .string()
    .min(1, "El nombre del equipo es requerido")
    .max(100, "El nombre es demasiado largo"),
  description: z.string().optional().nullable(),
  serviceTypeId: z.number().int().positive().nullable().optional(),
  members: z.array(z.any()).optional(), // No validamos miembros en el formulario
});

// Schema de validación para actualizar equipo
export const updateTeamSchema = z.object({
  name: z.string().min(1).max(100).optional(),
  description: z.string().optional().nullable(),
  serviceTypeId: z.number().int().positive().optional().nullable(),
  members: z
    .array(
      z.object({
        userId: z.number().int().positive(),
        role: z.string().max(50).optional(),
        orderIdx: z.number().int().min(0).optional(),
      })
    )
    .optional(),
});

export type PacienteFormData = z.infer<typeof pacienteSchema>;
export type ServicioFormData = z.infer<typeof servicioSchema>;
export type EsquemaFormData = z.infer<typeof esquemaSchema>;
export type PreOpChecklistFormData = z.infer<typeof preOpChecklistSchema>;
export type SafetyCheckFormData = z.infer<typeof safetyCheckSchema>;
export type AldreteScoreFormData = z.infer<typeof aldreteScoreSchema>;
export type VitalSignsFormData = z.infer<typeof vitalSignsSchema>;
export type FluidBalanceFormData = z.infer<typeof fluidBalanceSchema>;
export type ClinicalRecordFormData = z.infer<typeof clinicalRecordSchema>;
export type InventoryUsageFormData = z.infer<typeof inventoryUsageSchema>;
export type MedicalTeamFormData = z.infer<typeof medicalTeamSchema>;
export type TeamFormData = z.infer<typeof teamFormSchema>;
export type UpdateTeamFormData = z.infer<typeof updateTeamSchema>;
