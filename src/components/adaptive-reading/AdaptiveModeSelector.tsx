"use client";

import { Sparkles } from "lucide-react";
import type { AdaptiveReadingMode } from "@/lib/adaptive-reading/types";

interface AdaptiveModeSelectorProps {
  mode: AdaptiveReadingMode;
  defaultMode: AdaptiveReadingMode;
  isLoading?: boolean;
  onChangeMode: (mode: AdaptiveReadingMode) => void;
  onSetDefaultMode: (mode: AdaptiveReadingMode) => void;
}

const MODES: Array<{
  id: AdaptiveReadingMode;
  label: string;
  hint: string;
}> = [
  { id: "simple", label: "Simple", hint: "Easier words & shorter sentences" },
  { id: "standard", label: "Standard", hint: "Original book text unchanged" },
  { id: "deep", label: "Deep", hint: "Themes, context & motivations" },
];

export function AdaptiveModeSelector({
  mode,
  defaultMode,
  isLoading = false,
  onChangeMode,
  onSetDefaultMode,
}: AdaptiveModeSelectorProps) {
  return (
    <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[var(--pl-border)] bg-[var(--pl-bg)] px-3.5 py-2.5 text-xs">
      <div className="flex flex-wrap items-center gap-2">
        <span className="inline-flex items-center gap-1 font-semibold text-[var(--pl-fg)]">
          <Sparkles className="h-3.5 w-3.5 text-[var(--pl-accent)]" aria-hidden="true" />
          <span>Read Your Way:</span>
        </span>
        <div
          role="group"
          aria-label="Adaptive reading mode"
          className="inline-flex rounded-lg border border-[var(--pl-border-strong)] bg-[var(--pl-surface)] p-0.5"
        >
          {MODES.map((item) => {
            const active = mode === item.id;
            return (
              <button
                key={item.id}
                type="button"
                disabled={isLoading}
                aria-pressed={active}
                title={item.hint}
                onClick={() => onChangeMode(item.id)}
                className={`rounded-md px-2.5 py-1 text-xs font-semibold transition-colors cursor-pointer ${
                  active
                    ? "bg-[var(--pl-accent)] text-[var(--pl-accent-fg)]"
                    : "text-[var(--pl-muted)] hover:text-[var(--pl-fg)]"
                }`}
              >
                {item.label}
              </button>
            );
          })}
        </div>
      </div>

      <div className="flex items-center gap-2">
        {mode !== "standard" && (
          <span className="rounded-full bg-[var(--pl-accent-soft)] px-2 py-0.5 text-[10px] font-semibold text-[var(--pl-accent)]">
            AI-adapted · Original preserved
          </span>
        )}
        {defaultMode !== mode && (
          <button
            type="button"
            onClick={() => onSetDefaultMode(mode)}
            className="text-[11px] font-medium text-[var(--pl-accent)] hover:underline cursor-pointer"
          >
            Set as default
          </button>
        )}
      </div>
    </div>
  );
}
