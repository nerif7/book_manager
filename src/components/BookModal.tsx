import { useEffect, useMemo, useRef, useState } from "react";
import type { Book, BookFormData, ReadStatus } from "../types";
import { useBookStore, errorMessage } from "../store/bookStore";
import { parseSeries, formatVolume } from "../lib/series";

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

  const inp = "w-full bg-slate-900 border border-slate-700 rounded-lg px-3 py-2 text-sm text-slate-100 placeholder-slate-500 focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:border-transparent";

  return (
    <div
      className="fixed inset-0 bg-black/60 flex items-center justify-center z-50 p-4"
      onClick={(e) => e.target === e.currentTarget && onClose()}
    >
      <div className="bg-slate-800 rounded-2xl shadow-2xl border border-slate-700 w-full max-w-lg max-h-[90vh] overflow-y-auto">
        <div className="flex items-center justify-between px-6 py-4 border-b border-slate-700">
          <h2 className="font-semibold text-slate-100">
            {isEdit ? "Edit Buku" : "Tambah Buku"}
          </h2>
          <button onClick={onClose} className="text-slate-500 hover:text-slate-300 text-xl leading-none">×</button>
        </div>

        <form onSubmit={handleSubmit} className="px-6 py-4 space-y-4">

          {/* Cover */}
          <div>
            <label className="block text-xs font-medium text-slate-400 mb-1">Cover</label>
            <div className="flex gap-3 items-start">
              {/* Preview */}
              <div className="shrink-0 w-16 h-24 rounded-lg border border-slate-700 bg-slate-900 overflow-hidden flex items-center justify-center">
                {form.cover_url
                  ? <img src={form.cover_url} alt="cover" className="w-full h-full object-cover" />
                  : <span className="text-2xl">📚</span>
                }
              </div>
              {/* Input area */}
              <div className="flex-1 space-y-2">
                <div className="flex gap-2">
                  <input
                    className={inp + " text-xs flex-1"}
                    value={form.cover_url.startsWith("data:") ? "" : form.cover_url}
                    onChange={(e) => set("cover_url", e.target.value)}
                    placeholder="Paste URL gambar..."
                  />
                  <button
                    type="button"
                    onClick={() => fileInputRef.current?.click()}
                    className="px-3 py-2 bg-slate-700 text-slate-300 text-xs rounded-lg hover:bg-slate-600 transition-colors whitespace-nowrap"
                    title="Pilih gambar dari file"
                  >
                    📁 File
                  </button>
                </div>
                {form.cover_url && (
                  <button
                    type="button"
                    onClick={() => set("cover_url", "")}
                    className="text-xs text-slate-500 hover:text-red-400 transition-colors"
                  >
                    × Hapus cover
                  </button>
                )}
                {form.cover_url.startsWith("data:") && (
                  <p className="text-xs text-emerald-500">✓ Gambar lokal tersimpan</p>
                )}
              </div>
            </div>
            {/* Hidden file input */}
            <input
              ref={fileInputRef}
              type="file"
              accept="image/*"
              className="hidden"
              onChange={handleFilePick}
            />
          </div>

          {/* Title */}
          <div>
            <label className="block text-xs font-medium text-slate-400 mb-1">
              Judul <span className="text-red-400">*</span>
            </label>
            <input required className={inp} value={form.title}
              placeholder={form.series ? `${form.series} ${form.volume}` : undefined}
              onChange={(e) => handleTitleChange(e.target.value)} />
          </div>

          {/* Series + Volume */}
          <div className="grid grid-cols-3 gap-3">
            <div className="col-span-2">
              <label className="block text-xs font-medium text-slate-400 mb-1">Seri</label>
              <input className={inp} value={form.series} list="series-names"
                placeholder="Kosongkan kalau bukan seri"
                onChange={(e) => { seriesTouched.current = true; set("series", e.target.value); }} />
              <datalist id="series-names">
                {seriesNames.map((n) => <option key={n} value={n} />)}
              </datalist>
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-400 mb-1">Volume</label>
              <input type="number" min={0} step="any" className={inp} value={form.volume}
                onChange={(e) => { volumeTouched.current = true; set("volume", e.target.value); }} />
            </div>
          </div>
          {!isEdit && (!seriesTouched.current || !volumeTouched.current) && form.series && (
            <p className="-mt-2 text-xs text-slate-500">Seri & volume diisi otomatis dari judul. Ubah kalau kurang tepat.</p>
          )}

          {/* Author + Publisher */}
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-medium text-slate-400 mb-1">Penulis</label>
              <input className={inp} value={form.author}
                onChange={(e) => set("author", e.target.value)} />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-400 mb-1">Penerbit</label>
              <input className={inp} value={form.publisher}
                onChange={(e) => set("publisher", e.target.value)} />
            </div>
          </div>

          {/* Year + Pages + Genre */}
          <div className="grid grid-cols-3 gap-3">
            <div>
              <label className="block text-xs font-medium text-slate-400 mb-1">Tahun</label>
              <input type="number" min={0} max={9999} className={inp} value={form.year}
                onChange={(e) => set("year", e.target.value)} />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-400 mb-1">Halaman</label>
              <input type="number" min={0} className={inp} value={form.pages}
                onChange={(e) => set("pages", e.target.value)} />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-400 mb-1">Genre</label>
              <input className={inp} value={form.genre}
                onChange={(e) => set("genre", e.target.value)} />
            </div>
          </div>

          {/* ISBN */}
          <div>
            <label className="block text-xs font-medium text-slate-400 mb-1">ISBN</label>
            <input className={inp} value={form.isbn} placeholder="e.g. 9786026383457"
              onChange={(e) => set("isbn", e.target.value)} />
          </div>

          {/* Status + Rating */}
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-medium text-slate-400 mb-1">Status</label>
              <select className={inp} value={form.status}
                onChange={(e) => set("status", e.target.value as ReadStatus)}>
                <option value="unread">Belum Dibaca</option>
                <option value="reading">Sedang Dibaca</option>
                <option value="finished">Selesai</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-400 mb-1">Rating</label>
              <select className={inp} value={form.rating}
                onChange={(e) => set("rating", e.target.value)}>
                <option value="">Tidak ada</option>
                {[1, 2, 3, 4, 5].map((n) => (
                  <option key={n} value={n}>{"★".repeat(n)} ({n})</option>
                ))}
              </select>
            </div>
          </div>

          {/* Notes */}
          <div>
            <label className="block text-xs font-medium text-slate-400 mb-1">Catatan</label>
            <textarea rows={3} className={inp + " resize-none"} value={form.notes}
              onChange={(e) => set("notes", e.target.value)} />
          </div>

          {error && (
            <p className="text-xs text-red-300 bg-red-900/30 border border-red-800/60 rounded-lg px-3 py-2">
              Gagal menyimpan: {error}
            </p>
          )}

          <div className="flex gap-2 pt-2">
            {isEdit && (
              <button type="button" onClick={handleDelete} disabled={deleting || saving}
                title={confirmDelete ? "Klik sekali lagi untuk menghapus" : "Hapus buku ini"}
                className={`px-3 py-2 rounded-lg text-sm transition-colors disabled:opacity-60 ${
                  confirmDelete
                    ? "bg-red-600 text-white hover:bg-red-500 font-medium"
                    : "border border-red-900/70 text-red-400 hover:bg-red-950/60 hover:text-red-300"
                }`}>
                {deleting ? "Menghapus..." : confirmDelete ? "Yakin hapus?" : "🗑️ Hapus"}
              </button>
            )}
            <button type="button" onClick={onClose}
              className="flex-1 py-2 border border-slate-600 text-slate-400 rounded-lg text-sm hover:bg-slate-700 transition-colors">
              Batal
            </button>
            <button type="submit" disabled={saving}
              className="flex-1 py-2 bg-indigo-600 text-white rounded-lg text-sm hover:bg-indigo-500 transition-colors font-medium disabled:opacity-60 disabled:cursor-wait">
              {saving ? "Menyimpan..." : isEdit ? "Simpan" : "Tambah"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
