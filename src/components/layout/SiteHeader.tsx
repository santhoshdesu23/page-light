"use client";

import Link from "next/link";
import { BookOpen, LogIn, Moon, Sparkles, Sun } from "lucide-react";
import { useI18n } from "@/components/i18n/I18nProvider";
import { authClient } from "@/lib/auth-client";
import type { ReadingTheme } from "@/lib/books/types";
import { deriveInitials } from "@/lib/profile/storage";

interface SiteHeaderProps {
  theme?: ReadingTheme;
  onThemeChange?: (theme: ReadingTheme) => void;
  profileInitials?: string;
  onOpenProfile?: () => void;
}

export function SiteHeader({
  theme = "paper",
  onThemeChange,
  profileInitials = "GR",
  onOpenProfile,
}: SiteHeaderProps) {
  const { dict } = useI18n();
  const { data: session } = authClient.useSession();
  const isDark = theme === "dark" || theme === "high-contrast";

  const authUser = session?.user as
    | { id: string; name?: string | null; isAnonymous?: boolean }
    | undefined;
  const isAuthenticated = Boolean(authUser?.id);
  const isAnonymous = Boolean(authUser?.isAnonymous);
  const displayInitials = authUser?.name
    ? deriveInitials(authUser.name)
    : profileInitials;

  return (
    <header className="sticky top-0 z-30 border-b border-[var(--pl-border)] bg-[var(--pl-bg)]/95 backdrop-blur-sm">
      <div className="mx-auto flex max-w-5xl flex-wrap items-center justify-between gap-2.5 px-4 py-3 sm:px-6">
        <a
          href="#top"
          className="flex items-center gap-2.5 text-[var(--pl-fg)] focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[var(--pl-accent)] rounded-md"
        >
          <span className="flex h-9 w-9 items-center justify-center rounded-lg bg-[var(--pl-accent)] text-[var(--pl-accent-fg)]">
            <BookOpen className="h-5 w-5" aria-hidden="true" />
          </span>
          <span className="flex flex-col">
            <span className="text-base font-semibold tracking-tight leading-tight">
              {dict.common.appName}
            </span>
            <span className="text-[11px] text-[var(--pl-muted)] leading-tight">
              {dict.common.tagline}
            </span>
          </span>
        </a>

        <nav
          aria-label="Primary navigation"
          className="flex flex-wrap items-center gap-2.5 sm:gap-3.5"
        >
          <a
            href="#catalog-search"
            className="text-sm font-medium text-[var(--pl-muted)] hover:text-[var(--pl-fg)] transition-colors"
          >
            Discover
          </a>
          <a
            href="#explore-stories"
            className="text-sm font-medium text-[var(--pl-muted)] hover:text-[var(--pl-fg)] transition-colors"
          >
            {dict.nav.explore}
          </a>
          <a
            href="#my-books"
            className="text-sm font-medium text-[var(--pl-muted)] hover:text-[var(--pl-fg)] transition-colors"
          >
            {dict.nav.myBooks}
          </a>
          <a
            href="#reading-journey"
            className="text-sm font-medium text-[var(--pl-muted)] hover:text-[var(--pl-fg)] transition-colors"
          >
            Journey
          </a>
          <a
            href="#reading-assistant"
            className="rounded-lg border border-[var(--pl-border-strong)] bg-[var(--pl-surface)] px-3 py-1.5 text-sm font-medium text-[var(--pl-fg)] hover:border-[var(--pl-accent)] hover:text-[var(--pl-accent)] transition-colors"
          >
            {dict.nav.aiAssistant}
          </a>

          {onThemeChange && (
            <button
              id="global-theme-toggle"
              type="button"
              aria-label={isDark ? "Switch to Light mode" : "Switch to Dark mode"}
              onClick={() => onThemeChange(isDark ? "paper" : "dark")}
              className="inline-flex items-center gap-1.5 rounded-lg border border-[var(--pl-border-strong)] bg-[var(--pl-surface)] px-2.5 py-1.5 text-xs font-medium text-[var(--pl-fg)] hover:border-[var(--pl-accent)] cursor-pointer"
            >
              {isDark ? (
                <>
                  <Sun className="h-3.5 w-3.5 text-[var(--pl-accent)]" aria-hidden="true" />
                  <span>Light</span>
                </>
              ) : (
                <>
                  <Moon className="h-3.5 w-3.5 text-[var(--pl-accent)]" aria-hidden="true" />
                  <span>Dark</span>
                </>
              )}
            </button>
          )}

          {isAuthenticated ? (
            <Link
              href="/profile"
              className="inline-flex items-center gap-1.5 rounded-full border border-[var(--pl-border-strong)] bg-[var(--pl-surface)] py-1 pr-2.5 pl-1 text-xs font-semibold text-[var(--pl-fg)] hover:border-[var(--pl-accent)]"
            >
              <span className="flex h-6 w-6 items-center justify-center rounded-full bg-[var(--pl-accent)] text-[11px] font-bold text-[var(--pl-accent-fg)]">
                {displayInitials}
              </span>
              <span>
                {isAnonymous
                  ? "Guest / Judge Demo"
                  : authUser?.name || "Profile"}
              </span>
              {isAnonymous && (
                <Sparkles
                  className="h-3 w-3 text-[var(--pl-accent)]"
                  aria-hidden="true"
                />
              )}
            </Link>
          ) : (
            <Link
              href="/login"
              className="inline-flex items-center gap-1.5 rounded-lg bg-[var(--pl-accent)] px-3 py-1.5 text-xs font-semibold text-[var(--pl-accent-fg)] hover:bg-[var(--pl-accent-hover)]"
            >
              <LogIn className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Sign In</span>
            </Link>
          )}

          {onOpenProfile && (
            <button
              type="button"
              aria-label="Open profile and settings"
              onClick={onOpenProfile}
              className="flex h-8 w-8 items-center justify-center rounded-full border border-[var(--pl-border-strong)] bg-[var(--pl-surface)] text-xs font-bold text-[var(--pl-fg)] hover:border-[var(--pl-accent)] cursor-pointer"
            >
              {displayInitials}
            </button>
          )}
        </nav>
      </div>
    </header>
  );
}
