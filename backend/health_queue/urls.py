from django.urls import path, include
from rest_framework.routers import DefaultRouter

from . import views

router = DefaultRouter()
router.register(r"specialties", views.SpecialtyViewSet)
router.register(r"consultorios", views.ConsultorioViewSet)
router.register(r"patients", views.PatientViewSet)
router.register(r"triage", views.TriageAssessmentViewSet)
router.register(r"attentions", views.AttentionViewSet)

urlpatterns = [
    path("", include(router.urls)),
    path("status/", views.api_status),
    path("queue/", views.queue_view, name="queue"),
    path("called/", views.called_patients_view, name="called"),
    path("call-next/<int:consultorio_id>/", views.call_next_view, name="call-next"),
    path("finish-attention/<int:attention_id>/", views.finish_attention_view, name="finish-attention"),
    path("metrics/", views.metrics_view, name="metrics"),
    path("demo/load/", views.demo_load_view, name="demo-load"),
]