import { TRIAGE_META } from "../utils/triage";

export default function TriageBadge({ level, dark = false }) {
  const meta = TRIAGE_META[level];
  if (!meta) {
    return (
      <span className="inline-flex items-center gap-1.5 rounded-full border border-slate-200 bg-slate-50 px-2.5 py-1 text-xs font-semibold text-slate-500">
        Sin triaje
      </span>
    );
  }
  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-xs font-bold ${
        dark ? meta.darkChip : meta.chip
      }`}
    >
      <span
        className="h-1.5 w-1.5 rounded-full"
        style={{ backgroundColor: meta.color }}
      />
      Triage {meta.roman} · {meta.name}
    </span>
  );
}
