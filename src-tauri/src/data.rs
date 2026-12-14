//! Backup, export (JSON/CSV) dan import (JSON) koleksi.
//!
//! Semua fungsi di sini hanya butuh `rusqlite::Connection`, tanpa Tauri,
//! supaya bisa diuji langsung. Dialog file & command Tauri ada di `commands.rs`.

use crate::commands::{normalize_series, row_to_book, validate, SELECT_COLUMNS};
use crate::db::{migrate, open_db, SCHEMA_VERSION};
use crate::models::Book;
use rusqlite::{params, Connection, DatabaseName, OpenFlags};
use serde::{Deserialize, Serialize};
use std::collections::{HashMap, HashSet};
use std::fs;
use std::io::Read;
use std::path::{Path, PathBuf};

/// Folder backup, dibuat di sebelah `books.db`.
pub const BACKUP_DIR: &str = "backup";
/// Backup manual (`books_*.db`) yang disimpan; yang lebih lama dihapus otomatis.
/// Backup otomatis (sebelum migrasi / import) tidak ikut dihapus.
pub const KEEP_MANUAL_BACKUPS: usize = 5;
/// Versi format file export JSON. Naikkan kalau struktur file berubah.
pub const EXPORT_FORMAT_VERSION: u32 = 1;

// ---------------------------------------------------------------- waktu

/// Waktu lokal dari SQLite (supaya tidak perlu crate tanggal tambahan).
pub fn local_time(conn: &Connection, fmt: &str) -> Result<String, String> {
    conn.query_row("SELECT strftime(?1, 'now', 'localtime')", [fmt], |r| r.get(0))
        .map_err(|e| e.to_string())
}

// ---------------------------------------------------------------- backup

pub fn backup_dir(db_path: &Path) -> PathBuf {
    db_path
        .parent()
        .map(|p| p.join(BACKUP_DIR))
        .unwrap_or_else(|| PathBuf::from(BACKUP_DIR))
}

/// Salin database ke `backup/<prefix>_<tanggal>.db` memakai `VACUUM INTO`
/// (aman walaupun koneksi sedang terbuka). Mengembalikan path file backup.
pub fn backup_with_prefix(conn: &Connection, db_path: &Path, prefix: &str) -> Result<PathBuf, String> {
    let dir = backup_dir(db_path);
    fs::create_dir_all(&dir).map_err(|e| format!("Gagal membuat folder backup: {e}"))?;
    let stamp = local_time(conn, "%Y-%m-%d_%H%M%S")?;

    let mut dest = dir.join(format!("{prefix}_{stamp}.db"));
    let mut n = 2;
    while dest.exists() {
        dest = dir.join(format!("{prefix}_{stamp}_{n}.db"));
        n += 1;
    }
    conn.execute("VACUUM INTO ?1", [dest.to_string_lossy().to_string()])
        .map_err(|e| format!("Gagal membuat backup: {e}"))?;
    Ok(dest)
}

/// Backup manual dari tombol "Backup sekarang", lalu hapus backup manual lama.
pub fn backup_manual(conn: &Connection, db_path: &Path) -> Result<PathBuf, String> {
    let dest = backup_with_prefix(conn, db_path, "books")?;
    prune_manual_backups(&backup_dir(db_path), KEEP_MANUAL_BACKUPS);
    Ok(dest)
}

fn prune_manual_backups(dir: &Path, keep: usize) {
    let Ok(entries) = fs::read_dir(dir) else { return };
    let mut names: Vec<PathBuf> = entries
        .filter_map(|e| e.ok().map(|e| e.path()))
        .filter(|p| {
            p.file_name()
                .and_then(|n| n.to_str())
                .map(|n| n.starts_with("books_") && n.ends_with(".db"))
                .unwrap_or(false)
        })
        .collect();
    // Nama berisi tanggal (YYYY-MM-DD_HHMMSS), jadi urutan nama = urutan waktu.
    names.sort();
    if names.len() > keep {
        for old in &names[..names.len() - keep] {
            let _ = fs::remove_file(old);
        }
    }
}

// ---------------------------------------------------------------- export

#[derive(Serialize, Deserialize)]
pub struct ExportFile {
    pub app: String,
    pub format_version: u32,
    pub schema_version: i64,
    pub exported_at: String,
    pub book_count: usize,
    pub books: Vec<Book>,
}

pub fn all_books(conn: &Connection) -> Result<Vec<Book>, String> {
    let mut stmt = conn
        .prepare(&format!("{SELECT_COLUMNS} ORDER BY id"))
        .map_err(|e| e.to_string())?;
    let books = stmt
        .query_map([], row_to_book)
        .map_err(|e| e.to_string())?
        .collect::<Result<Vec<_>, _>>()
        .map_err(|e| e.to_string())?;
    Ok(books)
}

