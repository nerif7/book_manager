import { invoke } from "@tauri-apps/api/core";
import { create } from "zustand";
import type { Book, ReadStatus, SortKey, SortDirection } from "../types";

interface BookStore {
  books: Book[];
  search: string;
  filterStatus: ReadStatus | "all";
  loading: boolean;
  error: string | null;
  sortBy: SortKey;
  sortDirection: SortDirection;
  fetchBooks: () => Promise<void>;
  clearError: () => void;
  addBook: (book: Omit<Book, "id">) => Promise<void>;
  updateBook: (book: Book) => Promise<void>;
  /** true kalau berhasil; kalau gagal, pesan error masuk ke `error` (banner). */
  deleteBook: (id: number) => Promise<boolean>;
  setSearch: (s: string) => void;
  setFilterStatus: (s: ReadStatus | "all") => void;
  setSortBy: (key: SortKey) => void;
  toggleSortDirection: () => void;
}

export const useBookStore = create<BookStore>((set) => ({
  books: [],
  search: "",
  filterStatus: "all",
  loading: false,
  error: null,
  sortBy: "created_at",
  sortDirection: "desc",

  setSortBy: (key) => set({ sortBy: key }),
  toggleSortDirection: () =>
    set((s) => ({ sortDirection: s.sortDirection === "asc" ? "desc" : "asc" })),

  clearError: () => set({ error: null }),

  fetchBooks: async () => {
    set({ loading: true, error: null });
    try {
      const books = await invoke<Book[]>("get_books");
      set({ books });
    } catch (e) {
      set({ error: `Gagal memuat koleksi: ${errorMessage(e)}` });
    } finally {
      set({ loading: false });
    }
  },
  // addBook & updateBook melempar error ke pemanggil (BookModal) supaya
  // pesan error bisa ditampilkan di form dan modal tidak tertutup.
  addBook: async (book) => {
    const added = await invoke<Book>("add_book", { book });
    set((s) => ({ books: [added, ...s.books] }));
  },
  updateBook: async (book) => {
    const updated = await invoke<Book>("update_book", { book });
    set((s) => ({
      books: s.books.map((b) => (b.id === updated.id ? updated : b)),
    }));
  },
  deleteBook: async (id) => {
    try {
      await invoke("delete_book", { id });
      set((s) => ({ books: s.books.filter((b) => b.id !== id) }));
      return true;
    } catch (e) {
      set({ error: `Gagal menghapus buku: ${errorMessage(e)}` });
      return false;
    }
  },
  setSearch: (search) => set({ search }),
  setFilterStatus: (filterStatus) => set({ filterStatus }),
}));

export function errorMessage(e: unknown): string {
  if (typeof e === "string") return e;
  if (e instanceof Error) return e.message;
  return String(e);
}

/** SQLite CURRENT_TIMESTAMP = "YYYY-MM-DD HH:MM:SS" dalam UTC (tanpa zona waktu). */
function parseDbTime(value?: string): number {
  if (!value) return 0;
  const t = Date.parse(value.replace(" ", "T") + "Z");
  return Number.isNaN(t) ? 0 : t;
}

export function useFilteredBooks() {
  const { books, search, filterStatus, sortBy, sortDirection } = useBookStore();

  const filtered = books.filter((b) => {
    const matchStatus = filterStatus === "all" || b.status === filterStatus;
    const q = search.toLowerCase();
    const matchSearch =
      !q ||
      b.title.toLowerCase().includes(q) ||
      (b.series ?? "").toLowerCase().includes(q) ||
      (b.author ?? "").toLowerCase().includes(q) ||
      (b.genre ?? "").toLowerCase().includes(q);
    return matchStatus && matchSearch;
  });

  const sorted = [...filtered].sort((a, b) => {
    let cmp = 0;
    switch (sortBy) {
      case "title":
        cmp = a.title.localeCompare(b.title);
        break;
      case "author":
        cmp = (a.author ?? "").localeCompare(b.author ?? "");
        break;
      case "rating":
        cmp = (a.rating ?? 0) - (b.rating ?? 0);
        break;
      case "series": {
        // Buku tanpa seri diurutkan dengan judulnya sendiri, jadi tetap tersusun alfabetis.
        const sa = a.series ?? a.title;
        const sb = b.series ?? b.title;
        cmp = sa.localeCompare(sb, undefined, { sensitivity: "base" });
        if (cmp === 0) cmp = (a.volume ?? 0) - (b.volume ?? 0);
        if (cmp === 0) cmp = a.title.localeCompare(b.title);
        break;
      }
      case "created_at":
      default:
        cmp = parseDbTime(a.created_at) - parseDbTime(b.created_at);
        // Buku yang ditambah di detik yang sama: urutkan berdasarkan id.
        if (cmp === 0) cmp = (a.id ?? 0) - (b.id ?? 0);
        break;
    }
    return sortDirection === "asc" ? cmp : -cmp;
  });
  return sorted;
}
