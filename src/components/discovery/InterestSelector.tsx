"use client";

import { Sparkles } from "lucide-react";
import { ALL_DISCOVERY_INTERESTS } from "@/lib/discovery/recommendations";
import type { DiscoveryInterest } from "@/lib/discovery/types";

interface InterestSelectorProps {
  selectedInterests: DiscoveryInterest[];
  onToggleInterest: (interest: DiscoveryInterest) => void;
  onClearInterests: () => void;
}

export function InterestSelector({
  selectedInterests,
  onToggleInterest,
  onClearInterests,
}: InterestSelectorProps) {
  return (
    <div className="rounded-xl border border-[var(--pl-border)] bg-[var(--pl-bg)] p-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <Sparkles className="h-4 w-4 text-[var(--pl-accent)]" aria-hidden="true" />
          <h3 className="text-sm font-semibold text-[var(--pl-fg)]">
            Choose your reading interests
          </h3>
        </div>

        {selectedInterests.length > 0 && (
          <button
            type="button"
            onClick={onClearInterests}
            className="text-xs font-medium text-[var(--pl-muted)] hover:text-[var(--pl-fg)] cursor-pointer"
          >
            Reset interests
          </button>
        )}
      </div>

      <p className="mt-1 text-xs text-[var(--pl-muted)]">
        Stories below are ranked locally based on your selected interests and
        saved in this browser.
      </p>

      <div
        className="mt-3 flex flex-wrap gap-2"
        role="group"
        aria-label="Reading interests"
      >
        {ALL_DISCOVERY_INTERESTS.map((interest) => {
          const isSelected = selectedInterests.includes(interest);
          return (
            <button
              key={interest}
              type="button"
              aria-pressed={isSelected}
              onClick={() => onToggleInterest(interest)}
              className={`rounded-full px-3.5 py-1.5 text-xs font-semibold transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#2B5B4E] cursor-pointer ${
                isSelected
                  ? "bg-[var(--pl-accent)] text-[var(--pl-accent-fg)]"
                  : "border border-[var(--pl-border-strong)] bg-[var(--pl-surface)] text-[var(--pl-fg)] hover:bg-[var(--pl-surface-muted)]"
              }`}
            >
              {interest}
            </button>
          );
        })}
      </div>
    </div>
  );
}
