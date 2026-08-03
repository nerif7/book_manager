export type ReadStatus = "unread" | "reading" | "finished";

export interface Book {
  id?: number;
  isbn?: string;
  title: string;
  author?: string;
  publisher?: string;
  year?: number;
  pages?: number;
  genre?: string;
  cover_url?: string;
  description?: string;
  status: ReadStatus;
  rating?: number;
  notes?: string;
  created_at?: string;
  updated_at?: string;
}

export interface BookFormData {
  isbn: string;
  title: string;
  author: string;
  publisher: string;
  year: string;
  pages: string;
  genre: string;
  cover_url: string;
  description: string;
  status: ReadStatus;
  rating: string;
  notes: string;
}

export type SortKey = "title" | "author" | "rating" | "created_at";
export type SortDirection = "asc" | "desc";

