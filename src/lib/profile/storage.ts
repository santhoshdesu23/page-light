import type { GuestProfile } from "./types";

export const GUEST_PROFILE_STORAGE_KEY = "pagelight:guest-profile:v1";

export const DEFAULT_GUEST_PROFILE: GuestProfile = {
  displayName: "Guest Reader",
  initials: "GR",
  favoriteGenres: [],
  updatedAt: new Date(0).toISOString(),
};

export function deriveInitials(name: string): string {
  const parts = name
    .trim()
    .split(/\s+/)
    .filter(Boolean);
  if (parts.length === 0) return "GR";
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
}

export function loadGuestProfile(): GuestProfile {
  if (typeof window === "undefined") {
    return { ...DEFAULT_GUEST_PROFILE };
  }
  try {
    const raw = window.localStorage.getItem(GUEST_PROFILE_STORAGE_KEY);
    if (!raw) return { ...DEFAULT_GUEST_PROFILE };
    const parsed = JSON.parse(raw) as Partial<GuestProfile>;
    const displayName =
      typeof parsed.displayName === "string" && parsed.displayName.trim()
        ? parsed.displayName.trim().slice(0, 50)
        : DEFAULT_GUEST_PROFILE.displayName;
    const initials =
      typeof parsed.initials === "string" && parsed.initials.trim()
        ? parsed.initials.trim().slice(0, 3).toUpperCase()
        : deriveInitials(displayName);
    const favoriteGenres = Array.isArray(parsed.favoriteGenres)
      ? parsed.favoriteGenres.filter((g): g is string => typeof g === "string")
      : [];
    return {
      displayName,
      initials,
      favoriteGenres,
      updatedAt:
        typeof parsed.updatedAt === "string"
          ? parsed.updatedAt
          : DEFAULT_GUEST_PROFILE.updatedAt,
    };
  } catch {
    return { ...DEFAULT_GUEST_PROFILE };
  }
}

export function saveGuestProfile(profile: GuestProfile): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(
      GUEST_PROFILE_STORAGE_KEY,
      JSON.stringify(profile)
    );
  } catch {
    // ignore quota errors
  }
}
