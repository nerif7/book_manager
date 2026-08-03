import { useBookStore } from "../store/bookStore";

export function StatsBar() {
  const books = useBookStore((s) => s.books);
  const total = books.length;
  const finished = books.filter((b) => b.status === "finished").length;
  const reading  = books.filter((b) => b.status === "reading").length;
  const unread   = books.filter((b) => b.status === "unread").length;

  if (!total) return null;

  return (
    <div className="flex gap-4 text-xs text-slate-500 mb-4 bg-slate-800/60 rounded-lg px-4 py-2 border border-slate-700/50">
      <span>Total: <strong className="text-slate-300">{total}</strong></span>
      <span>Selesai: <strong className="text-emerald-400">{finished}</strong></span>
      <span>Dibaca: <strong className="text-blue-400">{reading}</strong></span>
      <span>Antrian: <strong className="text-slate-400">{unread}</strong></span>
      {total > 0 && (
        <span>Progress: <strong className="text-indigo-400">{Math.round((finished / total) * 100)}%</strong></span>
      )}
    </div>
  );
}
