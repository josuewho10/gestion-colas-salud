from rest_framework import serializers
from .models import Specialty, Consultorio, Patient, TriageAssessment, Attention
from .priority import calculate_priority_score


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

    def get_triage_level(self, obj):
        if hasattr(obj, "triage") and obj.triage:
            return obj.triage.level
        return None


class TriageAssessmentSerializer(serializers.ModelSerializer):
    patient_code = serializers.CharField(source="patient.code", read_only=True)
    patient_name = serializers.CharField(source="patient.full_name", read_only=True)

    class Meta:
        model = TriageAssessment
        fields = [
            "id", "patient", "patient_code", "patient_name", "level",
            "blood_pressure", "pulse", "temperature", "respiratory_rate",
            "observations", "assessed_by", "assessed_at", "priority_score",
        ]
        read_only_fields = ["priority_score", "assessed_at"]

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