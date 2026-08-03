import { useEffect, useState } from "react";
import type { Book } from "./types";
import { useBookStore, useFilteredBooks } from "./store/bookStore";
import { BookCard } from "./components/BookCard";
import { BookGridCard } from "./components/BookGridCard";
import { BookModal } from "./components/BookModal";
import { StatsBar } from "./components/StatsBar";
import { Toolbar, type ViewMode } from "./components/Toolbar";

export default function App() {
  const { fetchBooks, loading } = useBookStore();
  const books = useFilteredBooks();
  const [modalOpen, setModalOpen] = useState(false);
  const [editBook, setEditBook] = useState<Book | undefined>();
  const [viewMode, setViewMode] = useState<ViewMode>("list");

  useEffect(() => {
    fetchBooks();
  }, []);

  function openAdd() {
    setEditBook(undefined);
    setModalOpen(true);
  }

  function openEdit(book: Book) {
    setEditBook(book);
    setModalOpen(true);
  }

  return (
    <div className="min-h-screen bg-slate-950 text-slate-100">
      <header className="bg-slate-900 border-b border-slate-800 px-6 py-4 shadow-lg">
        <h1 className="text-xl font-bold text-indigo-400">My Book Collection</h1>
      </header>

      <main className="max-w-4xl mx-auto px-4 py-6">
        <StatsBar />
        <Toolbar onAdd={openAdd} viewMode={viewMode} onViewChange={setViewMode} />

        {loading ? (
          <div className="text-center py-16 text-slate-500">Memuat koleksi...</div>
        ) : books.length === 0 ? (
          <div className="text-center py-16">
            <p className="text-4xl mb-3">📚</p>
            <p className="text-slate-500 text-sm">Belum ada buku. Klik "+ Tambah Buku" untuk mulai.</p>
          </div>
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

      {modalOpen && (
        <BookModal book={editBook} onClose={() => setModalOpen(false)} />
      )}
    </div>
  );
}
