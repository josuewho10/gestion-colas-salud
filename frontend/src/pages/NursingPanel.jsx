import { useState, useEffect, useMemo } from "react";
import {
  getQueue,
  createPatient,
  createTriage,
  getSpecialties,
  getConsultorios,
  getCalledPatients,
  callNext,
  finishAttention,
  loadDemo,
} from "../services/api";
import TriageBadge from "../components/TriageBadge";
import StatusChip from "../components/StatusChip";
import { TRIAGE_META } from "../utils/triage";
import {
  UserPlus,
  ClipboardList,
  PhoneCall,
  PhoneOff,
  CheckCircle2,
  AlertCircle,
  AlertTriangle,
  Users,
  Stethoscope,
  Activity,
  Sparkles,
  Thermometer,
  HeartPulse as HeartIcon,
  Wind,
  Gauge,
  Clock,
  FileText,
  BrainCircuit,
  Baby,
  Tag,
} from "lucide-react";

const emptyPatient = {
  code: "",
  full_name: "",
  age: "",
  reason: "",
  specialty: "",
  is_senior: false,
  is_pregnant: false,
  is_disability: false,
};

const emptyTriage = {
  patient: "",
  level: 3,
  blood_pressure: "",
  pulse: "",
  temperature: "",
  respiratory_rate: "",
};

const initials = (name) =>
  name
    .split(" ")
    .slice(0, 2)
    .map((w) => w[0])
    .join("")
    .toUpperCase();

const waitColor = (min) =>
  min < 15 ? "#10b981" : min < 30 ? "#f59e0b" : "#f43f5e";

// Simulación de historial médico (para la demo)
const MOCK_HISTORY = {
  P001: {
    visits: 3,
    conditions: ["Hipertensión"],
    allergies: ["Penicilina"],
    last_visit: "Hace 2 meses",
  },
  P002: { visits: 0, conditions: [], allergies: [], last_visit: "Nunca" },
  P003: {
    visits: 1,
    conditions: ["Diabetes Tipo 2"],
    allergies: [],
    last_visit: "Hace 3 semanas",
  },
};

