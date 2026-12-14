import type { Book, BookFormData } from "../types";
import { useBookStore } from "../store/bookStore";
import { BookGridCard } from "./BookGridCard";
import { nextVolumePreset, type SeriesGroup } from "./SeriesView";

const statusFilterLabel: Record<string, string> = {
  unread: "Belum Dibaca",
  reading: "Sedang Dibaca",
  finished: "Selesai",
};

interface Props {
  name: string;
  allBooks: Book[];
  onBack: () => void;
  onEdit: (book: Book) => void;
  onAddNext: (preset: Partial<BookFormData>) => void;
}

/** Grid khusus satu seri, dibuka dari tampilan Seri. */
export function SeriesDetail({ name, allBooks, onBack, onEdit, onAddNext }: Props) {
  const filterStatus = useBookStore((s) => s.filterStatus);

  const volumes = allBooks
    .filter((b) => b.series?.toLowerCase() === name.toLowerCase())
    .sort((a, b) => (a.volume ?? 0) - (b.volume ?? 0) || a.title.localeCompare(b.title));

  const backButton = (
    <button
      onClick={onBack}
      className="text-xs text-slate-400 hover:text-slate-100 transition-colors"
    >
      ← Semua seri
    </button>
  );

  if (volumes.length === 0) {
    return (
      <div className="space-y-4">
        {backButton}
        <p className="text-center py-16 text-slate-500 text-sm">Seri ini sudah tidak punya buku.</p>
      </div>
    );
  }

  const group: SeriesGroup = { name: volumes[0].series!, volumes };
  const shown = filterStatus === "all" ? volumes : volumes.filter((b) => b.status === filterStatus);
  const finished = volumes.filter((b) => b.status === "finished").length;
  const reading = volumes.filter((b) => b.status === "reading").length;
  const pct = Math.round((finished / volumes.length) * 100);
  const last = volumes[volumes.length - 1];
  const nextVol = Math.floor(last.volume ?? 0) + 1;
  const authors = [...new Set(volumes.map((b) => b.author).filter(Boolean))].join(", ");
  const publishers = [...new Set(volumes.map((b) => b.publisher).filter(Boolean))].join(", ");

  return (
    <div className="space-y-4">
      {backButton}

      <div className="bg-slate-800 rounded-xl border border-slate-700/60 p-4">
        <div className="flex items-start justify-between gap-4">
          <div className="min-w-0">
            <h2 className="text-lg font-semibold text-slate-100 leading-tight">{group.name}</h2>
            <p className="text-xs text-slate-400 mt-1">
              {[authors, publishers, `${volumes.length} volume`].filter(Boolean).join(" · ")}
            </p>
          </div>
          <button
            onClick={() => onAddNext(nextVolumePreset(group))}
            className="shrink-0 px-3 py-1.5 rounded-lg text-xs font-medium border border-dashed border-slate-500 text-slate-300 hover:text-indigo-300 hover:border-indigo-400 transition-colors"
          >
            + Vol. {nextVol}
          </button>
        </div>

        <div className="flex items-center gap-3 mt-3">
          <div className="flex-1 h-1.5 bg-slate-700 rounded">
            <div className="h-1.5 bg-emerald-500 rounded" style={{ width: `${pct}%` }} />
          </div>
          <span className="text-xs text-slate-400 whitespace-nowrap">
            {finished}/{volumes.length} selesai{reading > 0 ? ` · ${reading} sedang dibaca` : ""}
          </span>
        </div>
      </div>

      {filterStatus !== "all" && (
        <p className="text-xs text-slate-500">
          Menampilkan {shown.length} dari {volumes.length} volume (filter: {statusFilterLabel[filterStatus]})
        </p>
      )}

      {shown.length > 0 ? (
        <div className="grid grid-cols-3 sm:grid-cols-4 md:grid-cols-5 gap-3">
          {shown.map((b) => (
            <BookGridCard key={b.id} book={b} onEdit={onEdit} />
          ))}
        </div>
      ) : (
        <p className="text-center py-12 text-slate-500 text-sm">Tidak ada volume dengan status ini.</p>
      )}
    </div>
  );
}
