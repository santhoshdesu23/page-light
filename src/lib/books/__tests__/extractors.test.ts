import { afterEach, describe, expect, it, vi } from "vitest";
import { extractPdfFromFile, reconstructPdfPageText } from "@/lib/books/pdf-extractor";
import { BookExtractionError, extractTxtPages } from "@/lib/books/txt-extractor";
import {
  MAX_PDF_BYTES,
  MAX_TXT_BYTES,
  deriveBookTitle,
  hasPdfMagicHeader,
  validateBookFile,
} from "@/lib/books/validation";

describe("validateBookFile & helpers", () => {
  it("accepts valid PDF and TXT files within limits", () => {
    expect(
      validateBookFile({ name: "novel.pdf", size: 1024, type: "application/pdf" })
    ).toEqual({ ok: true, format: "pdf" });
    expect(
      validateBookFile({ name: "notes.txt", size: 512, type: "text/plain" })
    ).toEqual({ ok: true, format: "txt" });
  });

  it("rejects unsupported extensions, empty files, MIME mismatches, and oversized files", () => {
    expect(
      validateBookFile({ name: "book.epub", size: 1000, type: "" }).ok
    ).toBe(false);
    expect(
      validateBookFile({ name: "empty.txt", size: 0, type: "text/plain" }).ok
    ).toBe(false);
    expect(
      validateBookFile({ name: "fake.pdf", size: 500, type: "image/png" }).ok
    ).toBe(false);
    expect(
      validateBookFile({
        name: "huge.pdf",
        size: MAX_PDF_BYTES + 1,
        type: "application/pdf",
      }).ok
    ).toBe(false);
    expect(
      validateBookFile({
        name: "huge.txt",
        size: MAX_TXT_BYTES + 1,
        type: "text/plain",
      }).ok
    ).toBe(false);
  });

  it("verifies %PDF- magic header and derives readable titles", () => {
    const validBuf = new TextEncoder().encode("%PDF-1.7\n...").buffer;
    const invalidBuf = new TextEncoder().encode("Not a PDF").buffer;
    expect(hasPdfMagicHeader(validBuf)).toBe(true);
    expect(hasPdfMagicHeader(invalidBuf)).toBe(false);
    expect(deriveBookTitle("atomic_habits-summary.pdf")).toBe(
      "atomic habits summary"
    );
  });
});

describe("extractTxtPages", () => {
  it("strips UTF-8 BOM, preserves paragraphs, and splits into sections", () => {
    const raw =
      "\uFEFFFirst paragraph with some words.\r\n\r\nSecond paragraph.\n\nThird paragraph.";
    const pages = extractTxtPages(raw, 45);

    expect(pages.length).toBeGreaterThan(1);
    expect(pages[0].pageNumber).toBe(1);
    expect(pages[0].content).toContain("First paragraph");
    expect(pages.map((p) => p.content).join("\n\n")).toContain("Third paragraph.");
  });

  it("throws EMPTY_CONTENT for whitespace-only text", () => {
    expect(() => extractTxtPages("   \n\n  ")).toThrow(BookExtractionError);
  });
});

describe("reconstructPdfPageText & extractPdfFromFile", () => {
  afterEach(() => {
    vi.restoreAllMocks();
    vi.doUnmock("pdfjs-dist");
  });

  it("reconstructs lines and paragraph breaks from PDF text items", () => {
    const text = reconstructPdfPageText([
      { str: "Chapter 1", transform: [1, 0, 0, 1, 0, 700] },
      { str: "Once upon a time.", transform: [1, 0, 0, 1, 0, 670] },
      { str: "Next line.", transform: [1, 0, 0, 1, 0, 660] },
    ]);

    expect(text).toContain("Chapter 1\n\nOnce upon a time.\nNext line.");
  });

  it("rejects files without a PDF magic header", async () => {
    const file = new File(["plain text"], "fake.pdf", { type: "application/pdf" });
    await expect(extractPdfFromFile(file)).rejects.toMatchObject({
      code: "INVALID_FILE",
    });
  });

  it("extracts multi-page PDF text and detects scanned/empty PDFs", async () => {
    const getPageMock = vi
      .fn()
      .mockResolvedValueOnce({
        getTextContent: async () => ({
          items: [{ str: "Page one has enough readable text.", transform: [1, 0, 0, 1, 0, 700] }],
        }),
      })
      .mockResolvedValueOnce({
        getTextContent: async () => ({
          items: [{ str: "Page two also has readable text.", transform: [1, 0, 0, 1, 0, 700] }],
        }),
      });

    vi.doMock("pdfjs-dist", () => ({
      GlobalWorkerOptions: { workerSrc: "" },
      getDocument: () => ({
        promise: Promise.resolve({
          numPages: 2,
          getPage: getPageMock,
          cleanup: vi.fn().mockResolvedValue(undefined),
        }),
      }),
    }));

    const validFile = new File(["%PDF-1.4\nbody"], "sample.pdf", {
      type: "application/pdf",
    });
    const pages = await extractPdfFromFile(validFile);
    expect(pages).toHaveLength(2);
    expect(pages[0].content).toContain("Page one");
    expect(pages[1].content).toContain("Page two");

    // Now test scanned/empty PDF
    vi.doMock("pdfjs-dist", () => ({
      GlobalWorkerOptions: { workerSrc: "" },
      getDocument: () => ({
        promise: Promise.resolve({
          numPages: 1,
          getPage: async () => ({
            getTextContent: async () => ({ items: [{ str: "   " }] }),
          }),
          cleanup: vi.fn().mockResolvedValue(undefined),
        }),
      }),
    }));

    await expect(extractPdfFromFile(validFile)).rejects.toMatchObject({
      code: "SCANNED_OR_EMPTY_PDF",
    });
  });

  it("handles encrypted PDFs with ENCRYPTED_PDF error", async () => {
    const passwordErr = new Error("Password required");
    passwordErr.name = "PasswordException";

    vi.doMock("pdfjs-dist", () => ({
      GlobalWorkerOptions: { workerSrc: "" },
      getDocument: () => ({
        promise: Promise.reject(passwordErr),
      }),
    }));

    const file = new File(["%PDF-1.4\nencrypted"], "locked.pdf", {
      type: "application/pdf",
    });

    await expect(extractPdfFromFile(file)).rejects.toMatchObject({
      code: "ENCRYPTED_PDF",
    });
  });
});
