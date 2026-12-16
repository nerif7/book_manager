import { useEffect, useMemo, useRef, useState } from "react";
import type { Book, BookFormData, ReadStatus } from "../types";
import { useBookStore, errorMessage } from "../store/bookStore";
import { parseSeries, formatVolume } from "../lib/series";
import { Dialog } from "./Dialog";
import { Cover } from "./Cover";
import { CheckIcon, CloseIcon, TrashIcon, UploadIcon } from "./icons";

const statusOptions: { value: ReadStatus; label: string }[] = [
  { value: "unread", label: "Belum Dibaca" },
  { value: "reading", label: "Sedang Dibaca" },
  { value: "finished", label: "Selesai" },
];

interface Props {
  book?: Book;
  /** Isian awal untuk buku baru, mis. dari tombol "+ Volume berikutnya". */
  preset?: Partial<BookFormData>;
  onClose: () => void;
}

const empty: BookFormData = {
  isbn: "", title: "", author: "", publisher: "",
  year: "", pages: "", genre: "", cover_url: "",
  description: "", status: "unread", rating: "", notes: "",
  series: "", volume: "",
};

function bookToForm(book: Book): BookFormData {
  return {
    isbn: book.isbn ?? "",
    title: book.title,
    author: book.author ?? "",
    publisher: book.publisher ?? "",
    year: book.year?.toString() ?? "",
    pages: book.pages?.toString() ?? "",
    genre: book.genre ?? "",
    cover_url: book.cover_url ?? "",
    description: book.description ?? "",
    status: book.status,
    rating: book.rating?.toString() ?? "",
    notes: book.notes ?? "",
    series: book.series ?? "",
    volume: book.volume != null ? formatVolume(book.volume) : "",
  };
}

function toFloat(value: string): number | undefined {
  if (!value.trim()) return undefined;
  const n = parseFloat(value.replace(",", "."));
  return Number.isNaN(n) ? undefined : n;
}

/** "" atau input tidak valid -> undefined, selain itu bilangan bulat. */
function toInt(value: string): number | undefined {
  if (!value.trim()) return undefined;
  const n = parseInt(value, 10);
  return Number.isNaN(n) ? undefined : n;
}

