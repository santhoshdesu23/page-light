import { afterEach, describe, expect, it, vi } from "vitest";
import { POST as importPost } from "@/app/api/catalog/import/route";
import { parseGutenbergOpdsXml } from "@/lib/catalog/providers/gutenberg";
import {
  mapPageLightLangToOpenLibrary,
  normalizeOpenLibraryDoc,
} from "@/lib/catalog/providers/open-library";
import { resolveWikisourceSubdomain } from "@/lib/catalog/providers/wikisource";
import { isApprovedImportUrl } from "@/lib/catalog/rights";
import { searchOpenCatalogs } from "@/lib/catalog/search";

describe("Open Book Discovery (Open Library, Gutenberg, Wikisource)", () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it("maps Open Library availability honestly (public vs borrowable) and cover URLs", () => {
    expect(mapPageLightLangToOpenLibrary("hi-IN")).toBe("hin");
    expect(mapPageLightLangToOpenLibrary("te-IN")).toBe("tel");

    const publicBook = normalizeOpenLibraryDoc({
      key: "/works/OL1W",
      title: "Public Classic",
      author_name: ["Author A"],
      first_publish_year: 1920,
      cover_i: 12345,
      ebook_access: "public",
      language: ["eng"],
    });
    expect(publicBook.availability).toBe("OPEN_ACCESS");
    expect(publicBook.coverUrl).toContain("12345-M.jpg");
    expect(publicBook.importable).toBe(false);

    const borrowBook = normalizeOpenLibraryDoc({
      key: "/works/OL2W",
      title: "Borrowable Book",
      ebook_access: "borrowable",
    });
    expect(borrowBook.availability).toBe("BORROW_REQUIRED");
  });

  it("parses Project Gutenberg OPDS XML safely and distinguishes TXT vs EPUB-only entries", () => {
    const sampleOpds = `<?xml version="1.0" encoding="utf-8"?>
      <feed>
        <entry>
          <id>https://www.gutenberg.org/ebooks/1342</id>
          <title>Pride and Prejudice</title>
          <author><name>Jane Austen</name></author>
          <dcterms:language>en</dcterms:language>
          <rights>Public domain in the USA.</rights>
          <link rel="http://opds-spec.org/acquisition" type="text/plain; charset=utf-8" href="https://www.gutenberg.org/ebooks/1342.txt.utf-8" />
        </entry>
        <entry>
          <id>https://www.gutenberg.org/ebooks/9999</id>
          <title>EPUB Only Book</title>
          <author><name>Author B</name></author>
          <link rel="http://opds-spec.org/acquisition" type="application/epub+zip" href="https://www.gutenberg.org/ebooks/9999.epub.images" />
        </entry>
      </feed>`;

    const parsed = parseGutenbergOpdsXml(sampleOpds);
    expect(parsed).toHaveLength(2);
    expect(parsed[0].importable).toBe(true);
    expect(parsed[0].availability).toBe("DOWNLOADABLE");
    expect(parsed[0].rightsNotice).toContain("local country");
    expect(parsed[1].importable).toBe(false);
    expect(parsed[1].availability).toBe("EXTERNAL_READING");
  });

  it("resolves Wikisource language subdomains and isolates provider failures", async () => {
    expect(resolveWikisourceSubdomain("te-IN")).toBe("te");
    expect(resolveWikisourceSubdomain("hi-IN")).toBe("hi");

    const mockFetch = vi.fn(async (url: string | URL | Request) => {
      const s = String(url);
      if (s.includes("openlibrary.org")) {
        return new Response(
          JSON.stringify({
            docs: [{ key: "/works/OL1W", title: "OL Result", ebook_access: "public" }],
          }),
          { status: 200 }
        );
      }
      if (s.includes("gutenberg.org")) {
        throw new Error("Gutenberg timeout");
      }
      return new Response(
        JSON.stringify({
          query: { search: [{ pageid: 10, title: "Wikisource Page" }] },
        }),
        { status: 200 }
      );
    });

    const result = await searchOpenCatalogs(
      { query: "astronomy" },
      mockFetch as unknown as typeof fetch
    );
    expect(result.results.length).toBe(2);
    expect(result.providerStatus.find((p) => p.source === "gutenberg")?.ok).toBe(
      false
    );
    expect(result.providerStatus.find((p) => p.source === "open-library")?.ok).toBe(
      true
    );
  });

  it("rejects unapproved import URLs and validates approved hosts", async () => {
    expect(isApprovedImportUrl("https://www.gutenberg.org/ebooks/1342.txt.utf-8")).toBe(
      true
    );
    expect(isApprovedImportUrl("https://te.wikisource.org/w/api.php")).toBe(true);
    expect(isApprovedImportUrl("https://evil.example.com/book.txt")).toBe(false);

    const res = await importPost(
      new Request("http://localhost/api/catalog/import", {
        method: "POST",
        body: JSON.stringify({
          downloadUrl: "https://evil.example.com/book.txt",
          source: "gutenberg",
          title: "Evil",
        }),
      })
    );
    expect(res.status).toBe(400);
  });
});
