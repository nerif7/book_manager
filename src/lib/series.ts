// Deteksi seri & nomor volume dari judul buku.
// Logika yang sama ada di `src-tauri/src/series.rs` (dipakai saat migrasi database).
// Kalau salah satu diubah, ubah juga yang lain.

const PATTERNS = [
  // Penanda eksplisit: "Vol. 2", "Volume 2", "Ep. 3"
  /^(.+?)\s+(?:vol\.?|volume|ep\.?)\s*(\d{1,3}(?:\.\d+)?)(?:\s*[:\-–]\s*|\s+|$)/i,
  // Angka setelah judul seri: "Hyouka 1 : ...", "SAO 001 Aincrad", "COTE 04.5"
  /^(.+?)\s+(\d{1,3}(?:\.\d+)?)(?:\s*[:\-–]\s*|\s+|$)/,
];

export interface ParsedSeries {
  series: string;
  volume: number;
}

export function parseSeries(title: string): ParsedSeries | null {
  const t = title.trim();
  for (const re of PATTERNS) {
    const m = t.match(re);
    if (!m) continue;
    const series = m[1].replace(/[\s\-–:]+$/, "").trim();
    const volume = parseFloat(m[2]);
    if (series && !Number.isNaN(volume)) return { series, volume };
  }
  return null;
}

/** 4 -> "4", 4.5 -> "4.5" */
export function formatVolume(v: number): string {
  return Number.isInteger(v) ? String(v) : String(Math.round(v * 100) / 100);
}