pub fn export_json(conn: &Connection) -> Result<String, String> {
    let books = all_books(conn)?;
    let file = ExportFile {
        app: "book_manager".into(),
        format_version: EXPORT_FORMAT_VERSION,
        schema_version: SCHEMA_VERSION,
        exported_at: local_time(conn, "%Y-%m-%d %H:%M:%S")?,
        book_count: books.len(),
        books,
    };
    serde_json::to_string_pretty(&file).map_err(|e| e.to_string())
}

fn csv_field(value: &str) -> String {
    if value.contains([',', '"', '\n', '\r']) {
        format!("\"{}\"", value.replace('"', "\"\""))
    } else {
        value.to_string()
    }
}

fn format_volume(v: f64) -> String {
    if v.fract() == 0.0 { format!("{}", v as i64) } else { format!("{v}") }
}

fn status_label(s: &str) -> &str {
    match s {
        "unread" => "Belum Dibaca",
        "reading" => "Sedang Dibaca",
        "finished" => "Selesai",
        other => other,
    }
}

/// CSV untuk dibuka di Excel / Google Sheets (bukan untuk import balik — pakai JSON).
/// Diawali BOM UTF-8 supaya huruf non-ASCII tampil benar di Excel.
pub fn export_csv(conn: &Connection) -> Result<String, String> {
    let books = all_books(conn)?;
    let header = [
        "Judul", "Seri", "Volume", "Penulis", "Penerbit", "Tahun", "Halaman", "Genre", "ISBN",
        "Status", "Rating", "Catatan", "Deskripsi", "Cover", "Ditambahkan", "Diubah",
    ];
    let mut out = String::from("\u{FEFF}");
    out.push_str(&header.join(","));
    out.push_str("\r\n");

    let opt = |s: &Option<String>| s.clone().unwrap_or_default();
    let num = |n: Option<i32>| n.map(|v| v.to_string()).unwrap_or_default();
    for b in &books {
        // Cover dari file (data URL base64) bisa ratusan KB — tidak dimasukkan ke CSV.
        let cover = match &b.cover_url {
            Some(c) if c.starts_with("data:") => "(gambar lokal)".to_string(),
            other => opt(other),
        };
        let row = [
            b.title.clone(),
            opt(&b.series),
            b.volume.map(format_volume).unwrap_or_default(),
            opt(&b.author),
            opt(&b.publisher),
            num(b.year),
            num(b.pages),
            opt(&b.genre),
            opt(&b.isbn),
            status_label(&b.status).to_string(),
            num(b.rating),
            opt(&b.notes),
            opt(&b.description),
            cover,
            opt(&b.created_at),
            opt(&b.updated_at),
        ];
        out.push_str(&row.iter().map(|f| csv_field(f)).collect::<Vec<_>>().join(","));
        out.push_str("\r\n");
    }
    Ok(out)
}

// ---------------------------------------------------------------- import

#[derive(Debug, Serialize, Clone)]
pub struct ImportPreview {
    pub path: String,
    pub total: usize,
    pub new_count: usize,
    pub same_count: usize,
    /// Judul buku yang sudah ada tetapi isinya berbeda dengan file.
    pub changed: Vec<String>,
    /// "Judul: alasan" untuk entri yang akan dilewati.
    pub invalid: Vec<String>,
    pub exported_at: Option<String>,
    /// "json" (file export) atau "db" (file backup).
    pub source: String,
}

#[derive(Debug, Serialize, Clone, PartialEq)]
pub struct ImportResult {
    pub added: usize,
    pub updated: usize,
    pub skipped: usize,
    pub backup_path: String,
}

#[derive(Debug, PartialEq)]
enum Plan {
    New,
    Same,
    Changed(i64),
    Invalid(String),
}

/// Baca file import: export JSON (`ExportFile` atau array buku polos) atau file backup `.db`.
pub fn read_import_file(path: &Path) -> Result<(Vec<Book>, Option<String>), String> {
    if is_sqlite_file(path) {
        return read_books_from_db(path).map(|b| (b, None));
    }
    let text = fs::read_to_string(path).map_err(|e| format!("Gagal membaca file: {e}"))?;
    let text = text.trim_start_matches('\u{FEFF}');
    if let Ok(file) = serde_json::from_str::<ExportFile>(text) {
        if file.format_version > EXPORT_FORMAT_VERSION {
            return Err(format!(
                "File ini dibuat oleh versi aplikasi yang lebih baru (format {}). Perbarui aplikasi dulu.",
                file.format_version
            ));
        }
        return Ok((file.books, Some(file.exported_at)));
    }
    serde_json::from_str::<Vec<Book>>(text)
        .map(|books| (books, None))
        .map_err(|e| format!("File bukan export Book Manager yang valid: {e}"))
}

