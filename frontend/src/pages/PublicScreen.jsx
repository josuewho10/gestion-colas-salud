import { useState, useEffect } from "react";
import { getQueue, getCalledPatients } from "../services/api";
import TriageBadge from "../components/TriageBadge";
import { Volume2, Users, Radio, Maximize2, Minimize2 } from "lucide-react";

export default function PublicScreen() {
  const [queue, setQueue] = useState([]);
  const [called, setCalled] = useState([]);
  const [now, setNow] = useState(new Date());
  const [isFull, setIsFull] = useState(false);

  useEffect(() => {
    const t = setInterval(() => setNow(new Date()), 1000);
    const onFs = () => setIsFull(!!document.fullscreenElement);
    document.addEventListener("fullscreenchange", onFs);
    return () => {
      clearInterval(t);
      document.removeEventListener("fullscreenchange", onFs);
    };
  }, []);

  const toggleFullscreen = () => {
    if (document.fullscreenElement) document.exitFullscreen();
    else document.documentElement.requestFullscreen();
  };

  const fetchData = async () => {
    try {
      const [q, c] = await Promise.all([getQueue(), getCalledPatients()]);
      setQueue(q.data.queue || []);
      setCalled(c.data.current_attentions || []);
    } catch (e) {
      console.error(e);
    }
  };

  useEffect(() => {
    fetchData();
    const i = setInterval(fetchData, 3000);
    return () => clearInterval(i);
  }, []);

  const time = now.toLocaleTimeString("es-PE", { hour12: false });
  const rawDate = now.toLocaleDateString("es-PE", {
    weekday: "long",
    day: "numeric",
    month: "long",
    year: "numeric",
  });
  const date = rawDate.charAt(0).toUpperCase() + rawDate.slice(1);

  const tickerText =
    "Centro de Salud Huancayo · Sistema de Triaje Digital · La atención se prioriza según evaluación clínica de enfermería · Gracias por su comprensión · ";

  return (
    <div className="min-h-screen bg-night text-white">
      <header className="flex items-center justify-between border-b border-white/10 px-8 py-5">
        <div className="flex items-center gap-4">
          <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-teal-500">
            <Radio size={22} className="text-white" />
          </div>
          <div>
            <h1 className="text-lg font-extrabold tracking-tight">
              Centro de Salud · Huancayo
            </h1>
            <p className="text-xs font-medium uppercase tracking-[0.2em] text-teal-300">
              Llamados en tiempo real
            </p>
          </div>
        </div>

        <div className="flex items-center gap-3">
          <button
            onClick={toggleFullscreen}
            title="Modo TV (pantalla completa)"
            className="flex h-10 w-10 items-center justify-center rounded-xl border border-white/10 bg-white/5 text-slate-400 transition hover:text-white"
          >
            {isFull ? <Minimize2 size={18} /> : <Maximize2 size={18} />}
          </button>
          <div className="ml-3 text-right">
            <p className="font-ticket text-4xl font-extrabold tabular-nums">
              {time}
            </p>
            <p className="text-xs text-slate-400">{date}</p>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-7xl space-y-10 px-8 py-10">
        {/* En atención */}
        <section>
          <div className="mb-4 flex items-center gap-3">
            <Volume2 size={18} className="text-teal-300" />
            <h2 className="text-sm font-bold uppercase tracking-[0.25em] text-teal-300">
              En atención
            </h2>
            <div className="h-px flex-1 bg-white/10" />
          </div>

          {called.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-white/15 bg-white/[0.03] p-10 text-center text-slate-400">
              Sin llamados activos en este momento
            </div>
          ) : (
            <div className="grid grid-cols-1 gap-6 md:grid-cols-3">
              {called.map((att) => (
                <div
                  key={att.attention_id}
                  className="relative overflow-hidden rounded-2xl border border-white/10 bg-white/5 p-6 animate-fade-up"
                >
                  <div className="absolute -right-10 -top-10 h-40 w-40 rounded-full bg-teal-500/20 blur-3xl" />
                  <p className="text-xs font-semibold uppercase tracking-widest text-slate-400">
                    {att.consultorio}
                  </p>
                  <div className="mt-3 flex items-start gap-3">
                    <p className="text-3xl font-extrabold leading-tight tracking-tight text-white md:text-4xl">
                      {att.patient_name}
                    </p>
                    <span className="relative mt-2 flex h-3 w-3 shrink-0">
                      <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-teal-400 opacity-75" />
                      <span className="relative inline-flex h-3 w-3 rounded-full bg-teal-400" />
                    </span>
                  </div>
                  <p className="mt-3 font-ticket text-sm text-slate-400">
                    DNI / Código:{" "}
                    <span className="text-lg font-bold text-teal-300">
                      {att.patient_code}
                    </span>
                  </p>
                </div>
              ))}
            </div>
          )}
        </section>

        {/* Próximos en cola */}
        <section>
          <div className="mb-4 flex items-center gap-3">
            <Users size={18} className="text-teal-300" />
            <h2 className="text-sm font-bold uppercase tracking-[0.25em] text-teal-300">
              Próximos en cola
            </h2>
            <span className="rounded-full bg-white/10 px-3 py-1 text-xs font-bold">
              {queue.length}
            </span>
            <div className="h-px flex-1 bg-white/10" />
          </div>

          {queue.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-white/15 bg-white/[0.03] p-10 text-center text-slate-400">
              No hay pacientes en espera
            </div>
          ) : (
            <div className="overflow-hidden rounded-2xl border border-white/10 bg-white/[0.03]">
              {queue.map((p, i) => (
                <div
                  key={p.id}
                  className={`grid grid-cols-12 items-center gap-4 px-6 py-4 ${
                    i === 0
                      ? "border-l-4 border-teal-400 bg-teal-500/10"
                      : "border-l-4 border-transparent"
                  } ${i > 0 ? "border-t border-white/5" : ""}`}
                >
                  <div className="col-span-1 font-ticket text-lg text-slate-500">
                    {String(i + 1).padStart(2, "0")}
                  </div>
                  <div className="col-span-4">
                    <p className="text-lg font-bold leading-tight text-white">
                      {p.full_name}
                    </p>
                    <p className="font-ticket text-xs text-slate-400">
                      DNI / Código:{" "}
                      <span className="font-bold text-teal-300">{p.code}</span>
                    </p>
                  </div>
                  <div className="col-span-3 text-sm text-slate-400">
                    {p.specialty || "—"}
                  </div>
                  <div className="col-span-2">
                    <TriageBadge level={p.triage_level} dark />
                  </div>
                  <div className="col-span-2 text-right text-sm font-semibold text-slate-300">
                    {i === 0 ? (
                      <span className="rounded-full bg-teal-500 px-3 py-1 text-xs font-bold text-night">
                        SIGUIENTE
                      </span>
                    ) : (
                      `${p.waiting_minutes} min`
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>
      </main>

      <footer className="overflow-hidden border-t border-white/10 py-3">
        <div className="flex w-max animate-ticker whitespace-nowrap text-sm text-slate-400">
          <span className="px-4">{tickerText.repeat(3)}</span>
          <span className="px-4">{tickerText.repeat(3)}</span>
        </div>
      </footer>
    </div>
  );
}
