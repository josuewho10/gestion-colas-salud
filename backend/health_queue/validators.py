"""
Reglas de validación del dominio (espejo de frontend/src/utils/validation.js).

El frontend bloquea el envío, pero la API es la última barrera: nada llega a la
cola ni a las métricas sin pasar por aquí. Cada función devuelve el valor
normalizado o lanza ``ValidationError`` de DRF.
"""

import re

from rest_framework import serializers

# --- Límites compartidos ---------------------------------------------------

CODE_MAX = 8
NAME_MIN = 5
NAME_MAX = 160
AGE_MIN = 0
AGE_MAX = 120
REASON_MIN = 5
REASON_MAX = 255

SYSTOLIC_RANGE = (60, 260)
DIASTOLIC_RANGE = (30, 160)
PULSE_RANGE = (20, 250)
TEMPERATURE_RANGE = (30, 45)
RESP_RATE_RANGE = (5, 80)

TRIAGE_LEVELS = (1, 2, 3, 4, 5)

# --- Expresiones regulares -------------------------------------------------

LETTERS = "A-Za-zÁÉÍÓÚÜÑáéíóúüñ"

DNI_RE = re.compile(r"^\d{8}$")
INTERNAL_CODE_RE = re.compile(r"^P\d{1,6}$")
NAME_ALLOWED_RE = re.compile(rf"^[{LETTERS}'\- ]+$")
NAME_WORD_RE = re.compile(rf"^[{LETTERS}]+(?:['\-][{LETTERS}]+)*$")
WORD_3_LETTERS_RE = re.compile(rf"[{LETTERS}]{{3,}}")
BLOOD_PRESSURE_RE = re.compile(r"^(\d{2,3})/(\d{2,3})$")
INTEGER_RE = re.compile(r"^\d+$")
DECIMAL_RE = re.compile(r"^\d+(?:[.,]\d+)?$")

CODE_HINT = (
    "Usa un DNI de 8 dígitos (ej. 70123456) o un código interno tipo P001."
)


# --- Validadores -----------------------------------------------------------

def validate_code(value):
    """DNI de 8 dígitos o código interno ``P`` + hasta 6 dígitos."""
    code = str(value or "").strip().upper()
    if not code:
        raise serializers.ValidationError("Ingresa el código o DNI del paciente.")
    if len(code) > CODE_MAX:
        raise serializers.ValidationError(
            f"No debe superar {CODE_MAX} caracteres."
        )
    if DNI_RE.match(code) or INTERNAL_CODE_RE.match(code):
        return code
    if code.isdigit():
        raise serializers.ValidationError(
            "El DNI debe tener exactamente 8 dígitos."
        )
    raise serializers.ValidationError(CODE_HINT)


def validate_full_name(value):
    """Solo letras (con tildes y ñ), espacios, apóstrofe y guion; 2 palabras."""
    name = " ".join(str(value or "").split())
    if not name:
        raise serializers.ValidationError(
            "Ingresa el nombre completo del paciente."
        )
    if not NAME_ALLOWED_RE.match(name):
        raise serializers.ValidationError(
            "Solo se permiten letras, tildes, ñ, espacios, apóstrofe y guion."
        )
    if len(name) > NAME_MAX:
        raise serializers.ValidationError(
            f"No debe superar {NAME_MAX} caracteres."
        )
    words = name.split(" ")
    if len(words) < 2:
        raise serializers.ValidationError("Ingresa al menos nombre y apellido.")
    if any(len(w) < 2 or not NAME_WORD_RE.match(w) for w in words):
        raise serializers.ValidationError(
            "Cada nombre o apellido debe tener 2 letras o más."
        )
    if len(name) < NAME_MIN:
        raise serializers.ValidationError(
            f"Debe tener al menos {NAME_MIN} caracteres."
        )
    return name


def validate_age(value):
    """Entero entre 0 y 120 (obligatorio)."""
    if value is None or str(value).strip() == "":
        raise serializers.ValidationError("Campo obligatorio.")
    raw = str(value).strip()
    if not INTEGER_RE.match(raw):
        raise serializers.ValidationError(
            "Ingresa solo números enteros positivos."
        )
    age = int(raw)
    if age < AGE_MIN or age > AGE_MAX:
        raise serializers.ValidationError(
            f"Debe estar entre {AGE_MIN} y {AGE_MAX} años."
        )
    return age


def validate_reason(value):
    """Obligatorio, 5–255 caracteres y con al menos una palabra real."""
    reason = " ".join(str(value or "").split())
    if not reason:
        raise serializers.ValidationError("Describe el motivo de consulta.")
    if len(reason) < REASON_MIN:
        raise serializers.ValidationError(
            f"Debe tener al menos {REASON_MIN} caracteres."
        )
    if len(reason) > REASON_MAX:
        raise serializers.ValidationError(
            f"No debe superar {REASON_MAX} caracteres."
        )
    if not WORD_3_LETTERS_RE.search(reason):
        raise serializers.ValidationError(
            "Describe el motivo con palabras, no solo números o símbolos."
        )
    return reason


def validate_triage_level(value):
    if value is None or str(value).strip() == "":
        raise serializers.ValidationError("Selecciona un nivel de prioridad.")
    try:
        level = int(value)
    except (TypeError, ValueError):
        raise serializers.ValidationError(
            "El nivel de prioridad debe estar entre I y V."
        )
    if level not in TRIAGE_LEVELS:
        raise serializers.ValidationError(
            "El nivel de prioridad debe estar entre I y V."
        )
    return level


def _validate_number(value, bounds, unit, integer=True):
    """Signo vital opcional: vacío pasa, lo demás debe caer en rango."""
    raw = str(value or "").strip().replace(",", ".")
    if raw == "":
        return ""
    pattern = INTEGER_RE if integer else DECIMAL_RE
    if not pattern.match(raw):
        raise serializers.ValidationError(
            "Ingresa solo números enteros positivos."
            if integer
            else "Ingresa solo números positivos (ej. 36.5)."
        )
    number = float(raw)
    low, high = bounds
    if number < low or number > high:
        raise serializers.ValidationError(
            f"Debe estar entre {low} y {high}{f' {unit}' if unit else ''}."
        )
    return raw


def validate_blood_pressure(value):
    raw = str(value or "").strip()
    if raw == "":
        return ""
    match = BLOOD_PRESSURE_RE.match(raw)
    if not match:
        raise serializers.ValidationError(
            "Usa el formato sistólica/diastólica (ej. 120/80)."
        )
    systolic, diastolic = int(match.group(1)), int(match.group(2))
    s_min, s_max = SYSTOLIC_RANGE
    d_min, d_max = DIASTOLIC_RANGE
    if systolic < s_min or systolic > s_max:
        raise serializers.ValidationError(
            f"La sistólica debe estar entre {s_min} y {s_max} mmHg."
        )
    if diastolic < d_min or diastolic > d_max:
        raise serializers.ValidationError(
            f"La diastólica debe estar entre {d_min} y {d_max} mmHg."
        )
    if systolic <= diastolic:
        raise serializers.ValidationError(
            "La sistólica debe ser mayor que la diastólica."
        )
    return raw


def validate_pulse(value):
    return _validate_number(value, PULSE_RANGE, "bpm")


def validate_temperature(value):
    return _validate_number(value, TEMPERATURE_RANGE, "°C", integer=False)


def validate_respiratory_rate(value):
    return _validate_number(value, RESP_RATE_RANGE, "rpm")
