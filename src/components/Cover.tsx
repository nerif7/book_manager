import { useEffect, useState } from "react";

const placeholderColors = ["bg-cover-1", "bg-cover-2", "bg-cover-3", "bg-cover-4"];

export function colorFor(title: string) {
  let h = 0;
  for (const ch of title) h = (h * 31 + ch.charCodeAt(0)) | 0;
  return placeholderColors[Math.abs(h) % placeholderColors.length];
}

interface Props {
  url?: string;
  title: string;
  className?: string;
  /** Ukuran huruf inisial di sampul pengganti. */
  initialClass?: string;
  imgClassName?: string;
  /** Teks di sampul pengganti (default: huruf pertama judul), mis. nomor volume. */
  label?: string;
}

/**
 * Sampul buku. Tanpa gambar (atau gambarnya gagal dimuat) → sampul pengganti
 * berwarna dengan inisial judul, warnanya tetap untuk judul yang sama.
 */
export function Cover({ url, title, className = "", initialClass = "text-2xl", imgClassName = "", label }: Props) {
  const [failed, setFailed] = useState(false);
  useEffect(() => setFailed(false), [url]);

  if (url && !failed) {
    return (
      <div className={`overflow-hidden bg-sunken ${className}`}>
        <img
          src={url}
          alt=""
          loading="lazy"
          onError={() => setFailed(true)}
          className={`w-full h-full object-cover ${imgClassName}`}
        />
      </div>
    );
  }

  return (
    <div
      aria-hidden="true"
      className={`relative overflow-hidden flex items-center justify-center text-white/90 font-display font-bold ${colorFor(title)} ${className}`}
    >
      <span className="absolute inset-x-0 top-[14%] h-[3%] min-h-[2px] bg-white/25" />
      <span className="absolute inset-x-0 bottom-[14%] h-[3%] min-h-[2px] bg-white/25" />
      <span className={initialClass}>{label ?? (title.trim().charAt(0).toUpperCase() || "?")}</span>
    </div>
  );
}
