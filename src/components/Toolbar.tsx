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

export function Toolbar({ onAdd, viewMode, onViewChange }: Props) {
  const {
    search, filterStatus, setSearch, setFilterStatus,
    sortBy, sortDirection, setSortBy, toggleSortDirection,
  } = useBookStore();

  const viewButtons: { value: ViewMode; label: string; title: string }[] = [
    { value: "list",   label: "☰",    title: "Tampilan list" },
    { value: "grid",   label: "⊞",    title: "Tampilan grid" },
    { value: "series", label: "Seri", title: "Tampilan per seri" },
  ];

  return (
    <div className="space-y-3 mb-6">
      {/* Baris 1: cari + tambah */}
      <div className="flex gap-3">
        <input
          type="search"
          placeholder="Cari judul, seri, penulis, genre..."
          className="flex-1 min-w-0 bg-slate-800 border border-slate-700 rounded-lg px-3 py-2 text-sm text-slate-100 placeholder-slate-500 focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:border-transparent"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
        />
        <button
          onClick={onAdd}
          className="shrink-0 px-4 py-2 bg-indigo-600 text-white rounded-lg text-sm font-medium hover:bg-indigo-500 transition-colors"
        >
          + Tambah Buku
        </button>
      </div>

      {/* Baris 2: filter status, sort, tampilan */}
      <div className="flex flex-wrap items-center gap-2">
        <div className="flex gap-1 bg-slate-800 border border-slate-700 rounded-lg p-1">
          {statusOptions.map((opt) => (
            <button
              key={opt.value}
              onClick={() => setFilterStatus(opt.value)}
              className={`px-3 py-1 rounded-md text-xs font-medium transition-colors ${
                filterStatus === opt.value
                  ? "bg-indigo-600 text-white shadow-sm"
                  : "text-slate-400 hover:text-slate-200"
              }`}
            >
              {opt.label}
            </button>
          ))}
        </div>

        <div className="flex items-center gap-1 bg-slate-800 border border-slate-700 rounded-lg p-1">
          <select
            value={sortBy}
            onChange={(e) => setSortBy(e.target.value as SortKey)}
            className="appearance-none bg-slate-800 text-slate-200 text-xs px-2 py-1 rounded-md focus:outline-none cursor-pointer"
            style={{ colorScheme: "dark" }}
            title="Urutkan"
          >
            {sortOptions.map((opt) => (
              <option key={opt.value} value={opt.value} className="bg-slate-800 text-slate-200">
                {opt.label}
              </option>
            ))}
          </select>
          <button
            onClick={toggleSortDirection}
            title={sortDirection === "asc" ? "Naik" : "Turun"}
            className="px-2 py-0.5 rounded-md text-sm bg-slate-700 text-slate-300 hover:bg-slate-600 hover:text-slate-100 transition-colors"
          >
            {sortDirection === "asc" ? "↑" : "↓"}
          </button>
        </div>

        <div className="ml-auto flex gap-1 bg-slate-800 border border-slate-700 rounded-lg p-1">
          {viewButtons.map((v) => (
            <button
              key={v.value}
              onClick={() => onViewChange(v.value)}
              title={v.title}
              className={`px-2.5 py-1 rounded-md transition-colors ${
                v.value === "series" ? "text-xs font-medium" : "text-sm"
              } ${
                viewMode === v.value
                  ? "bg-slate-600 text-slate-100"
                  : "text-slate-500 hover:text-slate-300"
              }`}
            >
              {v.label}
            </button>
          ))}
        </div>
      </div>
    </div>
  );
}
