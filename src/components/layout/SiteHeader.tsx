import { BookOpen } from "lucide-react";
import type { ReadingTheme } from "@/lib/books/types";

interface SiteHeaderProps {
  theme?: ReadingTheme;
  onThemeChange?: (theme: ReadingTheme) => void;
}

const HEADER_THEMES: Array<{ value: ReadingTheme; label: string }> = [
  { value: "paper", label: "Paper" },
  { value: "sepia", label: "Day Sepia" },
  { value: "dark", label: "Sepia Night" },
  { value: "high-contrast", label: "High Contrast" },
];

export function SiteHeader({ theme = "paper", onThemeChange }: SiteHeaderProps) {
  return (
    <header className="sticky top-0 z-20 border-b border-[var(--pl-border)] bg-[var(--pl-bg)]/95 backdrop-blur-sm">
      <div className="mx-auto flex max-w-5xl items-center justify-between gap-2 px-4 py-3 sm:px-6">
        <a
          href="#"
          className="inline-flex items-center gap-2.5 rounded-md focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--pl-accent)]"
        >
          <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-[var(--pl-accent)] text-[var(--pl-accent-fg)]">
            <BookOpen className="h-5 w-5" aria-hidden="true" />
          </span>
          <span>
            <span className="block text-base font-semibold tracking-tight text-[var(--pl-fg)]">
              PageLight
            </span>
            <span className="hidden text-xs text-[var(--pl-muted)] sm:block">
              Every Page, A New Possibility.
            </span>
          </span>
        </a>

        <nav
          aria-label="Primary navigation"
          className="flex flex-wrap items-center gap-1.5 sm:gap-2.5"
        >
          <a
            href="#explore-stories"
            className="rounded-lg px-2.5 py-2 text-xs font-medium text-[var(--pl-fg)] transition-colors hover:bg-[var(--pl-surface-muted)] sm:px-3 sm:text-sm"
          >
            Explore
          </a>
          <a
            href="#my-books"
            className="rounded-lg px-2.5 py-2 text-xs font-medium text-[var(--pl-fg)] transition-colors hover:bg-[var(--pl-surface-muted)] sm:px-3 sm:text-sm"
          >
            My Books
          </a>
          <a
            href="#reading-assistant"
            className="rounded-lg border border-[var(--pl-border-strong)] bg-[var(--pl-surface)] px-2.5 py-2 text-xs font-medium text-[var(--pl-fg)] transition-colors hover:bg-[var(--pl-surface-muted)] sm:px-3 sm:text-sm"
          >
            AI Assistant
          </a>

          {onThemeChange && (
            <>
              <label htmlFor="global-theme-select" className="sr-only">
                Reading theme
              </label>
              <select
                id="global-theme-select"
                value={theme}
                onChange={(e) => onThemeChange(e.target.value as ReadingTheme)}
                className="rounded-lg border border-[var(--pl-border-strong)] bg-[var(--pl-surface)] px-2 py-2 text-xs font-medium text-[var(--pl-fg)]"
              >
                {HEADER_THEMES.map((t) => (
                  <option key={t.value} value={t.value}>
                    {t.label}
                  </option>
                ))}
              </select>
            </>
          )}
        </nav>
      </div>
    </header>
  );
}
