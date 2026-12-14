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
| Input data | Manual (form) | Lookup otomatis sudah dicoba & dibatalkan, lihat "Keputusan: Input Manual" |

---

## Fitur yang Direncanakan

### MVP (Phase 1)
- [x] ~~Tambah buku via ISBN lookup otomatis~~ — dibatalkan, diganti input manual
- [x] Tambah buku manual (ISBN opsional)
- [x] List koleksi buku dengan cover art (URL atau file lokal), tampilan list & grid
- [x] Edit & hapus buku (hapus dengan konfirmasi dua klik)
- [x] Status baca: `Belum Dibaca` / `Sedang Dibaca` / `Selesai`
- [x] Search & filter koleksi

### Phase 2
- [x] Rating bintang (1–5)
- [x] Catatan/review per buku
- [~] Statistik koleksi — sudah: total, per status, % selesai. Belum: genre terbanyak
- [~] Sort — sudah: tanggal ditambah / judul / penulis / rating. Belum: tahun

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

## Struktur Proyek (Aktual)

```
book_manager/
├── src/                      # React frontend
│   ├── App.tsx               # Layout utama, banner error, list/grid
│   ├── types.ts              # Book, BookFormData, ReadStatus, SortKey
│   ├── components/           # BookCard, BookGridCard, BookModal, Toolbar, StatsBar, StatusBadge
│   ├── components/SeriesView.tsx  # Tampilan per seri + tombol "+ Vol. N"
│   ├── components/SeriesDetail.tsx  # Grid satu seri (dibuka dari SeriesView)
│   ├── lib/series.ts         # Deteksi seri/volume dari judul (kembar dengan series.rs)
│   └── store/bookStore.ts    # Zustand store + useFilteredBooks (filter & sort di client)
├── src-tauri/                # Rust backend
│   ├── src/
│   │   ├── main.rs
│   │   ├── lib.rs            # Setup app, lokasi DB, registrasi command
│   │   ├── models.rs         # struct Book
│   │   ├── db.rs             # init_db + migrasi schema (PRAGMA user_version)
│   │   ├── series.rs         # Deteksi seri/volume dari judul (dipakai migrasi v1)
│   │   └── commands.rs       # get_books / add_book / update_book / delete_book + validasi
│   └── tauri.conf.json
├── README.md
└── CLAUDE.md
```

Catatan: `googleBooks.ts` dan `gramedia_product.rs` (lihat Progress 2026-06-01) sudah tidak ada di kode sejak keputusan input manual.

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
  updated_at  DATETIME DEFAULT CURRENT_TIMESTAMP,
  series      TEXT,                   -- v1: nama seri, nullable
  volume      REAL                    -- v1: nomor volume (REAL supaya 4.5 bisa)
);
```

### Migrasi schema
- Versi schema disimpan di `PRAGMA user_version` (lihat `src-tauri/src/db.rs` → `migrate`).
- `CREATE TABLE` di `init_db` sengaja tetap bentuk v0; semua kolom baru lewat langkah migrasi, jadi DB lama & DB baru melewati jalur yang sama.
- v1 (2026-12-14): tambah `series` + `volume`, index `(series COLLATE NOCASE, volume)`, isi otomatis dari judul via `series.rs`. `updated_at` tidak diubah oleh migrasi.
- Perubahan schema berikutnya = tambah blok `if version < 2 { ... }`.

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

### 2026-12-14
- [x] Repo lokal (`E:\Private_project\book_manager`) disambungkan ke `origin/main` — isinya identik dengan GitHub
- [x] Fix: `add_book` / `update_book` sekarang mengembalikan baris lengkap dari DB (termasuk `created_at`), sehingga sort "Tanggal Ditambah" langsung benar tanpa reload
- [x] Fix: validasi di Rust (judul wajib, status hanya `unread|reading|finished`, rating 1–5, halaman ≥ 0); `update_book` error kalau id tidak ditemukan
- [x] Fix: error handling di store — gagal muat/hapus tampil sebagai banner, gagal simpan tampil di form (modal tidak tertutup), tombol simpan dicegah double-submit
- [x] Fix: kartu tidak lagi menampilkan "0" saat halaman/tahun bernilai 0
- [x] Fix: parsing `created_at` SQLite diperlakukan sebagai UTC
- [x] README.md ditulis ulang (sebelumnya template Tauri)

- [x] Fitur seri & volume: kolom `series`/`volume` + migrasi v1 (51/56 buku terdeteksi otomatis, 11 seri), tampilan "Seri", sort "Seri & Volume", badge "Vol. N", isian otomatis seri/volume dari judul di form, saran nama seri, tombol "+ Vol. N" (isi seri, volume, penulis, penerbit, genre dari volume terakhir)
- Keputusan: "Classroom of the Elite" dan "Classroom of the Elite - 2nd Year" = 2 seri terpisah (penomoran volume mulai dari 1 lagi)
- [x] Toolbar ditata ulang jadi 2 baris (cari + tambah | filter, sort, tampilan); pencarian juga mencocokkan nama seri
- [x] Tampilan Seri: klik kartu seri → grid khusus seri itu (`SeriesDetail.tsx`: header progres, "+ Vol. N", ikut filter status, "← Semua seri"). Klik nomor volume tetap = edit buku. Ganti mode tampilan = kembali ke daftar seri
- [x] Grid card menampilkan label "Vol. N" di cover; pesan kosong dibedakan antara "belum ada buku" dan "tidak ada yang cocok dengan filter"
- Deteksi seri ada di dua tempat (`series.rs` untuk migrasi, `lib/series.ts` untuk form) — harus diubah bersamaan

## Catatan Teknis / TODO
- Cover dari file disimpan sebagai data URL base64 di kolom `cover_url` → DB cepat membengkak. Pertimbangkan simpan file ke app data dir dan simpan path-nya saja.
- Lokasi `books.db` saat ini di folder yang sama dengan `.exe` (fallback ke app data dir). Aman untuk install NSIS `currentUser`, tapi gagal di Program Files. Kalau dipindah, perlu migrasi file lama.
- Field `description` ada di schema & tipe tetapi belum ada di form.
- `csp: null` di `tauri.conf.json` — set CSP kalau nanti memuat konten luar.
