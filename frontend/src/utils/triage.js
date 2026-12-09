export const TRIAGE_META = {
  1: {
    roman: "I",
    name: "Emergencia",
    color: "#f43f5e",
    chip: "bg-rose-50 text-rose-700 border-rose-200",
    darkChip: "bg-rose-500/15 text-rose-300 border-rose-400/30",
    btn: "bg-rose-600 hover:bg-rose-500 border-rose-600",
  },
  2: {
    roman: "II",
    name: "Urgencia",
    color: "#f97316",
    chip: "bg-orange-50 text-orange-700 border-orange-200",
    darkChip: "bg-orange-500/15 text-orange-300 border-orange-400/30",
    btn: "bg-orange-600 hover:bg-orange-500 border-orange-600",
  },
  3: {
    roman: "III",
    name: "Prioritaria",
    color: "#eab308",
    chip: "bg-yellow-50 text-yellow-700 border-yellow-200",
    darkChip: "bg-yellow-500/15 text-yellow-300 border-yellow-400/30",
    btn: "bg-yellow-500 hover:bg-yellow-400 border-yellow-500",
  },
  4: {
    roman: "IV",
    name: "No urgente",
    color: "#22c55e",
    chip: "bg-green-50 text-green-700 border-green-200",
    darkChip: "bg-green-500/15 text-green-300 border-green-400/30",
    btn: "bg-green-600 hover:bg-green-500 border-green-600",
  },
  5: {
    roman: "V",
    name: "Administrativa",
    color: "#3b82f6",
    chip: "bg-blue-50 text-blue-700 border-blue-200",
    darkChip: "bg-blue-500/15 text-blue-300 border-blue-400/30",
    btn: "bg-blue-600 hover:bg-blue-500 border-blue-600",
  },
};

export const STATUS_META = {
  WAITING_TRIAGE: {
    label: "Esperando triaje",
    chip: "bg-amber-50 text-amber-700 border-amber-200",
  },
  IN_QUEUE: { label: "En cola", chip: "bg-sky-50 text-sky-700 border-sky-200" },
  IN_CONSULTORIO: {
    label: "En consultorio",
    chip: "bg-violet-50 text-violet-700 border-violet-200",
  },
  ATTENDED: {
    label: "Atendido",
    chip: "bg-emerald-50 text-emerald-700 border-emerald-200",
  },
  CANCELED: {
    label: "Cancelado",
    chip: "bg-slate-100 text-slate-600 border-slate-200",
  },
};
