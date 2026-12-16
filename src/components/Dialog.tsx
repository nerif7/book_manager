import { useEffect, useId, type ReactNode } from "react";
import { CloseIcon } from "./icons";

interface Props {
  title: string;
  onClose: () => void;
  /** Saat sibuk (menyimpan, import, ...) dialog tidak bisa ditutup. */
  busy?: boolean;
  /** Lebar maksimum, kelas Tailwind (default max-w-md). */
  width?: string;
  children: ReactNode;
  /** Tombol-tombol di bawah, dipisah garis dan tetap terlihat saat isi di-scroll. */
  footer?: ReactNode;
}

/** Kerangka dialog: latar gelap, panel, judul, tombol tutup, Esc untuk menutup. */
export function Dialog({ title, onClose, busy = false, width = "max-w-md", children, footer }: Props) {
  const titleId = useId();

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && !busy && onClose();
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [busy, onClose]);

  return (
    <div
      className="fixed inset-0 bg-overlay flex items-center justify-center z-50 p-4"
      onClick={(e) => e.target === e.currentTarget && !busy && onClose()}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        className={`bg-surface rounded-xl shadow-2xl border border-line w-full ${width} max-h-[90vh] flex flex-col`}
      >
        <div className="shrink-0 flex items-center justify-between gap-4 pl-6 pr-3 h-14 border-b border-line">
          <h2 id={titleId} className="font-display text-lg font-bold text-ink truncate">{title}</h2>
          <button
            type="button"
            onClick={onClose}
            disabled={busy}
            aria-label="Tutup"
            title="Tutup (Esc)"
            className="w-9 h-9 flex items-center justify-center rounded-lg text-muted hover:text-ink hover:bg-sunken transition-colors disabled:opacity-50"
          >
            <CloseIcon size={18} />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto px-6 py-5">{children}</div>

        {footer && (
          <div className="shrink-0 flex items-center gap-2 px-6 py-4 border-t border-line">{footer}</div>
        )}
      </div>
    </div>
  );
}
