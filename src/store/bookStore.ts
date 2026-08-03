import { invoke } from "@tauri-apps/api/core";
import { create } from "zustand";
import type { Book, ReadStatus, SortKey, SortDirection } from "../types";

interface BookStore {
  books: Book[];
  search: string;
  filterStatus: ReadStatus | "all";
  loading: boolean;
  sortBy: SortKey;
  sortDirection: SortDirection;
  fetchBooks: () => Promise<void>;
  addBook: (book: Omit<Book, "id">) => Promise<void>;
  updateBook: (book: Book) => Promise<void>;
  deleteBook: (id: number) => Promise<void>;
  setSearch: (s: string) => void;
  setFilterStatus: (s: ReadStatus | "all") => void;
  setSortBy: (key: SortKey) => void;
  toggleSortDirection: () => void;
}

export const useBookStore = create<BookStore>((set, _get) => ({
  books: [],
  search: "",
  filterStatus: "all",
  loading: false,
  sortBy: "created_at",
  sortDirection: "desc",

  setSortBy: (key) => set({ sortBy: key }),
  toggleSortDirection: () =>
    set((s) => ({ sortDirection: s.sortDirection === "asc" ? "desc" : "asc" })),

  fetchBooks: async () => {
    set({ loading: true });
    const books = await invoke<Book[]>("get_books");
    set({ books, loading: false });
  },
  addBook: async (book) => {
    const added = await invoke<Book>("add_book", { book });
    set((s) => ({ books: [added, ...s.books] }));
  },
  updateBook: async (book) => {
    await invoke("update_book", { book });
    set((s) => ({
      books: s.books.map((b) => (b.id === book.id ? book : b)),
    }));
  },
  deleteBook: async (id) => {
    await invoke("delete_book", { id });
    set((s) => ({ books: s.books.filter((b) => b.id !== id) }));
  },
  setSearch: (search) => set({ search }),
  setFilterStatus: (filterStatus) => set({ filterStatus }),
}));

export function useFilteredBooks() {
  const { books, search, filterStatus, sortBy, sortDirection } = useBookStore();

  const filtered = books.filter((b) => {
    const matchStatus = filterStatus === "all" || b.status === filterStatus;
    const q = search.toLowerCase();
    const matchSearch =
      !q ||
      b.title.toLowerCase().includes(q) ||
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
    case "created_at":
    default:
      cmp =
        new Date(a.created_at ?? 0).getTime() -
        new Date(b.created_at ?? 0).getTime();
      break;
  }
  return sortDirection === "asc" ? cmp : -cmp;
});
  return sorted;
}
