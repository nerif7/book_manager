import type { Book, BookFormData } from "../types";
import { formatVolume } from "../lib/series";
import { BookGridCard } from "./BookGridCard";
import { Cover } from "./Cover";

interface Props {
  /** Buku yang lolos search/filter — menentukan seri mana yang tampil. */
  books: Book[];
  /** Semua buku — dipakai untuk progres & daftar volume lengkap tiap seri. */
  allBooks: Book[];
  onEdit: (book: Book) => void;
  onAddNext: (preset: Partial<BookFormData>) => void;
  /** Buka tampilan grid khusus satu seri. */
  onOpenSeries: (name: string) => void;
}

export interface SeriesGroup {
  name: string;
  volumes: Book[];
}

export const chipClass: Record<Book["status"], string> = {
  finished: "bg-success-solid text-white hover:bg-success-solid-hover",
  reading: "bg-info-solid text-white hover:bg-info-solid-hover",
  unread: "bg-sunken text-ink-soft border border-line hover:bg-sunken-hover",
};

export const statusLabel: Record<Book["status"], string> = {
  finished: "Selesai",
  reading: "Sedang dibaca",
  unread: "Belum dibaca",
};

function groupBySeries(allBooks: Book[], visible: Book[]): SeriesGroup[] {
  const visibleSeries = new Set(
    visible.filter((b) => b.series).map((b) => b.series!.toLowerCase())
  );
  const groups = new Map<string, SeriesGroup>();
  for (const b of allBooks) {
    if (!b.series) continue;
    const key = b.series.toLowerCase();
    if (!visibleSeries.has(key)) continue;
    if (!groups.has(key)) groups.set(key, { name: b.series, volumes: [] });
    groups.get(key)!.volumes.push(b);
  }
  for (const g of groups.values()) {
    g.volumes.sort((a, b) => (a.volume ?? 0) - (b.volume ?? 0) || a.title.localeCompare(b.title));
  }
  return [...groups.values()].sort((a, b) =>
    a.name.localeCompare(b.name, undefined, { sensitivity: "base" })
  );
}

export function nextVolumePreset(g: SeriesGroup): Partial<BookFormData> {
  const last = g.volumes[g.volumes.length - 1];
  const nextVol = Math.floor(last.volume ?? 0) + 1;
  return {
    series: g.name,
    volume: String(nextVol),
    author: last.author ?? "",
    publisher: last.publisher ?? "",
    genre: last.genre ?? "",
  };
}

export function SeriesView({ books, allBooks, onEdit, onAddNext, onOpenSeries }: Props) {
  const groups = groupBySeries(allBooks, books);
  const standalone = books.filter((b) => !b.series);

  return (
    <div className="space-y-6">
      {groups.length > 0 && (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
          {groups.map((g) => {
            const finished = g.volumes.filter((b) => b.status === "finished").length;
            const pct = Math.round((finished / g.volumes.length) * 100);
            const last = g.volumes[g.volumes.length - 1];
            const cover = [...g.volumes].reverse().find((b) => b.cover_url)?.cover_url;
            return (
              <div
                key={g.name}
                role="button"
                tabIndex={0}
                title={`Buka seri ${g.name}`}
                onClick={() => onOpenSeries(g.name)}
                onKeyDown={(e) => (e.key === "Enter" || e.key === " ") && (e.preventDefault(), onOpenSeries(g.name))}
                className="bg-surface rounded-lg border border-line p-3 flex gap-4 cursor-pointer hover:border-line-strong transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-accent"
              >
                <Cover url={cover} title={g.name} className="shrink-0 w-14 h-20 rounded-md" initialClass="text-xl" />

                <div className="flex-1 min-w-0">
                  <div className="flex items-start justify-between gap-2">
                    <h3 className="font-display font-semibold text-ink text-base leading-snug line-clamp-2">{g.name}</h3>
                    <span className="text-xs text-muted whitespace-nowrap">
                      {finished}/{g.volumes.length} selesai
                    </span>
                  </div>
                  <p className="text-xs text-muted mt-0.5 truncate">
                    {last.author ? `${last.author} · ` : ""}{g.volumes.length} vol
                  </p>

                  <div className="h-1 bg-sunken rounded-full overflow-hidden mt-2">
                    <div className="h-full bg-accent" style={{ width: `${pct}%` }} />
                  </div>

                  {/* Klik nomor volume = edit buku itu, bukan buka seri */}
                  <div className="flex flex-wrap gap-1 mt-2" onClick={(e) => e.stopPropagation()} onKeyDown={(e) => e.stopPropagation()}>
                    {g.volumes.map((b) => (
                      <button
                        key={b.id}
                        onClick={() => onEdit(b)}
                        title={`${b.title} — ${statusLabel[b.status]}`}
                        className={`min-w-6 h-6 px-1 rounded text-xs transition-colors ${chipClass[b.status]}`}
                      >
                        {b.volume != null ? formatVolume(b.volume) : "?"}
                      </button>
                    ))}
                    <button
                      onClick={() => onAddNext(nextVolumePreset(g))}
                      title="Tambah volume berikutnya"
                      className="h-6 px-2 rounded text-xs border border-dashed border-line-strong text-muted hover:text-accent hover:border-accent transition-colors"
                    >
                      + Vol. {Math.floor(last.volume ?? 0) + 1}
                    </button>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {standalone.length > 0 && (
        <div>
          <h2 className="text-xs font-medium text-muted uppercase tracking-wide mb-2">
            Tanpa seri · {standalone.length} buku
          </h2>
          <div className="grid grid-cols-3 sm:grid-cols-4 md:grid-cols-5 gap-3">
            {standalone.map((b) => (
              <BookGridCard key={b.id} book={b} onEdit={onEdit} />
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
