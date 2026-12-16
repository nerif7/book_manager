import type { Book } from "../types";
import { StatusBadge } from "./StatusBadge";
import { formatVolume } from "../lib/series";

interface Props {
  book: Book;
  onEdit: (book: Book) => void;
}

export function BookGridCard({ book, onEdit }: Props) {
  return (
    <div
      onClick={() => onEdit(book)}
      className="bg-surface rounded-xl border border-line overflow-hidden hover:border-line-strong hover:bg-surface transition-all cursor-pointer group"
    >
      {/* Cover */}
      <div className="relative aspect-[2/3] bg-sunken overflow-hidden">
        {book.volume != null && (
          <span className="absolute top-1.5 left-1.5 z-10 text-xs font-medium bg-surface/90 text-ink px-1.5 py-0.5 rounded">
            Vol. {formatVolume(book.volume)}
          </span>
        )}
        {book.cover_url ? (
          <img
            src={book.cover_url}
            alt={book.title}
            className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
          />
        ) : (
          <div className="w-full h-full flex items-center justify-center text-3xl text-muted">
            📚
          </div>
        )}
      </div>

      {/* Info */}
      <div className="p-2 space-y-1.5">
        <p className="font-display text-xs font-semibold text-ink line-clamp-2 leading-tight">
          {book.title}
        </p>
        <StatusBadge status={book.status} />
      </div>
    </div>
  );
}