export default function NursingPanel() {
  const [queue, setQueue] = useState([]);
  const [specialties, setSpecialties] = useState([]);
  const [consultorios, setConsultorios] = useState([]);
  const [called, setCalled] = useState([]);
  const [patientForm, setPatientForm] = useState(emptyPatient);
  const [triageForm, setTriageForm] = useState(emptyTriage);
  const [toast, setToast] = useState(null);

  // Estados validaciones
  const [validationErrors, setValidationErrors] = useState([]);
  const [vitalWarnings, setVitalWarnings] = useState([]);

  // Estado para sugerencia de IA
  const [aiSuggestion, setAiSuggestion] = useState(null);

  // Estado para detectar si es pediátrico
  const [isPediatric, setIsPediatric] = useState(false);

  const notify = (type, msg) => {
    setToast({ type, msg });
    setTimeout(() => setToast(null), 4000);
  };

  const fetchData = async () => {
    try {
      const [q, s, c, ca] = await Promise.all([
        getQueue(),
        getSpecialties(),
        getConsultorios(),
        getCalledPatients(),
      ]);
      setQueue(q.data.queue || []);
      setSpecialties(s.data || []);
      setConsultorios(c.data || []);
      setCalled(ca.data.current_attentions || []);
    } catch (e) {
      console.error(e);
    }
  };

  useEffect(() => {
    fetchData();
    const i = setInterval(fetchData, 3000);
    return () => clearInterval(i);
  }, []);

  // Detectar cambio de edad para lógica pediátrica (FASE 3 - Punto 10)
  useEffect(() => {
    const age = parseInt(patientForm.age);
    setIsPediatric(!isNaN(age) && age < 12);
  }, [patientForm.age]);

  // --- LÓGICA DE SUGERENCIA AUTOMÁTICA (FASE 2) ---
  useEffect(() => {
    if (!patientForm.reason) {
      setAiSuggestion(null);
      return;
    }

    const reason = patientForm.reason.toLowerCase();
    let suggestion = null;

    if (
      reason.includes("respirat") ||
      reason.includes("ahogo") ||
      reason.includes("asfixia") ||
      reason.includes("paro")
    ) {
      suggestion = {
        level: 1,
        text: "Síntomas de compromiso respiratorio grave. Se sugiere Triage I (Emergencia).",
      };
    } else if (
      reason.includes("dolor") &&
      (reason.includes("pecho") || reason.includes("cabeza fuerte"))
    ) {
      suggestion = {
        level: 2,
        text: "Dolor intenso reportado. Se sugiere Triage II (Urgencia).",
      };
    } else if (reason.includes("fiebre") && reason.includes("alta")) {
      suggestion = {
        level: 2,
        text: "Fiebre alta reportada. Se sugiere Triage II (Urgencia).",
      };
    } else if (
      reason.includes("dolor") ||
      reason.includes("malestar") ||
      reason.includes("vómito")
    ) {
      suggestion = {
        level: 3,
        text: "Síntomas generales. Se sugiere Triage III (Prioritaria).",
      };
    }

    setAiSuggestion(suggestion);
  }, [patientForm.reason]);

  // --- LÓGICA DE VALIDACIÓN (FASE 1 + MEJORAS) ---
  const validateTriageLogic = () => {
    const errors = [];
    const warnings = [];

    if (!triageForm.patient)
      return { errors, warnings, isValid: false, requiresVitals: false };

    const patient = queue.find((p) => p.id === parseInt(triageForm.patient));
    if (!patient)
      return { errors, warnings, isValid: false, requiresVitals: false };

    const motivoLower = patient.reason.toLowerCase();
    const clinicalKeywords = [
      "dolor",
      "fiebre",
      "malestar",
      "respirat",
      "tos",
      "mareo",
      "sangre",
      "herida",
      "corte",
      "golpe",
      "vómito",
      "diarrea",
      "inflamado",
      "hinchado",
    ];
    const hasClinicalSymptoms = clinicalKeywords.some((k) =>
      motivoLower.includes(k),
    );

    // 1. Bloqueo Administrativo vs Clínico
    if (triageForm.level === 5 && hasClinicalSymptoms) {
      errors.push(
        `⛔ INCONSISTENCIA GRAVE: El paciente reporta "${patient.reason}". No puede ser clasificado como Administrativo.`,
      );
    }

    // 2. Obligatoriedad Signos Vitales
    const requiresVitals = triageForm.level <= 3;
    if (requiresVitals) {
      if (!triageForm.blood_pressure)
        errors.push("⚠️ La Presión Arterial es obligatoria.");
      if (!triageForm.pulse) errors.push("⚠️ El Pulso es obligatorio.");
      if (!triageForm.temperature)
        errors.push("⚠️ La Temperatura es obligatoria.");
      if (!triageForm.respiratory_rate)
        errors.push("⚠️ La Frecuencia Respiratoria es obligatoria.");
    }

    // 3. Validación Rangos (Ajuste leve para pediátricos en Fase 3)
    const paSys = parseFloat(triageForm.blood_pressure?.split("/")[0]);
    const pulse = parseFloat(triageForm.pulse);
    const temp = parseFloat(triageForm.temperature);
    const resp = parseFloat(triageForm.respiratory_rate);

    // Umbrales dinámicos simples para demo
    const isKid = patient.age < 12;
    const maxPulse = isKid ? 160 : 240;
    const minPulse = isKid ? 60 : 20;

    if (paSys && (paSys < 40 || paSys > 260))
      warnings.push(`🩸 PA Sistólica (${paSys}) fuera de rango humano.`);
    if (pulse && (pulse < minPulse || pulse > maxPulse))
      warnings.push(
        `❤️ Pulso (${pulse}) inusual para ${isKid ? "niño" : "adulto"} (Rango esperado: ${minPulse}-${maxPulse}).`,
      );
    if (temp && (temp < 30 || temp > 44))
      warnings.push(`🌡️ Temperatura (${temp}°C) incompatible con la vida.`);
    if (resp && (resp < 4 || resp > 70))
      warnings.push(`💨 Frecuencia Resp. (${resp}) fuera de rango posible.`);

    return { errors, warnings, isValid: errors.length === 0, requiresVitals };
  };

  const validation = useMemo(() => validateTriageLogic(), [triageForm, queue]);

  useEffect(() => {
    setValidationErrors(validation.errors);
    setVitalWarnings(validation.warnings);
  }, [validation]);

  // --- HANDLERS ---

  const handleCreatePatient = async (e) => {
    e.preventDefault();
    if (!patientForm.code || !patientForm.full_name || !patientForm.reason) {
      notify("error", "Complete al menos Código, Nombre y Motivo.");
      return;
    }
    try {
      await createPatient({
        ...patientForm,
        age: parseInt(patientForm.age) || null,
        specialty: patientForm.specialty || null,
      });
      notify(
        "success",
        `✅ Paciente ${patientForm.code} registrado correctamente.`,
      );
      setPatientForm(emptyPatient);
      setAiSuggestion(null);
      fetchData();
    } catch (err) {
      // Manejo de error amigable para duplicados (FASE 3 - Punto 9)
      const errorMsg =
        err.response?.data?.code?.[0] ||
        err.response?.data?.non_field_errors?.[0];
      if (errorMsg && errorMsg.includes("unique")) {
        notify(
          "error",
          `⚠️ El código '${patientForm.code}' ya está registrado. Por favor use otro único.`,
        );
      } else {
        notify("error", "Error al registrar. Verifique los datos.");
      }
    }
  };

  const handleAssignTriage = async (e) => {
    e.preventDefault();

    if (!validation.isValid) {
      notify("error", "Corrija los errores antes de asignar el triaje.");
      return;
    }

    if (vitalWarnings.length > 0) {
      const confirmed = window.confirm(
        "⚠️ Hay valores de signos vitales fuera de rango normal. ¿Está seguro de que son correctos?",
      );
      if (!confirmed) return;
    }

    try {
      const res = await createTriage(triageForm);
      const meta = TRIAGE_META[triageForm.level];
      notify(
        "success",
        `✅ Triage ${meta.roman} asignado correctamente. Puntaje: ${res.data.priority_score}`,
      );
      setTriageForm(emptyTriage);
      fetchData();
    } catch (err) {
      notify("error", "Error al asignar triaje. Verifique los datos.");
    }
  };

  const handleCallNext = async (id) => {
    try {
      const res = await callNext(id);
      notify(
        "success",
        `📢 Llamando a ${res.data.patient_code} · ${res.data.consultorio}`,
      );
      fetchData();
    } catch (err) {
      notify("error", "No hay pacientes en espera para este consultorio");
    }
  };

  const handleFinish = async (attentionId) => {
    // Confirmación crítica
    if (
      !window.confirm(
        "¿Está seguro de finalizar esta atención? Esta acción quedará registrada.",
      )
    )
      return;

    try {
      await finishAttention(attentionId);
      notify("success", "Atención finalizada y registrada.");
      fetchData();
    } catch (err) {
      notify("error", "Error al finalizar atención");
    }
  };

  const handleLoadDemo = async () => {
    try {
      await loadDemo();
      notify("success", "Escenario demo cargado: P001, P002 y P003 listos.");
      fetchData();
    } catch (e) {
      notify("error", "Error al cargar el escenario demo");
    }
  };

  const toggle = (field) =>
    setPatientForm({ ...patientForm, [field]: !patientForm[field] });

  const waitingTriage = queue.filter(
    (p) => p.status === "WAITING_TRIAGE",
  ).length;
  const inQueue = queue.filter((p) => p.status === "IN_QUEUE").length;

  const inputClass =
    "w-full rounded-lg border border-slate-200 bg-white px-3 py-2.5 text-sm outline-none transition focus:border-teal-500 focus:ring-2 focus:ring-teal-500/20";
  const labelClass =
    "mb-1.5 block text-xs font-bold uppercase tracking-wide text-slate-500";

  const kpis = [
    {
      icon: ClipboardList,
      label: "Sin triaje",
      value: waitingTriage,
      box: "bg-amber-50 text-amber-600",
    },
    {
      icon: Users,
      label: "En cola",
      value: inQueue,
      box: "bg-sky-50 text-sky-600",
    },
    {
      icon: Stethoscope,
      label: "En atención",
      value: called.length,
      box: "bg-violet-50 text-violet-600",
    },
    {
      icon: Activity,
      label: "En sistema",
      value: queue.length,
      box: "bg-teal-50 text-teal-600",
    },
  ];

  const selectedPatient = queue.find(
    (p) => p.id === parseInt(triageForm.patient),
  );
  // Obtener historial simulado
  const patientHistory = selectedPatient
    ? MOCK_HISTORY[selectedPatient.code] || {
        visits: 0,
        conditions: [],
        allergies: [],
        last_visit: "Sin datos",
      }
    : null;

  return (
    <div className="min-h-screen bg-gradient-to-b from-slate-50 to-slate-100 pb-16">
      {toast && (
        <div
          className={`fixed bottom-6 right-6 z-50 flex items-center gap-3 rounded-xl border px-5 py-4 text-sm font-semibold text-white shadow-2xl animate-fade-up ${toast.type === "success" ? "border-emerald-500 bg-emerald-600" : "border-rose-500 bg-rose-600"}`}
        >
          {toast.type === "success" ? (
            <CheckCircle2 size={18} />
          ) : (
            <AlertCircle size={18} />
          )}
          {toast.msg}
        </div>
      )}

      <div className="mx-auto max-w-7xl px-6 pt-10">
        {/* Header */}
        <div className="mb-8 flex flex-wrap items-end justify-between gap-4">
          <div>
            <h1 className="text-3xl font-extrabold tracking-tight text-slate-900">
              Panel de Enfermería
            </h1>
            <p className="mt-1 text-sm text-slate-500">
              Flujo inteligente: admisión → evaluación asistida → llamado seguro
            </p>
          </div>
          <button
            onClick={handleLoadDemo}
            className="flex items-center gap-2 rounded-xl border border-teal-200 bg-teal-50 px-4 py-2.5 text-sm font-bold text-teal-700 transition hover:bg-teal-100"
          >
            <Sparkles size={16} /> Cargar escenario demo
          </button>
        </div>

        {/* KPIs */}
        <div className="mb-8 grid grid-cols-2 gap-4 lg:grid-cols-4">
          {kpis.map((k) => (
            <div
              key={k.label}
              className="flex items-center gap-4 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm"
            >
              <div
                className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-xl ${k.box}`}
              >
                <k.icon size={20} />
              </div>
              <div>
                <p className="text-xs font-bold uppercase tracking-wide text-slate-500">
                  {k.label}
                </p>
                <p className="text-2xl font-extrabold tabular-nums text-slate-900">
                  {k.value}
                </p>
              </div>
            </div>
          ))}
        </div>

        {/* Flujo de trabajo */}
        <div className="mb-8 grid grid-cols-1 gap-6 lg:grid-cols-3">
          {/* Paso 1: Registro con Sugerencia IA y Detector Pediátrico */}
          <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
            <div className="mb-5 flex items-center gap-3">
              <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-teal-50 text-teal-600">
                <UserPlus size={18} />
              </div>
              <div>
                <h2 className="text-base font-bold text-slate-900">
                  Registrar paciente
                </h2>
                <p className="text-xs text-slate-500">
                  Paso 1 · Admisión Inteligente
                </p>
              </div>
            </div>

            {/* Indicador Pediátrico (FASE 3 - Punto 10) */}
            {isPediatric && (
              <div className="mb-4 rounded-lg border border-blue-200 bg-blue-50 p-3 flex items-center gap-2 animate-fade-up">
                <Baby size={18} className="text-blue-600" />
                <p className="text-xs font-bold text-blue-800">
                  ⚠️ Paciente Pediátrico detectado (&lt; 12 años). Se ajustarán
                  alertas de signos vitales.
                </p>
              </div>
            )}

            {/* Sugerencia IA en tiempo real */}
            {aiSuggestion && (
              <div className="mb-4 rounded-lg border border-purple-200 bg-purple-50 p-3 animate-fade-up">
                <div className="flex items-start gap-2">
                  <BrainCircuit
                    size={16}
                    className="mt-0.5 text-purple-600 shrink-0"
                  />
                  <div>
                    <p className="text-xs font-bold text-purple-800">
                      💡 Sugerencia del Sistema:
                    </p>
                    <p className="text-xs text-purple-700 mt-1">
                      {aiSuggestion.text}
                    </p>
                  </div>
                </div>
              </div>
            )}

            <form onSubmit={handleCreatePatient} className="space-y-4">
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className={labelClass}>Código / DNI</label>
                  <input
                    className={inputClass}
                    value={patientForm.code}
                    onChange={(e) =>
                      setPatientForm({ ...patientForm, code: e.target.value })
                    }
                    placeholder="P001"
                    required
                  />
                </div>
                <div>
                  <label className={labelClass}>Edad</label>
                  <input
                    type="number"
                    className={inputClass}
                    value={patientForm.age}
                    onChange={(e) =>
                      setPatientForm({ ...patientForm, age: e.target.value })
                    }
                    placeholder="45"
                  />
                </div>
              </div>
              <div>
                <label className={labelClass}>Nombre completo</label>
                <input
                  className={inputClass}
                  value={patientForm.full_name}
                  onChange={(e) =>
                    setPatientForm({
                      ...patientForm,
                      full_name: e.target.value,
                    })
                  }
                  placeholder="María López Quispe"
                  required
                />
              </div>
              <div>
                <label className={labelClass}>Especialidad</label>
                <select
                  className={inputClass}
                  value={patientForm.specialty}
                  onChange={(e) =>
                    setPatientForm({
                      ...patientForm,
                      specialty: e.target.value,
                    })
                  }
                >
                  <option value="">Seleccionar…</option>
                  {specialties.map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.name}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className={labelClass}>Motivo de consulta</label>
                <input
                  className={inputClass}
                  value={patientForm.reason}
                  onChange={(e) =>
                    setPatientForm({ ...patientForm, reason: e.target.value })
                  }
                  placeholder="Ej: Dificultad respiratoria"
                  required
                />
              </div>
              <div className="flex flex-wrap gap-2">
                {[
                  { field: "is_senior", label: "Adulto mayor" },
                  { field: "is_pregnant", label: "Gestante" },
                  { field: "is_disability", label: "Discapacidad" },
                ].map((t) => (
                  <button
                    type="button"
                    key={t.field}
                    onClick={() => toggle(t.field)}
                    className={`rounded-full border px-3.5 py-1.5 text-xs font-bold transition ${patientForm[t.field] ? "border-teal-600 bg-teal-600 text-white" : "border-slate-200 bg-white text-slate-600 hover:border-teal-300"}`}
                  >
                    {t.label}
                  </button>
                ))}
              </div>
              <button
                type="submit"
                className="w-full rounded-lg bg-slate-900 px-4 py-3 text-sm font-bold text-white transition hover:bg-slate-700"
              >
                Registrar paciente
              </button>
            </form>
          </section>

          {/* Paso 2: Triaje Clínico con Historial */}
          <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
            <div className="mb-5 flex items-center gap-3">
              <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-rose-50 text-rose-600">
                <ClipboardList size={18} />
              </div>
              <div>
                <h2 className="text-base font-bold text-slate-900">
                  Triaje clínico
                </h2>
                <p className="text-xs text-slate-500">
                  Paso 2 · Evaluación y contexto
                </p>
              </div>
            </div>

            {/* Historial del Paciente (FASE 2) */}
            {selectedPatient && patientHistory && (
              <div className="mb-4 rounded-lg border border-indigo-100 bg-indigo-50 p-3">
                <div className="flex items-center gap-2 mb-2">
                  <FileText size={14} className="text-indigo-600" />
                  <p className="text-xs font-bold uppercase text-indigo-700">
                    Historial Clínico Rápido
                  </p>
                </div>
                <div className="grid grid-cols-2 gap-2 text-xs text-slate-700">
                  <div>
                    <span className="font-semibold">Última visita:</span>{" "}
                    {patientHistory.last_visit}
                  </div>
                  <div>
                    <span className="font-semibold">Visitas totales:</span>{" "}
                    {patientHistory.visits}
                  </div>
                  <div className="col-span-2">
                    <span className="font-semibold">Condiciones:</span>{" "}
                    {patientHistory.conditions.length
                      ? patientHistory.conditions.join(", ")
                      : "Ninguna conocida"}
                  </div>
                  <div className="col-span-2">
                    <span className="font-semibold">Alergias:</span>{" "}
                    {patientHistory.allergies.length
                      ? patientHistory.allergies.join(", ")
                      : "Ninguna conocida"}
                  </div>
                </div>
              </div>
            )}

            <form onSubmit={handleAssignTriage} className="space-y-4">
              <div>
                <label className={labelClass}>Paciente sin triaje</label>
                <select
                  className={inputClass}
                  value={triageForm.patient}
                  onChange={(e) =>
                    setTriageForm({ ...triageForm, patient: e.target.value })
                  }
                >
                  <option value="">Seleccionar paciente…</option>
                  {queue
                    .filter((p) => p.status === "WAITING_TRIAGE")
                    .map((p) => (
                      <option key={p.id} value={p.id}>
                        {p.code} · {p.full_name}
                      </option>
                    ))}
                </select>
              </div>

              <div>
                <label className={labelClass}>Nivel de prioridad</label>
                <div className="grid grid-cols-5 gap-2">
                  {[1, 2, 3, 4, 5].map((lvl) => {
                    const meta = TRIAGE_META[lvl];
                    const active = triageForm.level === lvl;
                    return (
                      <button
                        type="button"
                        key={lvl}
                        onClick={() =>
                          setTriageForm({ ...triageForm, level: lvl })
                        }
                        className={`rounded-xl border px-1 py-3 text-center transition ${active ? `${meta.btn} text-white shadow-lg ring-2 ring-offset-2 ring-slate-300` : "border-slate-200 bg-white hover:border-slate-300"}`}
                      >
                        <span className="block font-ticket text-lg font-extrabold">
                          {meta.roman}
                        </span>
                        <span
                          className={`block text-[10px] font-bold leading-tight ${active ? "text-white/90" : "text-slate-500"}`}
                        >
                          {meta.name}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>

              {validationErrors.length > 0 && (
                <div className="space-y-2">
                  {validationErrors.map((err, idx) => (
                    <div
                      key={idx}
                      className="flex items-start gap-2 rounded-lg border border-red-200 bg-red-50 p-3 text-xs font-bold text-red-800"
                    >
                      <AlertTriangle size={16} className="mt-0.5 shrink-0" />
                      {err}
                    </div>
                  ))}
                </div>
              )}

              {vitalWarnings.length > 0 && (
                <div className="space-y-2">
                  {vitalWarnings.map((warn, idx) => (
                    <div
                      key={idx}
                      className="flex items-start gap-2 rounded-lg border border-amber-200 bg-amber-50 p-3 text-xs font-semibold text-amber-800"
                    >
                      <AlertCircle size={16} className="mt-0.5 shrink-0" />
                      {warn}
                    </div>
                  ))}
                </div>
              )}

              <div>
                <label
                  className={`${labelClass} ${validation.requiresVitals ? "text-red-600" : ""}`}
                >
                  Signos Vitales{" "}
                  {validation.requiresVitals && (
                    <span className="text-red-500">*</span>
                  )}
                </label>
                <div className="grid grid-cols-2 gap-3">
                  <div className="relative">
                    <Gauge
                      size={14}
                      className="absolute left-3 top-3 text-slate-400"
                    />
                    <input
                      className={`${inputClass} pl-9`}
                      placeholder="PA (mmHg)"
                      value={triageForm.blood_pressure}
                      onChange={(e) =>
                        setTriageForm({
                          ...triageForm,
                          blood_pressure: e.target.value,
                        })
                      }
                    />
                  </div>
                  <div className="relative">
                    <HeartIcon
                      size={14}
                      className="absolute left-3 top-3 text-slate-400"
                    />
                    <input
                      className={`${inputClass} pl-9`}
                      placeholder="Pulso (bpm)"
                      value={triageForm.pulse}
                      onChange={(e) =>
                        setTriageForm({ ...triageForm, pulse: e.target.value })
                      }
                    />
                  </div>
                  <div className="relative">
                    <Thermometer
                      size={14}
                      className="absolute left-3 top-3 text-slate-400"
                    />
                    <input
                      className={`${inputClass} pl-9`}
                      placeholder="Temp. (°C)"
                      value={triageForm.temperature}
                      onChange={(e) =>
                        setTriageForm({
                          ...triageForm,
                          temperature: e.target.value,
                        })
                      }
                    />
                  </div>
                  <div className="relative">
                    <Wind
                      size={14}
                      className="absolute left-3 top-3 text-slate-400"
                    />
                    <input
                      className={`${inputClass} pl-9`}
                      placeholder="Resp. (rpm)"
                      value={triageForm.respiratory_rate}
                      onChange={(e) =>
                        setTriageForm({
                          ...triageForm,
                          respiratory_rate: e.target.value,
                        })
                      }
                    />
                  </div>
                </div>
              </div>

              <button
                type="submit"
                disabled={!validation.isValid}
                className={`w-full rounded-lg px-4 py-3 text-sm font-bold transition ${
                  validation.isValid
                    ? "bg-teal-600 text-white hover:bg-teal-500"
                    : "bg-slate-300 text-slate-500 cursor-not-allowed"
                }`}
              >
                {validation.isValid
                  ? "Asignar triaje y reordenar cola"
                  : "Corrija errores primero"}
              </button>
            </form>
          </section>

          {/* Paso 3: Control de consultorios */}
          <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
            <div className="mb-5 flex items-center gap-3">
              <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-violet-50 text-violet-600">
                <PhoneCall size={18} />
              </div>
              <div>
                <h2 className="text-base font-bold text-slate-900">
                  Control de consultorios
                </h2>
                <p className="text-xs text-slate-500">
                  Paso 3 · Llamado seguro
                </p>
              </div>
            </div>
            <div className="space-y-3">
              {consultorios.map((c) => {
                const current = called.find((a) => a.consultorio === c.name);
                return (
                  <div
                    key={c.id}
                    className="rounded-xl border border-slate-200 bg-slate-50/70 px-4 py-3 transition hover:border-slate-300"
                  >
                    <div className="flex items-center justify-between gap-3">
                      <div className="flex min-w-0 items-center gap-3">
                        <span className="relative flex h-2.5 w-2.5 shrink-0">
                          {current && (
                            <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-rose-400 opacity-75" />
                          )}
                          <span
                            className={`relative inline-flex h-2.5 w-2.5 rounded-full ${current ? "bg-rose-500" : "bg-emerald-500"}`}
                          />
                        </span>
                        <div className="min-w-0">
                          <p className="truncate text-sm font-bold text-slate-800">
                            {c.name}
                          </p>
                          <p className="truncate text-xs text-slate-500">
                            {current ? (
                              <>
                                <span className="font-ticket font-bold text-slate-700">
                                  {current.patient_code}
                                </span>{" "}
                                · {current.patient_name}
                              </>
                            ) : (
                              "Libre · sin atención activa"
                            )}
                          </p>
                        </div>
                      </div>
                      {current ? (
                        <button
                          onClick={() => handleFinish(current.attention_id)}
                          className="flex shrink-0 items-center gap-1.5 rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-2 text-xs font-bold text-emerald-700 transition hover:bg-emerald-100"
                        >
                          <PhoneOff size={13} /> Finalizar
                        </button>
                      ) : (
                        <button
                          onClick={() => handleCallNext(c.id)}
                          className="flex shrink-0 items-center gap-1.5 rounded-lg bg-teal-600 px-3 py-2 text-xs font-bold text-white transition hover:bg-teal-500"
                        >
                          <PhoneCall size={13} /> Llamar
                        </button>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
            <div className="mt-5 rounded-xl bg-slate-900 p-4 text-xs leading-relaxed text-slate-300">
              <p className="mb-1 font-bold text-teal-300">
                Algoritmo de priorización
              </p>
              Puntaje = (triaje × 100 000) + (especialidad × 1000) + bonos
              vulnerabilidad + minutos de espera. La cola se reordena
              automáticamente tras cada triaje.
            </div>
          </section>
        </div>

        {/* Tabla de cola con Separación Visual Clínica/Administrativa (FASE 3 - Punto 8) y Alerta de Espera */}
        <section>
          <div className="mb-3 flex items-center justify-between">
            <h2 className="text-sm font-bold uppercase tracking-widest text-slate-500">
              Cola priorizada en vivo
            </h2>
            <span className="text-xs font-semibold text-slate-400">
              {queue.length} paciente(s) · actualización cada 3 s
            </span>
          </div>
          <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
            <table className="w-full text-left text-sm">
              <thead className="bg-slate-50 text-xs font-bold uppercase tracking-wide text-slate-500">
                <tr>
                  <th className="px-5 py-3">#</th>
                  <th className="px-5 py-3">Paciente</th>
                  <th className="px-5 py-3">Especialidad</th>
                  <th className="px-5 py-3">Triaje</th>
                  <th className="px-5 py-3">Espera</th>
                  <th className="px-5 py-3">Puntaje</th>
                  <th className="px-5 py-3">Estado</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {queue.length === 0 ? (
                  <tr>
                    <td
                      colSpan={7}
                      className="px-5 py-12 text-center text-slate-400"
                    >
                      No hay pacientes registrados aún
                    </td>
                  </tr>
                ) : (
                  queue.map((p, i) => {
                    const meta = TRIAGE_META[p.triage_level];
                    const pct = Math.min((p.waiting_minutes / 45) * 100, 100);
                    const isExcessiveWait = p.waiting_minutes > 60;

                    // Lógica de separación visual (FASE 3 - Punto 8)
                    const isAdmin = p.triage_level === 5;
                    const rowClass = isAdmin
                      ? "bg-slate-50 opacity-80" // Fondo grisáceo para administrativos
                      : isExcessiveWait
                        ? "animate-pulse bg-red-50/30"
                        : "hover:bg-slate-50"; // Rojo para espera excesiva

                    const borderClass =
                      i === 0 && !isAdmin
                        ? "border-l-4 border-l-teal-500"
                        : "border-l-4 border-l-transparent";

                    return (
                      <tr
                        key={p.id}
                        className={`transition ${rowClass} ${borderClass}`}
                      >
                        <td className="px-5 py-3.5 font-ticket text-slate-400">
                          {String(i + 1).padStart(2, "0")}
                        </td>
                        <td className="px-5 py-3.5">
                          <div className="flex items-center gap-3">
                            <div
                              className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-xs font-bold text-white"
                              style={{
                                backgroundColor: meta ? meta.color : "#94a3b8",
                              }}
                            >
                              {initials(p.full_name)}
                            </div>
                            <div>
                              <div className="flex items-center gap-2">
                                <p className="font-semibold text-slate-800">
                                  {p.full_name}
                                </p>
                                {isAdmin && (
                                  <span className="flex items-center gap-1 rounded bg-slate-200 px-1.5 py-0.5 text-[10px] font-bold text-slate-600">
                                    <Tag size={10} /> TRÁMITE
                                  </span>
                                )}
                                {p.age < 12 && (
                                  <Baby size={14} className="text-blue-500" />
                                )}
                              </div>
                              <p className="font-ticket text-xs text-slate-500">
                                {p.code}
                                {p.age ? ` · ${p.age} años` : ""}
                              </p>
                            </div>
                          </div>
                        </td>
                        <td className="px-5 py-3.5 text-slate-600">
                          {p.specialty || "—"}
                        </td>
                        <td className="px-5 py-3.5">
                          <TriageBadge level={p.triage_level} />
                        </td>
                        <td className="px-5 py-3.5">
                          <div className="flex items-center gap-2">
                            <div className="h-1.5 w-20 overflow-hidden rounded-full bg-slate-200">
                              <div
                                className="h-full rounded-full"
                                style={{
                                  width: `${pct}%`,
                                  backgroundColor: waitColor(p.waiting_minutes),
                                }}
                              />
                            </div>
                            <span
                              className={`text-xs font-semibold ${isExcessiveWait ? "text-red-600 flex items-center gap-1" : "text-slate-600"}`}
                            >
                              {p.waiting_minutes} min
                              {isExcessiveWait && (
                                <Clock size={12} className="animate-pulse" />
                              )}
                            </span>
                          </div>
                        </td>
                        <td className="px-5 py-3.5 font-ticket text-slate-600">
                          {p.priority_score}
                        </td>
                        <td className="px-5 py-3.5">
                          <StatusChip status={p.status} />
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
        </section>
      </div>
    </div>
  );
}
