import type { ReadStatus } from "../types";

const config: Record<ReadStatus, { label: string; className: string }> = {
  unread:   { label: "Belum Dibaca", className: "bg-sunken text-ink-soft" },
  reading:  { label: "Sedang Dibaca", className: "bg-info-soft text-info" },
  finished: { label: "Selesai", className: "bg-success-soft text-success" },
};

export function StatusBadge({ status }: { status: ReadStatus }) {
  const { label, className } = config[status] ?? config.unread;
  return (
    <span className={`text-xs font-medium px-2 py-0.5 rounded-full whitespace-nowrap ${className}`}>
      {label}
    </span>
  );
}