fn clean(s: &Option<String>) -> Option<String> {
    s.as_deref().map(str::trim).filter(|s| !s.is_empty()).map(str::to_string)
}

fn title_key(t: &str) -> String {
    t.trim().to_lowercase()
}

/// Isi yang dibandingkan saat import (tanpa id & timestamp).
fn same_content(a: &Book, b: &Book) -> bool {
    clean(&a.isbn) == clean(&b.isbn)
        && a.title.trim() == b.title.trim()
        && clean(&a.author) == clean(&b.author)
        && clean(&a.publisher) == clean(&b.publisher)
        && a.year == b.year
        && a.pages == b.pages
        && clean(&a.genre) == clean(&b.genre)
        && clean(&a.cover_url) == clean(&b.cover_url)
        && clean(&a.description) == clean(&b.description)
        && a.status == b.status
        && a.rating == b.rating
        && clean(&a.notes) == clean(&b.notes)
        && clean(&a.series).map(|s| s.to_lowercase()) == clean(&b.series).map(|s| s.to_lowercase())
        && a.volume.map(|v| (v * 1000.0).round() as i64) == b.volume.map(|v| (v * 1000.0).round() as i64)
}

/// Tentukan nasib setiap buku di file: baru / sama / berubah / tidak valid.
/// Buku dicocokkan lewat ISBN dulu, kalau ISBN kosong lewat judul (tanpa beda huruf besar/kecil).
fn plan_import(conn: &Connection, incoming: &[Book]) -> Result<Vec<Plan>, String> {
    let existing = all_books(conn)?;
    let mut by_isbn: HashMap<String, &Book> = HashMap::new();
    let mut by_title: HashMap<String, &Book> = HashMap::new();
    for b in &existing {
        if let Some(i) = clean(&b.isbn) {
            by_isbn.entry(i).or_insert(b);
        }
        by_title.entry(title_key(&b.title)).or_insert(b);
    }

    let mut seen: HashSet<String> = HashSet::new();
    let mut plans = Vec::with_capacity(incoming.len());
    for b in incoming {
        if let Err(e) = validate(b) {
            plans.push(Plan::Invalid(e));
            continue;
        }
        let key = clean(&b.isbn).map(|i| format!("isbn:{i}")).unwrap_or_else(|| format!("title:{}", title_key(&b.title)));
        if !seen.insert(key) {
            plans.push(Plan::Invalid("muncul lebih dari sekali di file".into()));
            continue;
        }
        let found = clean(&b.isbn)
            .and_then(|i| by_isbn.get(&i).copied())
            .or_else(|| by_title.get(&title_key(&b.title)).copied());
        plans.push(match found {
            None => Plan::New,
            Some(e) if same_content(e, b) => Plan::Same,
            Some(e) => Plan::Changed(e.id.unwrap_or_default()),
        });
    }
    Ok(plans)
}

pub fn preview_import(conn: &Connection, path: &Path) -> Result<ImportPreview, String> {
    let (books, exported_at) = read_import_file(path)?;
    let plans = plan_import(conn, &books)?;
    let mut p = ImportPreview {
        path: path.to_string_lossy().to_string(),
        total: books.len(),
        new_count: 0,
        same_count: 0,
        changed: vec![],
        invalid: vec![],
        exported_at,
        source: if is_sqlite_file(path) { "db" } else { "json" }.into(),
    };
    for (b, plan) in books.iter().zip(&plans) {
        match plan {
            Plan::New => p.new_count += 1,
            Plan::Same => p.same_count += 1,
            Plan::Changed(_) => p.changed.push(b.title.clone()),
            Plan::Invalid(why) => p.invalid.push(format!("{}: {why}", if b.title.trim().is_empty() { "(tanpa judul)" } else { &b.title })),
        }
    }
    Ok(p)
}

