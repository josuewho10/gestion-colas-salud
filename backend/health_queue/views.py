from django.http import JsonResponse
from django.utils import timezone
from rest_framework import viewsets, status
from rest_framework.decorators import api_view, action
from rest_framework.response import Response

from .models import Specialty, Consultorio, Patient, TriageAssessment, Attention
from .serializers import (
    SpecialtySerializer,
    ConsultorioSerializer,
    PatientSerializer,
    TriageAssessmentSerializer,
    AttentionSerializer,
)


def api_status(request):
    return JsonResponse({
        "service": "health_queue",
        "status": "ok",
        "message": "API de colas y triaje activa",
    })


class SpecialtyViewSet(viewsets.ModelViewSet):
    queryset = Specialty.objects.all()
    serializer_class = SpecialtySerializer


class ConsultorioViewSet(viewsets.ModelViewSet):
    queryset = Consultorio.objects.filter(is_active=True)
    serializer_class = ConsultorioSerializer


class PatientViewSet(viewsets.ModelViewSet):
    queryset = Patient.objects.all()
    serializer_class = PatientSerializer


class TriageAssessmentViewSet(viewsets.ModelViewSet):
    queryset = TriageAssessment.objects.all()
    serializer_class = TriageAssessmentSerializer


class AttentionViewSet(viewsets.ModelViewSet):
    queryset = Attention.objects.all()
    serializer_class = AttentionSerializer


# ==============================
#  ENDPOINTS PERSONALIZADOS
# ==============================

@api_view(["GET"])
def queue_view(request):
    """Devuelve la cola ordenada por prioridad."""
    patients = Patient.objects.filter(
        status__in=[Patient.Status.IN_QUEUE, Patient.Status.WAITING_TRIAGE]
    ).select_related("specialty", "consultorio").order_by("-priority_score", "arrived_at")

    data = []
    for p in patients:
        triage_level = None
        triage_label = None
        if hasattr(p, "triage") and p.triage:
            triage_level = p.triage.level
            labels = {
                1: "Emergencia",
                2: "Urgencia",
                3: "Consulta prioritaria",
                4: "Consulta no urgente",
                5: "Consulta administrativa",
            }
            triage_label = labels.get(triage_level, "Sin clasificar")

        data.append({
            "id": p.id,
            "code": p.code,
            "full_name": p.full_name,
            "age": p.age,
            "reason": p.reason,
            "specialty": p.specialty.name if p.specialty else None,
            "triage_level": triage_level,
            "triage_label": triage_label,
            "priority_score": p.priority_score,
            "status": p.status,
            "arrived_at": p.arrived_at.isoformat(),
            "waiting_minutes": int(
                (timezone.now() - p.arrived_at).total_seconds() / 60
            ),
        })

    return Response({
        "total": len(data),
        "queue": data,
    })


@api_view(["GET"])
def called_patients_view(request):
    """Devuelve los pacientes que están siendo atendidos actualmente."""
    attentions = Attention.objects.filter(
        status=Attention.Status.IN_PROGRESS
    ).select_related("patient", "consultorio")

    data = []
    for att in attentions:
        data.append({
            "attention_id": att.id,
            "patient_code": att.patient.code,
            "patient_name": att.patient.full_name,
            "consultorio": att.consultorio.name,
            "started_at": att.started_at.isoformat(),
        })

    return Response({"current_attentions": data})


@api_view(["POST"])
def call_next_view(request, consultorio_id):
    """Llama al siguiente paciente de la cola para un consultorio."""
    try:
        consultorio = Consultorio.objects.get(id=consultorio_id, is_active=True)
    except Consultorio.DoesNotExist:
        return Response({"error": "Consultorio no encontrado"}, status=404)

    # Buscar siguiente paciente en cola que coincida con la especialidad del consultorio
    candidate = Patient.objects.filter(
        status=Patient.Status.IN_QUEUE,
    )

    # Si el consultorio tiene especialidad, priorizar pacientes de esa especialidad
    if consultorio.specialty:
        specialty_candidate = candidate.filter(specialty=consultorio.specialty).order_by(
            "-priority_score", "arrived_at"
        ).first()
        if specialty_candidate:
            candidate = specialty_candidate
        else:
            candidate = candidate.order_by("-priority_score", "arrived_at").first()
    else:
        candidate = candidate.order_by("-priority_score", "arrived_at").first()

    if not candidate:
        return Response({"message": "No hay pacientes en espera"}, status=404)

    # Crear la atención
    attention = Attention.objects.create(
        patient=candidate,
        consultorio=consultorio,
        status=Attention.Status.IN_PROGRESS,
        started_at=timezone.now(),
    )

    # Actualizar estado del paciente
    candidate.status = Patient.Status.IN_CONSULTORIO
    candidate.consultorio = consultorio
    candidate.called_at = timezone.now()
    candidate.save()

    return Response({
        "message": "Paciente llamado",
        "patient_code": candidate.code,
        "patient_name": candidate.full_name,
        "consultorio": consultorio.name,
    })


@api_view(["POST"])
def finish_attention_view(request, attention_id):
    """Finaliza la atención de un paciente."""
    try:
        attention = Attention.objects.get(id=attention_id)
    except Attention.DoesNotExist:
        return Response({"error": "Atención no encontrada"}, status=404)

    attention.status = Attention.Status.COMPLETED
    attention.finished_at = timezone.now()
    attention.save()

    patient = attention.patient
    patient.status = Patient.Status.ATTENDED
    patient.attended_at = timezone.now()
    patient.save()

    return Response({"message": "Atención finalizada"})


