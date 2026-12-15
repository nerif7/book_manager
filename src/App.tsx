import { useEffect, useState } from "react";
import { getVersion } from "@tauri-apps/api/app";
import { DataMenu, type Notice } from "./components/DataMenu";
import { ImportDialog } from "./components/ImportDialog";
import { RestoreDialog } from "./components/RestoreDialog";
import { fileName, type BackupInfo, type ImportPreview } from "./lib/dataApi";
import type { Book, BookFormData } from "./types";
import { useBookStore, useFilteredBooks } from "./store/bookStore";
import { BookCard } from "./components/BookCard";
import { BookGridCard } from "./components/BookGridCard";
import { BookModal } from "./components/BookModal";
import { SeriesView } from "./components/SeriesView";
import { SeriesDetail } from "./components/SeriesDetail";
import { StatsBar } from "./components/StatsBar";
import { Toolbar, type ViewMode } from "./components/Toolbar";

export default function App() {
  const { fetchBooks, loading, error, clearError, books: allBooks } = useBookStore();
  const books = useFilteredBooks();
  const [modalOpen, setModalOpen] = useState(false);
  const [editBook, setEditBook] = useState<Book | undefined>();
  const [preset, setPreset] = useState<Partial<BookFormData> | undefined>();
  const [viewMode, setViewMode] = useState<ViewMode>("list");
  const [notice, setNotice] = useState<Notice | null>(null);
  const [importPreview, setImportPreview] = useState<ImportPreview | null>(null);
  const [restoreInfo, setRestoreInfo] = useState<BackupInfo | null>(null);
  const [appVersion, setAppVersion] = useState<string | null>(null);

  // Versi dari tauri.conf.json (versi exe yang sedang berjalan).
  useEffect(() => {
    getVersion().then(setAppVersion).catch(() => setAppVersion(null));
  }, []);

  // Notifikasi sukses hilang sendiri; error tetap sampai ditutup.
  useEffect(() => {
    if (notice?.kind !== "success") return;
    const t = setTimeout(() => setNotice(null), 6000);
    return () => clearTimeout(t);
  }, [notice]);
  // Seri yang sedang dibuka di tampilan Seri (null = daftar semua seri).
  const [openSeries, setOpenSeries] = useState<string | null>(null);

  function changeView(v: ViewMode) {
    setViewMode(v);
    setOpenSeries(null);
  }

  function showSeries(name: string | null) {
    setOpenSeries(name);
    window.scrollTo({ top: 0 });
  }

  useEffect(() => {
    fetchBooks();
  }, []);

  function openAdd(initial?: Partial<BookFormData>) {
    setEditBook(undefined);
    setPreset(initial);
    setModalOpen(true);
  }

  function openEdit(book: Book) {
    setEditBook(book);
    setPreset(undefined);
    setModalOpen(true);
  }

  return (
    <div className="min-h-screen bg-slate-950 text-slate-100">
      <header className="bg-slate-900 border-b border-slate-800 px-6 py-4 shadow-lg flex items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <img src="/icon.svg" alt="" className="w-8 h-8" />
          <h1 className="text-xl font-bold text-indigo-400">Tsundoku</h1>
          {appVersion && <span className="text-xs text-slate-500 self-end mb-0.5">v{appVersion}</span>}
        </div>
        <DataMenu onNotice={setNotice} onImportPreview={setImportPreview} onRestorePick={setRestoreInfo} />
      </header>

      <main className="max-w-4xl mx-auto px-4 py-6">
        {error && (
          <div className="mb-4 flex items-start justify-between gap-3 text-sm text-red-300 bg-red-900/30 border border-red-800/60 rounded-lg px-4 py-2">
            <span>{error}</span>
            <button onClick={clearError} className="text-red-400 hover:text-red-200 leading-none" title="Tutup">×</button>
          </div>
        )}
        <StatsBar />
        <Toolbar onAdd={() => openAdd()} viewMode={viewMode} onViewChange={changeView} />

        {loading ? (
          <div className="text-center py-16 text-slate-500">Memuat koleksi...</div>
        ) : viewMode === "series" && openSeries ? (
          <SeriesDetail
            name={openSeries}
            allBooks={allBooks}
            onBack={() => showSeries(null)}
            onEdit={openEdit}
            onAddNext={openAdd}
          />
        ) : allBooks.length === 0 ? (
          <div className="text-center py-16">
            <p className="text-4xl mb-3">📚</p>
            <p className="text-slate-500 text-sm">Belum ada buku. Klik "+ Tambah Buku" untuk mulai.</p>
          </div>
        ) : books.length === 0 ? (
          <div className="text-center py-16 text-slate-500 text-sm">
            Tidak ada buku yang cocok dengan pencarian atau filter.
          </div>
        ) : viewMode === "series" ? (
          <SeriesView
            books={books}
            allBooks={allBooks}
            onEdit={openEdit}
            onAddNext={openAdd}
            onOpenSeries={showSeries}
          />
        ) : viewMode === "list" ? (
          <div className="space-y-3">
            {books.map((book) => (
              <BookCard key={book.id} book={book} onEdit={openEdit} />
            ))}
          </div>
        ) : (
          <div className="grid grid-cols-3 sm:grid-cols-4 md:grid-cols-5 gap-3">
            {books.map((book) => (
              <BookGridCard key={book.id} book={book} onEdit={openEdit} />
            ))}
          </div>
        )}
      </main>

      {importPreview && (
        <ImportDialog
          preview={importPreview}
          onClose={() => setImportPreview(null)}
          onDone={(r) => {
            setImportPreview(null);
            fetchBooks();
            setNotice({
              kind: "success",
              text: `Import selesai: ${r.added} ditambah, ${r.updated} diperbarui, ${r.skipped} dilewati.`,
            });
          }}
        />
      )}

      {restoreInfo && (
        <RestoreDialog
          info={restoreInfo}
          onClose={() => setRestoreInfo(null)}
          onDone={(r) => {
            setRestoreInfo(null);
            setOpenSeries(null);
            fetchBooks();
            setNotice({
              kind: "success",
              text: `Dipulihkan: ${r.book_count} buku. Isi sebelumnya disimpan di ${fileName(r.backup_path)}.`,
            });
          }}
        />
      )}

      {notice && (
        <div
          role="status"
          className={`fixed bottom-4 right-4 z-50 max-w-sm flex items-start gap-3 rounded-lg px-4 py-3 text-sm shadow-2xl border ${
            notice.kind === "success"
              ? "bg-emerald-950 border-emerald-800 text-emerald-200"
              : "bg-red-950 border-red-800 text-red-200"
          }`}
        >
          <span className="break-all">{notice.text}</span>
          <button onClick={() => setNotice(null)} className="opacity-70 hover:opacity-100 leading-none" title="Tutup">×</button>
        </div>
      )}

      {modalOpen && (
        <BookModal book={editBook} preset={preset} onClose={() => setModalOpen(false)} />
      )}
    </div>
  );
}
