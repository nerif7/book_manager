use crate::data::{self, BackupInfo, ImportPreview, ImportResult, RestoreResult};
use crate::models::Book;
use rusqlite::{params, Connection, OptionalExtension, Row};
use std::path::PathBuf;
use std::sync::Mutex;
use tauri::{AppHandle, State};
use tauri_plugin_dialog::DialogExt;
use tauri_plugin_opener::OpenerExt;

pub struct DbState(pub Mutex<Connection>);
/// Lokasi file `books.db` (untuk backup).
pub struct DbPath(pub PathBuf);

pub(crate) const SELECT_COLUMNS: &str = "SELECT id, isbn, title, author, publisher, year, pages, genre, cover_url, description, status, rating, notes, created_at, updated_at, series, volume FROM books";

const VALID_STATUSES: [&str; 3] = ["unread", "reading", "finished"];

pub(crate) fn row_to_book(row: &Row) -> rusqlite::Result<Book> {
    Ok(Book {
        id: row.get(0)?,
        isbn: row.get(1)?,
        title: row.get(2)?,
        author: row.get(3)?,
        publisher: row.get(4)?,
        year: row.get(5)?,
        pages: row.get(6)?,
        genre: row.get(7)?,
        cover_url: row.get(8)?,
        description: row.get(9)?,
        status: row.get(10)?,
        rating: row.get(11)?,
        notes: row.get(12)?,
        created_at: row.get(13)?,
        updated_at: row.get(14)?,
        series: row.get(15)?,
        volume: row.get(16)?,
    })
}

fn get_book_by_id(conn: &Connection, id: i64) -> Result<Book, String> {
    conn.query_row(
        &format!("{SELECT_COLUMNS} WHERE id = ?1"),
        params![id],
        row_to_book,
    )
    .map_err(|e| e.to_string())
}

/// Validasi data sebelum disimpan. Mengembalikan pesan error dalam Bahasa Indonesia
/// supaya bisa langsung ditampilkan di UI.
pub(crate) fn validate(book: &Book) -> Result<(), String> {
    if book.title.trim().is_empty() {
        return Err("Judul tidak boleh kosong.".into());
    }
    if !VALID_STATUSES.contains(&book.status.as_str()) {
        return Err(format!("Status tidak valid: {}", book.status));
    }
    if let Some(r) = book.rating {
        if !(1..=5).contains(&r) {
            return Err("Rating harus antara 1 dan 5.".into());
        }
    }
    if let Some(v) = book.volume {
        if !v.is_finite() || v < 0.0 {
            return Err("Volume tidak valid.".into());
        }
    }
    if let Some(p) = book.pages {
        if p < 0 {
            return Err("Jumlah halaman tidak boleh negatif.".into());
        }
    }
    Ok(())
}

/// Rapikan nama seri: kosong -> None, dan kalau seri yang sama sudah ada dengan
/// huruf besar/kecil berbeda, pakai penulisan yang sudah ada supaya tidak terpecah.
pub(crate) fn normalize_series(conn: &Connection, book: &mut Book) -> Result<(), String> {
    let trimmed = book.series.as_deref().map(str::trim).unwrap_or("");
    if trimmed.is_empty() {
        book.series = None;
        return Ok(());
    }
    let existing: Option<String> = conn
        .query_row(
            "SELECT series FROM books WHERE series = ?1 COLLATE NOCASE AND id IS NOT ?2
             GROUP BY series ORDER BY COUNT(*) DESC LIMIT 1",
            params![trimmed, book.id],
            |r| r.get(0),
        )
        .optional()
        .map_err(|e| e.to_string())?;
    book.series = Some(existing.unwrap_or_else(|| trimmed.to_string()));
    Ok(())
}

