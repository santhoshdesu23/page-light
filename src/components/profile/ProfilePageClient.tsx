"use client";

import { useEffect, useState, type FormEvent } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ArrowLeft,
  BookOpen,
  Check,
  Clock,
  Compass,
  Flame,
  Heart,
  History,
  Library,
  Loader2,
  LogIn,
  LogOut,
  Palette,
  Settings,
  Sparkles,
  Tag,
  User,
  UserPlus,
} from "lucide-react";
import { I18nProvider, useI18n } from "@/components/i18n/I18nProvider";
import { LanguageSettingsPanel } from "@/components/i18n/LanguageSettingsPanel";
import { THEME_OPTIONS } from "@/components/books/ReadingSettings";
import {
  loadDefaultAdaptiveMode,
  saveDefaultAdaptiveMode,
} from "@/lib/adaptive-reading/storage";
import type { AdaptiveReadingMode } from "@/lib/adaptive-reading/types";
import { authClient } from "@/lib/auth-client";
import {
  loadLanguagePreferences,
  saveLanguagePreferences,
} from "@/lib/books/language-preferences";
import { loadPreferences, savePreferences } from "@/lib/books/preferences";
import {
  listBookMemories,
  listBooks,
  listWishlistItems,
} from "@/lib/books/storage";
import type {
  BookDocument,
  ReadingTheme,
  WishlistItem,
} from "@/lib/books/types";
import type { BookMemory } from "@/lib/memory/types";
import {
  deriveInitials,
  loadGuestProfile,
  saveGuestProfile,
} from "@/lib/profile/storage";
import {
  AVATAR_PRESETS,
  DEFAULT_USER_PROFILE_PREFERENCES,
  PROFILE_GENRE_OPTIONS,
  type UserProfileDTO,
} from "@/lib/profile/types";
import {
  getReadingGoal,
  listAllReadingActivity,
  saveReadingGoal,
} from "@/lib/reading-journey/storage";
import {
  computeReadingStreaks,
  getLocalDateKey,
} from "@/lib/reading-journey/tracker";
import type { ReadingActivity, ReadingGoal } from "@/lib/reading-journey/types";

type ProfileSection =
  | "overview"
  | "history"
  | "books"
  | "wishlist"
  | "genres"
  | "preferences"
  | "account";

interface SessionUserInfo {
  id: string;
  name: string;
  email: string | null;
  isAnonymous: boolean;
}

interface ProfilePageClientProps {
  initialUser: SessionUserInfo | null;
  initialProfile: UserProfileDTO | null;
  judgeDemoEnabled: boolean;
  authConfigured: boolean;
}

const AVATAR_COLOR_MAP: Record<string, string> = {
  forest: "bg-[#2B5B4E] text-white",
  sepia: "bg-[#9B7448] text-white",
  amber: "bg-[#B45309] text-white",
  indigo: "bg-[#3730A3] text-white",
  plum: "bg-[#701A75] text-white",
  slate: "bg-[#334155] text-white",
};

