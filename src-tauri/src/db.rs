use crate::data::backup_with_prefix;
use crate::series::parse_series;
use rusqlite::{params, Connection, Result, Transaction};
use std::collections::HashMap;
use std::path::Path;

/// Versi schema terbaru (tersimpan di `PRAGMA user_version`).
/// Setiap perubahan schema = naikkan angka ini + satu langkah baru di `migrate`.
pub const SCHEMA_VERSION: i64 = 1;

/// Buka database aplikasi: buat tabel kalau belum ada, backup kalau perlu migrasi, lalu migrasi.
pub fn init_db(path: &Path) -> Result<Connection> {
    open_db(path, true)
}

/// Seperti `init_db`, dengan pilihan tanpa backup sebelum migrasi
/// (untuk salinan sementara saat membaca file backup `.db`).
pub(crate) fn open_db(path: &Path, backup_before_migrating: bool) -> Result<Connection> {
    let mut conn = Connection::open(path)?;
    // Schema versi 0 (bentuk awal tabel). Kolom baru ditambahkan lewat migrasi di bawah,
    // supaya database lama dan database baru melewati jalur yang sama.
    conn.execute_batch(
        "CREATE TABLE IF NOT EXISTS books (
            id          INTEGER PRIMARY KEY AUTOINCREMENT,
            isbn        TEXT,
            title       TEXT NOT NULL,
            author      TEXT,
            publisher   TEXT,
            year        INTEGER,
            pages       INTEGER,
            genre       TEXT,
            cover_url   TEXT,
            description TEXT,
            status      TEXT DEFAULT 'unread',
            rating      INTEGER,
            notes       TEXT,
            created_at  DATETIME DEFAULT CURRENT_TIMESTAMP,
            updated_at  DATETIME DEFAULT CURRENT_TIMESTAMP
        );",
    )?;
    if backup_before_migrating {
        backup_before_migration(&conn, path);
    }
    migrate(&mut conn)?;
    Ok(conn)
}

/// Kalau database lama yang berisi data akan dimigrasi, salin dulu ke
/// `backup/sebelum-migrasi-v<versi>_<tanggal>.db`. Gagal backup tidak menghentikan aplikasi.
fn backup_before_migration(conn: &Connection, path: &Path) {
    let version: i64 = conn.query_row("PRAGMA user_version", [], |r| r.get(0)).unwrap_or(SCHEMA_VERSION);
    let count: i64 = conn.query_row("SELECT COUNT(*) FROM books", [], |r| r.get(0)).unwrap_or(0);
    if version < SCHEMA_VERSION && count > 0 {
        if let Err(e) = backup_with_prefix(conn, path, &format!("sebelum-migrasi-v{version}")) {
            eprintln!("Backup sebelum migrasi gagal: {e}");
        }
    }
}

pub(crate) fn migrate(conn: &mut Connection) -> Result<()> {
    let version: i64 = conn.query_row("PRAGMA user_version", [], |r| r.get(0))?;

    if version < 1 {
        let tx = conn.transaction()?;
        migrate_v1_series(&tx)?;
        tx.execute_batch("PRAGMA user_version = 1")?;
        tx.commit()?;
    }

    // Contoh migrasi berikutnya:
    // if version < 2 { let tx = conn.transaction()?; ...; tx.execute_batch("PRAGMA user_version = 2")?; tx.commit()?; }

    Ok(())
}

/// v1: kolom `series` + `volume`, lalu isi otomatis dari judul buku yang sudah ada.
fn migrate_v1_series(tx: &Transaction) -> Result<()> {
    tx.execute_batch(
        "ALTER TABLE books ADD COLUMN series TEXT;
         ALTER TABLE books ADD COLUMN volume REAL;
         CREATE INDEX IF NOT EXISTS idx_books_series ON books(series COLLATE NOCASE, volume);",
    )?;

    let rows: Vec<(i64, String)> = {
        let mut stmt = tx.prepare("SELECT id, title FROM books ORDER BY id")?;
        let rows = stmt
            .query_map([], |r| Ok((r.get(0)?, r.get(1)?)))?
            .collect::<Result<Vec<_>>>()?;
        rows
    };

    let parsed: Vec<(i64, String, f64)> = rows
        .iter()
        .filter_map(|(id, title)| parse_series(title).map(|(s, v)| (*id, s, v)))
        .collect();

    // Satu seri bisa tertulis dengan huruf besar/kecil berbeda
    // ("Classroom of The Elite" vs "Classroom of the Elite").
    // Pakai penulisan yang paling sering muncul; kalau seri, pakai yang muncul duluan.
    let mut casing: HashMap<String, Vec<(String, usize)>> = HashMap::new();
    for (_, s, _) in &parsed {
        let variants = casing.entry(s.to_lowercase()).or_default();
        match variants.iter_mut().find(|(v, _)| v == s) {
            Some((_, n)) => *n += 1,
            None => variants.push((s.clone(), 1)),
        }
    }
    let canonical: HashMap<String, String> = casing
        .into_iter()
        .map(|(key, variants)| {
            let best = variants
                .iter()
                .fold(&variants[0], |best, cur| if cur.1 > best.1 { cur } else { best });
            (key, best.0.clone())
        })
        .collect();

    // updated_at sengaja tidak diubah: ini pengisian data otomatis, bukan edit oleh user.
    let mut update = tx.prepare("UPDATE books SET series = ?1, volume = ?2 WHERE id = ?3")?;
    for (id, s, v) in &parsed {
        update.execute(params![canonical[&s.to_lowercase()], v, id])?;
    }
    Ok(())
}
