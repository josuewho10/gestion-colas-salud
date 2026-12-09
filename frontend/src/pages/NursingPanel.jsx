import { useState, useEffect, useMemo, useCallback } from "react";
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
import FieldError from "../components/FieldError";
import { TRIAGE_META } from "../utils/triage";
import {
  LIMITS,
  CODE_HINT,
  PATIENT_SANITIZERS,
  TRIAGE_SANITIZERS,
  validatePatientForm,
  validateTriageForm,
  buildPatientPayload,
  buildTriagePayload,
  mapApiErrors,
} from "../utils/validation";
import {
  UserPlus,
  ClipboardList,
  PhoneCall,
  PhoneOff,
  CheckCircle2,
  AlertCircle,
  Users,
  Stethoscope,
  Activity,
  Sparkles,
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

const PATIENT_FIELDS = ["code", "full_name", "age", "specialty", "reason"];
const TRIAGE_FIELDS = [
  "patient",
  "level",
  "blood_pressure",
  "pulse",
  "temperature",
  "respiratory_rate",
];

const initials = (name) =>
  (name || "")
    .split(" ")
    .filter(Boolean)
    .slice(0, 2)
    .map((w) => w[0])
    .join("")
    .toUpperCase();

const waitColor = (min) =>
  min < 15 ? "#10b981" : min < 30 ? "#f59e0b" : "#f43f5e";

/** Marca todos los campos de un formulario como "tocados" (al enviar). */
const touchAll = (fields) =>
  Object.fromEntries(fields.map((field) => [field, true]));

export default function NursingPanel() {
  const [queue, setQueue] = useState([]);
  const [specialties, setSpecialties] = useState([]);
  const [consultorios, setConsultorios] = useState([]);
  const [called, setCalled] = useState([]);
  const [patientForm, setPatientForm] = useState(emptyPatient);
  const [triageForm, setTriageForm] = useState(emptyTriage);
  const [patientTouched, setPatientTouched] = useState({});
  const [triageTouched, setTriageTouched] = useState({});
  const [patientApiErrors, setPatientApiErrors] = useState({});
  const [triageApiErrors, setTriageApiErrors] = useState({});
  const [toast, setToast] = useState(null);

  const notify = (type, msg) => {
    setToast({ type, msg });
    setTimeout(() => setToast(null), 3200);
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

  /* ----------------------------------------------------------------- */
  /* Validación                                                        */
  /* ----------------------------------------------------------------- */

  const specialtyIds = useMemo(
    () => specialties.map((s) => s.id),
    [specialties],
  );

  const pendingTriage = useMemo(
    () => queue.filter((p) => p.status === "WAITING_TRIAGE"),
    [queue],
  );

  const patientIds = useMemo(
    () => pendingTriage.map((p) => p.id),
    [pendingTriage],
  );

  // Errores locales (reglas de validation.js) + errores devueltos por la API.
  const patientErrors = useMemo(
    () => ({
      ...validatePatientForm(patientForm, { specialtyIds }),
      ...patientApiErrors,
    }),
    [patientForm, specialtyIds, patientApiErrors],
  );

  const triageErrors = useMemo(
    () => ({
      ...validateTriageForm(triageForm, { patientIds }),
      ...triageApiErrors,
    }),
    [triageForm, patientIds, triageApiErrors],
  );

  const patientHasErrors = Object.keys(patientErrors).length > 0;
  const triageHasErrors = Object.keys(triageErrors).length > 0;

  const setPatientField = useCallback((field, rawValue) => {
    const sanitize = PATIENT_SANITIZERS[field];
    const value = sanitize ? sanitize(rawValue) : rawValue;
    setPatientForm((prev) => ({ ...prev, [field]: value }));
    // El error del backend deja de aplicar en cuanto el usuario corrige.
    setPatientApiErrors((prev) =>
      field in prev
        ? Object.fromEntries(
            Object.entries(prev).filter(([key]) => key !== field),
          )
        : prev,
    );
  }, []);

  const setTriageField = useCallback((field, rawValue) => {
    const sanitize = TRIAGE_SANITIZERS[field];
    const value = sanitize ? sanitize(rawValue) : rawValue;
    setTriageForm((prev) => ({ ...prev, [field]: value }));
    setTriageApiErrors((prev) =>
      field in prev
        ? Object.fromEntries(
            Object.entries(prev).filter(([key]) => key !== field),
          )
        : prev,
    );
  }, []);

  const touchPatient = (field) =>
    setPatientTouched((prev) => ({ ...prev, [field]: true }));
  const touchTriage = (field) =>
    setTriageTouched((prev) => ({ ...prev, [field]: true }));

  // Un error solo se muestra si el campo ya fue tocado o si se intentó enviar.
  const patientErrorOf = (field) =>
    patientTouched[field] ? patientErrors[field] : undefined;
  const triageErrorOf = (field) =>
    triageTouched[field] ? triageErrors[field] : undefined;

  /* ----------------------------------------------------------------- */
  /* Acciones                                                          */
  /* ----------------------------------------------------------------- */

  const handleCreatePatient = async (e) => {
    e.preventDefault();
    setPatientTouched(touchAll(PATIENT_FIELDS));
    const errors = validatePatientForm(patientForm, { specialtyIds });
    if (Object.keys(errors).length > 0) {
      return notify("error", "Revisa los campos marcados antes de registrar");
    }
    try {
      await createPatient(buildPatientPayload(patientForm));
      notify(
        "success",
        `Paciente ${patientForm.code} registrado · pendiente de triaje`,
      );
      setPatientForm(emptyPatient);
      setPatientTouched({});
      setPatientApiErrors({});
      fetchData();
    } catch (err) {
      const apiErrors = mapApiErrors(err?.response?.data);
      const fieldErrors = Object.fromEntries(
        Object.entries(apiErrors).filter(([f]) => PATIENT_FIELDS.includes(f)),
      );
      setPatientApiErrors(fieldErrors);
      notify(
        "error",
        Object.values(apiErrors)[0] ||
          "Error al registrar: verifica que el código no esté repetido",
      );
    }
  };

  const handleAssignTriage = async (e) => {
    e.preventDefault();
    setTriageTouched(touchAll(TRIAGE_FIELDS));
    const errors = validateTriageForm(triageForm, { patientIds });
    if (Object.keys(errors).length > 0) {
      return notify(
        "error",
        errors.patient ||
          errors.level ||
          "Revisa los signos vitales antes de asignar el triaje",
      );
    }
    try {
      const res = await createTriage(buildTriagePayload(triageForm));
      const meta = TRIAGE_META[triageForm.level];
      notify(
        "success",
        `Triage ${meta.roman} asignado · puntaje de prioridad: ${res.data.priority_score}`,
      );
      setTriageForm(emptyTriage);
      setTriageTouched({});
      setTriageApiErrors({});
      fetchData();
    } catch (err) {
      const apiErrors = mapApiErrors(err?.response?.data);
      const fieldErrors = Object.fromEntries(
        Object.entries(apiErrors).filter(([f]) => TRIAGE_FIELDS.includes(f)),
      );
      setTriageApiErrors(fieldErrors);
      notify("error", Object.values(apiErrors)[0] || "Error al asignar triaje");
    }
  };

  const handleCallNext = async (id) => {
    try {
      const res = await callNext(id);
      notify(
        "success",
        `Llamando a ${res.data.patient_code} · ${res.data.consultorio}`,
      );
      fetchData();
    } catch (err) {
      notify("error", "No hay pacientes en espera para este consultorio");
    }
  };

  const handleFinish = async (attentionId) => {
    try {
      await finishAttention(attentionId);
      notify("success", "Atención finalizada y registrada en indicadores");
      fetchData();
    } catch (err) {
      notify("error", "Error al finalizar atención");
    }
  };

  const handleLoadDemo = async () => {
    try {
      await loadDemo();
      notify(
        "success",
        "Escenario demo cargado: P001, P002 y P003 listos para triaje",
      );
      fetchData();
    } catch (e) {
      notify("error", "Error al cargar el escenario demo");
    }
  };

  const toggle = (field) =>
    setPatientForm((prev) => ({ ...prev, [field]: !prev[field] }));

  const waitingTriage = pendingTriage.length;
  const inQueue = queue.filter((p) => p.status === "IN_QUEUE").length;

  const baseInputClass =
    "w-full rounded-lg border bg-white px-3 py-2.5 text-sm outline-none transition";
  const inputClass = (hasError) =>
    `${baseInputClass} ${
      hasError
        ? "border-rose-400 focus:border-rose-500 focus:ring-2 focus:ring-rose-500/20"
        : "border-slate-200 focus:border-teal-500 focus:ring-2 focus:ring-teal-500/20"
    }`;
  const labelClass =
    "mb-1.5 block text-xs font-bold uppercase tracking-wide text-slate-500";
  const submitClass = (disabled, enabledClass) =>
    `w-full rounded-lg px-4 py-3 text-sm font-bold text-white transition ${
      disabled ? "cursor-not-allowed bg-slate-300" : enabledClass
    }`;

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

  const vitals = [
    {
      field: "blood_pressure",
      placeholder: "PA mmHg · ej. 120/80",
      inputMode: "numeric",
    },
    { field: "pulse", placeholder: "Pulso (bpm)", inputMode: "numeric" },
    { field: "temperature", placeholder: "Temp. (°C)", inputMode: "decimal" },
    {
      field: "respiratory_rate",
      placeholder: "Resp. (rpm)",
      inputMode: "numeric",
    },
  ];

  return (
    <div className="min-h-screen bg-gradient-to-b from-slate-50 to-slate-100 pb-16">
      {toast && (
        <div
          className={`fixed bottom-6 right-6 z-50 flex items-center gap-3 rounded-xl border px-5 py-4 text-sm font-semibold text-white shadow-2xl animate-fade-up ${
            toast.type === "success"
              ? "border-emerald-500 bg-emerald-600"
              : "border-rose-500 bg-rose-600"
          }`}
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
              Flujo de trabajo: admisión → evaluación clínica → llamado a
              consultorio
            </p>
          </div>
          <button
            onClick={handleLoadDemo}
            className="flex items-center gap-2 rounded-xl border border-teal-200 bg-teal-50 px-4 py-2.5 text-sm font-bold text-teal-700 transition hover:bg-teal-100"
          >
            <Sparkles size={16} /> Cargar escenario demo (3 pacientes)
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
          {/* Paso 1: Registro */}
          <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
            <div className="mb-5 flex items-center gap-3">
              <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-teal-50 text-teal-600">
                <UserPlus size={18} />
              </div>
              <div>
                <h2 className="text-base font-bold text-slate-900">
                  Registrar paciente
                </h2>
                <p className="text-xs text-slate-500">Paso 1 · Admisión</p>
              </div>
            </div>

            <form
              onSubmit={handleCreatePatient}
              noValidate
              className="space-y-4"
            >
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className={labelClass} htmlFor="patient-code">
                    Código / DNI
                  </label>
                  <input
                    id="patient-code"
                    className={inputClass(patientErrorOf("code"))}
                    value={patientForm.code}
                    onChange={(e) => setPatientField("code", e.target.value)}
                    onBlur={() => touchPatient("code")}
                    placeholder="P001 o 70123456"
                    autoComplete="off"
                    maxLength={LIMITS.CODE_MAX}
                    aria-invalid={Boolean(patientErrorOf("code"))}
                  />
                  <FieldError message={patientErrorOf("code")} />
                  {!patientErrorOf("code") && (
                    <p className="mt-1.5 text-[11px] leading-snug text-slate-400">
                      {CODE_HINT}
                    </p>
                  )}
                </div>
                <div>
                  <label className={labelClass} htmlFor="patient-age">
                    Edad
                  </label>
                  <input
                    id="patient-age"
                    type="text"
                    inputMode="numeric"
                    className={inputClass(patientErrorOf("age"))}
                    value={patientForm.age}
                    onChange={(e) => setPatientField("age", e.target.value)}
                    onBlur={() => touchPatient("age")}
                    placeholder="45"
                    maxLength={3}
                    aria-invalid={Boolean(patientErrorOf("age"))}
                  />
                  <FieldError message={patientErrorOf("age")} />
                  {!patientErrorOf("age") && (
                    <p className="mt-1.5 text-[11px] leading-snug text-slate-400">
                      Entre {LIMITS.AGE_MIN} y {LIMITS.AGE_MAX} años.
                    </p>
                  )}
                </div>
              </div>
              <div>
                <label className={labelClass} htmlFor="patient-name">
                  Nombre completo
                </label>
                <input
                  id="patient-name"
                  className={inputClass(patientErrorOf("full_name"))}
                  value={patientForm.full_name}
                  onChange={(e) => setPatientField("full_name", e.target.value)}
                  onBlur={() => touchPatient("full_name")}
                  placeholder="María López Quispe"
                  autoComplete="off"
                  maxLength={LIMITS.NAME_MAX}
                  aria-invalid={Boolean(patientErrorOf("full_name"))}
                />
                <FieldError message={patientErrorOf("full_name")} />
              </div>
              <div>
                <label className={labelClass} htmlFor="patient-specialty">
                  Especialidad
                </label>
                <select
                  id="patient-specialty"
                  className={inputClass(patientErrorOf("specialty"))}
                  value={patientForm.specialty}
                  onChange={(e) => setPatientField("specialty", e.target.value)}
                  onBlur={() => touchPatient("specialty")}
                  aria-invalid={Boolean(patientErrorOf("specialty"))}
                >
                  <option value="">Seleccionar…</option>
                  {specialties.map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.name}
                    </option>
                  ))}
                </select>
                <FieldError message={patientErrorOf("specialty")} />
              </div>
              <div>
                <label className={labelClass} htmlFor="patient-reason">
                  Motivo de consulta
                </label>
                <input
                  id="patient-reason"
                  className={inputClass(patientErrorOf("reason"))}
                  value={patientForm.reason}
                  onChange={(e) => setPatientField("reason", e.target.value)}
                  onBlur={() => touchPatient("reason")}
                  placeholder="Dificultad respiratoria"
                  maxLength={LIMITS.REASON_MAX}
                  aria-invalid={Boolean(patientErrorOf("reason"))}
                />
                <FieldError message={patientErrorOf("reason")} />
                {!patientErrorOf("reason") && (
                  <p className="mt-1.5 text-right text-[11px] text-slate-400">
                    {patientForm.reason.trim().length}/{LIMITS.REASON_MAX}
                  </p>
                )}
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
                    className={`rounded-full border px-3.5 py-1.5 text-xs font-bold transition ${
                      patientForm[t.field]
                        ? "border-teal-600 bg-teal-600 text-white"
                        : "border-slate-200 bg-white text-slate-600 hover:border-teal-300"
                    }`}
                  >
                    {t.label}
                  </button>
                ))}
              </div>
              <button
                type="submit"
                disabled={patientHasErrors}
                className={submitClass(
                  patientHasErrors,
                  "bg-slate-900 hover:bg-slate-700",
                )}
              >
                Registrar paciente
              </button>
              {patientHasErrors && (
                <p className="text-center text-[11px] font-semibold text-slate-400">
                  Completa correctamente los campos obligatorios para habilitar
                  el registro.
                </p>
              )}
            </form>
          </section>

          {/* Paso 2: Triaje */}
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
                  Paso 2 · Evaluación y signos vitales
                </p>
              </div>
            </div>

            <form
              onSubmit={handleAssignTriage}
              noValidate
              className="space-y-4"
            >
              <div>
                <label className={labelClass} htmlFor="triage-patient">
                  Paciente sin triaje
                </label>
                <select
                  id="triage-patient"
                  className={inputClass(triageErrorOf("patient"))}
                  value={triageForm.patient}
                  onChange={(e) => setTriageField("patient", e.target.value)}
                  onBlur={() => touchTriage("patient")}
                  aria-invalid={Boolean(triageErrorOf("patient"))}
                >
                  <option value="">Seleccionar paciente…</option>
                  {pendingTriage.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.code} · {p.full_name}
                    </option>
                  ))}
                </select>
                <FieldError message={triageErrorOf("patient")} />
              </div>

              <div>
                <label className={labelClass}>Nivel de prioridad</label>
                <div className="grid grid-cols-5 gap-2">
                  {LIMITS.TRIAGE_LEVELS.map((lvl) => {
                    const meta = TRIAGE_META[lvl];
                    const active = triageForm.level === lvl;
                    return (
                      <button
                        type="button"
                        key={lvl}
                        onClick={() => setTriageField("level", lvl)}
                        className={`rounded-xl border px-1 py-3 text-center transition ${
                          active
                            ? `${meta.btn} text-white shadow-lg ring-2 ring-offset-2 ring-slate-300`
                            : "border-slate-200 bg-white hover:border-slate-300"
                        }`}
                      >
                        <span className="block font-ticket text-lg font-extrabold">
                          {meta.roman}
                        </span>
                        <span
                          className={`block text-[10px] font-bold leading-tight ${
                            active ? "text-white/90" : "text-slate-500"
                          }`}
                        >
                          {meta.name}
                        </span>
                      </button>
                    );
                  })}
                </div>
                <FieldError message={triageErrorOf("level")} />
              </div>

              <div>
                <label className={labelClass}>
                  Signos vitales{" "}
                  <span className="font-semibold normal-case tracking-normal text-slate-400">
                    (opcionales · se validan los rangos)
                  </span>
                </label>
                <div className="grid grid-cols-2 items-start gap-3">
                  {vitals.map((v) => (
                    <div key={v.field}>
                      <input
                        className={inputClass(triageErrorOf(v.field))}
                        placeholder={v.placeholder}
                        inputMode={v.inputMode}
                        value={triageForm[v.field]}
                        onChange={(e) => setTriageField(v.field, e.target.value)}
                        onBlur={() => touchTriage(v.field)}
                        aria-invalid={Boolean(triageErrorOf(v.field))}
                      />
                      <FieldError message={triageErrorOf(v.field)} />
                    </div>
                  ))}
                </div>
              </div>

              <button
                type="submit"
                disabled={triageHasErrors}
                className={submitClass(
                  triageHasErrors,
                  "bg-teal-600 hover:bg-teal-500",
                )}
              >
                Asignar triaje y reordenar cola
              </button>
              {triageHasErrors && (
                <p className="text-center text-[11px] font-semibold text-slate-400">
                  Selecciona un paciente y corrige los signos vitales fuera de
                  rango.
                </p>
              )}
            </form>
          </section>

          {/* Paso 3: Consultorios */}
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
                  Paso 3 · Llamado en tiempo real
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
                            className={`relative inline-flex h-2.5 w-2.5 rounded-full ${
                              current ? "bg-rose-500" : "bg-emerald-500"
                            }`}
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
              Puntaje = (triaje × 100 000) + (especialidad × 1000) + bonos por
              vulnerabilidad + minutos de espera. La cola se reordena
              automáticamente tras cada triaje.
            </div>
          </section>
        </div>

        {/* Tabla de cola */}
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
                    return (
                      <tr
                        key={p.id}
                        className={`transition hover:bg-slate-50 ${
                          i === 0
                            ? "border-l-4 border-l-teal-500 bg-teal-50/60"
                            : "border-l-4 border-l-transparent"
                        }`}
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
                              <p className="font-semibold text-slate-800">
                                {p.full_name}
                              </p>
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
                            <span className="text-xs font-semibold text-slate-600">
                              {p.waiting_minutes} min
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
