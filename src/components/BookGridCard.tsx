import type { Book } from "../types";
import { StatusBadge } from "./StatusBadge";

interface Props {
  book: Book;
  onEdit: (book: Book) => void;
}

export function BookGridCard({ book, onEdit }: Props) {
  return (
    <div
      onClick={() => onEdit(book)}
      className="bg-slate-800 rounded-xl border border-slate-700/60 overflow-hidden hover:border-slate-500 hover:bg-slate-750 transition-all cursor-pointer group"
    >
      {/* Cover */}
      <div className="aspect-[2/3] bg-slate-700 overflow-hidden">
        {book.cover_url ? (
          <img
            src={book.cover_url}
            alt={book.title}
            className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
          />
        ) : (
          <div className="w-full h-full flex items-center justify-center text-3xl text-slate-500">
            📚
          </div>
        )}
      </div>

      {/* Info */}
      <div className="p-2 space-y-1.5">
        <p className="text-xs font-medium text-slate-200 line-clamp-2 leading-tight">
          {book.title}
        </p>
        <StatusBadge status={book.status} />
      </div>
    </div>
  );
}