@api_view(["GET"])
def metrics_view(request):
    """Indicadores enriquecidos para el dashboard (zona horaria local)."""
    from django.db.models import Count

    now = timezone.localtime()
    today = now.date()

    # Tiempo promedio de espera
    attended = Patient.objects.filter(status=Patient.Status.ATTENDED)
    waits = []
    for p in attended:
        if p.called_at and p.arrived_at:
            waits.append((p.called_at - p.arrived_at).total_seconds() / 60)
    avg_wait = round(sum(waits) / len(waits), 2) if waits else None

    # Atenciones por consultorio
    attentions_by_consultorio = list(
        Attention.objects.values("consultorio__name")
        .annotate(total=Count("id"))
        .order_by("-total")
    )

    # Espera promedio y total por consultorio
    avg_wait_by_consultorio = []
    for cons in Consultorio.objects.filter(is_active=True):
        ps = [
            (p.called_at - p.arrived_at).total_seconds() / 60
            for p in cons.patients.filter(
                status=Patient.Status.ATTENDED, called_at__isnull=False
            )
        ]
        avg_wait_by_consultorio.append({
            "name": cons.name,
            "avg_wait": round(sum(ps) / len(ps), 2) if ps else 0,
            "total": cons.attentions.count(),
        })

    # Atenciones por hora (hoy, en hora local)
    by_hour = {}
    for a in Attention.objects.filter(started_at__date=today):
        h = timezone.localtime(a.started_at).hour
        by_hour[h] = by_hour.get(h, 0) + 1
    attentions_by_hour = [
        {"hour": f"{h:02d}:00", "total": by_hour[h]} for h in sorted(by_hour)
    ]

    # Distribución por triaje
    triage_distribution = list(
        TriageAssessment.objects.values("level")
        .annotate(total=Count("id"))
        .order_by("level")
    )

    # Estado en vivo de consultorios
    consultorios_status = []
    for cons in Consultorio.objects.filter(is_active=True):
        current = (
            Attention.objects.filter(
                consultorio=cons, status=Attention.Status.IN_PROGRESS
            )
            .select_related("patient")
            .first()
        )
        consultorios_status.append({
            "id": cons.id,
            "name": cons.name,
            "specialty": cons.specialty.name if cons.specialty else None,
            "is_busy": current is not None,
            "current_patient": (
                {"code": current.patient.code, "name": current.patient.full_name}
                if current
                else None
            ),
            "total_today": cons.attentions.filter(started_at__date=today).count(),
        })

    # Atenciones recientes (hora local)
    recent_attentions = []
    for a in (
        Attention.objects.select_related("patient", "consultorio")
        .order_by("-started_at")[:6]
    ):
        duration = None
        if a.finished_at:
            duration = round((a.finished_at - a.started_at).total_seconds() / 60, 1)
        recent_attentions.append({
            "id": a.id,
            "patient_code": a.patient.code,
            "patient_name": a.patient.full_name,
            "consultorio": a.consultorio.name,
            "status": a.status,
            "duration_min": duration,
            "started_at": timezone.localtime(a.started_at).strftime("%H:%M"),
        })

    waiting_count = Patient.objects.filter(status=Patient.Status.IN_QUEUE).count()
    attended_today = Patient.objects.filter(
        status=Patient.Status.ATTENDED, attended_at__date=today
    ).count()

    return Response({
        "avg_wait_minutes": avg_wait,
        "waiting_count": waiting_count,
        "attended_today": attended_today,
        "attentions_by_consultorio": attentions_by_consultorio,
        "avg_wait_by_consultorio": avg_wait_by_consultorio,
        "attentions_by_hour": attentions_by_hour,
        "triage_distribution": triage_distribution,
        "consultorios_status": consultorios_status,
        "recent_attentions": recent_attentions,
    })

@api_view(["POST"])
def demo_load_view(request):
    """Carga el escenario de demostración con 3 pacientes sin triaje."""
    from datetime import timedelta

    now = timezone.now()
    codes = ["P001", "P002", "P003"]
    Patient.objects.filter(code__in=codes).delete()

    med = Specialty.objects.filter(name="Medicina General").first()
    eme = Specialty.objects.filter(name="Emergencia").first()
    gin = Specialty.objects.filter(name="Ginecología").first()

    p1 = Patient.objects.create(
        code="P001", full_name="Juan Pérez", age=45,
        reason="Dolor de cabeza leve", specialty=med,
        arrived_at=now - timedelta(minutes=30),
    )
    p2 = Patient.objects.create(
        code="P002", full_name="María López", age=68,
        reason="Dificultad respiratoria grave", specialty=eme,
        is_senior=True, arrived_at=now - timedelta(minutes=20),
    )
    p3 = Patient.objects.create(
        code="P003", full_name="Ana García", age=32,
        reason="Dolor abdominal intenso", specialty=gin,
        is_pregnant=True, arrived_at=now - timedelta(minutes=10),
    )

    return Response({
        "message": "Escenario demo cargado",
        "patients": [p1.code, p2.code, p3.code],
    })