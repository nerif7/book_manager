// Mode terang/gelap.
// Default ikut pengaturan sistem; setelah user klik toggle, pilihannya disimpan.

export type Theme = "light" | "dark";

const KEY = "tsundoku-theme";
const media = window.matchMedia("(prefers-color-scheme: dark)");

function stored(): Theme | null {
  try {
    const v = localStorage.getItem(KEY);
    return v === "light" || v === "dark" ? v : null;
  } catch {
    return null;
  }
}

function systemTheme(): Theme {
  return media.matches ? "dark" : "light";
}

export function currentTheme(): Theme {
  return stored() ?? systemTheme();
}

function apply(theme: Theme) {
  document.documentElement.dataset.theme = theme;
}

/** Panggil sekali sebelum React render, supaya tidak ada kilatan warna. */
export function initTheme() {
  apply(currentTheme());
}

export function setTheme(theme: Theme) {
  apply(theme);
  try {
    localStorage.setItem(KEY, theme);
  } catch {
    // localStorage tidak tersedia: tema tetap berlaku sampai aplikasi ditutup
  }
}

/** Ikuti perubahan tema sistem selama user belum memilih manual. */
export function onSystemThemeChange(cb: (t: Theme) => void): () => void {
  const handler = () => {
    if (stored()) return;
    const t = systemTheme();
    apply(t);
    cb(t);
  };
  media.addEventListener("change", handler);
  return () => media.removeEventListener("change", handler);
}
