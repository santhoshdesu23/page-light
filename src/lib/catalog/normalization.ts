const SAFE_RASTER_DATA_IMAGE_RE =
  /^data:image\/(?:png|jpeg|jpg|webp|gif);base64,[A-Za-z0-9+/=\s]+$/i;

const UNSAFE_OR_NON_IMAGE_EXT_RE = /\.(?:svg|html?|xhtml|xml)(?:[?#].*)?$/i;

/**
 * Resolves a provider link (e.g. TXT download or webpage) against the provider's
 * HTTPS base URL, rejecting unsafe schemes such as `javascript:` or `data:`.
 */
export function resolveProviderLinkUrl(
  rawUrl: string | undefined | null,
  providerBaseUrl: string
): string | undefined {
  if (!rawUrl) return undefined;
  const trimmed = rawUrl.trim();
  if (!trimmed) return undefined;

  // Reject unsafe schemes explicitly before URL parsing
  if (/^(?:javascript|vbscript|data|file|blob):/i.test(trimmed)) {
    return undefined;
  }

  try {
    const base = new URL(providerBaseUrl);
    const resolved = trimmed.startsWith("//")
      ? new URL(`${base.protocol}${trimmed}`)
      : new URL(trimmed, base);

    if (resolved.protocol !== "https:") {
      return undefined;
    }
    return resolved.toString();
  } catch {
    return undefined;
  }
}

/**
 * Sanitizes and normalizes an incoming book cover URI.
 *
 * - Preserves valid raster `data:image/(png|jpeg|jpg|webp|gif);base64,...` URIs
 *   without prepending a provider hostname.
 * - Preserves valid `https://` URLs and resolves relative provider paths
 *   against `providerBaseUrl`.
 * - Rejects `javascript:`, `http:`, `data:image/svg+xml`, `data:text/html`,
 *   malformed `/data:...` paths, and remote `.svg` / `.html` resources.
 */
export function sanitizeCoverUrl(
  rawUrl: string | undefined | null,
  providerBaseUrl: string
): string | undefined {
  if (!rawUrl) return undefined;
  const trimmed = rawUrl.trim();
  if (!trimmed) return undefined;

  // 1. Handle data: URIs before any relative-URL resolution
  if (/^data:/i.test(trimmed)) {
    if (SAFE_RASTER_DATA_IMAGE_RE.test(trimmed)) {
      return trimmed.replace(/\s+/g, "");
    }
    return undefined;
  }

  // 2. Reject javascript:, vbscript:, file:, blob:, http:, etc.
  if (/^[a-z][a-z0-9+.-]*:/i.test(trimmed) && !/^https:/i.test(trimmed)) {
    return undefined;
  }

  try {
    const base = new URL(providerBaseUrl);
    if (base.protocol !== "https:") return undefined;

    const resolved = trimmed.startsWith("//")
      ? new URL(`https:${trimmed}`)
      : new URL(trimmed, base);

    if (resolved.protocol !== "https:") {
      return undefined;
    }

    // Reject malformed URLs where a data: URI was concatenated onto a path
    if (/^\/?data:/i.test(resolved.pathname)) {
      return undefined;
    }

    // Do not trust remote HTML or SVG as image content
    if (UNSAFE_OR_NON_IMAGE_EXT_RE.test(resolved.pathname)) {
      return undefined;
    }

    return resolved.toString();
  } catch {
    return undefined;
  }
}
