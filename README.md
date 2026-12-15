<img src="public/icon.svg" width="72" alt="Tsundoku icon">

# Tsundoku

**Tsundoku** (積ん読, Japanese for letting unread books pile up) is a desktop app for managing a personal book collection, built with series in mind (light novels, manga). Track what you own, reading status, ratings and notes, and see your progress through each series. All data stays local in a SQLite file: no server, no account.

Built with **Tauri 2** (Rust backend) and **React + TypeScript** (frontend), so it's lightweight and the installer is small.

> The app's interface is in Indonesian.

## Features

**Collection**
- **Add, edit and delete books** through a form: title, series, volume, author, publisher, year, pages, genre, ISBN, status, rating and notes. Delete from the edit form (works in every view) or with the trash icon in list view; both ask for a second click to confirm.
- **Cover images** from an image URL or a local image file.
- **Reading status**: Unread, Reading or Finished.
- **Rating** from 1 to 5 stars.
- **Quick stats**: total books, count per status and percentage finished.

**Series & volumes**
- **Series and volume are filled in automatically from the title.** For example, typing `Sword Art Online 012 Alicization Uniting` fills in the series *Sword Art Online* and volume *12*. You can change them if the guess is wrong.
- **Series name suggestions** while typing, so one series doesn't get split by different capitalization.
- **Series view**: each series is a card with reading progress (e.g. "3/11 finished") and volume numbers colored by status.
- **Click a series card** to open a grid of just that series, with every volume sorted by number.
- **"+ Vol. N" button** to add the next volume. Series, volume number, author, publisher and genre are copied from the latest volume.
- Decimal volumes such as `4.5` are supported.

**Backup, export & import** (the *Data* menu in the header)
- **Back up now**: copies the database into a `backup/` folder next to `books.db`. The 5 most recent manual backups are kept.
- **Restore from backup**: pick a `.db` file from the backup folder and the whole collection is replaced by its contents. The current state is backed up first. Backups from older schema versions are migrated automatically.
- **Automatic backups** before every schema migration, import and restore. These are never deleted automatically.
- **Export JSON**: the complete collection; can be imported again.
- **Export CSV**: for Excel or Google Sheets (UTF-8, comma-separated). Not meant for re-importing.
- **Import (merge)** from a JSON export **or a `.db` backup**: shows a summary first (new / identical / different), then lets you add only new books or also overwrite the ones that differ. Nothing in the collection is deleted. Books are matched by ISBN, or by title when the ISBN is empty, so importing the same file twice never creates duplicates.

> **Restore or import?** *Restore* puts the collection back exactly as it was in the backup (books added since then disappear). *Import* only adds or updates books and never removes any.

**Finding & sorting**
- **Search** by title, series, author or genre.
- **Filter** by status, including inside a single series.
- **Sort** by date added, title, author, rating, or series & volume (ascending/descending).
- **Three views**: list, grid and series.

## Tech stack

