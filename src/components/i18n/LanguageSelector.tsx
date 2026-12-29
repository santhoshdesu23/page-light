"use client";

import { useEffect, useId, useMemo, useRef, useState } from "react";
import { Check, ChevronDown, Search } from "lucide-react";
import { ALL_SUPPORTED_LANGUAGES } from "@/lib/i18n/languages";
import type { LanguageEntry, PageLightLanguageCode } from "@/lib/i18n/types";

export type LanguageSelectorCapability =
  | "all"
  | "chat"
  | "speech"
  | "translation"
  | "narration";

interface LanguageSelectorProps {
  value: string;
  onChange: (code: string) => void;
  includeAuto?: boolean;
  autoLabel?: string;
  capability?: LanguageSelectorCapability;
  label?: string;
  searchPlaceholder?: string;
  id?: string;
  compact?: boolean;
  unsupportedBadgeLabel?: string;
  supportedBadgeLabel?: string;
}

export function LanguageSelector({
  value,
  onChange,
  includeAuto = false,
  autoLabel = "Auto Detect",
  capability = "all",
  label,
  searchPlaceholder = "Search 22 Indian languages or English...",
  id,
  compact = false,
  unsupportedBadgeLabel,
  supportedBadgeLabel,
}: LanguageSelectorProps) {
  const generatedId = useId();
  const triggerId = id ?? generatedId;
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const containerRef = useRef<HTMLDivElement | null>(null);
  const searchInputRef = useRef<HTMLInputElement | null>(null);

  const visibleLanguages = useMemo(() => {
    const base =
      capability === "narration"
        ? ALL_SUPPORTED_LANGUAGES.filter((l) => l.nativeNarrationSupported)
        : ALL_SUPPORTED_LANGUAGES;
    const trimmed = query.trim().toLowerCase();
    if (!trimmed) return base;
    return base.filter(
      (lang) =>
        lang.englishName.toLowerCase().includes(trimmed) ||
        lang.nativeName.toLowerCase().includes(trimmed) ||
        lang.code.toLowerCase().includes(trimmed)
    );
  }, [capability, query]);

  useEffect(() => {
    if (!open) return;
    const handleOutside = (event: MouseEvent) => {
      if (
        containerRef.current &&
        !containerRef.current.contains(event.target as Node)
      ) {
        setOpen(false);
      }
    };
    const handleEsc = (event: KeyboardEvent) => {
      if (event.key === "Escape") setOpen(false);
    };
    document.addEventListener("mousedown", handleOutside);
    document.addEventListener("keydown", handleEsc);
    return () => {
      document.removeEventListener("mousedown", handleOutside);
      document.removeEventListener("keydown", handleEsc);
    };
  }, [open]);

  useEffect(() => {
    if (open) {
      setTimeout(() => searchInputRef.current?.focus(), 10);
    }
  }, [open]);

  function closeMenu() {
    setOpen(false);
    setQuery("");
  }

  const selectedEntry: LanguageEntry | undefined = ALL_SUPPORTED_LANGUAGES.find(
    (l) => l.code === value
  );

  const selectedDisplay =
    value === "auto"
      ? autoLabel
      : selectedEntry
        ? selectedEntry.nativeName === selectedEntry.englishName
          ? selectedEntry.englishName
          : `${selectedEntry.englishName} · ${selectedEntry.nativeName}`
        : value;

  const getCapabilityBadge = (lang: LanguageEntry): string | null => {
    if (capability === "chat") {
      return lang.directChatSupported
        ? supportedBadgeLabel ?? "105B"
        : unsupportedBadgeLabel ?? "Translated";
    }
    if (capability === "narration") {
      return lang.nativeNarrationSupported ? supportedBadgeLabel ?? "Bulbul" : null;
    }
    return null;
  };

  return (
    <div ref={containerRef} className="relative">
      {label && (
        <label
          htmlFor={triggerId}
          className="mb-1.5 block text-xs font-medium text-[var(--pl-muted)]"
        >
          {label}
        </label>
      )}
      <button
        id={triggerId}
        type="button"
        aria-haspopup="listbox"
        aria-expanded={open}
        onClick={() => {
          if (open) {
            closeMenu();
          } else {
            setOpen(true);
          }
        }}
        className={`flex w-full items-center justify-between gap-2 rounded-lg border border-[var(--pl-border)] bg-[var(--pl-surface)] text-left text-[var(--pl-fg)] transition-colors hover:border-[var(--pl-border-strong)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--pl-accent)] cursor-pointer ${
          compact ? "px-2.5 py-1.5 text-xs" : "px-3 py-2 text-sm"
        }`}
      >
        <span className="truncate font-medium">{selectedDisplay}</span>
        <ChevronDown
          className={`h-4 w-4 shrink-0 text-[var(--pl-muted)] transition-transform ${
            open ? "rotate-180" : ""
          }`}
          aria-hidden="true"
        />
      </button>

      {open && (
        <div
          role="dialog"
          aria-label={label ?? "Select language"}
          className="absolute right-0 z-50 mt-1.5 w-full min-w-[260px] rounded-xl border border-[var(--pl-border)] bg-[var(--pl-surface)] p-2 shadow-lg"
        >
          <div className="relative mb-2">
            <Search
              className="pointer-events-none absolute top-1/2 left-2.5 h-3.5 w-3.5 -translate-y-1/2 text-[var(--pl-muted)]"
              aria-hidden="true"
            />
            <input
              ref={searchInputRef}
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder={searchPlaceholder}
              aria-label={searchPlaceholder}
              className="w-full rounded-lg border border-[var(--pl-border)] bg-[var(--pl-bg)] py-1.5 pr-2.5 pl-8 text-xs text-[var(--pl-fg)] placeholder:text-[var(--pl-muted)] focus:border-[var(--pl-accent)] focus:outline-none"
            />
          </div>

          <ul
            role="listbox"
            aria-label={label ?? "Languages"}
            className="max-h-60 space-y-0.5 overflow-y-auto pr-1"
          >
            {includeAuto && (!query.trim() || autoLabel.toLowerCase().includes(query.trim().toLowerCase())) && (
              <li role="option" aria-selected={value === "auto"}>
                <button
                  type="button"
                  onClick={() => {
                    onChange("auto");
                    closeMenu();
                  }}
                  className={`flex w-full items-center justify-between gap-2 rounded-lg px-2.5 py-1.5 text-left text-xs transition-colors cursor-pointer ${
                    value === "auto"
                      ? "bg-[var(--pl-accent-soft)] font-semibold text-[var(--pl-fg)]"
                      : "text-[var(--pl-fg)] hover:bg-[var(--pl-surface-muted)]"
                  }`}
                >
                  <span>{autoLabel}</span>
                  {value === "auto" && (
                    <Check className="h-3.5 w-3.5 text-[var(--pl-accent)]" />
                  )}
                </button>
              </li>
            )}

            {visibleLanguages.length === 0 ? (
              <li className="px-2.5 py-3 text-center text-xs text-[var(--pl-muted)]">
                No matching languages
              </li>
            ) : (
              visibleLanguages.map((lang) => {
                const isSelected = value === lang.code;
                const badge = getCapabilityBadge(lang);
                return (
                  <li key={lang.code} role="option" aria-selected={isSelected}>
                    <button
                      type="button"
                      onClick={() => {
                        onChange(lang.code as PageLightLanguageCode);
                        closeMenu();
                      }}
                      className={`flex w-full items-center justify-between gap-2 rounded-lg px-2.5 py-1.5 text-left text-xs transition-colors cursor-pointer ${
                        isSelected
                          ? "bg-[var(--pl-accent-soft)] font-semibold text-[var(--pl-fg)]"
                          : "text-[var(--pl-fg)] hover:bg-[var(--pl-surface-muted)]"
                      }`}
                    >
                      <span className="min-w-0 truncate">
                        <span className="font-medium">{lang.englishName}</span>
                        {lang.nativeName !== lang.englishName && (
                          <span className="ml-1.5 text-[var(--pl-muted)]">
                            {lang.nativeName}
                          </span>
                        )}
                      </span>
                      <span className="flex shrink-0 items-center gap-1.5">
                        {badge && (
                          <span className="rounded bg-[var(--pl-surface-muted)] px-1.5 py-0.5 text-[10px] font-medium text-[var(--pl-muted)]">
                            {badge}
                          </span>
                        )}
                        {lang.direction === "rtl" && (
                          <span className="rounded bg-[var(--pl-surface-muted)] px-1 py-0.5 text-[10px] text-[var(--pl-muted)]">
                            RTL
                          </span>
                        )}
                        {isSelected && (
                          <Check className="h-3.5 w-3.5 text-[var(--pl-accent)]" />
                        )}
                      </span>
                    </button>
                  </li>
                );
              })
            )}
          </ul>
        </div>
      )}
    </div>
  );
}
