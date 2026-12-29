"use client";

import { useState } from "react";
import {
  BookOpen,
  Flame,
  Heart,
  LogIn,
  Palette,
  Settings,
  User,
  X,
} from "lucide-react";
import { useI18n } from "@/components/i18n/I18nProvider";
import { LanguageSettingsPanel } from "@/components/i18n/LanguageSettingsPanel";
import { THEME_OPTIONS } from "@/components/books/ReadingSettings";
import type { BookDocument, ReadingTheme, WishlistItem } from "@/lib/books/types";
import { deriveInitials } from "@/lib/profile/storage";
import type { GuestProfile } from "@/lib/profile/types";
import { computeReadingStreaks, getLocalDateKey } from "@/lib/reading-journey/tracker";
import type { ReadingActivity, ReadingGoal } from "@/lib/reading-journey/types";

interface ProfileDrawerProps {
  open: boolean;
  onClose: () => void;
  profile: GuestProfile;
  onUpdateProfile: (next: GuestProfile) => void;
  theme: ReadingTheme;
  onThemeChange: (theme: ReadingTheme) => void;
  books: BookDocument[];
  wishlist: WishlistItem[];
  activities: ReadingActivity[];
  goal: ReadingGoal;
}

const GENRE_CHOICES = [
  "Mystery",
  "Science Fiction",
  "Fantasy",
  "Adventure",
  "Technology",
  "Personal Growth",
  "Inspirational",
];

