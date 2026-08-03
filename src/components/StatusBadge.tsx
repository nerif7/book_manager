import type { ReadStatus } from "../types";

const config: Record<ReadStatus, { label: string; className: string }> = {
  unread:   { label: "Belum Dibaca", className: "bg-slate-700 text-slate-300" },
  reading:  { label: "Sedang Dibaca", className: "bg-blue-900/50 text-blue-300" },
  finished: { label: "Selesai", className: "bg-emerald-900/50 text-emerald-300" },
};

export function StatusBadge({ status }: { status: ReadStatus }) {
  const { label, className } = config[status] ?? config.unread;
  return (
    <span className={`text-xs font-medium px-2 py-0.5 rounded-full whitespace-nowrap ${className}`}>
      {label}
    </span>
  );
}
