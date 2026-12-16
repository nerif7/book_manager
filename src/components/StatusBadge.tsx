import type { ReadStatus } from "../types";

// "Belum Dibaca" sengaja paling kalem (hanya garis tepi), karena paling sering muncul.
const config: Record<ReadStatus, { label: string; className: string }> = {
  unread:   { label: "Belum Dibaca",  className: "border border-line text-muted" },
  reading:  { label: "Sedang Dibaca", className: "bg-info-soft text-info" },
  finished: { label: "Selesai",       className: "bg-success-soft text-success" },
};

export function StatusBadge({ status }: { status: ReadStatus }) {
  const { label, className } = config[status] ?? config.unread;
  return (
    <span className={`inline-block text-xs font-medium px-2 py-0.5 rounded-full whitespace-nowrap ${className}`}>
      {label}
    </span>
  );
}
