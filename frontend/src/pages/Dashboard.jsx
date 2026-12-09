import { useState, useEffect } from "react";
import { getMetrics } from "../services/api";
import {
  Timer,
  Users,
  CalendarCheck2,
  Activity,
  Stethoscope,
  Printer,
} from "lucide-react";
import {
  ResponsiveContainer,
  AreaChart,
  Area,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  PieChart,
  Pie,
  Cell,
} from "recharts";
import { TRIAGE_META } from "../utils/triage";

const attentionStatus = {
  IN_PROGRESS: {
    label: "En curso",
    chip: "bg-violet-50 text-violet-700 border-violet-200",
  },
  COMPLETED: {
    label: "Completada",
    chip: "bg-emerald-50 text-emerald-700 border-emerald-200",
  },
  CANCELED: {
    label: "Cancelada",
    chip: "bg-slate-100 text-slate-600 border-slate-200",
  },
};

export default function Dashboard() {
  const [metrics, setMetrics] = useState(null);
  const [updatedAt, setUpdatedAt] = useState(null);

  useEffect(() => {
    const fetchMetrics = async () => {
      try {
        const res = await getMetrics();
        setMetrics(res.data);
        setUpdatedAt(new Date().toLocaleTimeString("es-PE", { hour12: false }));
      } catch (e) {
        console.error(e);
      }
    };
    fetchMetrics();
    const i = setInterval(fetchMetrics, 5000);
    return () => clearInterval(i);
  }, []);

  if (!metrics) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-slate-100 text-slate-500">
        Cargando indicadores…
      </div>
    );
  }

  const rawDate = new Date().toLocaleDateString("es-PE", {
    weekday: "long",
    day: "numeric",
    month: "long",
    year: "numeric",
  });
  const date = rawDate.charAt(0).toUpperCase() + rawDate.slice(1);

  const hourData = metrics.attentions_by_hour || [];
  const waitData = (metrics.avg_wait_by_consultorio || []).map((c) => ({
    name: c.name.replace("Consultorio ", "C").split(" - ")[0],
    avg_wait: c.avg_wait,
  }));
  const pieData = (metrics.triage_distribution || []).map((item) => ({
    name: `Triage ${TRIAGE_META[item.level]?.roman ?? item.level}`,
    value: item.total,
    color: TRIAGE_META[item.level]?.color ?? "#94a3b8",
  }));
  const totalTriage = pieData.reduce((a, b) => a + b.value, 0);
  const totalAttentions = (metrics.attentions_by_consultorio || []).reduce(
    (a, b) => a + b.total,
    0,
  );

  const avgOk =
    metrics.avg_wait_minutes !== null && metrics.avg_wait_minutes <= 30;

  const kpis = [
    {
      icon: Timer,
      label: "Tiempo promedio de espera",
      value:
        metrics.avg_wait_minutes !== null
          ? `${metrics.avg_wait_minutes} min`
          : "—",
      sub:
        metrics.avg_wait_minutes === null
          ? "Sin datos aún"
          : avgOk
            ? "Dentro del objetivo (≤ 30 min)"
            : "Sobre el objetivo (≤ 30 min)",
      subColor:
        metrics.avg_wait_minutes === null
          ? "text-slate-400"
          : avgOk
            ? "text-emerald-600"
            : "text-rose-600",
      box: "bg-teal-50 text-teal-600",
    },
    {
      icon: Users,
      label: "Pacientes en espera",
      value: metrics.waiting_count,
      sub: "Cola activa en tiempo real",
      subColor: "text-slate-400",
      box: "bg-amber-50 text-amber-600",
    },
    {
      icon: CalendarCheck2,
      label: "Atendidos hoy",
      value: metrics.attended_today,
      sub: "Desde las 00:00 h",
      subColor: "text-slate-400",
      box: "bg-emerald-50 text-emerald-600",
    },
    {
      icon: Activity,
      label: "Atenciones totales",
      value: totalAttentions,
      sub: "Acumulado registrado",
      subColor: "text-slate-400",
      box: "bg-violet-50 text-violet-600",
    },
  ];

  return (
    <div className="min-h-screen bg-gradient-to-b from-slate-50 to-slate-100 pb-16">
      <div className="mx-auto max-w-7xl px-6 pt-10">
        {/* Encabezado solo para impresión / PDF */}
        <div className="mb-6 hidden print:block">
          <h1 className="text-2xl font-extrabold text-slate-900">
            Centro de Salud Huancayo · Reporte de Indicadores
          </h1>
          <p className="text-sm text-slate-600">
            Sistema de Gestión Inteligente de Colas y Triaje Digital · Generado:{" "}
            {date} · {updatedAt} h
          </p>
        </div>

        {/* Header */}
        <div className="mb-8 flex flex-wrap items-end justify-between gap-3">
          <div>
            <h1 className="text-3xl font-extrabold tracking-tight text-slate-900">
              Dashboard de Indicadores
            </h1>
            <p className="mt-1 text-sm text-slate-500">{date}</p>
          </div>
          <div className="flex items-center gap-2 print:hidden">
            <span className="rounded-full border border-slate-200 bg-white px-4 py-1.5 text-xs font-semibold text-slate-500 shadow-sm">
              Actualizado: {updatedAt}
            </span>
            <button
              onClick={() => window.print()}
              className="flex items-center gap-2 rounded-full border border-slate-200 bg-white px-4 py-1.5 text-xs font-bold text-slate-600 shadow-sm transition hover:bg-slate-50"
            >
              <Printer size={14} /> Exportar PDF
            </button>
          </div>
        </div>

        {/* KPIs */}
        <div className="mb-8 grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-4">
          {kpis.map((k) => (
            <div
              key={k.label}
              className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm transition hover:shadow-md"
            >
              <div className="flex items-center gap-3">
                <div
                  className={`flex h-11 w-11 items-center justify-center rounded-xl ${k.box}`}
                >
                  <k.icon size={20} />
                </div>
                <p className="text-xs font-bold uppercase tracking-wide text-slate-500">
                  {k.label}
                </p>
              </div>
              <p className="mt-4 text-3xl font-extrabold tabular-nums text-slate-900">
                {k.value}
              </p>
              <p className={`mt-1 text-xs font-semibold ${k.subColor}`}>
                {k.sub}
              </p>
            </div>
          ))}
        </div>

        {/* Muro de consultorios */}
        <h2 className="mb-3 text-sm font-bold uppercase tracking-widest text-slate-500">
          Estado de consultorios en vivo
        </h2>
        <div className="mb-8 grid grid-cols-1 gap-5 md:grid-cols-3">
          {(metrics.consultorios_status || []).map((c) => (
            <div
              key={c.id}
              className="relative overflow-hidden rounded-2xl border border-slate-200 bg-white p-5 shadow-sm"
            >
              <div className="mb-3 flex items-center justify-between">
                <p className="text-sm font-bold text-slate-800">{c.name}</p>
                <span
                  className={`rounded-full border px-2.5 py-1 text-xs font-bold ${
                    c.is_busy
                      ? "border-rose-200 bg-rose-50 text-rose-700"
                      : "border-emerald-200 bg-emerald-50 text-emerald-700"
                  }`}
                >
                  {c.is_busy ? "Ocupado" : "Libre"}
                </span>
              </div>
              {c.current_patient ? (
                <div>
                  <p className="font-ticket text-4xl font-extrabold text-slate-900">
                    {c.current_patient.code}
                  </p>
                  <p className="mt-1 text-sm text-slate-600">
                    {c.current_patient.name}
                  </p>
                </div>
              ) : (
                <p className="font-ticket text-4xl font-extrabold text-slate-200">
                  LIBRE
                </p>
              )}
              <div className="mt-4 flex items-center justify-between border-t border-slate-100 pt-3 text-xs text-slate-500">
                <span className="flex items-center gap-1.5">
                  <Stethoscope size={13} /> {c.specialty || "General"}
                </span>
                <span className="font-semibold">
                  {c.total_today} atención(es) hoy
                </span>
              </div>
            </div>
          ))}
        </div>

        {/* Gráficas */}
        <div className="mb-8 grid grid-cols-1 gap-6 lg:grid-cols-2">
          <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
            <h2 className="mb-1 text-base font-bold text-slate-800">
              Atenciones por hora (hoy)
            </h2>
            <p className="mb-4 text-xs text-slate-500">
              Carga operativa del centro de salud
            </p>
            {hourData.length === 0 ? (
              <div className="flex h-[260px] items-center justify-center text-sm text-slate-400">
                Sin atenciones registradas hoy
              </div>
            ) : (
              <ResponsiveContainer width="100%" height={260}>
                <AreaChart data={hourData}>
                  <defs>
                    <linearGradient id="tealFill" x1="0" y1="0" x2="0" y2="1">
                      <stop
                        offset="0%"
                        stopColor="#0d9488"
                        stopOpacity={0.35}
                      />
                      <stop
                        offset="100%"
                        stopColor="#0d9488"
                        stopOpacity={0.02}
                      />
                    </linearGradient>
                  </defs>
                  <CartesianGrid
                    strokeDasharray="3 3"
                    vertical={false}
                    stroke="#e2e8f0"
                  />
                  <XAxis
                    dataKey="hour"
                    tick={{ fontSize: 12, fill: "#64748b" }}
                    axisLine={false}
                    tickLine={false}
                  />
                  <YAxis
                    allowDecimals={false}
                    tick={{ fontSize: 12, fill: "#64748b" }}
                    axisLine={false}
                    tickLine={false}
                  />
                  <Tooltip />
                  <Area
                    type="monotone"
                    dataKey="total"
                    stroke="#0d9488"
                    strokeWidth={2.5}
                    fill="url(#tealFill)"
                  />
                </AreaChart>
              </ResponsiveContainer>
            )}
          </div>

          <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
            <h2 className="mb-1 text-base font-bold text-slate-800">
              Espera promedio por consultorio
            </h2>
            <p className="mb-4 text-xs text-slate-500">
              Minutos · objetivo ≤ 30
            </p>
            <ResponsiveContainer width="100%" height={260}>
              <BarChart data={waitData}>
                <CartesianGrid
                  strokeDasharray="3 3"
                  vertical={false}
                  stroke="#e2e8f0"
                />
                <XAxis
                  dataKey="name"
                  tick={{ fontSize: 12, fill: "#64748b" }}
                  axisLine={false}
                  tickLine={false}
                />
                <YAxis
                  tick={{ fontSize: 12, fill: "#64748b" }}
                  axisLine={false}
                  tickLine={false}
                />
                <Tooltip />
                <Bar dataKey="avg_wait" radius={[6, 6, 0, 0]}>
                  {waitData.map((entry, idx) => (
                    <Cell
                      key={idx}
                      fill={entry.avg_wait > 30 ? "#f43f5e" : "#0d9488"}
                    />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
          {/* Dona de triaje */}
          <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
            <h2 className="mb-1 text-base font-bold text-slate-800">
              Distribución por nivel de triaje
            </h2>
            <p className="mb-4 text-xs text-slate-500">
              Pacientes evaluados por enfermería
            </p>
            {pieData.length === 0 ? (
              <div className="flex h-[260px] items-center justify-center text-sm text-slate-400">
                Sin triajes registrados
              </div>
            ) : (
              <div className="flex items-center gap-6">
                <div className="relative h-[260px] flex-1">
                  <ResponsiveContainer width="100%" height="100%">
                    <PieChart>
                      <Pie
                        data={pieData}
                        dataKey="value"
                        nameKey="name"
                        innerRadius={70}
                        outerRadius={100}
                        paddingAngle={4}
                      >
                        {pieData.map((entry, idx) => (
                          <Cell key={idx} fill={entry.color} />
                        ))}
                      </Pie>
                      <Tooltip />
                    </PieChart>
                  </ResponsiveContainer>
                  <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center">
                    <p className="text-3xl font-extrabold tabular-nums text-slate-900">
                      {totalTriage}
                    </p>
                    <p className="text-xs font-semibold text-slate-500">
                      pacientes
                    </p>
                  </div>
                </div>
                <div className="space-y-2.5">
                  {pieData.map((entry) => (
                    <div
                      key={entry.name}
                      className="flex items-center gap-2 text-sm"
                    >
                      <span
                        className="h-2.5 w-2.5 rounded-full"
                        style={{ backgroundColor: entry.color }}
                      />
                      <span className="font-semibold text-slate-700">
                        {entry.name}
                      </span>
                      <span className="text-slate-500">· {entry.value}</span>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>

          {/* Atenciones recientes */}
          <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
            <h2 className="mb-1 text-base font-bold text-slate-800">
              Atenciones recientes
            </h2>
            <p className="mb-4 text-xs text-slate-500">
              Últimos movimientos del sistema
            </p>
            {(metrics.recent_attentions || []).length === 0 ? (
              <div className="flex h-[260px] items-center justify-center text-sm text-slate-400">
                Aún no hay atenciones registradas
              </div>
            ) : (
              <div className="divide-y divide-slate-100">
                {metrics.recent_attentions.map((a) => {
                  const st =
                    attentionStatus[a.status] || attentionStatus.CANCELED;
                  return (
                    <div
                      key={a.id}
                      className="flex items-center justify-between gap-3 py-3"
                    >
                      <div className="flex min-w-0 items-center gap-3">
                        <span className="font-ticket text-xs font-bold text-slate-400">
                          {a.started_at}
                        </span>
                        <div className="min-w-0">
                          <p className="truncate text-sm font-semibold text-slate-800">
                            <span className="font-ticket">
                              {a.patient_code}
                            </span>{" "}
                            · {a.patient_name}
                          </p>
                          <p className="truncate text-xs text-slate-500">
                            {a.consultorio}
                          </p>
                        </div>
                      </div>
                      <div className="flex shrink-0 items-center gap-3">
                        <span className="text-xs font-semibold text-slate-500">
                          {a.duration_min !== null
                            ? `${a.duration_min} min`
                            : "—"}
                        </span>
                        <span
                          className={`rounded-full border px-2.5 py-1 text-xs font-bold ${st.chip}`}
                        >
                          {st.label}
                        </span>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
