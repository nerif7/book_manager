import { useState } from "react";
import { applyRestore, fileName, type BackupInfo, type RestoreResult } from "../lib/dataApi";
import { errorMessage } from "../store/bookStore";

interface Props {
  info: BackupInfo;
  onClose: () => void;
  onDone: (result: RestoreResult) => void;
}

/** Konfirmasi sebelum seluruh koleksi diganti dengan isi file backup. */
export function RestoreDialog({ info, onClose, onDone }: Props) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const diff = info.book_count - info.current_count;

  async function run() {
    if (busy) return;
    setBusy(true);
    setError(null);
    try {
      onDone(await applyRestore(info.path));
    } catch (e) {
      setError(errorMessage(e));
      setBusy(false);
    }
  }

  return (
    <div
      className="fixed inset-0 bg-black/60 flex items-center justify-center z-50 p-4"
      onClick={(e) => e.target === e.currentTarget && !busy && onClose()}
    >
      <div className="bg-slate-800 rounded-2xl shadow-2xl border border-slate-700 w-full max-w-md">
        <div className="flex items-center justify-between px-6 py-4 border-b border-slate-700">
          <h2 className="font-semibold text-slate-100">Pulihkan dari backup</h2>
          <button onClick={onClose} disabled={busy} className="text-slate-500 hover:text-slate-300 text-xl leading-none">×</button>
        </div>

        <div className="px-6 py-4 space-y-4">
          <p className="text-sm text-slate-200 break-all">{fileName(info.path)}</p>

          <div className="bg-slate-900/60 rounded-lg p-3 space-y-1.5 text-sm">
            <div className="flex justify-between">
              <span className="text-slate-400">Buku di backup</span>
              <span className="font-semibold text-slate-100">{info.book_count}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-slate-400">Buku di koleksi sekarang</span>
              <span className="font-semibold text-slate-300">{info.current_count}</span>
            </div>
            {diff !== 0 && (
              <p className="text-xs text-slate-500 pt-1">
                {diff > 0 ? `Backup berisi ${diff} buku lebih banyak.` : `Backup berisi ${-diff} buku lebih sedikit.`}
              </p>
            )}
            {info.schema_version < 1 && (
              <p className="text-xs text-slate-500">Backup dari versi lama: seri & volume akan diisi otomatis dari judul.</p>
            )}
          </div>

          <p className="text-xs text-amber-300/90 bg-amber-900/20 border border-amber-800/50 rounded-lg px-3 py-2">
            Seluruh koleksi akan diganti dengan isi backup ini. Perubahan setelah backup dibuat akan hilang dari
            koleksi, tetapi isi sekarang disimpan dulu sebagai backup "sebelum-pulihkan".
          </p>
          <p className="text-xs text-slate-500">
            Hanya ingin menambahkan buku yang hilang? Pakai Data → Import (gabungkan) dengan file yang sama.
          </p>

          {error && (
            <p className="text-xs text-red-300 bg-red-900/30 border border-red-800/60 rounded-lg px-3 py-2">
              Gagal memulihkan: {error}
            </p>
          )}

          <div className="flex gap-2">
            <button onClick={onClose} disabled={busy} className="flex-1 py-2 border border-slate-600 text-slate-300 rounded-lg text-sm hover:bg-slate-700">
              Batal
            </button>
            <button
              onClick={run}
              disabled={busy}
              className="flex-1 py-2 bg-amber-600 text-white rounded-lg text-sm font-medium hover:bg-amber-500 disabled:opacity-60 disabled:cursor-wait"
            >
              {busy ? "Memulihkan..." : "Pulihkan"}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
