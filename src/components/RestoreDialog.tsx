import { useState } from "react";
import { applyRestore, fileName, type BackupInfo, type RestoreResult } from "../lib/dataApi";
import { errorMessage } from "../store/bookStore";
import { Dialog } from "./Dialog";
import { AlertIcon } from "./icons";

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

  const footer = (
    <>
      <button onClick={onClose} disabled={busy} className="flex-1 h-10 border border-line-strong text-ink-soft rounded-lg text-sm hover:bg-sunken disabled:opacity-60">
        Batal
      </button>
      <button
        onClick={run}
        disabled={busy}
        className="flex-1 h-10 bg-warn-solid text-white rounded-lg text-sm font-medium hover:bg-warn-solid-hover disabled:opacity-60 disabled:cursor-wait"
      >
        {busy ? "Memulihkan…" : "Pulihkan"}
      </button>
    </>
  );

  return (
    <Dialog title="Pulihkan dari backup" onClose={onClose} busy={busy} footer={footer}>
      <div className="space-y-4">
        <p className="text-sm text-ink break-all">{fileName(info.path)}</p>

        <div className="bg-sunken border border-line rounded-lg p-3 space-y-1.5 text-sm">
          <div className="flex justify-between">
            <span className="text-muted">Buku di backup</span>
            <span className="font-semibold text-ink">{info.book_count}</span>
          </div>
          <div className="flex justify-between">
            <span className="text-muted">Buku di koleksi sekarang</span>
            <span className="font-semibold text-ink-soft">{info.current_count}</span>
          </div>
          {diff !== 0 && (
            <p className="text-xs text-muted pt-1">
              {diff > 0 ? `Backup berisi ${diff} buku lebih banyak.` : `Backup berisi ${-diff} buku lebih sedikit.`}
            </p>
          )}
          {info.schema_version < 1 && (
            <p className="text-xs text-muted">Backup dari versi lama: seri & volume akan diisi otomatis dari judul.</p>
          )}
        </div>

        <div className="flex gap-2 text-sm text-warn bg-warn-soft border border-warn-line rounded-lg px-3 py-2">
          <AlertIcon className="shrink-0 mt-0.5" />
          <p>
            Seluruh koleksi akan diganti dengan isi backup ini. Perubahan setelah backup dibuat akan hilang dari
            koleksi, tetapi isi sekarang disimpan dulu sebagai backup "sebelum-pulihkan".
          </p>
        </div>
        <p className="text-xs text-muted">
          Hanya ingin menambahkan buku yang hilang? Pakai Data → Import (gabungkan) dengan file yang sama.
        </p>

        {error && (
          <p className="text-sm text-danger bg-danger-soft border border-danger-line rounded-lg px-3 py-2">
            Gagal memulihkan: {error}
          </p>
        )}
      </div>
    </Dialog>
  );
}