function ProfilePageInner({
  initialUser,
  initialProfile,
  judgeDemoEnabled,
  authConfigured,
}: ProfilePageClientProps) {
  const router = useRouter();
  const { languagePreferences, updateLanguagePreferences } = useI18n();

  const [section, setSection] = useState<ProfileSection>("overview");
  const [user, setUser] = useState<SessionUserInfo | null>(initialUser);
  const [, setProfile] = useState<UserProfileDTO | null>(initialProfile);

  const [displayName, setDisplayName] = useState(
    initialProfile?.displayName ||
      (initialUser?.isAnonymous ? "Judge Demo" : initialUser?.name) ||
      "Guest Reader"
  );
  const [bio, setBio] = useState(initialProfile?.bio ?? "");
  const [avatarPreset, setAvatarPreset] = useState(
    initialProfile?.avatarPreset ?? "forest"
  );
  const [favoriteGenres, setFavoriteGenres] = useState<string[]>(
    initialProfile?.favoriteGenres ?? []
  );

  const [theme, setTheme] = useState<ReadingTheme>(
    initialProfile?.preferences.theme ?? "paper"
  );
  const [adaptiveMode, setAdaptiveMode] = useState<AdaptiveReadingMode>("standard");
  const [dailyGoalPages, setDailyGoalPages] = useState<number>(
    initialProfile?.preferences.dailyPageGoal ?? 10
  );

  // Local IndexedDB reading data (books remain local to browser)
  const [books, setBooks] = useState<BookDocument[]>([]);
  const [wishlist, setWishlist] = useState<WishlistItem[]>([]);
  const [memories, setMemories] = useState<Record<string, BookMemory>>({});
  const [activities, setActivities] = useState<ReadingActivity[]>([]);
  const [goal, setGoal] = useState<ReadingGoal>({
    key: "reading_goal",
    dailyPagesGoal: 10,
    updatedAt: new Date(0).toISOString(),
  });
  const [localLoaded, setLocalLoaded] = useState(false);

  const [isSaving, setIsSaving] = useState(false);
  const [saveFeedback, setSaveFeedback] = useState<string | null>(null);
  const [saveError, setSaveError] = useState<string | null>(null);
  const [isSigningOut, setIsSigningOut] = useState(false);

  useEffect(() => {
    let active = true;
    async function loadLocalData() {
      const savedPrefs = loadPreferences();
      const activeTheme = initialProfile?.preferences.theme ?? savedPrefs.theme;
      setTheme(activeTheme);
      if (typeof document !== "undefined") {
        document.documentElement.setAttribute("data-theme", activeTheme);
      }

      setAdaptiveMode(loadDefaultAdaptiveMode());

      if (!initialProfile) {
        const guest = loadGuestProfile();
        setDisplayName(guest.displayName);
        setFavoriteGenres(guest.favoriteGenres);
      }

      try {
        const [loadedBooks, loadedWishlist, loadedMemories, loadedActs, loadedGoal] =
          await Promise.all([
            listBooks(),
            listWishlistItems(),
            listBookMemories(),
            listAllReadingActivity(),
            getReadingGoal(),
          ]);
        if (!active) return;
        setBooks(loadedBooks);
        setWishlist(loadedWishlist);
        setMemories(loadedMemories);
        setActivities(loadedActs);
        setGoal(loadedGoal);
        setDailyGoalPages(
          initialProfile?.preferences.dailyPageGoal ?? loadedGoal.dailyPagesGoal
        );
      } catch {
        // IndexedDB unavailable in restricted mode
      } finally {
        if (active) setLocalLoaded(true);
      }
    }
    void loadLocalData();
    return () => {
      active = false;
    };
  }, [initialProfile]);

  function applyTheme(nextTheme: ReadingTheme) {
    setTheme(nextTheme);
    if (typeof document !== "undefined") {
      document.documentElement.setAttribute("data-theme", nextTheme);
    }
    const current = loadPreferences();
    savePreferences({ ...current, theme: nextTheme });
  }

  async function persistProfilePatch(
    patch: Record<string, unknown>,
    successMsg = "Profile saved."
  ) {
    setSaveError(null);
    setSaveFeedback(null);

    if (!user) {
      // Guest local persistence
      const guest = loadGuestProfile();
      const nextName =
        typeof patch.displayName === "string"
          ? patch.displayName
          : guest.displayName;
      const nextGenres = Array.isArray(patch.favoriteGenres)
        ? (patch.favoriteGenres as string[])
        : guest.favoriteGenres;
      saveGuestProfile({
        displayName: nextName,
        initials: deriveInitials(nextName),
        favoriteGenres: nextGenres,
        updatedAt: new Date().toISOString(),
      });
      setSaveFeedback(successMsg);
      return;
    }

    setIsSaving(true);
    try {
      const res = await fetch("/api/profile", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(patch),
      });
      const data = (await res.json()) as {
        profile?: UserProfileDTO;
        error?: string;
      };
      if (!res.ok || !data.profile) {
        throw new Error(data.error || "Could not update profile.");
      }
      setProfile(data.profile);
      setSaveFeedback(successMsg);
    } catch (err) {
      setSaveError(
        err instanceof Error ? err.message : "Could not save profile."
      );
    } finally {
      setIsSaving(false);
    }
  }

  async function handleAccountSave(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    await persistProfilePatch(
      {
        displayName: displayName.trim() || "PageLight Reader",
        bio: bio.trim(),
        avatarPreset,
      },
      "Account details saved."
    );
  }

  async function handleToggleGenre(genre: string) {
    const next = favoriteGenres.includes(genre)
      ? favoriteGenres.filter((g) => g !== genre)
      : [...favoriteGenres, genre];
    setFavoriteGenres(next);
    await persistProfilePatch({ favoriteGenres: next }, "Favorite genres updated.");
  }

  async function handleSavePreferences() {
    const nextGoal: ReadingGoal = {
      ...goal,
      dailyPagesGoal: dailyGoalPages,
      updatedAt: new Date().toISOString(),
    };
    setGoal(nextGoal);
    void saveReadingGoal(nextGoal);
    saveDefaultAdaptiveMode(adaptiveMode);

    await persistProfilePatch(
      {
        preferences: {
          interfaceLanguage: languagePreferences.appLanguage,
          readingLanguage: languagePreferences.aiResponseLanguage,
          voiceLanguage: languagePreferences.voiceInputLanguage,
          narrationLanguage: languagePreferences.narrationLanguage,
          adaptiveMode,
          dailyPageGoal: dailyGoalPages,
          theme,
        },
      },
      "Reading preferences saved."
    );
  }

  async function handleSignOut() {
    if (isSigningOut) return;
    setIsSigningOut(true);
    try {
      await authClient.signOut();
      setUser(null);
      setProfile(null);
      router.push("/");
      router.refresh();
    } finally {
      setIsSigningOut(false);
    }
  }

  // Real statistics from local IndexedDB
  const activeBooks = books.filter((b) => !b.archived);
  const currentlyReading = activeBooks.filter(
    (b) => b.readingProgress.percentage > 0 && b.readingProgress.percentage < 100
  );
  const completedBooks = books.filter(
    (b) => b.readingProgress.percentage >= 100
  );
  const streaks = computeReadingStreaks(activities, getLocalDateKey());
  const totalPagesRead = activities.reduce(
    (sum, a) => sum + (a.pagesCount ?? 0),
    0
  );
  const savedVocabularyCount = Object.values(memories).reduce((sum, m) => {
    const vocab = (m as unknown as { savedVocabulary?: unknown[] }).savedVocabulary;
    return sum + (Array.isArray(vocab) ? vocab.length : 0);
  }, 0);
  const goalsCompleted = streaks.completedGoalsCount;

  const recentBooks = [...activeBooks]
    .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt))
    .slice(0, 6);

  const statusLabel = user
    ? user.isAnonymous
      ? "Judge Demo"
      : "Registered Reader"
    : "Guest Reader";

  const avatarClass = AVATAR_COLOR_MAP[avatarPreset] ?? AVATAR_COLOR_MAP.forest;
  const initials = deriveInitials(displayName);

  const navItems: { id: ProfileSection; label: string; icon: typeof User }[] = [
    { id: "overview", label: "Overview", icon: User },
    { id: "history", label: "Reading History", icon: History },
    { id: "books", label: "My Books", icon: Library },
    { id: "wishlist", label: "Wishlist", icon: Heart },
    { id: "genres", label: "Favorite Genres", icon: Tag },
    { id: "preferences", label: "Reading Preferences", icon: Palette },
    { id: "account", label: "Account Settings", icon: Settings },
  ];

  return (
    <div className="min-h-screen bg-[var(--pl-bg)] text-[var(--pl-fg)]">
      <header className="border-b border-[var(--pl-border)] bg-[var(--pl-surface)]">
        <div className="mx-auto flex max-w-5xl flex-wrap items-center justify-between gap-3 px-4 py-3 sm:px-6">
          <Link
            href="/"
            className="inline-flex items-center gap-1.5 text-sm font-medium text-[var(--pl-muted)] hover:text-[var(--pl-fg)]"
          >
            <ArrowLeft className="h-4 w-4" aria-hidden="true" />
            <span>Back to PageLight</span>
          </Link>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() =>
                applyTheme(theme === "dark" || theme === "high-contrast" ? "paper" : "dark")
              }
              className="rounded-lg border border-[var(--pl-border-strong)] bg-[var(--pl-bg)] px-2.5 py-1.5 text-xs font-medium text-[var(--pl-fg)] hover:border-[var(--pl-accent)] cursor-pointer"
            >
              {theme === "dark" || theme === "high-contrast" ? "Light" : "Dark"}
            </button>
            {user ? (
              <button
                type="button"
                onClick={() => void handleSignOut()}
                disabled={isSigningOut}
                className="inline-flex items-center gap-1.5 rounded-lg border border-[var(--pl-border-strong)] bg-[var(--pl-bg)] px-3 py-1.5 text-xs font-semibold text-[var(--pl-fg)] hover:border-[var(--pl-danger-border)] hover:text-[var(--pl-danger-fg)] cursor-pointer"
              >
                <LogOut className="h-3.5 w-3.5" aria-hidden="true" />
                <span>{isSigningOut ? "Signing Out..." : "Sign Out"}</span>
              </button>
            ) : (
              <Link
                href="/login"
                className="inline-flex items-center gap-1.5 rounded-lg bg-[var(--pl-accent)] px-3 py-1.5 text-xs font-semibold text-[var(--pl-accent-fg)] hover:bg-[var(--pl-accent-hover)]"
              >
                <LogIn className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Sign In</span>
              </Link>
            )}
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-5xl px-4 py-6 sm:px-6">
        {/* Judge Demo Banner */}
        {user?.isAnonymous && (
          <div className="mb-5 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[var(--pl-accent)]/40 bg-[var(--pl-accent-soft)] p-4">
            <div className="space-y-1">
              <div className="flex items-center gap-2">
                <span className="inline-flex items-center gap-1 rounded-full bg-[var(--pl-accent)] px-2.5 py-0.5 text-[11px] font-semibold text-[var(--pl-accent-fg)]">
                  <Sparkles className="h-3 w-3" aria-hidden="true" />
                  Judge Demo Mode
                </span>
              </div>
              <p className="text-sm font-medium text-[var(--pl-fg)]">
                You&apos;re exploring PageLight in a temporary demo session.
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <Link
                href="/#explore-stories"
                className="inline-flex items-center gap-1.5 rounded-lg bg-[var(--pl-accent)] px-3.5 py-2 text-xs font-semibold text-[var(--pl-accent-fg)] hover:bg-[var(--pl-accent-hover)]"
              >
                <Compass className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Start Exploring PageLight</span>
              </Link>
              <Link
                href="/signup"
                className="inline-flex items-center gap-1.5 rounded-lg border border-[var(--pl-border-strong)] bg-[var(--pl-surface)] px-3.5 py-2 text-xs font-semibold text-[var(--pl-fg)] hover:border-[var(--pl-accent)]"
              >
                <UserPlus className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Upgrade to Permanent Account</span>
              </Link>
            </div>
          </div>
        )}

        {/* Unauthenticated Guest Banner */}
        {!user && (
          <div className="mb-5 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[var(--pl-border)] bg-[var(--pl-surface)] p-4">
            <div>
              <p className="text-sm font-semibold text-[var(--pl-fg)]">
                Browsing as Guest Reader
              </p>
              <p className="text-xs text-[var(--pl-muted)]">
                Sign in or start a one-click Judge Demo to save your profile to MongoDB while keeping local books in IndexedDB.
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <Link
                href="/login"
                className="inline-flex items-center gap-1.5 rounded-lg bg-[var(--pl-accent)] px-3.5 py-2 text-xs font-semibold text-[var(--pl-accent-fg)] hover:bg-[var(--pl-accent-hover)]"
              >
                <LogIn className="h-3.5 w-3.5" aria-hidden="true" />
                <span>{judgeDemoEnabled && authConfigured ? "Sign In / Judge Demo" : "Sign In"}</span>
              </Link>
              <Link
                href="/signup"
                className="inline-flex items-center gap-1.5 rounded-lg border border-[var(--pl-border-strong)] bg-[var(--pl-bg)] px-3.5 py-2 text-xs font-semibold text-[var(--pl-fg)] hover:border-[var(--pl-accent)]"
              >
                <UserPlus className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Create Account</span>
              </Link>
            </div>
          </div>
        )}

        {/* Profile Header Card */}
        <section className="rounded-2xl border border-[var(--pl-border)] bg-[var(--pl-surface)] p-5 shadow-xs sm:p-6">
          <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex items-center gap-4 min-w-0">
              <div
                className={`flex h-14 w-14 shrink-0 items-center justify-center rounded-full text-lg font-bold ${avatarClass}`}
              >
                {initials}
              </div>
              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-2">
                  <h1 className="truncate text-xl font-bold text-[var(--pl-fg)] sm:text-2xl">
                    {displayName}
                  </h1>
                  <span className="rounded-full border border-[var(--pl-border-strong)] bg-[var(--pl-surface-muted)] px-2.5 py-0.5 text-xs font-semibold text-[var(--pl-fg)]">
                    {statusLabel}
                  </span>
                </div>
                {user && !user.isAnonymous && user.email && (
                  <p className="mt-0.5 truncate text-xs text-[var(--pl-muted)]">
                    {user.email}
                  </p>
                )}
                {bio && (
                  <p className="mt-1 text-sm text-[var(--pl-muted)]">{bio}</p>
                )}
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => setSection("account")}
                className="rounded-lg border border-[var(--pl-border-strong)] bg-[var(--pl-bg)] px-3 py-2 text-xs font-semibold text-[var(--pl-fg)] hover:border-[var(--pl-accent)] cursor-pointer"
              >
                Edit Profile
              </button>
              <button
                type="button"
                onClick={() => setSection("preferences")}
                className="rounded-lg border border-[var(--pl-border-strong)] bg-[var(--pl-bg)] px-3 py-2 text-xs font-semibold text-[var(--pl-fg)] hover:border-[var(--pl-accent)] cursor-pointer"
              >
                Account Settings
              </button>
            </div>
          </div>
        </section>

        {saveFeedback && (
          <div
            role="status"
            className="mt-4 flex items-center gap-2 rounded-xl border border-[var(--pl-accent)]/40 bg-[var(--pl-accent-soft)] px-4 py-2.5 text-xs font-medium text-[var(--pl-fg)]"
          >
            <Check className="h-4 w-4 text-[var(--pl-accent)]" aria-hidden="true" />
            <span>{saveFeedback}</span>
          </div>
        )}
        {saveError && (
          <div
            role="alert"
            className="mt-4 rounded-xl border border-[var(--pl-danger-border)] bg-[var(--pl-danger-bg)] px-4 py-2.5 text-xs font-medium text-[var(--pl-danger-fg)]"
          >
            {saveError}
          </div>
        )}

        {/* Layout: Sidebar on Desktop, Stacked Pills on Mobile */}
        <div className="mt-6 grid grid-cols-1 gap-6 lg:grid-cols-12">
          <nav
            aria-label="Profile sections"
            className="flex flex-wrap gap-1.5 lg:col-span-3 lg:flex-col"
          >
            {navItems.map((item) => {
              const Icon = item.icon;
              const active = section === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setSection(item.id)}
                  className={`inline-flex items-center gap-2 rounded-xl px-3 py-2 text-xs font-semibold transition-colors cursor-pointer sm:text-sm ${
                    active
                      ? "bg-[var(--pl-accent)] text-[var(--pl-accent-fg)]"
                      : "border border-[var(--pl-border)] bg-[var(--pl-surface)] text-[var(--pl-fg)] hover:border-[var(--pl-accent)]"
                  }`}
                >
                  <Icon className="h-4 w-4 shrink-0" aria-hidden="true" />
                  <span>{item.label}</span>
                </button>
              );
            })}
          </nav>

          <div className="space-y-5 lg:col-span-9">
            {section === "overview" && (
              <div className="space-y-5">
                <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
                  <StatCard label="Total books" value={localLoaded ? books.length : "—"} />
                  <StatCard
                    label="Currently reading"
                    value={localLoaded ? currentlyReading.length : "—"}
                  />
                  <StatCard
                    label="Completed books"
                    value={localLoaded ? completedBooks.length : "—"}
                  />
                  <StatCard
                    label="Reading streak"
                    value={localLoaded ? `${streaks.currentStreak}d` : "—"}
                  />
                  <StatCard
                    label="Longest streak"
                    value={localLoaded ? `${streaks.longestStreak}d` : "—"}
                  />
                  <StatCard
                    label="Pages / sections read"
                    value={localLoaded ? totalPagesRead : "—"}
                  />
                  <StatCard
                    label="Wishlist"
                    value={localLoaded ? wishlist.length : "—"}
                  />
                  <StatCard
                    label="Saved vocabulary"
                    value={localLoaded ? savedVocabularyCount : "—"}
                  />
                  <StatCard
                    label="Daily goals met"
                    value={localLoaded ? goalsCompleted : "—"}
                  />
                </div>

                <div className="rounded-2xl border border-[var(--pl-border)] bg-[var(--pl-surface)] p-5">
                  <h2 className="text-base font-bold text-[var(--pl-fg)]">
                    Local Library & Cloud Profile
                  </h2>
                  <p className="mt-1 text-xs text-[var(--pl-muted)]">
                    Your uploaded PDF/TXT books, bookmarks, and reading memories stay private in your browser&apos;s IndexedDB storage. Your profile details, genres, and reading preferences are saved to your PageLight account.
                  </p>
                  <div className="mt-4 flex flex-wrap gap-2">
                    <Link
                      href="/#explore-stories"
                      className="inline-flex items-center gap-1.5 rounded-lg bg-[var(--pl-accent)] px-3.5 py-2 text-xs font-semibold text-[var(--pl-accent-fg)] hover:bg-[var(--pl-accent-hover)]"
                    >
                      <Compass className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>Explore Stories</span>
                    </Link>
                    <Link
                      href="/#my-books"
                      className="inline-flex items-center gap-1.5 rounded-lg border border-[var(--pl-border-strong)] bg-[var(--pl-bg)] px-3.5 py-2 text-xs font-semibold text-[var(--pl-fg)] hover:border-[var(--pl-accent)]"
                    >
                      <BookOpen className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>Open My Books</span>
                    </Link>
                  </div>
                </div>
              </div>
            )}

            {section === "history" && (
              <div className="rounded-2xl border border-[var(--pl-border)] bg-[var(--pl-surface)] p-5 space-y-4">
                <div className="flex items-center justify-between gap-2">
                  <h2 className="text-base font-bold text-[var(--pl-fg)]">
                    Reading History
                  </h2>
                  <span className="inline-flex items-center gap-1 text-xs text-[var(--pl-muted)]">
                    <Flame className="h-3.5 w-3.5 text-[var(--pl-accent)]" aria-hidden="true" />
                    {streaks.currentStreak} day streak
                  </span>
                </div>
                {recentBooks.length === 0 ? (
                  <p className="text-sm text-[var(--pl-muted)]">
                    No reading history in this browser yet. Open a story or upload a book on the homepage to begin.
                  </p>
                ) : (
                  <div className="space-y-2.5">
                    {recentBooks.map((b) => (
                      <div
                        key={b.id}
                        className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[var(--pl-border)] bg-[var(--pl-bg)] p-3"
                      >
                        <div className="min-w-0">
                          <p className="truncate text-sm font-semibold text-[var(--pl-fg)]">
                            {b.title}
                          </p>
                          <p className="text-xs text-[var(--pl-muted)]">
                            Page {b.readingProgress.currentPage} of {b.totalPages} ·{" "}
                            {b.readingProgress.percentage}% · Last read{" "}
                            {new Date(b.updatedAt).toLocaleDateString()}
                          </p>
                        </div>
                        <span className="inline-flex items-center gap-1 rounded-full bg-[var(--pl-surface-muted)] px-2.5 py-0.5 text-[11px] font-medium text-[var(--pl-fg)]">
                          <Clock className="h-3 w-3" aria-hidden="true" />
                          {b.readingProgress.percentage >= 100
                            ? "Completed"
                            : "In progress"}
                        </span>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}

            {section === "books" && (
              <div className="rounded-2xl border border-[var(--pl-border)] bg-[var(--pl-surface)] p-5 space-y-4">
                <div className="flex items-center justify-between">
                  <h2 className="text-base font-bold text-[var(--pl-fg)]">
                    My Books ({activeBooks.length} local)
                  </h2>
                  <Link
                    href="/#my-books"
                    className="text-xs font-semibold text-[var(--pl-accent)] hover:underline"
                  >
                    Manage in Library →
                  </Link>
                </div>
                {activeBooks.length === 0 ? (
                  <p className="text-sm text-[var(--pl-muted)]">
                    Your local library is empty. Upload a PDF/TXT book or add a story from Explore Stories.
                  </p>
                ) : (
                  <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                    {activeBooks.map((b) => (
                      <div
                        key={b.id}
                        className="rounded-xl border border-[var(--pl-border)] bg-[var(--pl-bg)] p-3.5"
                      >
                        <p className="truncate text-sm font-semibold text-[var(--pl-fg)]">
                          {b.title}
                        </p>
                        <p className="mt-1 text-xs text-[var(--pl-muted)]">
                          {b.format.toUpperCase()} · {b.totalPages} pages ·{" "}
                          {b.readingProgress.percentage}% read
                        </p>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}

            {section === "wishlist" && (
              <div className="rounded-2xl border border-[var(--pl-border)] bg-[var(--pl-surface)] p-5 space-y-4">
                <div className="flex items-center justify-between">
                  <h2 className="text-base font-bold text-[var(--pl-fg)]">
                    Wishlist ({wishlist.length})
                  </h2>
                  <Link
                    href="/#my-books"
                    className="text-xs font-semibold text-[var(--pl-accent)] hover:underline"
                  >
                    Open Wishlist →
                  </Link>
                </div>
                {wishlist.length === 0 ? (
                  <p className="text-sm text-[var(--pl-muted)]">
                    No books in your wishlist yet.
                  </p>
                ) : (
                  <div className="space-y-2">
                    {wishlist.map((w) => (
                      <div
                        key={w.id}
                        className="rounded-xl border border-[var(--pl-border)] bg-[var(--pl-bg)] p-3"
                      >
                        <p className="text-sm font-semibold text-[var(--pl-fg)]">
                          {w.title}
                        </p>
                        <p className="text-xs text-[var(--pl-muted)]">
                          {w.author ? `${w.author} · ` : ""}
                          {w.status}
                        </p>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}

            {section === "genres" && (
              <div className="rounded-2xl border border-[var(--pl-border)] bg-[var(--pl-surface)] p-5 space-y-4">
                <div>
                  <h2 className="text-base font-bold text-[var(--pl-fg)]">
                    Favorite Genres
                  </h2>
                  <p className="mt-0.5 text-xs text-[var(--pl-muted)]">
                    Select genres you enjoy to personalise your discovery experience.
                  </p>
                </div>
                <div className="flex flex-wrap gap-2">
                  {PROFILE_GENRE_OPTIONS.map((genre) => {
                    const selected = favoriteGenres.includes(genre);
                    return (
                      <button
                        key={genre}
                        type="button"
                        aria-pressed={selected}
                        onClick={() => void handleToggleGenre(genre)}
                        className={`rounded-full border px-3 py-1.5 text-xs font-semibold transition-colors cursor-pointer ${
                          selected
                            ? "border-[var(--pl-accent)] bg-[var(--pl-accent)] text-[var(--pl-accent-fg)]"
                            : "border-[var(--pl-border-strong)] bg-[var(--pl-bg)] text-[var(--pl-fg)] hover:border-[var(--pl-accent)]"
                        }`}
                      >
                        {genre}
                      </button>
                    );
                  })}
                </div>
              </div>
            )}

            {section === "preferences" && (
              <div className="rounded-2xl border border-[var(--pl-border)] bg-[var(--pl-surface)] p-5 space-y-5">
                <h2 className="text-base font-bold text-[var(--pl-fg)]">
                  Reading Preferences
                </h2>

                <div>
                  <p className="mb-2 text-xs font-semibold uppercase tracking-wide text-[var(--pl-muted)]">
                    Reading Theme
                  </p>
                  <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
                    {THEME_OPTIONS.map((opt) => (
                      <button
                        key={opt.value}
                        type="button"
                        aria-pressed={theme === opt.value}
                        onClick={() => applyTheme(opt.value)}
                        className={`flex items-center gap-2 rounded-xl border px-3 py-2 text-xs font-semibold cursor-pointer ${
                          theme === opt.value
                            ? "border-[var(--pl-accent)] bg-[var(--pl-accent-soft)] text-[var(--pl-fg)]"
                            : "border-[var(--pl-border-strong)] bg-[var(--pl-bg)] text-[var(--pl-fg)]"
                        }`}
                      >
                        <span
                          className={`h-3.5 w-3.5 rounded-full border ${opt.swatchClass}`}
                          aria-hidden="true"
                        />
                        <span>{opt.label}</span>
                      </button>
                    ))}
                  </div>
                </div>

                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                  <div>
                    <label
                      htmlFor="pref-adaptive-mode"
                      className="block text-xs font-semibold text-[var(--pl-fg)]"
                    >
                      Default Adaptive Reading Mode
                    </label>
                    <select
                      id="pref-adaptive-mode"
                      value={adaptiveMode}
                      onChange={(e) =>
                        setAdaptiveMode(e.target.value as AdaptiveReadingMode)
                      }
                      className="mt-1.5 w-full rounded-lg border border-[var(--pl-border-strong)] bg-[var(--pl-bg)] px-3 py-2 text-sm text-[var(--pl-fg)]"
                    >
                      <option value="standard">Standard</option>
                      <option value="simple">Simple English</option>
                      <option value="summary-first">Summary First</option>
                      <option value="dyslexia-friendly">Dyslexia Friendly</option>
                      <option value="story-mode">Story Mode</option>
                    </select>
                  </div>

                  <div>
                    <label
                      htmlFor="pref-daily-goal"
                      className="block text-xs font-semibold text-[var(--pl-fg)]"
                    >
                      Daily Reading Goal (pages/day)
                    </label>
                    <input
                      id="pref-daily-goal"
                      type="number"
                      min={1}
                      max={500}
                      value={dailyGoalPages}
                      onChange={(e) =>
                        setDailyGoalPages(
                          Math.max(1, Math.min(500, Number(e.target.value) || 10))
                        )
                      }
                      className="mt-1.5 w-full rounded-lg border border-[var(--pl-border-strong)] bg-[var(--pl-bg)] px-3 py-2 text-sm text-[var(--pl-fg)]"
                    />
                  </div>
                </div>

                <LanguageSettingsPanel
                  preferences={languagePreferences}
                  onChange={updateLanguagePreferences}
                />

                <button
                  type="button"
                  disabled={isSaving}
                  onClick={() => void handleSavePreferences()}
                  className="inline-flex items-center gap-2 rounded-lg bg-[var(--pl-accent)] px-4 py-2 text-xs font-semibold text-[var(--pl-accent-fg)] hover:bg-[var(--pl-accent-hover)] disabled:opacity-60 cursor-pointer"
                >
                  {isSaving && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
                  <span>Save Preferences</span>
                </button>
              </div>
            )}

            {section === "account" && (
              <div className="rounded-2xl border border-[var(--pl-border)] bg-[var(--pl-surface)] p-5 space-y-5">
                <h2 className="text-base font-bold text-[var(--pl-fg)]">
                  Account Settings
                </h2>

                <form onSubmit={handleAccountSave} className="space-y-4">
                  <div>
                    <label
                      htmlFor="account-display-name"
                      className="block text-xs font-semibold text-[var(--pl-fg)]"
                    >
                      Display Name
                    </label>
                    <input
                      id="account-display-name"
                      type="text"
                      maxLength={60}
                      value={displayName}
                      onChange={(e) => setDisplayName(e.target.value)}
                      className="mt-1.5 w-full rounded-lg border border-[var(--pl-border-strong)] bg-[var(--pl-bg)] px-3 py-2 text-sm text-[var(--pl-fg)]"
                    />
                  </div>

                  <div>
                    <label
                      htmlFor="account-bio"
                      className="block text-xs font-semibold text-[var(--pl-fg)]"
                    >
                      Reader Bio (optional)
                    </label>
                    <textarea
                      id="account-bio"
                      rows={3}
                      maxLength={280}
                      value={bio}
                      onChange={(e) => setBio(e.target.value)}
                      placeholder="What kind of stories do you enjoy?"
                      className="mt-1.5 w-full rounded-lg border border-[var(--pl-border-strong)] bg-[var(--pl-bg)] px-3 py-2 text-sm text-[var(--pl-fg)] placeholder:text-[var(--pl-muted)]"
                    />
                  </div>

                  <div>
                    <p className="mb-2 text-xs font-semibold text-[var(--pl-fg)]">
                      Avatar Colour
                    </p>
                    <div className="flex flex-wrap gap-2">
                      {AVATAR_PRESETS.map((preset) => (
                        <button
                          key={preset}
                          type="button"
                          onClick={() => setAvatarPreset(preset)}
                          aria-pressed={avatarPreset === preset}
                          className={`flex h-9 w-9 items-center justify-center rounded-full text-xs font-bold capitalize cursor-pointer ${
                            AVATAR_COLOR_MAP[preset]
                          } ${
                            avatarPreset === preset
                              ? "ring-2 ring-[var(--pl-fg)] ring-offset-2 ring-offset-[var(--pl-surface)]"
                              : "opacity-80 hover:opacity-100"
                          }`}
                        >
                          {initials}
                        </button>
                      ))}
                    </div>
                  </div>

                  <button
                    type="submit"
                    disabled={isSaving}
                    className="inline-flex items-center gap-2 rounded-lg bg-[var(--pl-accent)] px-4 py-2 text-xs font-semibold text-[var(--pl-accent-fg)] hover:bg-[var(--pl-accent-hover)] disabled:opacity-60 cursor-pointer"
                  >
                    {isSaving && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
                    <span>Save Account Details</span>
                  </button>
                </form>

                {user?.isAnonymous && (
                  <div className="border-t border-[var(--pl-border)] pt-4">
                    <h3 className="text-sm font-bold text-[var(--pl-fg)]">
                      Upgrade Guest Session
                    </h3>
                    <p className="mt-1 text-xs text-[var(--pl-muted)]">
                      Create a permanent PageLight account to keep your profile across sessions. All your local books, bookmarks, and reading progress stay intact.
                    </p>
                    <Link
                      href="/signup"
                      className="mt-3 inline-flex items-center gap-1.5 rounded-lg bg-[var(--pl-fg)] px-3.5 py-2 text-xs font-semibold text-[var(--pl-bg)] hover:opacity-90"
                    >
                      <UserPlus className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>Upgrade to Permanent Account</span>
                    </Link>
                  </div>
                )}
              </div>
            )}
          </div>
        </div>
      </main>
    </div>
  );
}

function StatCard({
  label,
  value,
}: {
  label: string;
  value: string | number;
}) {
  return (
    <div className="rounded-xl border border-[var(--pl-border)] bg-[var(--pl-surface)] p-3.5">
      <p className="text-xs text-[var(--pl-muted)]">{label}</p>
      <p className="mt-1 text-xl font-bold text-[var(--pl-fg)]">{value}</p>
    </div>
  );
}

export function ProfilePageClient(props: ProfilePageClientProps) {
  const [langPrefs, setLangPrefs] = useState(() => loadLanguagePreferences());

  return (
    <I18nProvider
      languagePreferences={langPrefs}
      onChangeLanguagePreferences={(next) => {
        setLangPrefs(next);
        saveLanguagePreferences(next);
      }}
    >
      <ProfilePageInner {...props} />
    </I18nProvider>
  );
}

export { DEFAULT_USER_PROFILE_PREFERENCES };