/// Jalankan import dalam satu transaksi. Backup otomatis dibuat dulu.
/// `update_changed = false` → hanya menambah buku baru.
pub fn apply_import(conn: &mut Connection, db_path: &Path, path: &Path, update_changed: bool) -> Result<ImportResult, String> {
    let (books, _) = read_import_file(path)?;
    let plans = plan_import(conn, &books)?;
    let backup = backup_with_prefix(conn, db_path, "sebelum-import")?;

    let tx = conn.transaction().map_err(|e| e.to_string())?;
    let (mut added, mut updated, mut skipped) = (0, 0, 0);
    for (mut b, plan) in books.into_iter().zip(plans) {
        match plan {
            Plan::New => {
                b.isbn = clean(&b.isbn);
                normalize_series(&tx, &mut b)?;
                tx.execute(
                    "INSERT INTO books (isbn, title, author, publisher, year, pages, genre, cover_url, description,
                        status, rating, notes, series, volume, created_at, updated_at)
                     VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8, ?9, ?10, ?11, ?12, ?13, ?14,
                        COALESCE(?15, CURRENT_TIMESTAMP), CURRENT_TIMESTAMP)",
                    params![
                        b.isbn, b.title.trim(), b.author, b.publisher, b.year, b.pages, b.genre, b.cover_url,
                        b.description, b.status, b.rating, b.notes, b.series, b.volume, b.created_at
                    ],
                )
                .map_err(|e| e.to_string())?;
                added += 1;
            }
            Plan::Changed(id) if update_changed => {
                b.id = Some(id);
                b.isbn = clean(&b.isbn);
                normalize_series(&tx, &mut b)?;
                tx.execute(
                    "UPDATE books SET isbn=?1, title=?2, author=?3, publisher=?4, year=?5, pages=?6, genre=?7,
                        cover_url=?8, description=?9, status=?10, rating=?11, notes=?12, series=?13, volume=?14,
                        updated_at=CURRENT_TIMESTAMP WHERE id=?15",
                    params![
                        b.isbn, b.title.trim(), b.author, b.publisher, b.year, b.pages, b.genre, b.cover_url,
                        b.description, b.status, b.rating, b.notes, b.series, b.volume, id
                    ],
                )
                .map_err(|e| e.to_string())?;
                updated += 1;
            }
            _ => skipped += 1,
        }
    }
    tx.commit().map_err(|e| e.to_string())?;
    Ok(ImportResult { added, updated, skipped, backup_path: backup.to_string_lossy().to_string() })
}

// ---------------------------------------------------------------- file backup .db (pulihkan & import)

/// Ringkasan file backup sebelum dipulihkan.
#[derive(Debug, Serialize, Clone)]
pub struct BackupInfo {
    pub path: String,
    pub book_count: usize,
    pub schema_version: i64,
    /// Jumlah buku di koleksi sekarang, untuk perbandingan di dialog.
    pub current_count: usize,
}

#[derive(Debug, Serialize, Clone)]
pub struct RestoreResult {
    pub book_count: usize,
    pub backup_path: String,
}

fn is_sqlite_file(path: &Path) -> bool {
    let mut head = [0u8; 16];
    fs::File::open(path)
        .and_then(|mut f| f.read_exact(&mut head))
        .map(|_| &head == b"SQLite format 3\0")
        .unwrap_or(false)
}

/// Pastikan file adalah database Book Manager yang utuh dan tidak lebih baru dari aplikasi.
/// Dibuka read-only, jadi file tidak berubah. Mengembalikan (versi schema, jumlah buku).
pub fn inspect_backup(path: &Path) -> Result<(i64, usize), String> {
    if !is_sqlite_file(path) {
        return Err("File ini bukan database Book Manager (.db).".into());
    }
    let conn = Connection::open_with_flags(path, OpenFlags::SQLITE_OPEN_READ_ONLY)
        .map_err(|e| format!("Gagal membuka file backup: {e}"))?;
    let ok: String = conn
        .query_row("PRAGMA integrity_check", [], |r| r.get(0))
        .map_err(|e| format!("File backup rusak: {e}"))?;
    if ok != "ok" {
        return Err(format!("File backup rusak: {ok}"));
    }
    let has_books: bool = conn
        .query_row("SELECT COUNT(*) > 0 FROM pragma_table_info('books') WHERE name = 'title'", [], |r| r.get(0))
        .map_err(|e| e.to_string())?;
    if !has_books {
        return Err("File ini database SQLite, tetapi bukan database Book Manager.".into());
    }
    let version: i64 = conn.query_row("PRAGMA user_version", [], |r| r.get(0)).map_err(|e| e.to_string())?;
    if version > SCHEMA_VERSION {
        return Err(format!(
            "Backup ini dibuat oleh versi aplikasi yang lebih baru (schema v{version}). Perbarui aplikasi dulu."
        ));
    }
    let count: i64 = conn.query_row("SELECT COUNT(*) FROM books", [], |r| r.get(0)).map_err(|e| e.to_string())?;
    Ok((version, count as usize))
}

/// Baca semua buku dari file `.db` tanpa mengubahnya: salin ke file sementara,
/// migrasikan salinan itu ke schema terbaru, lalu baca.
fn read_books_from_db(path: &Path) -> Result<Vec<Book>, String> {
    inspect_backup(path)?;
    let nanos = std::time::SystemTime::now()
        .duration_since(std::time::UNIX_EPOCH)
        .map(|d| d.as_nanos())
        .unwrap_or_default();
    let tmp = std::env::temp_dir().join(format!("book_manager_baca_{}_{nanos}.db", std::process::id()));
    fs::copy(path, &tmp).map_err(|e| format!("Gagal membaca file backup: {e}"))?;
    let result = open_db(&tmp, false)
        .map_err(|e| format!("Gagal membaca file backup: {e}"))
        .and_then(|conn| all_books(&conn));
    let _ = fs::remove_file(&tmp);
    result
}

