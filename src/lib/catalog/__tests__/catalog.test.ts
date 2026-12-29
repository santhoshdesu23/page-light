import { afterEach, describe, expect, it, vi } from "vitest";
import { POST as importPost } from "@/app/api/catalog/import/route";
import {
  resolveProviderLinkUrl,
  sanitizeCoverUrl,
} from "@/lib/catalog/normalization";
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

  it("sanitizes cover URLs: preserves HTTPS, raster data:image, relative paths, and rejects unsafe or malformed URIs", () => {
    const base = "https://www.gutenberg.org";

    // Absolute HTTPS URLs
    expect(
      sanitizeCoverUrl("https://covers.openlibrary.org/b/id/10527843-M.jpg", base)
    ).toBe("https://covers.openlibrary.org/b/id/10527843-M.jpg");

    // Valid raster data:image URIs must NOT have Gutenberg host prepended
    const validPngData = "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAAB";
    expect(sanitizeCoverUrl(validPngData, base)).toBe(validPngData);
    expect(
      sanitizeCoverUrl("data:image/jpeg;base64,/9j/4AAQSkZJRg==", base)
    ).toBe("data:image/jpeg;base64,/9j/4AAQSkZJRg==");

    // Relative provider URLs resolve against provider base
    expect(sanitizeCoverUrl("/cache/epub/11/pg11.cover.medium.jpg", base)).toBe(
      "https://www.gutenberg.org/cache/epub/11/pg11.cover.medium.jpg"
    );

    // Malformed concatenated Gutenberg + data URI is rejected
    expect(
      sanitizeCoverUrl(
        "https://www.gutenberg.org/data:image/png;base64,iVBORw0KGgo=",
        base
      )
    ).toBeUndefined();

    // Unsafe schemes & remote SVG/HTML are rejected
    expect(sanitizeCoverUrl("javascript:alert(1)", base)).toBeUndefined();
    expect(sanitizeCoverUrl("http://www.gutenberg.org/cover.jpg", base)).toBeUndefined();
    expect(sanitizeCoverUrl("data:image/svg+xml;base64,PHN2Zz4=", base)).toBeUndefined();
    expect(sanitizeCoverUrl("data:text/html,<script>alert(1)</script>", base)).toBeUndefined();
    expect(sanitizeCoverUrl("https://www.gutenberg.org/cover.svg", base)).toBeUndefined();
    expect(sanitizeCoverUrl("https://www.gutenberg.org/cover.html", base)).toBeUndefined();

    // resolveProviderLinkUrl rejects javascript: and data:
    expect(resolveProviderLinkUrl("javascript:void(0)", base)).toBeUndefined();
    expect(resolveProviderLinkUrl("/ebooks/11.txt.utf-8", base)).toBe(
      "https://www.gutenberg.org/ebooks/11.txt.utf-8"
    );
  });

  it("preserves data:image cover URIs in Gutenberg OPDS XML without prepending gutenberg.org", () => {
    const opdsWithDataCover = `<?xml version="1.0" encoding="utf-8"?>
      <feed>
        <entry>
          <id>https://www.gutenberg.org/ebooks/11</id>
          <title>Alice's Adventures in Wonderland</title>
          <author><name>Lewis Carroll</name></author>
          <link rel="http://opds-spec.org/image" type="image/png" href="data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAAB" />
        </entry>
      </feed>`;

    const parsed = parseGutenbergOpdsXml(opdsWithDataCover);
    expect(parsed).toHaveLength(1);
    expect(parsed[0].coverUrl).toBe(
      "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAAB"
    );
    expect(parsed[0].coverUrl).not.toContain("https://www.gutenberg.org/data:");
  });
});
