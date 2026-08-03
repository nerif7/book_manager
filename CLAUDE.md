# Book Manager — Project Log

## Tujuan
Aplikasi desktop PC untuk mengelola koleksi buku pribadi.

---

## Stack & Keputusan Teknis

| Komponen | Pilihan | Alasan |
|---|---|---|
| Framework | Tauri 2 | Ringan (Rust backend), bundle kecil, performa native |
| UI | React + TypeScript | Ekosistem luas, familiar, bisa pakai component library |
| Styling | Tailwind CSS | Utility-first, cepat prototyping |
| Database | SQLite via `rusqlite` (Tauri command) | Lokal, ringan, tidak perlu server |
| State management | Zustand | Minimal boilerplate dibanding Redux |
| ISBN Lookup | Google Books API (primer) → Open Library (fallback) | Google Books lebih lengkap untuk buku Indonesia |

---

## Fitur yang Direncanakan

### MVP (Phase 1)
- [ ] Tambah buku via ISBN lookup otomatis
- [ ] Tambah buku manual (tanpa ISBN)
- [ ] List koleksi buku dengan cover art
- [ ] Edit & hapus buku
- [ ] Status baca: `Belum Dibaca` / `Sedang Dibaca` / `Selesai`
- [ ] Search & filter koleksi

### Phase 2
- [ ] Rating bintang (1–5)
- [ ] Catatan/review per buku
- [ ] Statistik koleksi (total buku, % selesai, genre terbanyak, dll)
- [ ] Sort by judul / author / tahun / rating

### Phase 3 (nice to have)
- [ ] Export koleksi ke CSV/JSON
- [ ] Import dari CSV
- [ ] Dark mode

---

## Keputusan: Input Manual

Semua pendekatan lookup otomatis (ISBN, Gramedia URL scraping, PerpusNas) sudah dicoba dan tidak reliable untuk semua jenis buku. Keputusan: **input manual sepenuhnya**.

Alasan: Gramedia `productDetailMeta` tidak konsisten — buku tertentu punya DETAIL block di description, banyak lainnya (LN/manga) tidak. Tidak ada field publisher/tahun/halaman yang konsisten.

Form fields: Cover URL, Judul*, Penulis, Penerbit, Tahun, Halaman, Genre, ISBN, Status, Rating, Catatan.

---

## Struktur Proyek (Target)

```
book_manager/
├── src/                  # React frontend
│   ├── components/
│   ├── pages/
│   ├── store/            # Zustand stores
│   └── lib/              # Utils, API helpers
├── src-tauri/            # Rust backend
│   ├── src/
│   │   ├── main.rs
│   │   ├── db.rs         # SQLite operations
│   │   └── commands.rs   # Tauri commands (invoke dari React)
│   └── tauri.conf.json
└── CLAUDE.md
```

---

## Schema Database (SQLite)

```sql
CREATE TABLE books (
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
  status      TEXT DEFAULT 'unread',  -- unread | reading | finished
  rating      INTEGER,                -- 1-5, nullable
  notes       TEXT,
  created_at  DATETIME DEFAULT CURRENT_TIMESTAMP,
  updated_at  DATETIME DEFAULT CURRENT_TIMESTAMP
);
```

---

## Progress

### 2026-06-01
- [x] Diskusi stack: pilih Tauri + React + SQLite
- [x] Test ISBN lookup: Google Books API berhasil untuk buku Indonesia
- [x] Desain schema database awal
- [x] Desain fitur MVP
- [x] Scaffold project Tauri v2 + React + TypeScript via `create-tauri-app`
- [x] Install: Tailwind CSS v4 (`@tailwindcss/vite`), Zustand, `@tauri-apps/api`
- [x] Rust backend: `models.rs`, `db.rs`, `commands.rs` dengan SQLite (rusqlite bundled)
- [x] Tauri commands: `get_books`, `add_book`, `update_book`, `delete_book`
- [x] Frontend: `types.ts`, Zustand store, `googleBooks.ts` (ISBN lookup)
- [x] Komponen UI: `BookCard`, `BookModal`, `Toolbar`, `StatsBar`, `StatusBadge`
- [x] App wired end-to-end: App.tsx → store → invoke → Rust → SQLite
- [x] ISBN lookup: panjang debugging, akhirnya pakai Gramedia URL paste + Google Books (lihat bagian ISBN Lookup)
- [x] Gramedia product page scraping: ✅ `gramedia_product.rs` parse `productDetailMeta` dari `__NEXT_DATA__`
- [x] BookModal: field "URL Gramedia" (kotak kuning) untuk buku Indonesia, ISBN field untuk buku internasional
