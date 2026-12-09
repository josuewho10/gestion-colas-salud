from django.utils import timezone


TRIAGE_WEIGHTS = {
    1: 1000,  # Emergencia
    2: 800,   # Urgencia
    3: 600,   # Consulta prioritaria
    4: 400,   # Consulta no urgente
    5: 200,   # Consulta administrativa
}

VULNERABILITY_BONUS = 50


def calculate_priority_score(patient, triage_level):
    """
    Calcula el puntaje de prioridad de un paciente.
    Mayor puntaje = mayor prioridad.
    """
    # 1. Peso por nivel de triaje (el factor más importante)
    triage_weight = TRIAGE_WEIGHTS.get(triage_level, 200)
    score = triage_weight * 100000

    # 2. Peso por especialidad
    specialty_weight = 0
    if patient.specialty:
        specialty_weight = patient.specialty.priority_weight
    score += specialty_weight * 1000

    # 3. Bonos por condición vulnerable
    if patient.is_senior:
        score += VULNERABILITY_BONUS
    if patient.is_pregnant:
        score += VULNERABILITY_BONUS
    if patient.is_disability:
        score += VULNERABILITY_BONUS

    # 4. Minutos de espera (bono menor, solo para desempatar)
    if patient.arrived_at:
        now = timezone.now()
        waiting_minutes = int((now - patient.arrived_at).total_seconds() / 60)
        score += waiting_minutes

    return score