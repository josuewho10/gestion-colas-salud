import { STATUS_META } from "../utils/triage";

export default function StatusChip({ status }) {
  const meta = STATUS_META[status] || {
    label: status,
    chip: "bg-slate-100 text-slate-600 border-slate-200",
  };
  return (
    <span
      className={`inline-flex rounded-full border px-2.5 py-1 text-xs font-semibold ${meta.chip}`}
    >
      {meta.label}
    </span>
  );
}