export function ProfileDrawer({
  open,
  onClose,
  profile,
  onUpdateProfile,
  theme,
  onThemeChange,
  books,
  wishlist,
  activities,
  goal,
}: ProfileDrawerProps) {
  const { languagePreferences, updateLanguagePreferences } = useI18n();
  const [tab, setTab] = useState<"profile" | "settings">("profile");
  const [nameInput, setNameInput] = useState(profile.displayName);
  const [showSignInNote, setShowSignInNote] = useState(false);

  if (!open) return null;

  const streaks = computeReadingStreaks(activities, getLocalDateKey());
  const activeBooks = books.filter((b) => !b.archived);
  const readingCount = activeBooks.filter(
    (b) => b.readingProgress.percentage > 0 && b.readingProgress.percentage < 100
  ).length;
  const completedCount = books.filter(
    (b) => b.readingProgress.percentage >= 100
  ).length;

  function toggleGenre(genre: string) {
    const exists = profile.favoriteGenres.includes(genre);
    const next = exists
      ? profile.favoriteGenres.filter((g) => g !== genre)
      : [...profile.favoriteGenres, genre];
    onUpdateProfile({
      ...profile,
      favoriteGenres: next,
      updatedAt: new Date().toISOString(),
    });
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-black/40 sm:items-start sm:justify-end sm:p-4"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div
        role="dialog"
        aria-label="User profile and settings"
        className="max-h-[85dvh] w-full overflow-y-auto rounded-t-2xl border border-[var(--pl-border)] bg-[var(--pl-surface)] p-5 text-[var(--pl-fg)] shadow-2xl sm:mt-14 sm:max-w-md sm:rounded-2xl"
      >
        <div className="flex items-center justify-between gap-3 border-b border-[var(--pl-border)] pb-3">
          <div className="flex items-center gap-2.5">
            <span className="flex h-10 w-10 items-center justify-center rounded-full bg-[var(--pl-accent)] text-sm font-bold text-[var(--pl-accent-fg)]">
              {profile.initials}
            </span>
            <div>
              <h2 className="text-sm font-bold">{profile.displayName}</h2>
              <p className="text-[11px] text-[var(--pl-muted)]">
                Guest Mode · Local-first browser storage
              </p>
            </div>
          </div>

          <button
            type="button"
            aria-label="Close profile"
            onClick={onClose}
            className="rounded-lg p-1.5 text-[var(--pl-muted)] hover:bg-[var(--pl-surface-muted)] cursor-pointer"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>

        <div className="mt-3 flex gap-1.5 border-b border-[var(--pl-border)] pb-3">
          <button
            type="button"
            onClick={() => setTab("profile")}
            className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold cursor-pointer ${
              tab === "profile"
                ? "bg-[var(--pl-accent)] text-[var(--pl-accent-fg)]"
                : "border border-[var(--pl-border-strong)] bg-[var(--pl-bg)] text-[var(--pl-fg)]"
            }`}
          >
            <User className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Profile</span>
          </button>
          <button
            type="button"
            onClick={() => setTab("settings")}
            className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold cursor-pointer ${
              tab === "settings"
                ? "bg-[var(--pl-accent)] text-[var(--pl-accent-fg)]"
                : "border border-[var(--pl-border-strong)] bg-[var(--pl-bg)] text-[var(--pl-fg)]"
            }`}
          >
            <Settings className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Settings & Language</span>
          </button>
        </div>

        {tab === "profile" ? (
          <div className="mt-4 space-y-4 text-xs">
            {/* Real aggregated stats */}
            <div className="grid grid-cols-2 gap-2">
              <div className="rounded-xl border border-[var(--pl-border)] bg-[var(--pl-bg)] p-2.5">
                <span className="inline-flex items-center gap-1 text-[var(--pl-muted)]">
                  <Flame className="h-3.5 w-3.5 text-[var(--pl-accent)]" />
                  Streak
                </span>
                <p className="mt-1 text-sm font-bold">
                  {streaks.currentStreak}d (Best {streaks.longestStreak}d)
                </p>
              </div>
              <div className="rounded-xl border border-[var(--pl-border)] bg-[var(--pl-bg)] p-2.5">
                <span className="inline-flex items-center gap-1 text-[var(--pl-muted)]">
                  <BookOpen className="h-3.5 w-3.5 text-[var(--pl-accent)]" />
                  Books
                </span>
                <p className="mt-1 text-sm font-bold">
                  {readingCount} reading · {completedCount} done
                </p>
              </div>
              <div className="rounded-xl border border-[var(--pl-border)] bg-[var(--pl-bg)] p-2.5">
                <span className="inline-flex items-center gap-1 text-[var(--pl-muted)]">
                  <Heart className="h-3.5 w-3.5 text-[var(--pl-accent)]" />
                  Wishlist
                </span>
                <p className="mt-1 text-sm font-bold">{wishlist.length} saved</p>
              </div>
              <div className="rounded-xl border border-[var(--pl-border)] bg-[var(--pl-bg)] p-2.5">
                <span className="text-[var(--pl-muted)]">Daily Goal</span>
                <p className="mt-1 text-sm font-bold">
                  {goal.dailyPagesGoal} pages/day
                </p>
              </div>
            </div>

            {/* Guest display name */}
            <div className="space-y-1.5">
              <label
                htmlFor="guest-display-name"
                className="block font-semibold text-[var(--pl-fg)]"
              >
                Display Name
              </label>
              <div className="flex gap-2">
                <input
                  id="guest-display-name"
                  type="text"
                  value={nameInput}
                  onChange={(e) => setNameInput(e.target.value)}
                  className="flex-1 rounded-lg border border-[var(--pl-border-strong)] bg-[var(--pl-bg)] px-2.5 py-1.5 text-xs text-[var(--pl-fg)]"
                />
                <button
                  type="button"
                  onClick={() => {
                    const clean = nameInput.trim() || "Guest Reader";
                    onUpdateProfile({
                      ...profile,
                      displayName: clean,
                      initials: deriveInitials(clean),
                      updatedAt: new Date().toISOString(),
                    });
                  }}
                  className="rounded-lg bg-[var(--pl-accent)] px-3 py-1.5 font-semibold text-[var(--pl-accent-fg)] cursor-pointer"
                >
                  Save
                </button>
              </div>
            </div>

            {/* Favorite genres */}
            <div className="space-y-1.5">
              <p className="font-semibold text-[var(--pl-fg)]">
                Favorite Genres
              </p>
              <div className="flex flex-wrap gap-1.5">
                {GENRE_CHOICES.map((g) => {
                  const active = profile.favoriteGenres.includes(g);
                  return (
                    <button
                      key={g}
                      type="button"
                      onClick={() => toggleGenre(g)}
                      className={`rounded-full px-2.5 py-1 text-[11px] font-medium cursor-pointer ${
                        active
                          ? "bg-[var(--pl-accent)] text-[var(--pl-accent-fg)]"
                          : "border border-[var(--pl-border)] bg-[var(--pl-bg)] text-[var(--pl-muted)]"
                      }`}
                    >
                      {g}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Honest Sign In entry */}
            <div className="rounded-xl border border-[var(--pl-border)] bg-[var(--pl-bg)] p-3 space-y-2">
              <div className="flex items-center justify-between gap-2">
                <span className="font-semibold">Account</span>
                <button
                  type="button"
                  onClick={() => setShowSignInNote((prev) => !prev)}
                  className="inline-flex items-center gap-1 rounded-lg border border-[var(--pl-border-strong)] bg-[var(--pl-surface)] px-2.5 py-1 font-semibold hover:border-[var(--pl-accent)] cursor-pointer"
                >
                  <LogIn className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Sign In</span>
                </button>
              </div>
              {showSignInNote && (
                <p className="text-[11px] text-[var(--pl-muted)]">
                  Cloud sign-in (Google OAuth) is not configured in this
                  deployment. Continue as Guest — all your books, memories, and
                  progress stay safely saved in this browser.
                </p>
              )}
            </div>
          </div>
        ) : (
          <div className="mt-4 space-y-4">
            {/* Appearance > Advanced Reading Themes */}
            <div className="space-y-2">
              <div className="flex items-center gap-2">
                <Palette
                  className="h-4 w-4 text-[var(--pl-accent)]"
                  aria-hidden="true"
                />
                <h3 className="text-sm font-semibold text-[var(--pl-fg)]">
                  Appearance · Advanced Reading Themes
                </h3>
              </div>
              <div className="flex flex-wrap gap-1.5">
                {THEME_OPTIONS.map((option) => {
                  const active = theme === option.value;
                  return (
                    <button
                      key={option.value}
                      type="button"
                      aria-pressed={active}
                      onClick={() => onThemeChange(option.value)}
                      className={`inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-xs font-medium cursor-pointer ${
                        active
                          ? "bg-[var(--pl-accent)] text-[var(--pl-accent-fg)]"
                          : "border border-[var(--pl-border-strong)] bg-[var(--pl-bg)] text-[var(--pl-fg)]"
                      }`}
                    >
                      <span
                        className={`h-3 w-3 rounded-full border ${option.swatchClass}`}
                        aria-hidden="true"
                      />
                      <span>{option.label}</span>
                    </button>
                  );
                })}
              </div>
            </div>

            <LanguageSettingsPanel
              preferences={languagePreferences}
              onChange={updateLanguagePreferences}
            />
          </div>
        )}
      </div>
    </div>
  );
}
