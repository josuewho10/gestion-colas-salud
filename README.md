# Gestión Inteligente de Colas y Triaje Digital — Huancayo

Sistema web que reemplaza la fila física de los centros de salud por una **cola digital
priorizada clínicamente**: el orden de atención lo decide el triaje (signos vitales),
no quién llegó primero a la madrugada.

## Problemática que resuelve

Los pacientes hacen filas desde la madrugada sin conocer disponibilidad de turnos
ni prioridad clínica según signos vitales.

## Stack

- **Frontend:** React + Vite + Tailwind CSS (SPA)
- **Backend:** Django + Django REST Framework (API REST)
- **Base de datos:** SQLite (demo local)
- **Tiempo real:** polling cada 3 s + anuncio por voz (Web Speech API)

## Estructura

```
gestion-colas-salud/
├── backend/          # API Django REST
│   ├── config/
│   └── health_queue/
├── frontend/         # SPA React
│   └── src/
└── README.md
```

## Cómo correrlo (local)

### Backend

```bash
cd backend
python -m venv venv
venv\Scripts\activate          # Windows
pip install -r requirements.txt
python manage.py migrate
python manage.py runserver
```

### Datos iniciales (especialidades y consultorios)

```bash
python manage.py shell
```

Pegar:

```python
from health_queue.models import Specialty, Consultorio
s1,_ = Specialty.objects.get_or_create(name="Emergencia", defaults={"priority_weight":100})
s2,_ = Specialty.objects.get_or_create(name="Pediatría", defaults={"priority_weight":80})
s3,_ = Specialty.objects.get_or_create(name="Ginecología", defaults={"priority_weight":80})
s4,_ = Specialty.objects.get_or_create(name="Medicina General", defaults={"priority_weight":50})
Consultorio.objects.get_or_create(name="Consultorio 1 - Emergencia", defaults={"specialty":s1})
Consultorio.objects.get_or_create(name="Consultorio 2 - Pediatría", defaults={"specialty":s2})
Consultorio.objects.get_or_create(name="Consultorio 3 - Medicina General", defaults={"specialty":s4})
exit()
```

### Frontend

```bash
cd frontend
npm install
npm run dev
```

- Backend: http://127.0.0.1:8000/api/
- Frontend: http://localhost:5173/

## Flujo de demostración

1. Enfermería → botón **"Cargar escenario demo (3 pacientes)"**.
2. Asignar triajes: P001 → III, P002 → I, P003 → II. La cola se reordena sola.
3. Activar 🔊 en la barra superior y llamar desde un consultorio → la TV anuncia por voz.
4. Finalizar atención → el Dashboard muestra indicadores y permite **Exportar PDF**.

## Algoritmo de priorización

```
puntaje = (triaje × 100000) + (especialidad × 1000) + bonos_vulnerabilidad + minutos_espera
```

Triaje I=1000 … V=200. Bonos: adulto mayor / gestante / discapacidad (+50 c/u).

## Tests del algoritmo

```bash
cd backend
python manage.py test health_queue
```

## Trabajo futuro

- Autenticación por roles (enfermería / administrador).
- WebSockets (Django Channels) en lugar de polling.
- PostgreSQL + despliegue en producción.
- Registro remoto / citas para eliminar la fila de madrugada.
