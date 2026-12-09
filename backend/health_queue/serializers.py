from rest_framework import serializers
from rest_framework.validators import UniqueValidator

from .models import Specialty, Consultorio, Patient, TriageAssessment, Attention
from .priority import calculate_priority_score
from . import validators as rules


class SpecialtySerializer(serializers.ModelSerializer):
    class Meta:
        model = Specialty
        fields = "__all__"


class ConsultorioSerializer(serializers.ModelSerializer):
    specialty_name = serializers.CharField(source="specialty.name", read_only=True)

    class Meta:
        model = Consultorio
        fields = ["id", "name", "specialty", "specialty_name", "is_active"]


class PatientSerializer(serializers.ModelSerializer):
    triage_level = serializers.SerializerMethodField()
    specialty_name = serializers.CharField(source="specialty.name", read_only=True)
    consultorio_name = serializers.CharField(source="consultorio.name", read_only=True)

    # Campos obligatorios en la admision: sin ellos el paciente no deberia
    # entrar a la cola ni contarse en las metricas.
    code = serializers.CharField(
        max_length=rules.CODE_MAX,
        validators=[
            UniqueValidator(
                queryset=Patient.objects.all(),
                message="Ya existe un paciente registrado con este codigo.",
            )
        ],
    )
    age = serializers.IntegerField(required=True, allow_null=False)
    specialty = serializers.PrimaryKeyRelatedField(
        queryset=Specialty.objects.all(),
        required=True,
        allow_null=False,
        error_messages={
            "null": "Selecciona una especialidad.",
            "required": "Selecciona una especialidad.",
            "does_not_exist": "La especialidad seleccionada no es valida.",
            "incorrect_type": "La especialidad seleccionada no es valida.",
        },
    )

    class Meta:
        model = Patient
        fields = [
            "id", "code", "full_name", "age", "reason",
            "specialty", "specialty_name",
            "arrived_at", "status",
            "is_senior", "is_pregnant", "is_disability",
            "priority_score",
            "consultorio", "consultorio_name",
            "called_at", "attended_at",
            "triage_level",
        ]
        read_only_fields = ["priority_score", "called_at", "attended_at"]

    # --- Reglas de validacion (ver health_queue/validators.py) ---
    def validate_code(self, value):
        return rules.validate_code(value)

    def validate_full_name(self, value):
        return rules.validate_full_name(value)

    def validate_age(self, value):
        return rules.validate_age(value)

    def validate_reason(self, value):
        return rules.validate_reason(value)

    def get_triage_level(self, obj):
        if hasattr(obj, "triage") and obj.triage:
            return obj.triage.level
        return None


class TriageAssessmentSerializer(serializers.ModelSerializer):
    patient_code = serializers.CharField(source="patient.code", read_only=True)
    patient_name = serializers.CharField(source="patient.full_name", read_only=True)

    # Se declaran explicitamente para reemplazar los mensajes por defecto de
    # DRF (en ingles) por las reglas propias del dominio.
    patient = serializers.PrimaryKeyRelatedField(
        queryset=Patient.objects.all(),
        validators=[],
        error_messages={
            "null": "Selecciona un paciente para evaluar.",
            "required": "Selecciona un paciente para evaluar.",
            "does_not_exist": "El paciente seleccionado no existe.",
            "incorrect_type": "El paciente seleccionado no es valido.",
        },
    )
    level = serializers.IntegerField(
        error_messages={
            "null": "Selecciona un nivel de prioridad.",
            "required": "Selecciona un nivel de prioridad.",
            "invalid": "El nivel de prioridad debe estar entre I y V.",
        },
    )

    class Meta:
        model = TriageAssessment
        fields = [
            "id", "patient", "patient_code", "patient_name", "level",
            "blood_pressure", "pulse", "temperature", "respiratory_rate",
            "observations", "assessed_by", "assessed_at", "priority_score",
        ]
        read_only_fields = ["priority_score", "assessed_at"]

    # --- Reglas de validacion (ver health_queue/validators.py) ---
    def validate_patient(self, patient):
        if TriageAssessment.objects.filter(patient=patient).exists():
            raise serializers.ValidationError(
                "Este paciente ya tiene un triaje asignado."
            )
        if patient.status != Patient.Status.WAITING_TRIAGE:
            raise serializers.ValidationError(
                "El paciente seleccionado ya no esta pendiente de triaje."
            )
        return patient

    def validate_level(self, value):
        return rules.validate_triage_level(value)

    def validate_blood_pressure(self, value):
        return rules.validate_blood_pressure(value)

    def validate_pulse(self, value):
        return rules.validate_pulse(value)

    def validate_temperature(self, value):
        return rules.validate_temperature(value)

    def validate_respiratory_rate(self, value):
        return rules.validate_respiratory_rate(value)

    def create(self, validated_data):
        patient = validated_data["patient"]
        triage_level = validated_data["level"]

        # Calcular prioridad
        score = calculate_priority_score(patient, triage_level)

        # Guardar triaje
        triage = TriageAssessment.objects.create(
            **validated_data,
            priority_score=score,
        )

        # Actualizar paciente
        patient.priority_score = score
        patient.status = Patient.Status.IN_QUEUE
        patient.save()

        return triage


class AttentionSerializer(serializers.ModelSerializer):
    patient_name = serializers.CharField(source="patient.full_name", read_only=True)
    patient_code = serializers.CharField(source="patient.code", read_only=True)
    consultorio_name = serializers.CharField(source="consultorio.name", read_only=True)

    class Meta:
        model = Attention
        fields = [
            "id", "patient", "patient_code", "patient_name",
            "consultorio", "consultorio_name",
            "status", "started_at", "finished_at",
        ]