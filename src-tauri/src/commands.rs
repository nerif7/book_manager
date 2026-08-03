use crate::models::Book;
use rusqlite::{params, Connection};
use std::sync::Mutex;
use tauri::State;

pub struct DbState(pub Mutex<Connection>);

#[tauri::command]
pub fn get_books(state: State<DbState>) -> Result<Vec<Book>, String> {
    let conn = state.0.lock().map_err(|e| e.to_string())?;
    let mut stmt = conn
        .prepare("SELECT id, isbn, title, author, publisher, year, pages, genre, cover_url, description, status, rating, notes, created_at, updated_at FROM books ORDER BY created_at DESC")
        .map_err(|e| e.to_string())?;

    let books = stmt
        .query_map([], |row| {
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
        })
        .map_err(|e| e.to_string())?
        .collect::<Result<Vec<_>, _>>()
        .map_err(|e| e.to_string())?;

    Ok(books)
}

#[tauri::command]
pub fn add_book(book: Book, state: State<DbState>) -> Result<Book, String> {
    let conn = state.0.lock().map_err(|e| e.to_string())?;
    conn.execute(
        "INSERT INTO books (isbn, title, author, publisher, year, pages, genre, cover_url, description, status, rating, notes)
         VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8, ?9, ?10, ?11, ?12)",
        params![
            book.isbn, book.title, book.author, book.publisher,
            book.year, book.pages, book.genre, book.cover_url,
            book.description, book.status, book.rating, book.notes
        ],
    ).map_err(|e| e.to_string())?;

    let id = conn.last_insert_rowid();
    Ok(Book { id: Some(id), ..book })
}

#[tauri::command]
pub fn update_book(book: Book, state: State<DbState>) -> Result<(), String> {
    let conn = state.0.lock().map_err(|e| e.to_string())?;
    conn.execute(
        "UPDATE books SET isbn=?1, title=?2, author=?3, publisher=?4, year=?5, pages=?6,
         genre=?7, cover_url=?8, description=?9, status=?10, rating=?11, notes=?12,
         updated_at=CURRENT_TIMESTAMP WHERE id=?13",
        params![
            book.isbn, book.title, book.author, book.publisher,
            book.year, book.pages, book.genre, book.cover_url,
            book.description, book.status, book.rating, book.notes, book.id
        ],
    ).map_err(|e| e.to_string())?;
    Ok(())
}

#[tauri::command]
pub fn delete_book(id: i64, state: State<DbState>) -> Result<(), String> {
    let conn = state.0.lock().map_err(|e| e.to_string())?;
    conn.execute("DELETE FROM books WHERE id=?1", params![id])
        .map_err(|e| e.to_string())?;
    Ok(())
}
