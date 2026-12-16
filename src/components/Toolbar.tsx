import type { ReactNode } from "react";
import type { ReadStatus, SortKey } from "../types";
import { useBookStore } from "../store/bookStore";

const statusOptions: { value: ReadStatus | "all"; label: string }[] = [
  { value: "all",      label: "Semua" },
  { value: "unread",   label: "Belum Dibaca" },
  { value: "reading",  label: "Sedang Dibaca" },
  { value: "finished", label: "Selesai" },
];

const sortOptions: { value: SortKey; label: string }[] = [
  { value: "created_at", label: "Tanggal Ditambah" },
  { value: "title",      label: "Judul" },
  { value: "author",     label: "Penulis" },
  { value: "rating",     label: "Rating" },
  { value: "series",     label: "Seri & Volume" },
];

export type ViewMode = "list" | "grid" | "series";

interface Props {
  onAdd: () => void;
  viewMode: ViewMode;
  onViewChange: (v: ViewMode) => void;
}

const svg = {
  width: 16, height: 16, viewBox: "0 0 24 24", fill: "none", stroke: "currentColor",
  strokeWidth: 2, strokeLinecap: "round" as const, strokeLinejoin: "round" as const, "aria-hidden": true,
};

const viewButtons: { value: ViewMode; title: string; icon: ReactNode }[] = [
  {
    value: "list", title: "Tampilan list",
    icon: <svg {...svg}><path d="M8 6h13M8 12h13M8 18h13M3 6h.01M3 12h.01M3 18h.01" /></svg>,
  },
  {
    value: "grid", title: "Tampilan grid",
    icon: (
      <svg {...svg}>
        <rect x="3" y="3" width="7" height="7" rx="1" /><rect x="14" y="3" width="7" height="7" rx="1" />
        <rect x="3" y="14" width="7" height="7" rx="1" /><rect x="14" y="14" width="7" height="7" rx="1" />
      </svg>
    ),
  },
  {
    value: "series", title: "Tampilan per seri",
    icon: <svg {...svg}><path d="M12 3l9 5-9 5-9-5 9-5zM3 13l9 5 9-5" /></svg>,
  },
];

export function Toolbar({ onAdd, viewMode, onViewChange }: Props) {
  const {
    search, filterStatus, setSearch, setFilterStatus,
    sortBy, sortDirection, setSortBy, toggleSortDirection,
  } = useBookStore();

  return (
    <section aria-label="Cari dan filter" className="bg-surface border border-line rounded-lg p-3 mb-6 space-y-3">
      {/* Baris 1: cari + tambah */}
      <div className="flex gap-3">
        <label className="flex-1 min-w-0 flex items-center gap-2 h-10 px-3 bg-sunken border border-line rounded-lg text-muted focus-within:ring-2 focus-within:ring-accent focus-within:border-transparent">
          <svg {...svg}><circle cx="11" cy="11" r="7" /><path d="M20 20l-3.5-3.5" /></svg>
          <span className="sr-only">Cari</span>
          <input
            type="search"
            placeholder="Cari judul, seri, penulis, genre…"
            className="flex-1 min-w-0 bg-transparent text-sm text-ink placeholder-muted focus:outline-none"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
        </label>
        <button
          onClick={onAdd}
          className="shrink-0 h-10 flex items-center gap-2 px-4 bg-accent text-on-accent rounded-lg text-sm font-medium hover:bg-accent-hover transition-colors"
        >
          <svg {...svg} strokeWidth={2.4}><path d="M12 5v14M5 12h14" /></svg>
          Tambah Buku
        </button>
      </div>

      {/* Baris 2: filter status | urutkan + tampilan */}
      <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
        <div role="group" aria-label="Filter status" className="flex flex-wrap gap-1.5">
          {statusOptions.map((opt) => {
            const active = filterStatus === opt.value;
            return (
              <button
                key={opt.value}
                onClick={() => setFilterStatus(opt.value)}
                aria-pressed={active}
                className={`h-8 px-3 rounded-lg border text-[13px] font-medium transition-colors ${
                  active
                    ? "bg-ink text-surface border-ink"
                    : "bg-transparent text-ink-soft border-line hover:border-line-strong hover:text-ink"
                }`}
              >
                {opt.label}
              </button>
            );
          })}
        </div>

        <div className="ml-auto flex items-center gap-2">
          <label className="flex items-center gap-2 text-[13px] text-muted">
            Urutkan
            <select
              value={sortBy}
              onChange={(e) => setSortBy(e.target.value as SortKey)}
              className="h-8 bg-sunken text-ink text-[13px] px-2 border border-line rounded-lg focus:outline-none focus:ring-2 focus:ring-accent cursor-pointer"
            >
              {sortOptions.map((opt) => (
                <option key={opt.value} value={opt.value}>
                  {opt.label}
                </option>
              ))}
            </select>
          </label>
          <button
            onClick={toggleSortDirection}
            aria-label={sortDirection === "asc" ? "Urutan naik (klik untuk turun)" : "Urutan turun (klik untuk naik)"}
            title={sortDirection === "asc" ? "Naik" : "Turun"}
            className="w-8 h-8 flex items-center justify-center rounded-lg border border-line bg-sunken text-ink-soft hover:bg-sunken-hover hover:text-ink transition-colors"
          >
            {sortDirection === "asc" ? (
              <svg {...svg}><path d="M12 19V5M6 11l6-6 6 6" /></svg>
            ) : (
              <svg {...svg}><path d="M12 5v14M6 13l6 6 6-6" /></svg>
            )}
          </button>

          <div role="group" aria-label="Tampilan" className="flex gap-0.5 p-0.5 bg-sunken border border-line rounded-lg">
            {viewButtons.map((v) => {
              const active = viewMode === v.value;
              return (
                <button
                  key={v.value}
                  onClick={() => onViewChange(v.value)}
                  title={v.title}
                  aria-label={v.title}
                  aria-pressed={active}
                  className={`w-8 h-7 flex items-center justify-center rounded-md transition-colors ${
                    active ? "bg-surface text-accent shadow-sm" : "text-muted hover:text-ink"
                  }`}
                >
                  {v.icon}
                </button>
              );
            })}
          </div>
        </div>
      </div>
    </section>
  );
}
