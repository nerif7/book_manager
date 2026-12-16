// Memastikan nomor versi sama di kelima file versi.
//
//   node scripts/check-version.mjs           -> semua file harus berisi versi yang sama
//   node scripts/check-version.mjs v0.4.0    -> semua file harus berisi 0.4.0 (dipakai saat rilis)
//
// Keluar dengan kode 1 (dan pesan yang jelas) kalau ada yang berbeda.

import { readFileSync } from "node:fs";
import { join } from "node:path";

// Dibaca dari folder kerja saat ini (root repo), supaya workflow rilis bisa memakai
// skrip versi terbaru untuk memeriksa tag lama yang belum punya skrip ini.
const root = process.cwd();
const read = (p) => readFileSync(join(root, p), "utf8");

const pkg = JSON.parse(read("package.json"));
const lock = JSON.parse(read("package-lock.json"));
const tauri = JSON.parse(read("src-tauri/tauri.conf.json"));

// Cargo.toml: baris `version = "..."` pertama di bagian [package].
const cargoToml = read("src-tauri/Cargo.toml");
const pkgSection = cargoToml.split(/^\[/m).find((s) => s.startsWith("package]")) ?? "";
const cargoTomlVersion = pkgSection.match(/^version\s*=\s*"([^"]+)"/m)?.[1];

// Cargo.lock: entri paket "tsundoku".
const cargoLock = read("src-tauri/Cargo.lock");
const cargoLockVersion = cargoLock.match(/name = "tsundoku"\r?\nversion = "([^"]+)"/)?.[1];

const found = {
  "package.json": pkg.version,
  "package-lock.json": lock.version,
  'package-lock.json (packages[""])': lock.packages?.[""]?.version,
  "src-tauri/tauri.conf.json": tauri.version,
  "src-tauri/Cargo.toml": cargoTomlVersion,
  "src-tauri/Cargo.lock": cargoLockVersion,
};

const tagArg = process.argv[2];
const expected = tagArg ? tagArg.replace(/^v/, "") : pkg.version;

const wrong = Object.entries(found).filter(([, v]) => v !== expected);

if (wrong.length) {
  console.error(
    tagArg
      ? `Versi tidak cocok dengan tag ${tagArg} (diharapkan ${expected}):`
      : `Versi tidak seragam (acuan package.json = ${expected}):`
  );
  for (const [file, v] of Object.entries(found)) {
    console.error(`  ${v === expected ? "ok   " : "BEDA "} ${file}: ${v ?? "(tidak ditemukan)"}`);
  }
  process.exit(1);
}

console.log(`Versi ${expected} seragam di ${Object.keys(found).length} tempat.`);
