/**
 * Reglas de validación compartidas por los formularios del Panel de Enfermería.
 *
 * Dos piezas por campo:
 *  - sanitize*  -> filtra lo que el usuario puede escribir (se usa en onChange).
 *  - validate*  -> devuelve un mensaje de error ("" si es válido) y se usa al
 *                  enviar y para mostrar el texto debajo del campo.
 *
 * Es la única fuente de verdad del frontend: los componentes no deben
 * reimplementar expresiones regulares ni rangos.
 * El espejo en backend vive en backend/health_queue/validators.py
 */

/* ------------------------------------------------------------------ */
/* Constantes                                                          */
/* ------------------------------------------------------------------ */

export const LIMITS = {
  CODE_MAX: 8,
  NAME_MIN: 5,
  NAME_MAX: 160,
  AGE_MIN: 0,
  AGE_MAX: 120,
  REASON_MIN: 5,
  REASON_MAX: 255,
  SYSTOLIC: [60, 260],
  DIASTOLIC: [30, 160],
  PULSE: [20, 250],
  TEMPERATURE: [30, 45],
  RESP_RATE: [5, 80],
  TRIAGE_LEVELS: [1, 2, 3, 4, 5],
};

// Letras admitidas en nombres (incluye tildes, diéresis y ñ/Ñ).
const L = "A-Za-zÁÉÍÓÚÜÑáéíóúüñ";

const DNI_RE = /^\d{8}$/;
const INTERNAL_CODE_RE = /^P\d{1,6}$/;

const NAME_STRIP_RE = new RegExp(`[^${L}'\\- ]`, "g");
const NAME_ALLOWED_RE = new RegExp(`^[${L}'\\- ]+$`);
// Una palabra: letras, opcionalmente unidas por un solo apóstrofe o guion.
const NAME_WORD_RE = new RegExp(`^[${L}]+(?:['\\-][${L}]+)*$`);
const WORD_3_LETTERS_RE = new RegExp(`[${L}]{3,}`);
const BLOOD_PRESSURE_RE = /^(\d{2,3})\/(\d{2,3})$/;

export const CODE_HINT =
  "Usa un DNI de 8 dígitos (ej. 70123456) o un código interno tipo P001.";

/* ------------------------------------------------------------------ */
/* Sanitizadores (filtran la entrada mientras se escribe)              */
/* ------------------------------------------------------------------ */

/** DNI (8 dígitos) o código interno `P` + hasta 6 dígitos. Nada más entra. */
export function sanitizeCode(raw) {
  const v = String(raw ?? "")
    .toUpperCase()
    .replace(/[^0-9A-Z]/g, "");
  if (v.startsWith("P")) {
    return `P${v.slice(1).replace(/\D/g, "").slice(0, 6)}`;
  }
  return v.replace(/\D/g, "").slice(0, LIMITS.CODE_MAX);
}

