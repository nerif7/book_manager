# 📚 Book Manager

Aplikasi desktop untuk mengelola koleksi buku pribadi: catat buku yang kamu punya, status bacanya, rating, dan catatan. Semua data disimpan lokal di file SQLite, tanpa server dan tanpa akun.

Dibangun dengan **Tauri 2** (backend Rust) dan **React + TypeScript** (frontend), jadi ringan dan installer-nya kecil.

## Fitur

- **Tambah, edit, dan hapus buku** lewat form: judul, penulis, penerbit, tahun, halaman, genre, ISBN, status, rating, dan catatan.
- **Cover buku** dari URL gambar atau file gambar di komputer.
- **Status baca**: Belum Dibaca, Sedang Dibaca, atau Selesai.
- **Rating** 1–5 bintang.
- **Pencarian** berdasarkan judul, penulis, atau genre.
- **Filter** berdasarkan status.
- **Urutkan** berdasarkan tanggal ditambah, judul, penulis, atau rating (naik/turun).
- **Tampilan list dan grid** (grid menonjolkan cover).
- **Statistik singkat**: total buku, jumlah per status, dan persentase selesai.

## Tech stack

| Bagian | Teknologi |
|---|---|
| Desktop shell | [Tauri 2](https://tauri.app/) |
| Backend | Rust + [rusqlite](https://github.com/rusqlite/rusqlite) (SQLite bundled) |
| Frontend | React 19, TypeScript, Vite |
| Styling | Tailwind CSS v4 |
| State | Zustand |

## Prasyarat

- [Node.js](https://nodejs.org/) versi LTS
- [Rust](https://www.rust-lang.org/tools/install) (via `rustup`)
- Prasyarat Tauri untuk sistem operasimu. Di Windows: **Microsoft C++ Build Tools** dan **WebView2** (WebView2 sudah terpasang di Windows 10/11). Panduan lengkap: <https://tauri.app/start/prerequisites/>

## Menjalankan untuk development

```bash
npm install
npm run tauri dev
```

Perintah ini menjalankan Vite (port 1420) dan membuka jendela aplikasi dengan hot reload untuk frontend. Perubahan di kode Rust akan memicu rebuild otomatis.

## Build installer

```bash
npm run tauri build
```

Installer Windows (NSIS, mode instalasi per-user) akan berada di:

```
src-tauri/target/release/bundle/nsis/
```

## Lokasi data

Database disimpan di file `books.db`, di **folder yang sama dengan file `.exe` aplikasi**. Kalau folder itu tidak bisa ditentukan, aplikasi memakai folder app data milik user.

- Saat development (`npm run tauri dev`): `src-tauri/target/debug/books.db`
- Setelah diinstal: di folder instalasi aplikasi

Untuk **backup**, cukup salin file `books.db`. Catatan: cover yang dipilih dari file disimpan di dalam database, jadi ukuran `books.db` bisa cukup besar.

## Struktur proyek

```
book_manager/
├── src/                      # Frontend React
│   ├── App.tsx               # Layout utama
│   ├── types.ts              # Tipe data Book dkk.
│   ├── components/           # BookCard, BookGridCard, BookModal, Toolbar, StatsBar, StatusBadge
│   └── store/bookStore.ts    # State (Zustand), filter & sort
└── src-tauri/                # Backend Rust
    ├── src/
    │   ├── lib.rs            # Setup app & lokasi database
    │   ├── db.rs             # Inisialisasi schema SQLite
    │   ├── models.rs         # Struct Book
    │   └── commands.rs       # Command Tauri: get/add/update/delete + validasi
    └── tauri.conf.json
```

Frontend memanggil backend lewat `invoke()` dari `@tauri-apps/api`:

| Command | Fungsi |
|---|---|
| `get_books` | Ambil semua buku (terbaru dulu) |
| `add_book` | Tambah buku, mengembalikan data lengkap dari DB |
| `update_book` | Ubah buku, mengembalikan data lengkap dari DB |
| `delete_book` | Hapus buku berdasarkan id |

## Roadmap

Rencana fitur dan log keputusan teknis ada di [`CLAUDE.md`](./CLAUDE.md). Rencana berikutnya antara lain export/import CSV/JSON, statistik genre, sort berdasarkan tahun, dan penyimpanan cover sebagai file terpisah.

## IDE yang disarankan

[VS Code](https://code.visualstudio.com/) dengan ekstensi [Tauri](https://marketplace.visualstudio.com/items?itemName=tauri-apps.tauri-vscode) dan [rust-analyzer](https://marketplace.visualstudio.com/items?itemName=rust-lang.rust-analyzer).
