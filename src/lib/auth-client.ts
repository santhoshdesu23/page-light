"use client";

import { createAuthClient } from "better-auth/react";
import { anonymousClient } from "better-auth/client/plugins";

export const authClient = createAuthClient({
  plugins: [anonymousClient()],
});

/**
 * Validates that a post-auth redirect URL is a safe relative internal path,
 * preventing open-redirect attacks (e.g. //evil.com or https://evil.com).
 */
export function resolveSafeRedirect(
  raw: string | null | undefined,
  fallback = "/profile"
): string {
  if (!raw) return fallback;
  const trimmed = raw.trim();
  if (
    !trimmed.startsWith("/") ||
    trimmed.startsWith("//") ||
    trimmed.startsWith("/\\")
  ) {
    return fallback;
  }
  return trimmed;
}
