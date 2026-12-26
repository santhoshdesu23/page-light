export type BookFormat = "pdf" | "txt";

export interface BookPage {
  pageNumber: number;
  content: string;
}

export interface BookBookmark {
  id: string;
  bookId: string;
  pageNumber: number;
  createdAt: string;
  note?: string;
}

export interface ReadingProgress {
  currentPage: number;
  totalPages: number;
  percentage: number;
  lastReadAt: string;
}

export interface BookDocument {
  id: string;
  title: string;
  originalFileName: string;
  format: BookFormat;
  fileSize: number;
  importedAt: string;
  updatedAt: string;
  totalPages: number;
  pages: BookPage[];
  readingProgress: ReadingProgress;
  bookmarks: BookBookmark[];
}

export type ReadingTheme = "paper" | "sepia" | "dark" | "high-contrast";
export type LineSpacing = "compact" | "comfortable" | "relaxed";

export interface ReadingPreferences {
  fontSize: number;
  lineSpacing: LineSpacing;
  theme: ReadingTheme;
}

export interface ExtractionProgress {
  stage: "reading" | "extracting" | "saving";
  currentPage?: number;
  totalPages?: number;
  message: string;
}
