from django.contrib import admin
from .models import (
    Specialty,
    Consultorio,
    Patient,
    TriageAssessment,
    Attention,
)

admin.site.register(Specialty)
admin.site.register(Consultorio)
admin.site.register(Patient)
admin.site.register(TriageAssessment)
admin.site.register(Attention)