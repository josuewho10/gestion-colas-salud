from django.db import models
from django.utils import timezone


class Specialty(models.Model):
    name = models.CharField(max_length=120, unique=True)
    priority_weight = models.PositiveSmallIntegerField(default=50)

    class Meta:
        ordering = ["name"]

    def __str__(self):
        return self.name


class Consultorio(models.Model):
    name = models.CharField(max_length=120, unique=True)
    specialty = models.ForeignKey(
        Specialty,
        related_name="consultorios",
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
    )
    is_active = models.BooleanField(default=True)

    class Meta:
        ordering = ["name"]

    def __str__(self):
        return self.name


class Patient(models.Model):
    class Status(models.TextChoices):
        WAITING_TRIAGE = "WAITING_TRIAGE", "Esperando triaje"
        IN_QUEUE = "IN_QUEUE", "En cola"
        IN_CONSULTORIO = "IN_CONSULTORIO", "En consultorio"
        ATTENDED = "ATTENDED", "Atendido"
        CANCELED = "CANCELED", "Cancelado"

    code = models.CharField(max_length=20, unique=True)
    full_name = models.CharField(max_length=160)
    age = models.PositiveSmallIntegerField(null=True, blank=True)
    reason = models.CharField(max_length=255)

    specialty = models.ForeignKey(
        Specialty,
        related_name="patients",
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
    )

    arrived_at = models.DateTimeField(default=timezone.now)
    status = models.CharField(
        max_length=30,
        choices=Status.choices,
        default=Status.WAITING_TRIAGE,
    )

    is_senior = models.BooleanField(default=False)
    is_pregnant = models.BooleanField(default=False)
    is_disability = models.BooleanField(default=False)

    priority_score = models.BigIntegerField(default=0)

    consultorio = models.ForeignKey(
        Consultorio,
        related_name="patients",
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
    )

    called_at = models.DateTimeField(null=True, blank=True)
    attended_at = models.DateTimeField(null=True, blank=True)
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ["-priority_score", "arrived_at"]

    def __str__(self):
        return f"{self.code} - {self.full_name}"


class TriageAssessment(models.Model):
    TRIAGE_LEVELS = [
        (1, "Triage I - Emergencia"),
        (2, "Triage II - Urgencia"),
        (3, "Triage III - Consulta prioritaria"),
        (4, "Triage IV - Consulta no urgente"),
        (5, "Triage V - Consulta administrativa"),
    ]

    patient = models.OneToOneField(
        Patient,
        related_name="triage",
        on_delete=models.CASCADE,
    )
    level = models.PositiveSmallIntegerField(choices=TRIAGE_LEVELS)

    blood_pressure = models.CharField(max_length=50, blank=True)
    pulse = models.CharField(max_length=50, blank=True)
    temperature = models.CharField(max_length=50, blank=True)
    respiratory_rate = models.CharField(max_length=50, blank=True)
    observations = models.TextField(blank=True)

    assessed_by = models.CharField(max_length=160, blank=True)
    assessed_at = models.DateTimeField(default=timezone.now)
    priority_score = models.BigIntegerField(default=0)

    class Meta:
        ordering = ["-priority_score"]

    def __str__(self):
        return f"Triage {self.level} - {self.patient.code}"


class Attention(models.Model):
    class Status(models.TextChoices):
        IN_PROGRESS = "IN_PROGRESS", "En progreso"
        COMPLETED = "COMPLETED", "Completado"
        CANCELED = "CANCELED", "Cancelado"

    patient = models.ForeignKey(
        Patient,
        related_name="attentions",
        on_delete=models.CASCADE,
    )
    consultorio = models.ForeignKey(
        Consultorio,
        related_name="attentions",
        on_delete=models.CASCADE,
    )
    status = models.CharField(
        max_length=20,
        choices=Status.choices,
        default=Status.IN_PROGRESS,
    )
    started_at = models.DateTimeField(default=timezone.now)
    finished_at = models.DateTimeField(null=True, blank=True)

    class Meta:
        ordering = ["-started_at"]

    def __str__(self):
        return f"{self.patient.code} - {self.consultorio.name}"