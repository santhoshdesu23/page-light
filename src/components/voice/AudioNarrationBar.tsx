"use client";

import {
  AlertCircle,
  Loader2,
  Pause,
  Play,
  RotateCcw,
  Square,
  Volume2,
} from "lucide-react";
import type { AudioPlaybackState } from "@/lib/voice/useAudioPlayback";
import type { VoiceLanguageCode } from "@/lib/voice/types";
import { getSpeakersForLanguage } from "@/lib/voice/voice-config";

interface AudioNarrationBarProps {
  state: AudioPlaybackState;
  languageCode: VoiceLanguageCode;
  speakerId: string;
  pace: number;
  onLanguageChange: (lang: VoiceLanguageCode) => void;
  onSpeakerChange: (speakerId: string) => void;
  onPaceChange: (pace: number) => void;
  onPause: () => void;
  onResume: () => void;
  onStop: () => void;
  onReplay: () => void;
}

export function AudioNarrationBar({
  state,
  languageCode,
  speakerId,
  pace,
  onLanguageChange,
  onSpeakerChange,
  onPaceChange,
  onPause,
  onResume,
  onStop,
  onReplay,
}: AudioNarrationBarProps) {
  const speakers = getSpeakersForLanguage(languageCode);
  const progressPct =
    state.totalChunks > 0
      ? Math.round(((state.currentChunkIndex + 1) / state.totalChunks) * 100)
      : 0;

  return (
    <div
      aria-label="Audio narration controls"
      className="rounded-xl border border-[var(--pl-border)] bg-[var(--pl-bg)] p-3.5 text-xs text-[var(--pl-fg)]"
    >
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2">
          <Volume2 className="h-4 w-4 text-[var(--pl-accent)]" aria-hidden="true" />
          <span className="font-semibold">
            {state.activeLabel
              ? `Narrating: ${state.activeLabel}`
              : "Audio Narration (Bulbul v4 Flash)"}
          </span>
          {state.totalChunks > 1 && state.status !== "idle" && (
            <span className="rounded-full bg-[var(--pl-accent-soft)] px-2 py-0.5 text-[11px] font-medium text-[var(--pl-accent)]">
              Part {state.currentChunkIndex + 1} of {state.totalChunks}
            </span>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <label className="sr-only" htmlFor="tts-lang-select">
            Narration language
          </label>
          <select
            id="tts-lang-select"
            value={languageCode}
            onChange={(e) => {
              const nextLang = e.target.value as VoiceLanguageCode;
              onLanguageChange(nextLang);
              const firstSpeaker = getSpeakersForLanguage(nextLang)[0];
              if (firstSpeaker) {
                onSpeakerChange(firstSpeaker.id);
              }
            }}
            className="rounded-lg border border-[var(--pl-border-strong)] bg-[var(--pl-surface)] px-2.5 py-1.5 text-xs font-medium text-[var(--pl-fg)]"
          >
            <option value="en-IN">English (en-IN)</option>
            <option value="te-IN">Telugu (te-IN)</option>
          </select>

          <label className="sr-only" htmlFor="tts-speaker-select">
            Narration voice
          </label>
          <select
            id="tts-speaker-select"
            value={speakerId}
            onChange={(e) => onSpeakerChange(e.target.value)}
            className="rounded-lg border border-[var(--pl-border-strong)] bg-[var(--pl-surface)] px-2.5 py-1.5 text-xs font-medium text-[var(--pl-fg)]"
          >
            {speakers.map((s) => (
              <option key={s.id} value={s.id}>
                {s.label}
              </option>
            ))}
          </select>

          <label className="sr-only" htmlFor="tts-pace-select">
            Playback speed
          </label>
          <select
            id="tts-pace-select"
            value={pace}
            onChange={(e) => onPaceChange(Number(e.target.value))}
            className="rounded-lg border border-[var(--pl-border-strong)] bg-[var(--pl-surface)] px-2 py-1.5 text-xs font-medium text-[var(--pl-fg)]"
          >
            <option value={0.85}>0.85x</option>
            <option value={1}>1.0x</option>
            <option value={1.25}>1.25x</option>
          </select>
        </div>
      </div>

      {state.status !== "idle" && (
        <div className="mt-3 flex flex-wrap items-center justify-between gap-3 border-t border-[var(--pl-border)] pt-2.5">
          <div className="flex flex-wrap items-center gap-2">
            {state.status === "loading" && (
              <span className="inline-flex items-center gap-1.5 font-medium text-[var(--pl-accent)]">
                <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
                <span>Generating audio...</span>
              </span>
            )}

            {state.status === "playing" && (
              <button
                type="button"
                onClick={onPause}
                className="inline-flex items-center gap-1.5 rounded-lg bg-[var(--pl-accent)] px-3 py-1.5 font-semibold text-white hover:bg-[var(--pl-accent-hover)] cursor-pointer"
              >
                <Pause className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Pause</span>
              </button>
            )}

            {state.status === "paused" && (
              <button
                type="button"
                onClick={onResume}
                className="inline-flex items-center gap-1.5 rounded-lg bg-[var(--pl-accent)] px-3 py-1.5 font-semibold text-white hover:bg-[var(--pl-accent-hover)] cursor-pointer"
              >
                <Play className="h-3.5 w-3.5" aria-hidden="true" />
                <span>{state.needsManualPlay ? "Tap to Play" : "Resume"}</span>
              </button>
            )}

            <button
              type="button"
              onClick={onStop}
              className="inline-flex items-center gap-1.5 rounded-lg border border-[var(--pl-border-strong)] bg-[var(--pl-surface)] px-3 py-1.5 font-semibold text-[var(--pl-fg)] hover:bg-[var(--pl-surface-muted)] cursor-pointer"
            >
              <Square className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Stop</span>
            </button>

            <button
              type="button"
              onClick={onReplay}
              className="inline-flex items-center gap-1.5 rounded-lg border border-[var(--pl-border-strong)] bg-[var(--pl-surface)] px-3 py-1.5 font-medium text-[var(--pl-muted)] hover:bg-[var(--pl-surface-muted)] cursor-pointer"
            >
              <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Replay</span>
            </button>
          </div>

          {state.totalChunks > 0 && (
            <div className="w-36">
              <div className="h-1.5 w-full overflow-hidden rounded-full bg-[#E6E0D4]">
                <div
                  className="h-full bg-[var(--pl-accent)] transition-all"
                  style={{ width: `${progressPct}%` }}
                />
              </div>
            </div>
          )}
        </div>
      )}

      {state.status === "error" && state.errorMessage && (
        <div
          role="alert"
          className="mt-2.5 flex items-center gap-2 rounded-lg border border-[#F2B8B5] bg-[#FEF3F2] px-3 py-2 text-[#912018]"
        >
          <AlertCircle className="h-4 w-4 shrink-0" aria-hidden="true" />
          <span>{state.errorMessage}</span>
        </div>
      )}
    </div>
  );
}
