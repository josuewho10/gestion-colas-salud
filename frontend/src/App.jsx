import { useEffect, useRef, useState } from "react";
import {
  BrowserRouter as Router,
  Routes,
  Route,
  NavLink,
} from "react-router-dom";
import {
  HeartPulse,
  MonitorUp,
  Stethoscope,
  BarChart3,
  Volume2,
  VolumeX,
} from "lucide-react";
import PublicScreen from "./pages/PublicScreen";
import NursingPanel from "./pages/NursingPanel";
import Dashboard from "./pages/Dashboard";
import { getCalledPatients } from "./services/api";
import { setSoundEnabled, announce } from "./services/sound";

const linkClass = ({ isActive }) =>
  `flex items-center gap-2 rounded-lg px-4 py-2 text-sm font-semibold transition-colors ${
    isActive
      ? "bg-teal-500/15 text-teal-300"
      : "text-slate-300 hover:bg-white/5 hover:text-white"
  }`;

function App() {
  const [soundOn, setSoundOn] = useState(false);
  const prevCalledRef = useRef([]);

  const toggleSound = () => {
    const next = !soundOn;
    setSoundEnabled(next);
    setSoundOn(next);
  };

  // Vigilante global de llamados: suena en cualquier pantalla
  useEffect(() => {
    const watch = async () => {
      try {
        const res = await getCalledPatients();
        const atts = res.data.current_attentions || [];
        const prev = prevCalledRef.current;
        const fresh = atts.filter((a) => !prev.includes(a.attention_id));
        prevCalledRef.current = atts.map((a) => a.attention_id);
        fresh.forEach((a) =>
          announce(a.patient_code, a.consultorio, a.patient_name),
        );
      } catch (e) {
        /* silencioso */
      }
    };
    watch();
    const i = setInterval(watch, 3000);
    return () => clearInterval(i);
  }, []);

  return (
    <Router>
      <div className="min-h-screen">
        <nav className="sticky top-0 z-40 border-b border-white/10 bg-slate-900/95 backdrop-blur print:hidden">
          <div className="mx-auto flex h-16 max-w-7xl items-center justify-between px-6">
            <div className="flex items-center gap-3">
              <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-teal-500 text-white">
                <HeartPulse size={20} />
              </div>
              <div>
                <p className="text-sm font-bold leading-tight text-white">
                  Triaje Digital
                </p>
                <p className="text-xs leading-tight text-slate-400">
                  Centro de Salud · Huancayo
                </p>
              </div>
            </div>

            <div className="flex items-center gap-2">
              <NavLink to="/" className={linkClass}>
                <MonitorUp size={16} /> Pantalla Pública
              </NavLink>
              <NavLink to="/nursing" className={linkClass}>
                <Stethoscope size={16} /> Enfermería
              </NavLink>
              <NavLink to="/dashboard" className={linkClass}>
                <BarChart3 size={16} /> Dashboard
              </NavLink>
            </div>

            <div className="flex items-center gap-3">
              <button
                onClick={toggleSound}
                title={
                  soundOn
                    ? "Silenciar llamados"
                    : "Activar sonido y voz de llamados"
                }
                className={`flex h-9 w-9 items-center justify-center rounded-xl border transition ${
                  soundOn
                    ? "border-teal-400/40 bg-teal-500/15 text-teal-300"
                    : "border-white/10 bg-white/5 text-slate-400 hover:text-white"
                }`}
              >
                {soundOn ? <Volume2 size={17} /> : <VolumeX size={17} />}
              </button>
              <div className="flex items-center gap-2 text-xs font-semibold text-teal-300">
                <span className="relative flex h-2 w-2">
                  <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-teal-400 opacity-75" />
                  <span className="relative inline-flex h-2 w-2 rounded-full bg-teal-400" />
                </span>
                En línea
              </div>
            </div>
          </div>
        </nav>

        <Routes>
          <Route path="/" element={<PublicScreen />} />
          <Route path="/nursing" element={<NursingPanel />} />
          <Route path="/dashboard" element={<Dashboard />} />
        </Routes>
      </div>
    </Router>
  );
}

export default App;
