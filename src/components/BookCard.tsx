import { useState } from "react";
import type { Book } from "../types";
import { useBookStore } from "../store/bookStore";
import { StatusBadge } from "./StatusBadge";
import { formatVolume } from "../lib/series";

interface Props {
  book: Book;
  onEdit: (book: Book) => void;
}

export function BookCard({ book, onEdit }: Props) {
  const deleteBook = useBookStore((s) => s.deleteBook);
  const [confirming, setConfirming] = useState(false);

  function handleDelete() {
    if (confirming) {
      deleteBook(book.id!);
    } else {
      setConfirming(true);
      setTimeout(() => setConfirming(false), 3000);
    }
  }

  return (
    <div className="bg-slate-800 rounded-xl border border-slate-700/60 flex gap-3 p-3 hover:border-slate-600 hover:bg-slate-800/80 transition-all">
      {/* Cover */}
      <div className="shrink-0 w-16 h-24 rounded-lg overflow-hidden bg-slate-700 flex items-center justify-center">
        {book.cover_url ? (
          <img src={book.cover_url} alt={book.title} className="w-full h-full object-cover" />
        ) : (
          <span className="text-2xl">📚</span>
        )}
      </div>

      {/* Info */}
      <div className="flex-1 min-w-0">
        <div className="flex items-start justify-between gap-2">
          <h3 className="font-semibold text-slate-100 text-sm leading-tight line-clamp-2">
            {book.title}
          </h3>
          <StatusBadge status={book.status} />
        </div>

        {book.author && (
          <p className="text-xs text-slate-400 mt-0.5">{book.author}</p>
        )}

        <div className="flex items-center gap-2 mt-1 flex-wrap">
          {book.volume != null && (
            <span className="text-xs bg-slate-700 text-slate-300 px-1.5 py-0.5 rounded" title={book.series}>
              Vol. {formatVolume(book.volume)}
            </span>
          )}
          {book.year != null && <span className="text-xs text-slate-500">{book.year}</span>}
          {book.genre && (
            <span className="text-xs bg-indigo-900/40 text-indigo-400 px-1.5 py-0.5 rounded">
              {book.genre}
            </span>
          )}
          {book.pages != null && (
            <span className="text-xs text-slate-500">{book.pages} hal</span>
          )}
        </div>

        {book.rating != null && book.rating > 0 && (
          <p className="text-xs text-amber-400 mt-1">
            {"★".repeat(Math.min(book.rating, 5))}{"☆".repeat(Math.max(5 - book.rating, 0))}
          </p>
        )}
      </div>

      {/* Actions */}
      <div className="shrink-0 flex flex-col gap-1">
        <button
          onClick={() => onEdit(book)}
          className="p-1.5 text-slate-500 hover:text-indigo-400 hover:bg-indigo-900/30 rounded-lg transition-colors"
          title="Edit"
        >
          ✏️
        </button>
        <button
          onClick={handleDelete}
          className={`p-1.5 rounded-lg transition-colors text-sm ${
            confirming
              ? "bg-red-600 text-white"
              : "text-slate-500 hover:text-red-400 hover:bg-red-900/30"
          }`}
          title={confirming ? "Klik lagi untuk konfirmasi" : "Hapus"}
        >
          🗑️
        </button>
      </div>
    </div>
  );
}
