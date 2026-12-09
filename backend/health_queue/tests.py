from datetime import timedelta

from django.test import TestCase
from django.utils import timezone

from .models import Patient, Specialty
from .priority import calculate_priority_score


class PriorityAlgorithmTests(TestCase):
    def setUp(self):
        self.emerg = Specialty.objects.create(name="Emergencia", priority_weight=100)
        self.general = Specialty.objects.create(name="Medicina General", priority_weight=50)

    def test_triage_domina_sobre_orden_de_llegada(self):
        temprano = Patient.objects.create(
            code="T001", full_name="Llega primero", reason="x",
            specialty=self.general,
            arrived_at=timezone.now() - timedelta(minutes=60),
        )
        tarde = Patient.objects.create(
            code="T002", full_name="Llega después", reason="x",
            specialty=self.emerg, arrived_at=timezone.now(),
        )
        score_temprano = calculate_priority_score(temprano, 3)
        score_tarde = calculate_priority_score(tarde, 1)
        self.assertGreater(score_tarde, score_temprano)

    def test_bono_vulnerabilidad_desempata(self):
        a = Patient.objects.create(
            code="T003", full_name="Sin bono", reason="x",
            specialty=self.general, arrived_at=timezone.now(),
        )
        b = Patient.objects.create(
            code="T004", full_name="Gestante", reason="x",
            specialty=self.general, arrived_at=timezone.now(), is_pregnant=True,
        )
        self.assertGreater(
            calculate_priority_score(b, 3), calculate_priority_score(a, 3)
        )

    def test_cola_se_ordena_por_puntaje(self):
        p1 = Patient.objects.create(code="T005", full_name="A", reason="x", arrived_at=timezone.now())
        p2 = Patient.objects.create(code="T006", full_name="B", reason="x", arrived_at=timezone.now())
        p1.priority_score = calculate_priority_score(p1, 4)
        p1.save()
        p2.priority_score = calculate_priority_score(p2, 1)
        p2.save()
        orden = list(
            Patient.objects.filter(code__in=["T005", "T006"]).order_by("-priority_score", "arrived_at")
        )
        self.assertEqual(orden[0].code, "T006")