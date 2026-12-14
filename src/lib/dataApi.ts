import { invoke } from "@tauri-apps/api/core";

// Pembungkus command backup / export / import di `src-tauri/src/commands.rs`.

export interface ImportPreview {
  path: string;
  total: number;
  new_count: number;
  same_count: number;
  /** Judul buku yang sudah ada tetapi isinya berbeda dengan file. */
  changed: string[];
  /** "Judul: alasan" untuk entri yang dilewati. */
  invalid: string[];
  exported_at?: string | null;
}

export interface ImportResult {
  added: number;
  updated: number;
  skipped: number;
  backup_path: string;
}

/** Mengembalikan path file backup. */
export const backupDb = () => invoke<string>("backup_db");

export const openBackupFolder = () => invoke<void>("open_backup_folder");

/** Mengembalikan path file, atau null kalau dialog dibatalkan. */
export const exportBooks = (format: "json" | "csv") =>
  invoke<string | null>("export_books", { format });

/** Membuka dialog pilih file; null kalau dibatalkan. Belum mengubah database. */
export const previewImport = () => invoke<ImportPreview | null>("preview_import");

export const applyImport = (filePath: string, updateChanged: boolean) =>
  invoke<ImportResult>("apply_import", { filePath, updateChanged });

/** "E:\\dist\\Personal Library\\backup\\books_2026-12-14.db" -> "books_2026-12-14.db" */
export function fileName(path: string): string {
  return path.split(/[\\/]/).pop() ?? path;
}
