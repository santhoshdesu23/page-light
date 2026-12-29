"use client";

import { useEffect, useState } from "react";
import {
  Clock,
  Globe,
  Loader2,
  MapPin,
  Network,
  RefreshCw,
  Users,
} from "lucide-react";
import type { PageLightLanguageCode } from "@/lib/i18n/types";
import { mergeStoryWorldRecords } from "@/lib/story-world/merge";
import {
  createEmptyStoryWorld,
  getStoryWorld,
  saveStoryWorld,
} from "@/lib/story-world/storage";
import type { StoryWorldRecord } from "@/lib/story-world/types";

type WorldTab = "characters" | "relationships" | "timeline" | "places";

interface StoryWorldPanelProps {
  bookId: string;
  sectionTitle: string;
  visitedContext: string;
  visitedPages: number[];
  fallbackPage: number;
  languageCode: PageLightLanguageCode;
  onJumpToPage: (page: number) => void;
}

export function StoryWorldPanel({
  bookId,
  sectionTitle,
  visitedContext,
  visitedPages,
  fallbackPage,
  languageCode,
  onJumpToPage,
}: StoryWorldPanelProps) {
  const [world, setWorld] = useState<StoryWorldRecord>(() =>
    createEmptyStoryWorld(bookId, languageCode)
  );
  const [activeTab, setActiveTab] = useState<WorldTab>("characters");
  const [relView, setRelView] = useState<"map" | "list">("map");
  const [isLoading, setIsLoading] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    async function hydrate() {
      try {
        const stored = await getStoryWorld(bookId);
        if (!cancelled && stored) {
          setWorld(stored);
        }
      } catch {
        // ignore storage unavailability
      }
    }
    void hydrate();
    return () => {
      cancelled = true;
    };
  }, [bookId]);

  async function handleExtractWorld() {
    if (isLoading || visitedContext.trim().length < 20) return;
    setIsLoading(true);
    setErrorMessage(null);

    try {
      const response = await fetch("/api/story-world", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          passage: visitedContext.slice(0, 7500),
          sectionTitle,
          fallbackPage,
          language: languageCode,
        }),
      });
      const data = (await response.json()) as {
        characters?: StoryWorldRecord["characters"];
        relationships?: StoryWorldRecord["relationships"];
        events?: StoryWorldRecord["events"];
        places?: StoryWorldRecord["places"];
        error?: string;
      };
      if (!response.ok) {
        throw new Error(data.error || "Could not explore Story World.");
      }

      const merged = mergeStoryWorldRecords(world, {
        characters: data.characters ?? [],
        relationships: data.relationships ?? [],
        events: data.events ?? [],
        places: data.places ?? [],
        extractedPages: visitedPages,
      });
      setWorld(merged);
      try {
        await saveStoryWorld(merged);
      } catch {
        // ignore storage write error
      }
    } catch (err) {
      setErrorMessage(
        err instanceof Error ? err.message : "Story World extraction failed."
      );
    } finally {
      setIsLoading(false);
    }
  }

  return (
    <div className="space-y-3">
      <div className="rounded-xl border border-[var(--pl-border)] bg-[var(--pl-surface)] p-3.5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Globe className="h-4 w-4 text-[var(--pl-accent)]" aria-hidden="true" />
            <div>
              <h4 className="text-sm font-semibold text-[var(--pl-fg)]">
                Explore the Story World
              </h4>
              <p className="text-[11px] text-[var(--pl-muted)]">
                Spoiler-safe · Built strictly from your {visitedPages.length}{" "}
                visited pages
              </p>
            </div>
          </div>

          <button
            type="button"
            disabled={isLoading || visitedContext.trim().length < 20}
            onClick={() => void handleExtractWorld()}
            className="inline-flex items-center gap-1.5 rounded-lg bg-[var(--pl-accent)] px-3 py-1.5 text-xs font-semibold text-[var(--pl-accent-fg)] hover:bg-[var(--pl-accent-hover)] disabled:opacity-60 cursor-pointer"
          >
            {isLoading ? (
              <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
            ) : (
              <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
            )}
            <span>
              {world.characters.length > 0 ? "Update World" : "Explore World"}
            </span>
          </button>
        </div>

        {errorMessage && (
          <p
            role="alert"
            className="mt-2.5 rounded-lg border border-[var(--pl-danger-border)] bg-[var(--pl-danger-bg)] px-3 py-2 text-xs text-[var(--pl-danger-fg)]"
          >
            {errorMessage}
          </p>
        )}
      </div>

      <div
        role="tablist"
        aria-label="Story World sections"
        className="grid grid-cols-2 gap-1.5 sm:grid-cols-4"
      >
        {(
          [
            { id: "characters", label: `Characters (${world.characters.length})`, icon: Users },
            { id: "relationships", label: `Relations (${world.relationships.length})`, icon: Network },
            { id: "timeline", label: `Timeline (${world.events.length})`, icon: Clock },
            { id: "places", label: `Places (${world.places.length})`, icon: MapPin },
          ] as Array<{ id: WorldTab; label: string; icon: typeof Users }>
        ).map((t) => {
          const Icon = t.icon;
          const active = activeTab === t.id;
          return (
            <button
              key={t.id}
              type="button"
              role="tab"
              aria-selected={active}
              onClick={() => setActiveTab(t.id)}
              className={`flex items-center justify-center gap-1 rounded-lg px-2 py-1.5 text-[11px] font-semibold cursor-pointer ${
                active
                  ? "bg-[var(--pl-accent)] text-[var(--pl-accent-fg)]"
                  : "border border-[var(--pl-border-strong)] bg-[var(--pl-surface)] text-[var(--pl-fg)] hover:bg-[var(--pl-surface-muted)]"
              }`}
            >
              <Icon className="h-3 w-3 shrink-0" aria-hidden="true" />
              <span className="truncate">{t.label}</span>
            </button>
          );
        })}
      </div>

      {activeTab === "characters" && (
        <div className="space-y-2">
          {world.characters.length === 0 ? (
            <p className="rounded-xl border border-dashed border-[var(--pl-border)] bg-[var(--pl-surface)] p-4 text-center text-xs text-[var(--pl-muted)]">
              Click &ldquo;Explore World&rdquo; to discover characters from the
              pages you have read so far.
            </p>
          ) : (
            world.characters.map((c) => (
              <div
                key={c.id}
                className="rounded-xl border border-[var(--pl-border)] bg-[var(--pl-surface)] p-3 text-xs space-y-1.5"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <span className="font-bold text-[var(--pl-fg)]">{c.name}</span>
                    <span className="ml-2 rounded-full bg-[var(--pl-accent-soft)] px-2 py-0.5 text-[10px] font-semibold text-[var(--pl-accent)]">
                      {c.role}
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={() => onJumpToPage(c.firstAppearancePage)}
                    className="text-[11px] font-medium text-[var(--pl-accent)] hover:underline cursor-pointer"
                  >
                    First seen: Page {c.firstAppearancePage}
                  </button>
                </div>
                <p className="text-[var(--pl-fg)]">{c.description}</p>
                {c.traits.length > 0 && (
                  <p className="text-[11px] text-[var(--pl-muted)]">
                    <strong>Traits:</strong> {c.traits.join(", ")}
                  </p>
                )}
              </div>
            ))
          )}
        </div>
      )}

      {activeTab === "relationships" && (
        <div className="space-y-2.5">
          <div className="flex justify-end">
            <div className="inline-flex rounded-lg border border-[var(--pl-border-strong)] bg-[var(--pl-surface)] p-0.5 text-[11px]">
              <button
                type="button"
                onClick={() => setRelView("map")}
                className={`rounded-md px-2.5 py-1 font-semibold cursor-pointer ${
                  relView === "map"
                    ? "bg-[var(--pl-accent)] text-[var(--pl-accent-fg)]"
                    : "text-[var(--pl-muted)]"
                }`}
              >
                Visual Map
              </button>
              <button
                type="button"
                onClick={() => setRelView("list")}
                className={`rounded-md px-2.5 py-1 font-semibold cursor-pointer ${
                  relView === "list"
                    ? "bg-[var(--pl-accent)] text-[var(--pl-accent-fg)]"
                    : "text-[var(--pl-muted)]"
                }`}
              >
                List View
              </button>
            </div>
          </div>

          {world.relationships.length === 0 ? (
            <p className="rounded-xl border border-dashed border-[var(--pl-border)] bg-[var(--pl-surface)] p-4 text-center text-xs text-[var(--pl-muted)]">
              No character relationships extracted yet.
            </p>
          ) : relView === "map" ? (
            <div className="space-y-2 rounded-xl border border-[var(--pl-border)] bg-[var(--pl-surface)] p-3">
              {world.relationships.map((rel) => (
                <div
                  key={rel.id}
                  className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-[var(--pl-border)] bg-[var(--pl-bg)] px-3 py-2 text-xs"
                >
                  <span className="font-semibold text-[var(--pl-fg)]">
                    {rel.from}
                  </span>
                  <span className="rounded-full bg-[var(--pl-accent-soft)] px-2.5 py-0.5 text-[10px] font-bold uppercase text-[var(--pl-accent)]">
                    — {rel.type} →
                  </span>
                  <span className="font-semibold text-[var(--pl-fg)]">
                    {rel.to}
                  </span>
                </div>
              ))}
            </div>
          ) : (
            world.relationships.map((rel) => (
              <div
                key={rel.id}
                className="rounded-xl border border-[var(--pl-border)] bg-[var(--pl-surface)] p-3 text-xs space-y-1"
              >
                <div className="flex items-center justify-between">
                  <span className="font-bold text-[var(--pl-fg)]">
                    {rel.from} & {rel.to} ({rel.type})
                  </span>
                  <button
                    type="button"
                    onClick={() => onJumpToPage(rel.sourcePages[0] ?? fallbackPage)}
                    className="text-[11px] text-[var(--pl-accent)] hover:underline cursor-pointer"
                  >
                    Page {rel.sourcePages.join(", ")}
                  </button>
                </div>
                <p className="text-[var(--pl-muted)]">{rel.description}</p>
              </div>
            ))
          )}
        </div>
      )}

      {activeTab === "timeline" && (
        <div className="space-y-2">
          {world.events.length === 0 ? (
            <p className="rounded-xl border border-dashed border-[var(--pl-border)] bg-[var(--pl-surface)] p-4 text-center text-xs text-[var(--pl-muted)]">
              No timeline events extracted yet.
            </p>
          ) : (
            world.events.map((evt) => (
              <div
                key={evt.id}
                className="rounded-xl border-l-4 border-[var(--pl-accent)] border-y border-r border-y-[var(--pl-border)] border-r-[var(--pl-border)] bg-[var(--pl-surface)] p-3 text-xs space-y-1"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="font-bold text-[var(--pl-fg)]">{evt.title}</span>
                  <button
                    type="button"
                    onClick={() => onJumpToPage(evt.sourcePage)}
                    className="text-[11px] font-medium text-[var(--pl-accent)] hover:underline cursor-pointer"
                  >
                    Page {evt.sourcePage}
                  </button>
                </div>
                <p className="text-[var(--pl-fg)]">{evt.explanation}</p>
              </div>
            ))
          )}
        </div>
      )}

      {activeTab === "places" && (
        <div className="space-y-2">
          {world.places.length === 0 ? (
            <p className="rounded-xl border border-dashed border-[var(--pl-border)] bg-[var(--pl-surface)] p-4 text-center text-xs text-[var(--pl-muted)]">
              No story locations extracted yet.
            </p>
          ) : (
            world.places.map((p) => (
              <div
                key={p.id}
                className="rounded-xl border border-[var(--pl-border)] bg-[var(--pl-surface)] p-3 text-xs space-y-1"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="font-bold text-[var(--pl-fg)]">{p.name}</span>
                  <button
                    type="button"
                    onClick={() => onJumpToPage(p.sourcePages[0] ?? fallbackPage)}
                    className="text-[11px] font-medium text-[var(--pl-accent)] hover:underline cursor-pointer"
                  >
                    Page {p.sourcePages.join(", ")}
                  </button>
                </div>
                <p className="text-[var(--pl-fg)]">{p.description}</p>
                {p.associatedCharacters.length > 0 && (
                  <p className="text-[11px] text-[var(--pl-muted)]">
                    <strong>Characters:</strong> {p.associatedCharacters.join(", ")}
                  </p>
                )}
              </div>
            ))
          )}
        </div>
      )}
    </div>
  );
}
