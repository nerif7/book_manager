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
      <span className="text-muted">{label}</span>
      <span className={`font-semibold ${cls}`}>{value}</span>
    </div>
  );

  return (
    <div
      className="fixed inset-0 bg-overlay flex items-center justify-center z-50 p-4"
      onClick={(e) => e.target === e.currentTarget && !busy && onClose()}
    >
      <div className="bg-surface rounded-2xl shadow-2xl border border-line w-full max-w-md max-h-[90vh] overflow-y-auto">
        <div className="flex items-center justify-between px-6 py-4 border-b border-line">
          <h2 className="font-display font-semibold text-ink">Import (gabungkan)</h2>
          <button onClick={onClose} disabled={busy} className="text-muted hover:text-ink-soft text-xl leading-none">×</button>
        </div>

        <div className="px-6 py-4 space-y-4">
          <div>
            <p className="text-sm text-ink break-all">{fileName(preview.path)}</p>
            <p className="text-xs text-muted">
              {preview.total} buku di {preview.source === "db" ? "file backup" : "file"}
              {preview.exported_at ? ` · diekspor ${preview.exported_at}` : ""}
            </p>
          </div>

          <div className="bg-sunken rounded-lg p-3 space-y-1.5">
            {row("Buku baru", preview.new_count, "text-success")}
            {row("Sudah ada & sama", preview.same_count, "text-ink-soft")}
            {row("Sudah ada tapi berbeda", changed, "text-star")}
            {preview.invalid.length > 0 && row("Tidak valid (dilewati)", preview.invalid.length, "text-danger")}
          </div>

          {changed > 0 && (
            <div>
              <button onClick={() => setShowChanged((v) => !v)} className="text-xs text-muted hover:text-ink">
                {showChanged ? "▾" : "▸"} Lihat {changed} buku yang berbeda
              </button>
              {showChanged && (
                <ul className="mt-1 text-xs text-muted list-disc pl-5 space-y-0.5 max-h-32 overflow-y-auto">
                  {preview.changed.map((t) => <li key={t}>{t}</li>)}
                </ul>
              )}
            </div>
          )}

          {preview.invalid.length > 0 && (
            <ul className="text-xs text-danger list-disc pl-5 space-y-0.5 max-h-24 overflow-y-auto">
              {preview.invalid.map((t, i) => <li key={i}>{t}</li>)}
            </ul>
          )}

          <p className="text-xs text-muted">
            Import menggabungkan: buku di koleksi yang tidak ada di file tetap disimpan, tidak ada yang dihapus.
            Buku dicocokkan lewat ISBN, atau lewat judul kalau ISBN kosong. Backup otomatis dibuat sebelum import.
          </p>

          {error && (
            <p className="text-xs text-danger bg-danger-soft border border-danger-line rounded-lg px-3 py-2">
              Gagal import: {error}
            </p>
          )}

          {nothingToDo ? (
            <div className="space-y-2">
              <p className="text-sm text-ink-soft">Tidak ada yang perlu di-import. Koleksi sudah sama dengan file ini.</p>
              <button onClick={onClose} className="w-full py-2 border border-line-strong text-ink-soft rounded-lg text-sm hover:bg-sunken">
                Tutup
              </button>
            </div>
          ) : (
            <div className="space-y-2">
              {preview.new_count > 0 && (
                <button
                  onClick={() => run(false)}
                  disabled={busy}
                  className="w-full py-2 bg-accent text-on-accent rounded-lg text-sm font-medium hover:bg-accent-hover disabled:opacity-60"
                >
                  Tambah {preview.new_count} buku baru saja
                </button>
              )}
              {changed > 0 && (
                <button
                  onClick={() => run(true)}
                  disabled={busy}
                  className="w-full py-2 border border-warn-line text-warn rounded-lg text-sm hover:bg-warn-soft disabled:opacity-60"
                >
                  {preview.new_count > 0 ? `Tambah ${preview.new_count} baru + ` : ""}timpa {changed} buku yang berbeda
                </button>
              )}
              <button onClick={onClose} disabled={busy} className="w-full py-2 text-muted rounded-lg text-sm hover:bg-sunken">
                Batal
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
