import { useState } from "react";
import { applyImport, fileName, type ImportPreview, type ImportResult } from "../lib/dataApi";
import { errorMessage } from "../store/bookStore";

interface Props {
  preview: ImportPreview;
  onClose: () => void;
  onDone: (result: ImportResult) => void;
}

/** Ringkasan isi file sebelum import, lalu pilihan cara import. */
export function ImportDialog({ preview, onClose, onDone }: Props) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [showChanged, setShowChanged] = useState(false);
  const changed = preview.changed.length;
  const nothingToDo = preview.new_count === 0 && changed === 0;

  async function run(updateChanged: boolean) {
    if (busy) return;
    setBusy(true);
    setError(null);
    try {
      onDone(await applyImport(preview.path, updateChanged));
    } catch (e) {
      setError(errorMessage(e));
      setBusy(false);
    }
  }

  const row = (label: string, value: number, cls: string) => (
    <div className="flex justify-between text-sm">
      <span className="text-slate-400">{label}</span>
      <span className={`font-semibold ${cls}`}>{value}</span>
    </div>
  );

  return (
    <div
      className="fixed inset-0 bg-black/60 flex items-center justify-center z-50 p-4"
      onClick={(e) => e.target === e.currentTarget && !busy && onClose()}
    >
      <div className="bg-slate-800 rounded-2xl shadow-2xl border border-slate-700 w-full max-w-md max-h-[90vh] overflow-y-auto">
        <div className="flex items-center justify-between px-6 py-4 border-b border-slate-700">
          <h2 className="font-semibold text-slate-100">Import (gabungkan)</h2>
          <button onClick={onClose} disabled={busy} className="text-slate-500 hover:text-slate-300 text-xl leading-none">×</button>
        </div>

        <div className="px-6 py-4 space-y-4">
          <div>
            <p className="text-sm text-slate-200 break-all">{fileName(preview.path)}</p>
            <p className="text-xs text-slate-500">
              {preview.total} buku di {preview.source === "db" ? "file backup" : "file"}
              {preview.exported_at ? ` · diekspor ${preview.exported_at}` : ""}
            </p>
          </div>

          <div className="bg-slate-900/60 rounded-lg p-3 space-y-1.5">
            {row("Buku baru", preview.new_count, "text-emerald-400")}
            {row("Sudah ada & sama", preview.same_count, "text-slate-300")}
            {row("Sudah ada tapi berbeda", changed, "text-amber-400")}
            {preview.invalid.length > 0 && row("Tidak valid (dilewati)", preview.invalid.length, "text-red-400")}
          </div>

          {changed > 0 && (
            <div>
              <button onClick={() => setShowChanged((v) => !v)} className="text-xs text-slate-400 hover:text-slate-200">
                {showChanged ? "▾" : "▸"} Lihat {changed} buku yang berbeda
              </button>
              {showChanged && (
                <ul className="mt-1 text-xs text-slate-400 list-disc pl-5 space-y-0.5 max-h-32 overflow-y-auto">
                  {preview.changed.map((t) => <li key={t}>{t}</li>)}
                </ul>
              )}
            </div>
          )}

          {preview.invalid.length > 0 && (
            <ul className="text-xs text-red-300/80 list-disc pl-5 space-y-0.5 max-h-24 overflow-y-auto">
              {preview.invalid.map((t, i) => <li key={i}>{t}</li>)}
            </ul>
          )}

          <p className="text-xs text-slate-500">
            Import menggabungkan: buku di koleksi yang tidak ada di file tetap disimpan, tidak ada yang dihapus.
            Buku dicocokkan lewat ISBN, atau lewat judul kalau ISBN kosong. Backup otomatis dibuat sebelum import.
          </p>

          {error && (
            <p className="text-xs text-red-300 bg-red-900/30 border border-red-800/60 rounded-lg px-3 py-2">
              Gagal import: {error}
            </p>
          )}

          {nothingToDo ? (
            <div className="space-y-2">
              <p className="text-sm text-slate-300">Tidak ada yang perlu di-import. Koleksi sudah sama dengan file ini.</p>
              <button onClick={onClose} className="w-full py-2 border border-slate-600 text-slate-300 rounded-lg text-sm hover:bg-slate-700">
                Tutup
              </button>
            </div>
          ) : (
            <div className="space-y-2">
              {preview.new_count > 0 && (
                <button
                  onClick={() => run(false)}
                  disabled={busy}
                  className="w-full py-2 bg-indigo-600 text-white rounded-lg text-sm font-medium hover:bg-indigo-500 disabled:opacity-60"
                >
                  Tambah {preview.new_count} buku baru saja
                </button>
              )}
              {changed > 0 && (
                <button
                  onClick={() => run(true)}
                  disabled={busy}
                  className="w-full py-2 border border-amber-600/70 text-amber-300 rounded-lg text-sm hover:bg-amber-900/30 disabled:opacity-60"
                >
                  {preview.new_count > 0 ? `Tambah ${preview.new_count} baru + ` : ""}timpa {changed} buku yang berbeda
                </button>
              )}
              <button onClick={onClose} disabled={busy} className="w-full py-2 text-slate-400 rounded-lg text-sm hover:bg-slate-700">
                Batal
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
