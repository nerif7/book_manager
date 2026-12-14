//! Deteksi seri & nomor volume dari judul buku.
//!
//! Dipakai sekali saat migrasi (mengisi kolom `series` / `volume` untuk data lama).
//! Logika yang sama ada di `src/lib/series.ts` untuk isian otomatis di form —
//! kalau salah satu diubah, ubah juga yang lain.
//!
//! Contoh yang dikenali:
//!   "Sword Art Online 001 Aincrad"                    -> ("Sword Art Online", 1)
//!   "Eighty Six Ep. 2 : Run Trough the Battlefront"   -> ("Eighty Six", 2)
//!   "Gimai Seikatsu 01 - Hari-Hariku Bersama Saki"    -> ("Gimai Seikatsu", 1)
//!   "Classroom of the Elite 04.5"                     -> ("Classroom of the Elite", 4.5)
//!   "Classroom of the Elite - 2nd Year 01"            -> ("Classroom of the Elite - 2nd Year", 1)
//!   "Aku Berteman dengan Gadis Tercantik Ke-2 di Kelas Vol. 2" -> (".. di Kelas", 2)

use regex::Regex;
use std::sync::OnceLock;

fn patterns() -> &'static [Regex; 2] {
    static P: OnceLock<[Regex; 2]> = OnceLock::new();
    P.get_or_init(|| {
        [
            // Penanda eksplisit: "Vol. 2", "Volume 2", "Ep. 3"
            Regex::new(
                r"(?i)^(.+?)\s+(?:vol\.?|volume|ep\.?)\s*(\d{1,3}(?:\.\d+)?)(?:\s*[:\-–]\s*|\s+|$)",
            )
            .unwrap(),
            // Angka setelah judul seri: "Hyouka 1 : ...", "SAO 001 Aincrad", "COTE 04.5"
            // Angka harus diikuti spasi, ':', '-', atau akhir judul (jadi "2nd" tidak dihitung).
            Regex::new(r"^(.+?)\s+(\d{1,3}(?:\.\d+)?)(?:\s*[:\-–]\s*|\s+|$)").unwrap(),
        ]
    })
}

/// Mengembalikan `(nama_seri, volume)` kalau judul terlihat seperti bagian dari seri.
pub fn parse_series(title: &str) -> Option<(String, f64)> {
    let t = title.trim();
    for re in patterns() {
        if let Some(c) = re.captures(t) {
            let series = c[1]
                .trim_end_matches(|ch: char| ch.is_whitespace() || matches!(ch, '-' | '–' | ':'))
                .trim()
                .to_string();
            let volume: f64 = c[2].parse().ok()?;
            if !series.is_empty() {
                return Some((series, volume));
            }
        }
    }
    None
}

#[cfg(test)]
mod tests {
    use super::parse_series;

    fn p(t: &str) -> Option<(String, f64)> {
        parse_series(t)
    }

    #[test]
    fn dikenali() {
        assert_eq!(p("Sword Art Online 001 Aincrad"), Some(("Sword Art Online".into(), 1.0)));
        assert_eq!(p("Eighty Six Ep. 2 : Run Trough the Battlefront"), Some(("Eighty Six".into(), 2.0)));
        assert_eq!(p("Gimai Seikatsu 01 - Hari-Hariku Bersama Saki"), Some(("Gimai Seikatsu".into(), 1.0)));
        assert_eq!(p("Classroom of the Elite 04.5"), Some(("Classroom of the Elite".into(), 4.5)));
        assert_eq!(
            p("Classroom of the Elite - 2nd Year 01"),
            Some(("Classroom of the Elite - 2nd Year".into(), 1.0))
        );
        assert_eq!(p("Hyouka 1 : Hyouka"), Some(("Hyouka".into(), 1.0)));
        assert_eq!(
            p("Aku Berteman dengan Gadis Tercantik Ke-2 di Kelas Vol. 2"),
            Some(("Aku Berteman dengan Gadis Tercantik Ke-2 di Kelas".into(), 2.0))
        );
        assert_eq!(
            p("Aku Berteman dengan Gadis Tercantik Ke-2 di Kelas 1"),
            Some(("Aku Berteman dengan Gadis Tercantik Ke-2 di Kelas".into(), 1.0))
        );
    }

    #[test]
    fn bukan_seri() {
        assert_eq!(p("5 Centimeters per Second"), None);
        assert_eq!(p("I want to eat your pancreas"), None);
        assert_eq!(p("Frieren: After “The End” -Prelude-"), None);
        assert_eq!(p("Wee!!!"), None);
    }
}