/** Solo letras/espacios/apóstrofe/guion, sin espacios dobles ni inicial. */
export function sanitizeName(raw) {
  return String(raw ?? "")
    .replace(NAME_STRIP_RE, "")
    .replace(/\s{2,}/g, " ")
    .replace(/^[\s'-]+/, "")
    .slice(0, LIMITS.NAME_MAX);
}

/** Solo dígitos, máximo 3 (el rango real se valida aparte). */
export function sanitizeAge(raw) {
  return String(raw ?? "")
    .replace(/\D/g, "")
    .slice(0, 3);
}

/** Texto libre pero sin caracteres de control y con longitud acotada. */
export function sanitizeReason(raw) {
  return String(raw ?? "")
    // eslint-disable-next-line no-control-regex
    .replace(/[\u0000-\u001F\u007F]/g, "")
    .replace(/\s{2,}/g, " ")
    .replace(/^\s+/, "")
    .slice(0, LIMITS.REASON_MAX);
}

/** Entero sin signo, con tope de dígitos. */
export function sanitizeInteger(raw, maxDigits = 3) {
  return String(raw ?? "")
    .replace(/\D/g, "")
    .slice(0, maxDigits);
}

/** Decimal positivo con un solo separador (la coma se normaliza a punto). */
export function sanitizeDecimal(raw, maxIntDigits = 2, maxDecimals = 1) {
  const v = String(raw ?? "")
    .replace(/,/g, ".")
    .replace(/[^\d.]/g, "");
  const [intPart, ...rest] = v.split(".");
  const head = intPart.slice(0, maxIntDigits);
  if (rest.length === 0) return head;
  return `${head}.${rest.join("").replace(/\./g, "").slice(0, maxDecimals)}`;
}

/** Presión arterial: `sistólica/diastólica`, solo dígitos y una barra. */
export function sanitizeBloodPressure(raw) {
  const v = String(raw ?? "").replace(/[^\d/]/g, "");
  const parts = v.split("/");
  const systolic = parts[0].slice(0, 3);
  if (parts.length === 1) return systolic;
  const diastolic = parts.slice(1).join("").slice(0, 3);
  return `${systolic}/${diastolic}`;
}

/* ------------------------------------------------------------------ */
/* Helpers de validación                                               */
/* ------------------------------------------------------------------ */

const isBlank = (value) => String(value ?? "").trim() === "";

/**
 * Valida un número dentro de un rango. Devuelve "" si es válido.
 * `optional: true` acepta el campo vacío.
 */
function validateNumber(value, [min, max], unit, opts = {}) {
  const { integer = true, optional = false } = opts;
  const raw = String(value ?? "").trim();
  if (raw === "") return optional ? "" : "Campo obligatorio.";
  if (!(integer ? /^\d+$/ : /^\d+(\.\d+)?$/).test(raw)) {
    return integer
      ? "Ingresa solo números enteros positivos."
      : "Ingresa solo números positivos (ej. 36.5).";
  }
  const num = Number(raw);
  if (!Number.isFinite(num) || num < min || num > max) {
    return `Debe estar entre ${min} y ${max}${unit ? ` ${unit}` : ""}.`;
  }
  return "";
}

/* ------------------------------------------------------------------ */
/* Campos del paciente                                                 */
/* ------------------------------------------------------------------ */

export function validateCode(value) {
  const v = String(value ?? "").trim().toUpperCase();
  if (v === "") return "Ingresa el código o DNI del paciente.";
  if (DNI_RE.test(v) || INTERNAL_CODE_RE.test(v)) return "";
  if (/^\d+$/.test(v)) return "El DNI debe tener exactamente 8 dígitos.";
  return CODE_HINT;
}

export function validateFullName(value) {
  const v = String(value ?? "").trim();
  if (v === "") return "Ingresa el nombre completo del paciente.";
  if (!NAME_ALLOWED_RE.test(v)) {
    return "Solo se permiten letras, tildes, ñ, espacios, apóstrofe y guion.";
  }
  if (v.length > LIMITS.NAME_MAX) {
    return `No debe superar ${LIMITS.NAME_MAX} caracteres.`;
  }
  const words = v.split(" ").filter(Boolean);
  if (words.length < 2) return "Ingresa al menos nombre y apellido.";
  if (words.some((w) => w.length < 2 || !NAME_WORD_RE.test(w))) {
    return "Cada nombre o apellido debe tener 2 letras o más.";
  }
  if (v.length < LIMITS.NAME_MIN) {
    return `Debe tener al menos ${LIMITS.NAME_MIN} caracteres.`;
  }
  return "";
}

export function validateAge(value) {
  return validateNumber(value, [LIMITS.AGE_MIN, LIMITS.AGE_MAX], "años");
}

/** `validIds` (opcional): ids de especialidad cargados desde la API. */
export function validateSpecialty(value, validIds) {
  if (isBlank(value)) return "Selecciona una especialidad.";
  if (Array.isArray(validIds) && validIds.length > 0) {
    if (!validIds.map(String).includes(String(value))) {
      return "La especialidad seleccionada no es válida.";
    }
  }
  return "";
}

export function validateReason(value) {
  const v = String(value ?? "").trim();
  if (v === "") return "Describe el motivo de consulta.";
  if (v.length < LIMITS.REASON_MIN) {
    return `Debe tener al menos ${LIMITS.REASON_MIN} caracteres.`;
  }
  if (v.length > LIMITS.REASON_MAX) {
    return `No debe superar ${LIMITS.REASON_MAX} caracteres.`;
  }
  if (!WORD_3_LETTERS_RE.test(v)) {
    return "Describe el motivo con palabras, no solo números o símbolos.";
  }
  return "";
}

/* ------------------------------------------------------------------ */
/* Campos del triaje                                                   */
/* ------------------------------------------------------------------ */

/** `validIds` (opcional): ids de pacientes pendientes de triaje. */
export function validateTriagePatient(value, validIds) {
  if (isBlank(value)) return "Selecciona un paciente para evaluar.";
  if (Array.isArray(validIds) && validIds.length > 0) {
    if (!validIds.map(String).includes(String(value))) {
      return "El paciente seleccionado ya no está pendiente de triaje.";
    }
  }
  return "";
}

export function validateTriageLevel(value) {
  if (isBlank(value)) return "Selecciona un nivel de prioridad.";
  if (!LIMITS.TRIAGE_LEVELS.includes(Number(value))) {
    return "El nivel de prioridad debe estar entre I y V.";
  }
  return "";
}

export function validateBloodPressure(value) {
  const v = String(value ?? "").trim();
  if (v === "") return "";
  const match = BLOOD_PRESSURE_RE.exec(v);
  if (!match) return "Usa el formato sistólica/diastólica (ej. 120/80).";
  const systolic = Number(match[1]);
  const diastolic = Number(match[2]);
  const [sMin, sMax] = LIMITS.SYSTOLIC;
  const [dMin, dMax] = LIMITS.DIASTOLIC;
  if (systolic < sMin || systolic > sMax) {
    return `La sistólica debe estar entre ${sMin} y ${sMax} mmHg.`;
  }
  if (diastolic < dMin || diastolic > dMax) {
    return `La diastólica debe estar entre ${dMin} y ${dMax} mmHg.`;
  }
  if (systolic <= diastolic) {
    return "La sistólica debe ser mayor que la diastólica.";
  }
  return "";
}

export const validatePulse = (value) =>
  validateNumber(value, LIMITS.PULSE, "bpm", { optional: true });

export const validateTemperature = (value) =>
  validateNumber(value, LIMITS.TEMPERATURE, "°C", {
    integer: false,
    optional: true,
  });

export const validateRespiratoryRate = (value) =>
  validateNumber(value, LIMITS.RESP_RATE, "rpm", { optional: true });

/* ------------------------------------------------------------------ */
/* Formularios completos                                               */
/* ------------------------------------------------------------------ */

/** Mapa campo -> sanitizador, consumido por los onChange del panel. */
export const PATIENT_SANITIZERS = {
  code: sanitizeCode,
  full_name: sanitizeName,
  age: sanitizeAge,
  reason: sanitizeReason,
};

export const TRIAGE_SANITIZERS = {
  blood_pressure: sanitizeBloodPressure,
  pulse: (v) => sanitizeInteger(v, 3),
  temperature: (v) => sanitizeDecimal(v, 2, 1),
  respiratory_rate: (v) => sanitizeInteger(v, 2),
};

/** Errores del formulario de registro. Claves sin error se omiten. */
export function validatePatientForm(form, { specialtyIds } = {}) {
  const errors = {
    code: validateCode(form.code),
    full_name: validateFullName(form.full_name),
    age: validateAge(form.age),
    specialty: validateSpecialty(form.specialty, specialtyIds),
    reason: validateReason(form.reason),
  };
  return pickErrors(errors);
}

/** Errores del formulario de triaje clínico. */
export function validateTriageForm(form, { patientIds } = {}) {
  const errors = {
    patient: validateTriagePatient(form.patient, patientIds),
    level: validateTriageLevel(form.level),
    blood_pressure: validateBloodPressure(form.blood_pressure),
    pulse: validatePulse(form.pulse),
    temperature: validateTemperature(form.temperature),
    respiratory_rate: validateRespiratoryRate(form.respiratory_rate),
  };
  return pickErrors(errors);
}

function pickErrors(errors) {
  return Object.fromEntries(Object.entries(errors).filter(([, msg]) => msg));
}

/** Normaliza el payload del paciente antes de enviarlo a la API. */
export function buildPatientPayload(form) {
  return {
    ...form,
    code: sanitizeCode(form.code),
    full_name: String(form.full_name ?? "").trim(),
    age: Number(String(form.age).trim()),
    reason: String(form.reason ?? "").trim(),
    specialty: form.specialty,
  };
}

/** Normaliza el payload del triaje antes de enviarlo a la API. */
export function buildTriagePayload(form) {
  return {
    patient: form.patient,
    level: Number(form.level),
    blood_pressure: String(form.blood_pressure ?? "").trim(),
    pulse: String(form.pulse ?? "").trim(),
    temperature: String(form.temperature ?? "").trim(),
    respiratory_rate: String(form.respiratory_rate ?? "").trim(),
  };
}

/** Convierte los errores de DRF (`{campo: [msg]}`) en un mapa plano. */
export function mapApiErrors(data) {
  if (!data || typeof data !== "object") return {};
  return Object.fromEntries(
    Object.entries(data).map(([field, value]) => [
      field,
      Array.isArray(value) ? String(value[0]) : String(value),
    ]),
  );
}