fn same_file(a: &Path, b: &Path) -> bool {
    match (fs::canonicalize(a), fs::canonicalize(b)) {
        (Ok(x), Ok(y)) => x == y,
        _ => false,
    }
}

/// Ganti seluruh isi database dengan isi file backup.
/// Isi sekarang disalin dulu ke `backup/sebelum-pulihkan_<tanggal>.db`.
/// Backup dari schema lama otomatis dimigrasi ke schema terbaru.
pub fn restore_backup(conn: &mut Connection, db_path: &Path, src: &Path) -> Result<RestoreResult, String> {
    if same_file(src, db_path) {
        return Err("Itu database yang sedang dipakai. Pilih file dari folder backup.".into());
    }
    inspect_backup(src)?;
    let backup = backup_with_prefix(conn, db_path, "sebelum-pulihkan")?;
    conn.restore(DatabaseName::Main, src, None::<fn(rusqlite::backup::Progress)>)
        .map_err(|e| format!("Gagal memulihkan: {e}"))?;
    migrate(conn).map_err(|e| format!("Backup dipulihkan, tetapi migrasi gagal: {e}"))?;
    let count: i64 = conn.query_row("SELECT COUNT(*) FROM books", [], |r| r.get(0)).map_err(|e| e.to_string())?;
    Ok(RestoreResult { book_count: count as usize, backup_path: backup.to_string_lossy().to_string() })
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::db::init_db;

    fn temp_dir(name: &str) -> PathBuf {
        let d = std::env::temp_dir().join(format!("bm_test_{name}_{}", std::process::id()));
        let _ = fs::remove_dir_all(&d);
        fs::create_dir_all(&d).unwrap();
        d
    }

    fn seed(conn: &Connection) {
        let rows = [
            ("Hyouka 1 : Hyouka", Some("9786235467269"), "finished", Some("Hyouka"), Some(1.0)),
            ("Hyouka 2 : Credit Roll Of The Fool", Some("9786026383501"), "finished", Some("Hyouka"), Some(2.0)),
            ("Classroom of the Elite 04.5", None, "unread", Some("Classroom of the Elite"), Some(4.5)),
            ("Wee!!!", None, "reading", None, None),
        ];
        for (t, isbn, st, s, v) in rows {
            conn.execute(
                "INSERT INTO books (title, isbn, status, series, volume, notes) VALUES (?1, ?2, ?3, ?4, ?5, ?6)",
                params![t, isbn, st, s, v, "catatan, dengan \"kutip\""],
            )
            .unwrap();
        }
    }

    #[test]
    fn backup_manual_menyimpan_5_terakhir() {
        let dir = temp_dir("backup");
        let db = dir.join("books.db");
        let conn = init_db(&db).unwrap();
        seed(&conn);
        for _ in 0..7 {
            backup_manual(&conn, &db).unwrap();
        }
        let files: Vec<_> = fs::read_dir(backup_dir(&db)).unwrap().collect();
        assert_eq!(files.len(), KEEP_MANUAL_BACKUPS);
        // file backup adalah database yang valid dengan isi yang sama
        let latest = fs::read_dir(backup_dir(&db)).unwrap().map(|e| e.unwrap().path()).max().unwrap();
        let b = Connection::open(latest).unwrap();
        assert_eq!(b.query_row("SELECT COUNT(*) FROM books", [], |r| r.get::<_, i64>(0)).unwrap(), 4);
    }

    #[test]
    fn export_json_lalu_import_ke_db_kosong() {
        let dir = temp_dir("roundtrip");
        let src_db = dir.join("src.db");
        let src = init_db(&src_db).unwrap();
        seed(&src);
        let json_path = dir.join("export.json");
        fs::write(&json_path, export_json(&src).unwrap()).unwrap();

        // DB sumber vs file sendiri: semua sama
        let p = preview_import(&src, &json_path).unwrap();
        assert_eq!((p.total, p.new_count, p.same_count, p.changed.len()), (4, 0, 4, 0));

        // DB kosong: semua baru, created_at ikut terbawa
        let dst_db = dir.join("dst.db");
        let mut dst = init_db(&dst_db).unwrap();
        let r = apply_import(&mut dst, &dst_db, &json_path, false).unwrap();
        assert_eq!((r.added, r.updated, r.skipped), (4, 0, 0));
        assert!(Path::new(&r.backup_path).exists());
        let p = preview_import(&dst, &json_path).unwrap();
        assert_eq!(p.same_count, 4);
        let a = all_books(&src).unwrap();
        let b = all_books(&dst).unwrap();
        assert_eq!(a.iter().map(|x| &x.created_at).collect::<Vec<_>>(), b.iter().map(|x| &x.created_at).collect::<Vec<_>>());
        assert_eq!(b[2].volume, Some(4.5));

        // Import kedua kali tidak menggandakan apa pun
        let r = apply_import(&mut dst, &dst_db, &json_path, true).unwrap();
        assert_eq!((r.added, r.updated, r.skipped), (0, 0, 4));
        assert_eq!(all_books(&dst).unwrap().len(), 4);
    }

    #[test]
    fn import_buku_berubah_hanya_diperbarui_kalau_diminta() {
        let dir = temp_dir("changed");
        let db = dir.join("books.db");
        let mut conn = init_db(&db).unwrap();
        seed(&conn);
        let mut file: ExportFile = serde_json::from_str(&export_json(&conn).unwrap()).unwrap();
        file.books[3].status = "finished".into(); // Wee!!! (tanpa ISBN → dicocokkan lewat judul)
        file.books[0].rating = Some(5); // Hyouka 1 (dicocokkan lewat ISBN)
        let mut extra = file.books[0].clone();
        extra.title = "Hyouka 7".into();
        extra.isbn = None;
        extra.volume = Some(7.0);
        file.books.push(extra);
        let mut bad = file.books[1].clone();
        bad.title = "   ".into();
        file.books.push(bad);
        let path = dir.join("ubah.json");
        fs::write(&path, serde_json::to_string(&file).unwrap()).unwrap();

        let p = preview_import(&conn, &path).unwrap();
        assert_eq!((p.new_count, p.same_count), (1, 2));
        assert_eq!(p.changed, vec!["Hyouka 1 : Hyouka".to_string(), "Wee!!!".to_string()]);
        assert_eq!(p.invalid.len(), 1);

        let r = apply_import(&mut conn, &db, &path, false).unwrap();
        assert_eq!((r.added, r.updated), (1, 0));
        assert_eq!(all_books(&conn).unwrap()[3].status, "reading");

        let r = apply_import(&mut conn, &db, &path, true).unwrap();
        assert_eq!((r.added, r.updated), (0, 2));
        let books = all_books(&conn).unwrap();
        assert_eq!(books[3].status, "finished");
        assert_eq!(books[0].rating, Some(5));
        assert_eq!(books.len(), 5);
    }

    #[test]
    fn file_rusak_ditolak() {
        let dir = temp_dir("rusak");
        let db = dir.join("books.db");
        let conn = init_db(&db).unwrap();
        let path = dir.join("x.json");
        fs::write(&path, "{\"bukan\": \"export\"}").unwrap();
        assert!(preview_import(&conn, &path).is_err());
        let newer = serde_json::json!({"app":"book_manager","format_version":99,"schema_version":9,"exported_at":"x","book_count":0,"books":[]});
        fs::write(&path, newer.to_string()).unwrap();
        assert!(preview_import(&conn, &path).unwrap_err().contains("lebih baru"));
    }

    #[test]
    fn csv_untuk_excel() {
        let dir = temp_dir("csv");
        let conn = init_db(&dir.join("books.db")).unwrap();
        seed(&conn);
        let csv = export_csv(&conn).unwrap();
        assert!(csv.starts_with('\u{FEFF}'));
        let lines: Vec<&str> = csv.trim_end().split("\r\n").collect();
        assert_eq!(lines.len(), 5);
        assert!(lines[1].contains("\"catatan, dengan \"\"kutip\"\"\""));
        assert!(lines[3].contains(",4.5,"));
        assert!(lines[1].contains("Selesai"));
    }

    #[test]
    fn backup_otomatis_sebelum_migrasi() {
        let dir = temp_dir("migrasi");
        let db = dir.join("books.db");
        {
            // Buat DB versi 0 (tanpa kolom series/volume) yang berisi data
            let c = Connection::open(&db).unwrap();
            c.execute_batch(
                "CREATE TABLE books (id INTEGER PRIMARY KEY AUTOINCREMENT, isbn TEXT, title TEXT NOT NULL,
                 author TEXT, publisher TEXT, year INTEGER, pages INTEGER, genre TEXT, cover_url TEXT,
                 description TEXT, status TEXT DEFAULT 'unread', rating INTEGER, notes TEXT,
                 created_at DATETIME DEFAULT CURRENT_TIMESTAMP, updated_at DATETIME DEFAULT CURRENT_TIMESTAMP);
                 INSERT INTO books (title) VALUES ('Hyouka 1 : Hyouka');",
            )
            .unwrap();
        }
        init_db(&db).unwrap();
        let names: Vec<String> = fs::read_dir(backup_dir(&db))
            .unwrap()
            .map(|e| e.unwrap().file_name().to_string_lossy().to_string())
            .collect();
        assert_eq!(names.len(), 1);
        assert!(names[0].starts_with("sebelum-migrasi-v0_"));
        // Backup berisi versi lama (belum ada kolom series)
        let b = Connection::open(backup_dir(&db).join(&names[0])).unwrap();
        let v: i64 = b.query_row("PRAGMA user_version", [], |r| r.get(0)).unwrap();
        assert_eq!(v, 0);
        // Dibuka lagi: sudah versi terbaru, tidak ada backup baru
        init_db(&db).unwrap();
        assert_eq!(fs::read_dir(backup_dir(&db)).unwrap().count(), 1);
    }

    fn titles(conn: &Connection) -> Vec<String> {
        all_books(conn).unwrap().into_iter().map(|b| b.title).collect()
    }

    #[test]
    fn pulihkan_dari_backup_mengembalikan_isi_persis() {
        let dir = temp_dir("pulihkan");
        let db = dir.join("books.db");
        let mut conn = init_db(&db).unwrap();
        seed(&conn);
        let before = titles(&conn);
        let backup = backup_manual(&conn, &db).unwrap();

        // Setelah backup: hapus satu, tambah satu, ubah satu
        conn.execute("DELETE FROM books WHERE title = 'Wee!!!'", []).unwrap();
        conn.execute("INSERT INTO books (title) VALUES ('Buku Baru')", []).unwrap();
        conn.execute("UPDATE books SET status = 'finished' WHERE title LIKE 'Classroom%'", []).unwrap();

        let (v, n) = inspect_backup(&backup).unwrap();
        assert_eq!((v, n), (SCHEMA_VERSION, 4));
        let r = restore_backup(&mut conn, &db, &backup).unwrap();
        assert_eq!(r.book_count, 4);
        assert_eq!(titles(&conn), before);
        assert_eq!(all_books(&conn).unwrap()[2].status, "unread");
        // Isi sebelum dipulihkan tersimpan
        let pre = Connection::open(&r.backup_path).unwrap();
        assert!(titles(&pre).contains(&"Buku Baru".to_string()));
        assert!(Path::new(&r.backup_path).file_name().unwrap().to_string_lossy().starts_with("sebelum-pulihkan_"));
        // Koneksi tetap bisa dipakai menulis setelah dipulihkan
        conn.execute("INSERT INTO books (title) VALUES ('Setelah Pulih')", []).unwrap();
    }

    #[test]
    fn pulihkan_backup_schema_lama_ikut_dimigrasi() {
        let dir = temp_dir("pulihkan_v0");
        let old = dir.join("lama.db");
        {
            let c = Connection::open(&old).unwrap();
            c.execute_batch(
                "CREATE TABLE books (id INTEGER PRIMARY KEY AUTOINCREMENT, isbn TEXT, title TEXT NOT NULL,
                 author TEXT, publisher TEXT, year INTEGER, pages INTEGER, genre TEXT, cover_url TEXT,
                 description TEXT, status TEXT DEFAULT 'unread', rating INTEGER, notes TEXT,
                 created_at DATETIME DEFAULT CURRENT_TIMESTAMP, updated_at DATETIME DEFAULT CURRENT_TIMESTAMP);
                 INSERT INTO books (title) VALUES ('Eighty Six Ep. 3 : Run Through the Battlefront');",
            )
            .unwrap();
        }
        let db = dir.join("books.db");
        let mut conn = init_db(&db).unwrap();
        seed(&conn);
        assert_eq!(inspect_backup(&old).unwrap(), (0, 1));
        restore_backup(&mut conn, &db, &old).unwrap();
        let v: i64 = conn.query_row("PRAGMA user_version", [], |r| r.get(0)).unwrap();
        assert_eq!(v, SCHEMA_VERSION);
        let b = &all_books(&conn).unwrap()[0];
        assert_eq!((b.series.as_deref(), b.volume), (Some("Eighty Six"), Some(3.0)));
        // File backup lama tidak ikut berubah
        assert_eq!(inspect_backup(&old).unwrap().0, 0);
    }

    #[test]
    fn pulihkan_menolak_file_yang_salah() {
        let dir = temp_dir("pulihkan_tolak");
        let db = dir.join("books.db");
        let mut conn = init_db(&db).unwrap();
        seed(&conn);
        // database yang sedang dipakai
        assert!(restore_backup(&mut conn, &db, &db).unwrap_err().contains("sedang dipakai"));
        // bukan SQLite
        let txt = dir.join("bukan.db");
        fs::write(&txt, "halo").unwrap();
        assert!(inspect_backup(&txt).unwrap_err().contains("bukan database"));
        // SQLite tapi bukan Book Manager
        let other = dir.join("lain.db");
        Connection::open(&other).unwrap().execute_batch("CREATE TABLE x (a);").unwrap();
        assert!(inspect_backup(&other).unwrap_err().contains("bukan database Book Manager"));
        // schema lebih baru
        let newer = dir.join("baru.db");
        fs::copy(&db, &newer).unwrap();
        Connection::open(&newer).unwrap().execute_batch("PRAGMA user_version = 99;").unwrap();
        assert!(inspect_backup(&newer).unwrap_err().contains("lebih baru"));
        // gagal = koleksi tidak berubah, tidak ada backup "sebelum-pulihkan"
        assert!(restore_backup(&mut conn, &db, &newer).is_err());
        assert_eq!(all_books(&conn).unwrap().len(), 4);
        assert!(!backup_dir(&db).exists());
    }

    #[test]
    fn import_gabungkan_dari_file_backup_db() {
        let dir = temp_dir("import_db");
        let db = dir.join("books.db");
        let mut conn = init_db(&db).unwrap();
        seed(&conn);
        let backup = backup_manual(&conn, &db).unwrap();
        conn.execute("DELETE FROM books WHERE title = 'Wee!!!'", []).unwrap();
        conn.execute("INSERT INTO books (title) VALUES ('Buku Baru')", []).unwrap();

        let p = preview_import(&conn, &backup).unwrap();
        assert_eq!((p.source.as_str(), p.total, p.new_count, p.same_count), ("db", 4, 1, 3));
        let r = apply_import(&mut conn, &db, &backup, false).unwrap();
        assert_eq!(r.added, 1);
        // Menggabungkan: buku yang ditambahkan setelah backup tetap ada
        let t = titles(&conn);
        assert!(t.contains(&"Wee!!!".to_string()) && t.contains(&"Buku Baru".to_string()));
        // File backup tidak berubah dan tidak ada file sementara yang tertinggal di folder backup
        assert_eq!(inspect_backup(&backup).unwrap().1, 4);
    }

    /// Uji dengan database asli: BOOK_MANAGER_TEST_DB=/path/books.db cargo test -- --ignored
    #[test]
    #[ignore]
    fn db_asli_export_import_bolak_balik() {
        let src = std::env::var("BOOK_MANAGER_TEST_DB").expect("set BOOK_MANAGER_TEST_DB");
        let dir = temp_dir("asli");
        let db = dir.join("books.db");
        fs::copy(&src, &db).unwrap();
        let conn = init_db(&db).unwrap();
        let n = all_books(&conn).unwrap().len();
        let json = dir.join("export.json");
        fs::write(&json, export_json(&conn).unwrap()).unwrap();
        fs::write(dir.join("export.csv"), export_csv(&conn).unwrap()).unwrap();
        let p = preview_import(&conn, &json).unwrap();
        assert_eq!((p.total, p.same_count, p.new_count, p.changed.len(), p.invalid.len()), (n, n, 0, 0, 0), "{p:?}");

        let empty_db = dir.join("kosong.db");
        let mut empty = init_db(&empty_db).unwrap();
        let r = apply_import(&mut empty, &empty_db, &json, false).unwrap();
        assert_eq!(r.added, n);
        let a = all_books(&conn).unwrap();
        let b = all_books(&empty).unwrap();
        for (x, y) in a.iter().zip(&b) {
            assert!(same_content(x, y), "{} berbeda", x.title);
            assert_eq!(x.created_at, y.created_at);
        }

        // Backup lalu pulihkan: isi kembali persis
        let mut conn = conn;
        let backup = backup_manual(&conn, &db).unwrap();
        conn.execute("DELETE FROM books", []).unwrap();
        let r = restore_backup(&mut conn, &db, &backup).unwrap();
        assert_eq!(r.book_count, n);
        for (x, y) in a.iter().zip(&all_books(&conn).unwrap()) {
            assert!(same_content(x, y) && x.id == y.id, "{} berbeda setelah dipulihkan", x.title);
        }

        // Opsional: pulihkan dari database versi lama (mis. sebelum fitur seri)
        if let Ok(old) = std::env::var("BOOK_MANAGER_TEST_DB_OLD") {
            let (v, m) = inspect_backup(Path::new(&old)).unwrap();
            let r = restore_backup(&mut conn, &db, Path::new(&old)).unwrap();
            let with_series = all_books(&conn).unwrap().iter().filter(|b| b.series.is_some()).count();
            println!("DB lama: schema v{v}, {m} buku -> dipulihkan {} buku, {with_series} punya seri", r.book_count);
        }
        println!("OK: {n} buku, folder uji {}", dir.display());
    }
}
