use crate::models::Book;
use rusqlite::{params, Connection, Row};
use std::sync::Mutex;
use tauri::State;

pub struct DbState(pub Mutex<Connection>);

const SELECT_COLUMNS: &str = "SELECT id, isbn, title, author, publisher, year, pages, genre, cover_url, description, status, rating, notes, created_at, updated_at FROM books";

const VALID_STATUSES: [&str; 3] = ["unread", "reading", "finished"];

fn row_to_book(row: &Row) -> rusqlite::Result<Book> {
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
fn validate(book: &Book) -> Result<(), String> {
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
    if let Some(p) = book.pages {
        if p < 0 {
            return Err("Jumlah halaman tidak boleh negatif.".into());
        }
    }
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
pub fn add_book(book: Book, state: State<DbState>) -> Result<Book, String> {
    validate(&book)?;
    let conn = state.0.lock().map_err(|e| e.to_string())?;
    conn.execute(
        "INSERT INTO books (isbn, title, author, publisher, year, pages, genre, cover_url, description, status, rating, notes)
         VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8, ?9, ?10, ?11, ?12)",
        params![
            book.isbn, book.title, book.author, book.publisher,
            book.year, book.pages, book.genre, book.cover_url,
            book.description, book.status, book.rating, book.notes
        ],
    )
    .map_err(|e| e.to_string())?;

    get_book_by_id(&conn, conn.last_insert_rowid())
}

/// Memperbarui buku dan mengembalikan baris lengkap yang sudah tersimpan.
#[tauri::command]
pub fn update_book(book: Book, state: State<DbState>) -> Result<Book, String> {
    let id = book.id.ok_or("ID buku tidak ada.")?;
    validate(&book)?;
    let conn = state.0.lock().map_err(|e| e.to_string())?;
    let changed = conn
        .execute(
            "UPDATE books SET isbn=?1, title=?2, author=?3, publisher=?4, year=?5, pages=?6,
             genre=?7, cover_url=?8, description=?9, status=?10, rating=?11, notes=?12,
             updated_at=CURRENT_TIMESTAMP WHERE id=?13",
            params![
                book.isbn, book.title, book.author, book.publisher,
                book.year, book.pages, book.genre, book.cover_url,
                book.description, book.status, book.rating, book.notes, id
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
