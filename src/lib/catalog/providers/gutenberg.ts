import { resolveProviderLinkUrl, sanitizeCoverUrl } from "../normalization";
import { COPYRIGHT_CHECK_WARNING, PAGELIGHT_USER_AGENT } from "../rights";
import type { BookSearchResult, CatalogSearchFilters } from "../types";

const GUTENBERG_BASE_URL = "https://www.gutenberg.org";
const GUTENBERG_OPDS_ENDPOINT = `${GUTENBERG_BASE_URL}/ebooks/search.opds/`;

function decodeXmlEntities(text: string): string {
  return text
    .replace(/&amp;/g, "&")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'");
}

function extractTagText(xmlBlock: string, tagName: string): string {
  const match = xmlBlock.match(
    new RegExp(`<${tagName}[^>]*>([\\s\\S]*?)<\\/${tagName}>`, "i")
  );
  return match ? decodeXmlEntities(match[1].trim()) : "";
}

export function parseGutenbergOpdsXml(xml: string): BookSearchResult[] {
  const entries = xml.match(/<entry>[\s\S]*?<\/entry>/gi) ?? [];
  const results: BookSearchResult[] = [];

  for (const entry of entries.slice(0, 8)) {
    const rawId = extractTagText(entry, "id");
    const title = extractTagText(entry, "title") || "Untitled";
    const authorBlock = entry.match(/<author>[\s\S]*?<\/author>/i)?.[0] ?? "";
    const authorName =
      extractTagText(authorBlock, "name") || "Project Gutenberg Author";
    const language = extractTagText(entry, "dcterms:language") || "en";
    const rights = extractTagText(entry, "rights");

    const idDigits = rawId.match(/(\d+)/)?.[1] ?? encodeURIComponent(title);
    const sourceUrl = `https://www.gutenberg.org/ebooks/${idDigits}`;

    const linkTags = entry.match(/<link\b[^>]*\/?>/gi) ?? [];
    let txtDownloadUrl: string | undefined;
    let coverUrl: string | undefined;
    const formats: string[] = [];

    for (const tag of linkTags) {
      const hrefMatch = tag.match(/href=["']([^"']+)["']/i);
      const typeMatch = tag.match(/type=["']([^"']+)["']/i);
      const relMatch = tag.match(/rel=["']([^"']+)["']/i);
      const href = hrefMatch ? decodeXmlEntities(hrefMatch[1]) : "";
      const type = typeMatch?.[1]?.toLowerCase() ?? "";
      const rel = relMatch?.[1]?.toLowerCase() ?? "";

      if (!href) continue;

      if (type.includes("text/plain") && !txtDownloadUrl) {
        const resolvedTxt = resolveProviderLinkUrl(href, GUTENBERG_BASE_URL);
        if (resolvedTxt) {
          txtDownloadUrl = resolvedTxt;
          formats.push("TXT");
        }
      } else if (type.includes("epub")) {
        formats.push("EPUB");
      } else if (rel.includes("image") || type.startsWith("image/")) {
        if (!coverUrl) {
          coverUrl = sanitizeCoverUrl(href, GUTENBERG_BASE_URL);
        }
      }
    }

    const subjects: string[] = [];
    const catMatches = entry.matchAll(/<category[^>]*label=["']([^"']+)["']/gi);
    for (const m of catMatches) {
      if (m[1]) subjects.push(decodeXmlEntities(m[1]));
    }

    const hasTxt = Boolean(txtDownloadUrl);

    results.push({
      id: `pg:${idDigits}`,
      source: "gutenberg",
      sourceLabel: "Project Gutenberg",
      title,
      authors: [authorName],
      coverUrl,
      language,
      subjects: subjects.slice(0, 4),
      format: formats.length > 0 ? Array.from(new Set(formats)).join(", ") : "Web",
      availability: hasTxt ? "DOWNLOADABLE" : "EXTERNAL_READING",
      downloadUrl: txtDownloadUrl,
      readUrl: sourceUrl,
      sourceUrl,
      license: rights || "Project Gutenberg License",
      rightsNotice: `${rights || "Project Gutenberg License."} ${COPYRIGHT_CHECK_WARNING}`,
      importable: hasTxt,
    });
  }

  return results;
}

export async function searchProjectGutenberg(
  filters: CatalogSearchFilters,
  fetchImpl: typeof fetch = fetch
): Promise<BookSearchResult[]> {
  const parts = [
    filters.query.trim(),
    filters.title?.trim(),
    filters.author?.trim(),
    filters.subject?.trim(),
  ].filter(Boolean);
  const query = parts.join(" ").trim();
  if (!query) return [];

  const params = new URLSearchParams({ query });
  const url = `${GUTENBERG_OPDS_ENDPOINT}?${params.toString()}`;

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 10_000);
  try {
    const response = await fetchImpl(url, {
      headers: { "User-Agent": PAGELIGHT_USER_AGENT },
      signal: controller.signal,
      cache: "no-store",
    });
    if (!response.ok) {
      throw new Error(`Project Gutenberg returned HTTP ${response.status}`);
    }
    const xml = await response.text();
    return parseGutenbergOpdsXml(xml);
  } finally {
    clearTimeout(timer);
  }
}
