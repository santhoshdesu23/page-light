export const COPYRIGHT_CHECK_WARNING =
  "Verify copyright status under your local country's laws before downloading or redistributing.";

export const APPROVED_IMPORT_HOSTS = new Set([
  "www.gutenberg.org",
  "gutenberg.org",
  "archive.org",
  "openlibrary.org",
]);

export function isApprovedImportUrl(rawUrl: string): boolean {
  try {
    const parsed = new URL(rawUrl);
    if (parsed.protocol !== "https:") return false;
    const host = parsed.hostname.toLowerCase();
    if (APPROVED_IMPORT_HOSTS.has(host)) return true;
    if (host.endsWith(".wikisource.org")) return true;
    return false;
  } catch {
    return false;
  }
}

export const PAGELIGHT_USER_AGENT =
  "PageLight/2.1 (Sarvam AI Hackathon; https://page-light-green.vercel.app)";
