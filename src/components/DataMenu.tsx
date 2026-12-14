import { useEffect, useRef, useState } from "react";
import {
  backupDb, exportBooks, fileName, openBackupFolder, pickRestoreFile, previewImport,
  type BackupInfo, type ImportPreview,
} from "../lib/dataApi";
import { errorMessage } from "../store/bookStore";

export type Notice = { kind: "success" | "error"; text: string };

interface Props {
  onNotice: (n: Notice) => void;
  onImportPreview: (p: ImportPreview) => void;
  onRestorePick: (info: BackupInfo) => void;
}

/** Menu "Data" di header: backup, export, import. */
export function DataMenu({ onNotice, onImportPreview, onRestorePick }: Props) {
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const close = (e: MouseEvent) => !ref.current?.contains(e.target as Node) && setOpen(false);
    const esc = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    document.addEventListener("mousedown", close);
    document.addEventListener("keydown", esc);
    return () => {
      document.removeEventListener("mousedown", close);
      document.removeEventListener("keydown", esc);
    };
  }, [open]);

  async function run(action: () => Promise<void>) {
    setOpen(false);
    setBusy(true);
    try {
      await action();
    } catch (e) {
      onNotice({ kind: "error", text: errorMessage(e) });
    } finally {
      setBusy(false);
    }
  }

  const items: { label: string; hint: string; action: () => Promise<void> }[] = [
    {
      label: "Backup sekarang",
      hint: "Salin database ke folder backup",
      action: async () => {
        const path = await backupDb();
        onNotice({ kind: "success", text: `Backup tersimpan: ${fileName(path)}` });
      },
    },
    {
      label: "Pulihkan dari backup…",
      hint: "Kembalikan seluruh koleksi ke isi file backup",
      action: async () => {
        const info = await pickRestoreFile();
        if (info) onRestorePick(info);
      },
    },
    {
      label: "Buka folder backup",
      hint: "5 backup manual terakhir + backup otomatis",
      action: () => openBackupFolder(),
    },
    {
      label: "Export JSON",
      hint: "Lengkap, bisa di-import kembali",
      action: async () => {
        const path = await exportBooks("json");
        if (path) onNotice({ kind: "success", text: `Export tersimpan: ${fileName(path)}` });
      },
    },
    {
      label: "Export CSV",
      hint: "Untuk dibuka di Excel / Google Sheets",
      action: async () => {
        const path = await exportBooks("csv");
        if (path) onNotice({ kind: "success", text: `Export tersimpan: ${fileName(path)}` });
      },
    },
    {
      label: "Import (gabungkan)…",
      hint: "Dari export .json atau backup .db, tanpa menghapus",
      action: async () => {
        const preview = await previewImport();
        if (preview) onImportPreview(preview);
      },
    },
  ];

  return (
    <div className="relative" ref={ref}>
      <button
        onClick={() => setOpen((o) => !o)}
        disabled={busy}
        className="px-3 py-1.5 rounded-lg text-sm text-slate-300 border border-slate-700 hover:bg-slate-800 hover:text-slate-100 transition-colors disabled:opacity-60 disabled:cursor-wait"
        aria-haspopup="menu"
        aria-expanded={open}
      >
        {busy ? "Memproses..." : "Data ▾"}
      </button>
      {open && (
        <div role="menu" className="absolute right-0 mt-2 w-64 bg-slate-800 border border-slate-700 rounded-xl shadow-2xl py-1 z-40">
          {items.map((it, i) => (
            <button
              key={it.label}
              role="menuitem"
              onClick={() => run(it.action)}
              className={`w-full text-left px-4 py-2 hover:bg-slate-700/70 transition-colors ${
                i === 3 || i === 5 ? "border-t border-slate-700/70" : ""
              }`}
            >
              <span className="block text-sm text-slate-100">{it.label}</span>
              <span className="block text-xs text-slate-500">{it.hint}</span>
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