#[tauri::command]
pub fn get_books(state: State<DbState>) -> Result<Vec<Book>, String> {
    let conn = state.0.lock().map_err(|e| e.to_string())?;
    let mut stmt = conn
        .prepare(&format!("{SELECT_COLUMNS} ORDER BY created_at DESC, id DESC"))
        .map_err(|e| e.to_string())?;

    let books = stmt
        .query_map([], row_to_book)
        .map_err(|e| e.to_string())?
        .collect::<Result<Vec<_>, _>>()
        .map_err(|e| e.to_string())?;

    Ok(books)
}

/// Menyimpan buku baru dan mengembalikan baris lengkap dari database
/// (termasuk `created_at` / `updated_at` yang diisi SQLite).
#[tauri::command]
pub fn add_book(mut book: Book, state: State<DbState>) -> Result<Book, String> {
    validate(&book)?;
    let conn = state.0.lock().map_err(|e| e.to_string())?;
    normalize_series(&conn, &mut book)?;
    conn.execute(
        "INSERT INTO books (isbn, title, author, publisher, year, pages, genre, cover_url, description, status, rating, notes, series, volume)
         VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8, ?9, ?10, ?11, ?12, ?13, ?14)",
        params![
            book.isbn, book.title, book.author, book.publisher,
            book.year, book.pages, book.genre, book.cover_url,
            book.description, book.status, book.rating, book.notes,
            book.series, book.volume
        ],
    )
    .map_err(|e| e.to_string())?;

    get_book_by_id(&conn, conn.last_insert_rowid())
}

/// Memperbarui buku dan mengembalikan baris lengkap yang sudah tersimpan.
#[tauri::command]
pub fn update_book(mut book: Book, state: State<DbState>) -> Result<Book, String> {
    let id = book.id.ok_or("ID buku tidak ada.")?;
    validate(&book)?;
    let conn = state.0.lock().map_err(|e| e.to_string())?;
    normalize_series(&conn, &mut book)?;
    let changed = conn
        .execute(
            "UPDATE books SET isbn=?1, title=?2, author=?3, publisher=?4, year=?5, pages=?6,
             genre=?7, cover_url=?8, description=?9, status=?10, rating=?11, notes=?12,
             series=?13, volume=?14, updated_at=CURRENT_TIMESTAMP WHERE id=?15",
            params![
                book.isbn, book.title, book.author, book.publisher,
                book.year, book.pages, book.genre, book.cover_url,
                book.description, book.status, book.rating, book.notes,
                book.series, book.volume, id
            ],
        )
        .map_err(|e| e.to_string())?;

    if changed == 0 {
        return Err(format!("Buku dengan id {id} tidak ditemukan."));
    }
    get_book_by_id(&conn, id)
}

#[tauri::command]
pub fn delete_book(id: i64, state: State<DbState>) -> Result<(), String> {
    let conn = state.0.lock().map_err(|e| e.to_string())?;
    conn.execute("DELETE FROM books WHERE id=?1", params![id])
        .map_err(|e| e.to_string())?;
    Ok(())
}

// ---------------------------------------------------------------- backup / export / import

/// Backup manual ke folder `backup/` di sebelah `books.db`. Mengembalikan path file backup.
#[tauri::command]
pub fn backup_db(state: State<DbState>, path: State<DbPath>) -> Result<String, String> {
    let conn = state.0.lock().map_err(|e| e.to_string())?;
    let dest = data::backup_manual(&conn, &path.0)?;
    Ok(dest.to_string_lossy().to_string())
}

#[tauri::command]
pub fn open_backup_folder(app: AppHandle, path: State<DbPath>) -> Result<(), String> {
    let dir = data::backup_dir(&path.0);
    std::fs::create_dir_all(&dir).map_err(|e| e.to_string())?;
    app.opener()
        .open_path(dir.to_string_lossy().to_string(), None::<&str>)
        .map_err(|e| e.to_string())
}