export function BookModal({ book, preset, onClose }: Props) {
  const { addBook, updateBook, deleteBook, books } = useBookStore();
  // Hapus perlu dua klik: klik pertama minta konfirmasi, batal sendiri setelah 4 detik.
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [deleting, setDeleting] = useState(false);
  useEffect(() => {
    if (!confirmDelete) return;
    const t = setTimeout(() => setConfirmDelete(false), 4000);
    return () => clearTimeout(t);
  }, [confirmDelete]);

  async function handleDelete() {
    if (!book?.id || deleting) return;
    if (!confirmDelete) {
      setConfirmDelete(true);
      return;
    }
    setDeleting(true);
    const ok = await deleteBook(book.id);
    if (ok) {
      onClose();
    } else {
      setDeleting(false);
      setConfirmDelete(false);
      setError("Buku gagal dihapus. Lihat pesan di atas daftar buku.");
    }
  }
  // Modal di-mount ulang setiap dibuka, jadi isi awal cukup dihitung sekali di sini.
  const [form, setForm] = useState<BookFormData>(() =>
    book ? bookToForm(book) : { ...empty, ...preset }
  );
  // Field seri/volume yang sudah berisi (dari data lama atau preset) atau sudah diketik user
  // tidak ditimpa lagi oleh isian otomatis dari judul.
  const seriesTouched = useRef(!!form.series);
  const volumeTouched = useRef(!!form.volume);

  const seriesNames = useMemo(() => {
    const names = new Set<string>();
    books.forEach((b) => b.series && names.add(b.series));
    return [...names].sort((a, b) => a.localeCompare(b));
  }, [books]);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [hoverRating, setHoverRating] = useState(0);
  const isEdit = !!book;

  function handleFilePick(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => set("cover_url", reader.result as string);
    reader.readAsDataURL(file);
    // Reset so the same file can be re-selected
    e.target.value = "";
  }

  function handleTitleChange(title: string) {
    const parsed = parseSeries(title);
    setForm((f) => {
      const next = { ...f, title };
      if (!seriesTouched.current) {
        // Pakai penulisan seri yang sudah ada kalau cocok (beda huruf besar/kecil saja).
        const existing = parsed
          ? seriesNames.find((n) => n.toLowerCase() === parsed.series.toLowerCase())
          : undefined;
        next.series = existing ?? parsed?.series ?? "";
      }
      if (!volumeTouched.current) {
        next.volume = parsed ? formatVolume(parsed.volume) : "";
      }
      return next;
    });
  }

  function set(field: keyof BookFormData, value: string) {
    setForm((f) => ({ ...f, [field]: value }));
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (saving) return;
    const bookData: Omit<Book, "id"> = {
      isbn: form.isbn || undefined,
      title: form.title,
      author: form.author || undefined,
      publisher: form.publisher || undefined,
      year: toInt(form.year),
      pages: toInt(form.pages),
      genre: form.genre || undefined,
      cover_url: form.cover_url || undefined,
      description: form.description || undefined,
      status: form.status,
      rating: toInt(form.rating),
      notes: form.notes || undefined,
      series: form.series.trim() || undefined,
      volume: toFloat(form.volume),
    };
    setSaving(true);
    setError(null);
    try {
      if (isEdit) {
        await updateBook({ ...bookData, id: book!.id });
      } else {
        await addBook(bookData);
      }
      onClose();
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setSaving(false);
    }
  }

  const inp = "w-full h-10 bg-sunken border border-line rounded-lg px-3 text-sm text-ink placeholder-muted focus:outline-none focus:ring-2 focus:ring-accent focus:border-transparent";
  const lbl = "block text-xs font-medium text-muted mb-1";
  const rating = toInt(form.rating) ?? 0;
  const shownRating = hoverRating || rating;
  const busy = saving || deleting;

  const footer = (
    <>
      {isEdit && (
        <button type="button" onClick={handleDelete} disabled={busy}
          title={confirmDelete ? "Klik sekali lagi untuk menghapus" : "Hapus buku ini"}
          className={`h-10 flex items-center gap-2 px-3 rounded-lg text-sm transition-colors disabled:opacity-60 ${
            confirmDelete
              ? "bg-danger-solid text-white hover:bg-danger-solid-hover font-medium"
              : "text-danger hover:bg-danger-soft"
          }`}>
          <TrashIcon />
          {deleting ? "Menghapus…" : confirmDelete ? "Yakin hapus?" : "Hapus"}
        </button>
      )}
      <div className="flex-1" />
      <button type="button" onClick={onClose} disabled={busy}
        className="h-10 px-4 border border-line-strong text-ink-soft rounded-lg text-sm hover:bg-sunken transition-colors disabled:opacity-60">
        Batal
      </button>
      <button type="submit" form="book-form" disabled={busy}
        className="h-10 px-5 bg-accent text-on-accent rounded-lg text-sm font-medium hover:bg-accent-hover transition-colors disabled:opacity-60 disabled:cursor-wait">
        {saving ? "Menyimpan…" : isEdit ? "Simpan" : "Tambah"}
      </button>
    </>
  );

  return (
    <Dialog title={isEdit ? "Edit Buku" : "Tambah Buku"} onClose={onClose} busy={busy} width="max-w-2xl" footer={footer}>
      <form id="book-form" onSubmit={handleSubmit} className="space-y-5">

        {/* Sampul + data utama */}
        <div className="flex gap-5">
          <div className="shrink-0 w-28 space-y-2">
            <Cover
              url={form.cover_url || undefined}
              title={form.series || form.title || "?"}
              label={form.cover_url ? undefined : (form.volume || undefined)}
              className="w-28 h-42 rounded-md border border-line"
              initialClass="text-4xl"
            />
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className="w-full h-8 flex items-center justify-center gap-1.5 rounded-lg border border-line text-xs text-ink-soft hover:bg-sunken transition-colors"
              title="Pilih gambar dari file"
            >
              <UploadIcon size={14} />
              Pilih file
            </button>
            {form.cover_url && (
              <button
                type="button"
                onClick={() => set("cover_url", "")}
                className="w-full h-7 flex items-center justify-center gap-1 text-xs text-muted hover:text-danger transition-colors"
              >
                <CloseIcon size={12} />
                Hapus sampul
              </button>
            )}
            <input ref={fileInputRef} type="file" accept="image/*" className="hidden" onChange={handleFilePick} />
          </div>

          <div className="flex-1 min-w-0 space-y-4">
            <div>
              <label htmlFor="bm-title" className={lbl}>
                Judul <span className="text-danger">*</span>
              </label>
              <input id="bm-title" required autoFocus={!isEdit} className={inp + " font-display text-base"} value={form.title}
                placeholder={form.series ? `${form.series} ${form.volume}` : undefined}
                onChange={(e) => handleTitleChange(e.target.value)} />
            </div>

            <div className="grid grid-cols-4 gap-3">
              <div className="col-span-3">
                <label htmlFor="bm-series" className={lbl}>Seri</label>
                <input id="bm-series" className={inp} value={form.series} list="series-names"
                  placeholder="Kosongkan kalau bukan seri"
                  onChange={(e) => { seriesTouched.current = true; set("series", e.target.value); }} />
                <datalist id="series-names">
                  {seriesNames.map((n) => <option key={n} value={n} />)}
                </datalist>
              </div>
              <div>
                <label htmlFor="bm-volume" className={lbl}>Volume</label>
                <input id="bm-volume" type="number" min={0} step="any" className={inp} value={form.volume}
                  onChange={(e) => { volumeTouched.current = true; set("volume", e.target.value); }} />
              </div>
            </div>
            {!isEdit && (!seriesTouched.current || !volumeTouched.current) && form.series && (
              <p className="-mt-2 text-xs text-muted">Seri & volume diisi otomatis dari judul. Ubah kalau kurang tepat.</p>
            )}

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label htmlFor="bm-author" className={lbl}>Penulis</label>
                <input id="bm-author" className={inp} value={form.author}
                  onChange={(e) => set("author", e.target.value)} />
              </div>
              <div>
                <label htmlFor="bm-publisher" className={lbl}>Penerbit</label>
                <input id="bm-publisher" className={inp} value={form.publisher}
                  onChange={(e) => set("publisher", e.target.value)} />
              </div>
            </div>
          </div>
        </div>

        {/* URL sampul */}
        <div>
          <label htmlFor="bm-cover" className={lbl}>URL sampul</label>
          <input id="bm-cover" className={inp} value={form.cover_url.startsWith("data:") ? "" : form.cover_url}
            onChange={(e) => set("cover_url", e.target.value)}
            placeholder={form.cover_url.startsWith("data:") ? "Memakai gambar dari file" : "Tempel URL gambar…"} />
          {form.cover_url.startsWith("data:") && (
            <p className="mt-1 flex items-center gap-1 text-xs text-success"><CheckIcon size={12} /> Gambar lokal tersimpan</p>
          )}
        </div>

        {/* Status + rating */}
        <div className="grid grid-cols-[1fr_auto] gap-x-6 gap-y-1 items-end">
          <span className={lbl + " mb-0"}>Status</span>
          <span className={lbl + " mb-0"}>Rating</span>
          <div role="radiogroup" aria-label="Status" className="flex gap-1.5">
            {statusOptions.map((o) => {
              const active = form.status === o.value;
              return (
                <button key={o.value} type="button" role="radio" aria-checked={active}
                  onClick={() => set("status", o.value)}
                  className={`flex-1 h-10 px-3 rounded-lg border text-sm font-medium transition-colors ${
                    active
                      ? "bg-ink text-surface border-ink"
                      : "text-ink-soft border-line hover:border-line-strong hover:text-ink"
                  }`}>
                  {o.label}
                </button>
              );
            })}
          </div>
          <div className="h-10 flex items-center" onMouseLeave={() => setHoverRating(0)}>
            {[1, 2, 3, 4, 5].map((n) => (
              <button key={n} type="button"
                onClick={() => set("rating", rating === n ? "" : String(n))}
                onMouseEnter={() => setHoverRating(n)}
                aria-label={`${n} bintang`}
                aria-pressed={rating === n}
                title={rating === n ? "Klik lagi untuk menghapus rating" : `${n} bintang`}
                className={`w-8 h-10 text-2xl leading-none transition-colors ${n <= shownRating ? "text-star" : "text-line-strong hover:text-muted"}`}>
                ★
              </button>
            ))}
          </div>
        </div>

        {/* Detail */}
        <div className="grid grid-cols-4 gap-3">
          <div>
            <label htmlFor="bm-year" className={lbl}>Tahun</label>
            <input id="bm-year" type="number" min={0} max={9999} className={inp} value={form.year}
              onChange={(e) => set("year", e.target.value)} />
          </div>
          <div>
            <label htmlFor="bm-pages" className={lbl}>Halaman</label>
            <input id="bm-pages" type="number" min={0} className={inp} value={form.pages}
              onChange={(e) => set("pages", e.target.value)} />
          </div>
          <div className="col-span-2">
            <label htmlFor="bm-genre" className={lbl}>Genre</label>
            <input id="bm-genre" className={inp} value={form.genre}
              onChange={(e) => set("genre", e.target.value)} />
          </div>
        </div>

        <div>
          <label htmlFor="bm-isbn" className={lbl}>ISBN</label>
          <input id="bm-isbn" className={inp} value={form.isbn} placeholder="mis. 9786026383457"
            onChange={(e) => set("isbn", e.target.value)} />
        </div>

        <div>
          <label htmlFor="bm-notes" className={lbl}>Catatan</label>
          <textarea id="bm-notes" rows={3} className={inp + " h-auto py-2 resize-none"} value={form.notes}
            onChange={(e) => set("notes", e.target.value)} />
        </div>

        {error && (
          <p className="text-sm text-danger bg-danger-soft border border-danger-line rounded-lg px-3 py-2">
            Gagal menyimpan: {error}
          </p>
        )}
      </form>
    </Dialog>
  );
}