| Part | Technology |
|---|---|
| Desktop shell | [Tauri 2](https://tauri.app/) |
| Backend | Rust, [rusqlite](https://github.com/rusqlite/rusqlite) (bundled SQLite), [regex](https://docs.rs/regex), [tauri-plugin-dialog](https://v2.tauri.app/plugin/dialog/) |
| Frontend | React 19, TypeScript, Vite |
| Styling | Tailwind CSS v4 |
| State | Zustand |

## Prerequisites

- [Node.js](https://nodejs.org/) (LTS)
- [Rust](https://www.rust-lang.org/tools/install) (via `rustup`)
- Tauri's prerequisites for your OS. On Windows: **Microsoft C++ Build Tools** and **WebView2** (WebView2 is preinstalled on Windows 10/11). On Linux (Debian/Ubuntu): `libwebkit2gtk-4.1-dev`, `libayatana-appindicator3-dev`, `librsvg2-dev`, `build-essential` and friends. Full guide: <https://tauri.app/start/prerequisites/>

## Development

```bash
npm install
npm run tauri dev
```

This starts Vite (port 1420) and opens the app window with hot reload for the frontend. Changes to Rust code trigger an automatic rebuild.

Quick checks without opening the app:

```bash
npx tsc --noEmit        # TypeScript type check
npm run build           # build the frontend
cd src-tauri && cargo check && cargo test
```

To run the export/import round-trip test against a real database (it works on a copy):

```bash
cd src-tauri
BOOK_MANAGER_TEST_DB=/path/to/books.db cargo test -- --ignored --nocapture
# optionally also restore from an older database:
BOOK_MANAGER_TEST_DB=... BOOK_MANAGER_TEST_DB_OLD=/path/to/old.db cargo test -- --ignored --nocapture
```

## Building the installer

```bash
npm run tauri build
```

The Windows installer (NSIS, per-user install, e.g. `Tsundoku_0.2.0_x64-setup.exe`) ends up in:

```
src-tauri/target/release/bundle/nsis/
```

## Data

### Database location

The database is a file named `books.db` stored **in the same folder as the app's `.exe`**. If that folder can't be determined, the app falls back to the user's app data folder.

- During development (`npm run tauri dev`): `src-tauri/target/debug/books.db`
- When installed: the app's install folder

The `target/` folder is in `.gitignore`, so the database is never committed.

### Backup

Use **Data → Back up now**, or copy `books.db` while the app is closed. Backups go to a `backup/` folder next to `books.db`:

| File | Created | Kept |
|---|---|---|
| `books_<date>.db` | *Back up now* | The 5 most recent |
| `sebelum-migrasi-v<N>_<date>.db` | Automatically, before a schema migration | Always |
| `sebelum-import_<date>.db` | Automatically, before an import | Always |
| `sebelum-pulihkan_<date>.db` | Automatically, before a restore | Always |

To restore, use **Data → Restore from backup…**. If the app won't start at all, close it and copy a backup over `books.db` by hand.

Covers picked from local files are stored inside the database, so the file (and its backups) can get fairly large.

### Export format

JSON exports contain `app`, `format_version` (currently 1), `schema_version`, `exported_at`, `book_count` and `books` (every column of the `books` table). Files from a newer `format_version` are refused with a request to update the app.

### Schema updates (migrations)

When a newer version of the app opens the database for the first time, it updates the schema automatically. The schema version is stored in `PRAGMA user_version`.

| Version | Change |
|---|---|
| 0 | Initial schema |
| 1 | Adds `series` and `volume` columns. Existing books get their series and volume filled in from their titles; titles themselves are not changed. |

The app makes a backup automatically before migrating (see above). A migrated database still works with older versions of the app, which simply ignore the new columns.

## Project structure

```
tsundoku/
├── src/                         # React frontend
│   ├── App.tsx                  # Main layout & view switching
│   ├── types.ts                 # Book and related types
│   ├── components/
│   │   ├── Toolbar.tsx          # Search, add, filter, sort, view switcher
│   │   ├── DataMenu.tsx         # Backup / export / import menu
│   │   ├── ImportDialog.tsx     # Import summary & options
│   │   ├── RestoreDialog.tsx    # Restore confirmation
│   │   ├── BookCard.tsx         # List view card
│   │   ├── BookGridCard.tsx     # Grid view card ("Vol. N" label)
│   │   ├── SeriesView.tsx       # All series
│   │   ├── SeriesDetail.tsx     # Grid of a single series
│   │   ├── BookModal.tsx        # Add/edit form
│   │   ├── StatsBar.tsx
│   │   └── StatusBadge.tsx
│   ├── lib/series.ts            # Series & volume detection from titles (form autofill)
│   ├── lib/dataApi.ts           # Backup / export / import commands
│   └── store/bookStore.ts       # State (Zustand), filtering & sorting
├── public/icon.svg              # App icon (favicon & header logo)
└── src-tauri/                   # Rust backend
    ├── src/
    │   ├── lib.rs               # App setup & database location
    │   ├── db.rs                # Schema, migrations, backup before migrating
    │   ├── data.rs              # Backup, restore, export (JSON/CSV), import (JSON/.db) + tests
    │   ├── series.rs            # Series & volume detection from titles (migration)
    │   ├── models.rs            # Book struct
    │   └── commands.rs          # Tauri commands + validation
    ├── icons/icon-source.svg    # Icon source; regenerate the rest with `npx tauri icon src-tauri/icons/icon-source.svg`
    └── tauri.conf.json
```

The frontend calls the backend through `invoke()` from `@tauri-apps/api`:

| Command | Purpose |
|---|---|
| `get_books` | Fetch all books (newest first) |
| `add_book` | Add a book; returns the full row from the database |
| `update_book` | Update a book; returns the full row from the database |
| `delete_book` | Delete a book by id |
| `backup_db` | Back up the database; returns the backup's path |
| `open_backup_folder` | Open the backup folder in Explorer |
| `export_books` | Save dialog, then write JSON or CSV; returns the path or `null` if cancelled |
| `preview_import` | Open dialog (`.json` or `.db`), then summarize what an import would do (changes nothing) |
| `apply_import` | Import a previewed file; returns counts and the automatic backup's path |
| `pick_restore_file` | Open dialog in the backup folder, then check the chosen `.db` (changes nothing) |
| `apply_restore` | Replace the collection with a backup; returns the book count and the automatic backup's path |

The backend validates data before saving: a title is required, the status must be valid, ratings are 1–5, and pages and volume can't be negative. Series names are matched to the spelling already in the database.

## Roadmap

The full feature plan, technical decisions and development log are in [`CLAUDE.md`](./CLAUDE.md) (Indonesian). Nothing is scheduled yet; these are the ideas on the list:

**On hold**
- ⭐ Priority when development resumes: automatic daily backup when the app starts, with a copy to a second folder of your choice (e.g. a synced cloud folder), since the `backup/` folder sits on the same disk as the database
- Genre per series and genre stats
- Sorting by year
- Description/synopsis field in the form
- Storing covers as local files (not needed yet: all covers are URLs; would protect against dead links and keep the database small if many covers come from local files)
- Wishlist / ownership status (owned, wishlist, lent out) with "next volume not owned yet" on series cards

**Ideas**
- Detection of missing volumes in a series
- Purchase date and price, with spending stats
- Reading start/finish dates, books finished per year and a yearly reading goal
- GitHub Actions running the tests on every push
- GitHub Releases with a built `.exe` per version
- Keyboard shortcuts (`Ctrl+N`, `/`, `Esc`)

## Recommended IDE

[VS Code](https://code.visualstudio.com/) with the [Tauri](https://marketplace.visualstudio.com/items?itemName=tauri-apps.tauri-vscode) and [rust-analyzer](https://marketplace.visualstudio.com/items?itemName=rust-lang.rust-analyzer) extensions.