/// Export ke JSON (`format = "json"`, bisa di-import balik) atau CSV (`"csv"`, untuk Excel).
/// Mengembalikan path file, atau `None` kalau user membatalkan dialog.
/// Async supaya dialog tidak memblokir thread utama.
#[tauri::command]
pub async fn export_books(app: AppHandle, state: State<'_, DbState>, format: String) -> Result<Option<String>, String> {
    let (content, date) = {
        let conn = state.0.lock().map_err(|e| e.to_string())?;
        let content = match format.as_str() {
            "json" => data::export_json(&conn)?,
            "csv" => data::export_csv(&conn)?,
            other => return Err(format!("Format export tidak dikenal: {other}")),
        };
        (content, data::local_time(&conn, "%Y-%m-%d")?)
    };
    let (label, ext) = if format == "json" { ("JSON", "json") } else { ("CSV", "csv") };

    let Some(file) = app
        .dialog()
        .file()
        .set_title("Simpan export koleksi")
        .add_filter(label, &[ext])
        .set_file_name(format!("koleksi-buku_{date}.{ext}"))
        .blocking_save_file()
    else {
        return Ok(None);
    };
    let dest = file.into_path().map_err(|e| e.to_string())?;
    std::fs::write(&dest, content).map_err(|e| format!("Gagal menyimpan file: {e}"))?;
    Ok(Some(dest.to_string_lossy().to_string()))
}

/// Pilih file JSON lalu hitung apa yang akan terjadi, tanpa mengubah database.
#[tauri::command]
pub async fn preview_import(app: AppHandle, state: State<'_, DbState>) -> Result<Option<ImportPreview>, String> {
    let Some(file) = app
        .dialog()
        .file()
        .set_title("Pilih file export (.json) atau backup (.db)")
        .add_filter("Export / backup Book Manager", &["json", "db"])
        .blocking_pick_file()
    else {
        return Ok(None);
    };
    let path = file.into_path().map_err(|e| e.to_string())?;
    let conn = state.0.lock().map_err(|e| e.to_string())?;
    data::preview_import(&conn, &path).map(Some)
}

/// Jalankan import dari file yang sudah di-preview. Backup otomatis dibuat dulu.
#[tauri::command]
pub fn apply_import(
    file_path: String,
    update_changed: bool,
    state: State<DbState>,
    path: State<DbPath>,
) -> Result<ImportResult, String> {
    let mut conn = state.0.lock().map_err(|e| e.to_string())?;
    data::apply_import(&mut conn, &path.0, std::path::Path::new(&file_path), update_changed)
}

/// Pilih file backup `.db` (dialog dibuka di folder backup) dan periksa isinya.
/// Belum mengubah apa pun.
#[tauri::command]
pub async fn pick_restore_file(
    app: AppHandle,
    state: State<'_, DbState>,
    path: State<'_, DbPath>,
) -> Result<Option<BackupInfo>, String> {
    let dir = data::backup_dir(&path.0);
    let mut dialog = app
        .dialog()
        .file()
        .set_title("Pilih file backup untuk dipulihkan")
        .add_filter("Backup Book Manager", &["db"]);
    if dir.is_dir() {
        dialog = dialog.set_directory(&dir);
    }
    let Some(file) = dialog.blocking_pick_file() else {
        return Ok(None);
    };
    let src = file.into_path().map_err(|e| e.to_string())?;
    let (schema_version, book_count) = data::inspect_backup(&src)?;
    let current_count = {
        let conn = state.0.lock().map_err(|e| e.to_string())?;
        data::all_books(&conn)?.len()
    };
    Ok(Some(BackupInfo {
        path: src.to_string_lossy().to_string(),
        book_count,
        schema_version,
        current_count,
    }))
}

/// Ganti seluruh koleksi dengan isi file backup (backup otomatis dibuat dulu).
#[tauri::command]
pub fn apply_restore(file_path: String, state: State<DbState>, path: State<DbPath>) -> Result<RestoreResult, String> {
    let mut conn = state.0.lock().map_err(|e| e.to_string())?;
    data::restore_backup(&mut conn, &path.0, std::path::Path::new(&file_path))
}
