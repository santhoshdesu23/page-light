"use client";

import { useEffect, useRef, useState } from "react";
import {
  AlertCircle,
  Check,
  Loader2,
  Mic,
  RotateCcw,
  Square,
  X,
} from "lucide-react";
import { useI18n } from "@/components/i18n/I18nProvider";
import { LanguageSelector } from "@/components/i18n/LanguageSelector";
import type { SaarasLanguageOption, TranscribeResult } from "@/lib/voice/types";
import {
  SAARAS_MAX_DURATION_SECONDS,
  getAudioFileExtension,
  normalizeAudioMimeType,
} from "@/lib/voice/voice-config";

export type RecorderPhase =
  | "idle"
  | "requesting_permission"
  | "recording"
  | "stopping"
  | "finalizing_audio"
  | "ready_to_upload"
  | "transcribing"
  | "transcript_ready"
  | "error";

interface VoiceQuestionRecorderProps {
  onUseTranscript: (transcript: string) => void;
}

export function selectSupportedRecorderMimeType(): string | undefined {
  if (typeof MediaRecorder === "undefined") return undefined;
  const candidates = [
    "audio/webm;codecs=opus",
    "audio/webm",
    "audio/mp4",
    "audio/ogg;codecs=opus",
    "audio/ogg",
  ];
  for (const mime of candidates) {
    if (
      typeof MediaRecorder.isTypeSupported === "function" &&
      MediaRecorder.isTypeSupported(mime)
    ) {
      return mime;
    }
  }
  return undefined;
}

function formatSeconds(sec: number): string {
  const m = Math.floor(sec / 60);
  const s = sec % 60;
  return `${m}:${String(s).padStart(2, "0")}`;
}

export function VoiceQuestionRecorder({
  onUseTranscript,
}: VoiceQuestionRecorderProps) {
  const { dict, languagePreferences } = useI18n();
  const [phase, setPhase] = useState<RecorderPhase>("idle");
  const [language, setLanguage] = useState<SaarasLanguageOption>(
    languagePreferences.voiceInputLanguage
  );
  const [elapsedSeconds, setElapsedSeconds] = useState(0);
  const [transcript, setTranscript] = useState("");
  const [detectedLang, setDetectedLang] = useState<string | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const chunksRef = useRef<Blob[]>([]);
  const timerRef = useRef<number | null>(null);
  const cancelledRef = useRef(false);
  const recordingStartMsRef = useRef<number>(0);
  const uploadInFlightRef = useRef(false);

  function releaseMedia() {
    if (timerRef.current !== null) {
      window.clearInterval(timerRef.current);
      timerRef.current = null;
    }
    if (streamRef.current) {
      for (const track of streamRef.current.getTracks()) {
        track.stop();
      }
      streamRef.current = null;
    }
    mediaRecorderRef.current = null;
  }

  useEffect(() => {
    return () => {
      cancelledRef.current = true;
      if (
        mediaRecorderRef.current &&
        mediaRecorderRef.current.state !== "inactive"
      ) {
        try {
          mediaRecorderRef.current.stop();
        } catch {
          // ignore
        }
      }
      releaseMedia();
    };
  }, []);

  async function submitAudioBlob(
    blob: Blob,
    fileName: string,
    durationSeconds: number,
    recorderMimeType: string,
    chunkCount: number
  ) {
    if (uploadInFlightRef.current) return;

    if (blob.size <= 0) {
      setPhase("error");
      setErrorMessage(
        "No audio was captured. Please check microphone permission and try again."
      );
      return;
    }

    if (durationSeconds > SAARAS_MAX_DURATION_SECONDS) {
      setPhase("error");
      setErrorMessage(
        `Your voice recording is too long. Please record a question under ${SAARAS_MAX_DURATION_SECONDS} seconds.`
      );
      return;
    }

    console.debug("[PageLight Voice] Pre-upload audio diagnostics", {
      audioSizeBytes: blob.size,
      blobMimeType: blob.type,
      recorderMimeType,
      fileName,
      durationSeconds: Number(durationSeconds.toFixed(2)),
      chunkCount,
      language,
      browserSupported: true,
    });

    uploadInFlightRef.current = true;
    setPhase("transcribing");
    setErrorMessage(null);

    const formData = new FormData();
    formData.append("file", blob, fileName);
    formData.append("language", language);
    formData.append("mode", "transcribe");
    formData.append("durationSeconds", String(Math.round(durationSeconds)));

    try {
      const response = await fetch("/api/voice/transcribe", {
        method: "POST",
        body: formData,
      });

      const raw = await response.text();
      let data: (TranscribeResult & { error?: string }) | null = null;
      if (raw) {
        try {
          data = JSON.parse(raw) as TranscribeResult & { error?: string };
        } catch {
          data = null;
        }
      }

      if (!response.ok || !data?.transcript) {
        setPhase("error");
        setErrorMessage(
          data?.error ||
            `Voice transcription failed (HTTP ${response.status}). Please try again.`
        );
        return;
      }

      setTranscript(data.transcript);
      setDetectedLang(data.languageCode);
      setPhase("transcript_ready");
    } catch {
      setPhase("error");
      setErrorMessage(
        "Network error while transcribing your voice. Please try again."
      );
    } finally {
      uploadInFlightRef.current = false;
    }
  }

  async function startRecording() {
    if (
      phase === "requesting_permission" ||
      phase === "recording" ||
      phase === "stopping" ||
      phase === "finalizing_audio" ||
      phase === "transcribing"
    ) {
      return;
    }

    if (
      typeof navigator === "undefined" ||
      !navigator.mediaDevices?.getUserMedia ||
      typeof MediaRecorder === "undefined"
    ) {
      setPhase("error");
      setErrorMessage(
        "Voice recording is not supported in this browser. Please type your question."
      );
      return;
    }

    setErrorMessage(null);
    setTranscript("");
    setDetectedLang(null);
    setElapsedSeconds(0);
    cancelledRef.current = false;
    chunksRef.current = [];
    setPhase("requesting_permission");

    let stream: MediaStream;
    try {
      stream = await navigator.mediaDevices.getUserMedia({ audio: true });
    } catch (err) {
      const name = err instanceof Error ? err.name : "";
      setPhase("error");
      setErrorMessage(
        name === "NotAllowedError" || name === "PermissionDeniedError"
          ? "Microphone permission was denied. Please allow microphone access to ask by voice."
          : "Could not access a microphone on this device."
      );
      return;
    }

    streamRef.current = stream;

    const preferredMimeType = selectSupportedRecorderMimeType();
    let recorder: MediaRecorder;
    try {
      recorder = preferredMimeType
        ? new MediaRecorder(stream, { mimeType: preferredMimeType })
        : new MediaRecorder(stream);
    } catch {
      releaseMedia();
      setPhase("error");
      setErrorMessage("Could not initialize audio recorder in this browser.");
      return;
    }

    mediaRecorderRef.current = recorder;

    recorder.ondataavailable = (event: BlobEvent) => {
      if (event.data && event.data.size > 0) {
        chunksRef.current.push(event.data);
      }
    };

    recorder.onstop = () => {
      setPhase("finalizing_audio");
      const rawRecorderMime = recorder.mimeType || preferredMimeType || "audio/webm";
      const normalizedMime = normalizeAudioMimeType(rawRecorderMime);
      const ext = getAudioFileExtension(normalizedMime);
      const fileName = `question.${ext}`;
      const collectedChunks = chunksRef.current;
      const chunkCount = collectedChunks.length;
      const blob = new Blob(collectedChunks, { type: normalizedMime });
      const durationSeconds = Math.max(
        0,
        (Date.now() - recordingStartMsRef.current) / 1000
      );

      chunksRef.current = [];
      releaseMedia();

      if (cancelledRef.current) {
        setPhase("idle");
        return;
      }

      setPhase("ready_to_upload");
      void submitAudioBlob(
        blob,
        fileName,
        durationSeconds,
        rawRecorderMime,
        chunkCount
      );
    };

    recorder.onerror = () => {
      releaseMedia();
      setPhase("error");
      setErrorMessage("Audio recording failed. Please try again.");
    };

    recordingStartMsRef.current = Date.now();
    // Request periodic chunks every 250ms while still waiting for final flush on stop
    recorder.start(250);
    setPhase("recording");

    let seconds = 0;
    timerRef.current = window.setInterval(() => {
      seconds += 1;
      setElapsedSeconds(seconds);
      if (seconds >= SAARAS_MAX_DURATION_SECONDS) {
        stopRecording();
      }
    }, 1000);
  }

  function stopRecording() {
    if (
      mediaRecorderRef.current &&
      mediaRecorderRef.current.state === "recording"
    ) {
      setPhase("stopping");
      mediaRecorderRef.current.stop();
    }
  }

  function cancelRecording() {
    cancelledRef.current = true;
    if (
      mediaRecorderRef.current &&
      mediaRecorderRef.current.state !== "inactive"
    ) {
      setPhase("stopping");
      mediaRecorderRef.current.stop();
    } else {
      releaseMedia();
      setPhase("idle");
    }
  }

  function handleConfirmTranscript() {
    const trimmed = transcript.trim();
    if (!trimmed) return;
    onUseTranscript(trimmed);
    setPhase("idle");
    setTranscript("");
  }

  const isVoiceBusy =
    phase === "requesting_permission" ||
    phase === "recording" ||
    phase === "stopping" ||
    phase === "finalizing_audio" ||
    phase === "ready_to_upload" ||
    phase === "transcribing";

  void isVoiceBusy;

  const remainingSeconds = Math.max(
    0,
    SAARAS_MAX_DURATION_SECONDS - elapsedSeconds
  );

  return (
    <div className="rounded-xl border border-[var(--pl-border)] bg-[var(--pl-surface)] p-3 text-xs">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className="font-semibold text-[var(--pl-fg)]">
          {dict.voice.askWithVoiceTitle}
        </span>

        <div className="flex flex-wrap items-center gap-2">
          <div className="w-44">
            <LanguageSelector
              id="stt-lang-select"
              value={language}
              includeAuto
              autoLabel={dict.settings.autoDetect}
              capability="speech"
              compact
              searchPlaceholder={dict.settings.searchLanguagePlaceholder}
              onChange={(code) => setLanguage(code as SaarasLanguageOption)}
            />
          </div>

          {phase === "idle" && (
            <button
              type="button"
              onClick={() => void startRecording()}
              className="inline-flex items-center gap-1.5 rounded-lg border border-[var(--pl-accent)] bg-[var(--pl-accent-soft)] px-3 py-1.5 font-semibold text-[var(--pl-accent)] hover:opacity-90 cursor-pointer"
            >
              <Mic className="h-3.5 w-3.5" aria-hidden="true" />
              <span>{dict.voice.askWithVoiceButton}</span>
            </button>
          )}
        </div>
      </div>

      {phase === "requesting_permission" && (
        <div
          role="status"
          className="mt-2.5 flex items-center gap-2 rounded-lg bg-[var(--pl-bg)] px-3 py-2 font-medium text-[var(--pl-accent)]"
        >
          <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
          <span>Requesting microphone access...</span>
        </div>
      )}

      {(phase === "recording" || phase === "stopping") && (
        <div
          role="status"
          aria-live="polite"
          className="mt-2.5 flex flex-wrap items-center justify-between gap-2 rounded-lg border border-[var(--pl-danger-border)] bg-[var(--pl-danger-bg)] px-3 py-2"
        >
          <div className="flex items-center gap-2 font-semibold text-[var(--pl-danger-fg)]">
            <span className="h-2.5 w-2.5 rounded-full bg-[var(--pl-danger-fg)]" aria-hidden="true" />
            <span>
              {phase === "stopping"
                ? "Finishing recording..."
                : `Listening... ${formatSeconds(elapsedSeconds)} (${formatSeconds(remainingSeconds)} left)`}
            </span>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              disabled={phase === "stopping"}
              onClick={stopRecording}
              className="inline-flex items-center gap-1 rounded-lg bg-[var(--pl-danger-fg)] px-2.5 py-1 font-semibold text-[var(--pl-danger-bg)] hover:opacity-90 disabled:opacity-60 cursor-pointer"
            >
              <Square className="h-3 w-3" aria-hidden="true" />
              <span>Stop Recording</span>
            </button>
            <button
              type="button"
              onClick={cancelRecording}
              className="inline-flex items-center gap-1 rounded-lg border border-[var(--pl-border-strong)] bg-[var(--pl-surface)] px-2.5 py-1 font-medium text-[var(--pl-muted)] cursor-pointer"
            >
              <X className="h-3 w-3" aria-hidden="true" />
              <span>Cancel</span>
            </button>
          </div>
        </div>
      )}

      {(phase === "finalizing_audio" ||
        phase === "ready_to_upload" ||
        phase === "transcribing") && (
        <div
          role="status"
          className="mt-2.5 flex items-center gap-2 rounded-lg bg-[var(--pl-bg)] px-3 py-2 font-medium text-[var(--pl-accent)]"
        >
          <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
          <span>
            {phase === "finalizing_audio"
              ? "Finalizing audio..."
              : "Transcribing your question with Sarvam Saaras v4..."}
          </span>
        </div>
      )}

      {phase === "transcript_ready" && (
        <div className="mt-2.5 space-y-2 rounded-lg border border-[var(--pl-border-strong)] bg-[var(--pl-accent-soft)] p-2.5">
          <div className="flex items-center justify-between text-[11px] text-[var(--pl-accent)]">
            <span className="font-semibold">Review &amp; edit transcript</span>
            {detectedLang && <span>Detected: {detectedLang}</span>}
          </div>
          <textarea
            aria-label="Review transcribed question"
            rows={2}
            value={transcript}
            onChange={(e) => setTranscript(e.target.value)}
            className="w-full rounded-lg border border-[var(--pl-border-strong)] bg-[var(--pl-surface)] px-2.5 py-1.5 text-xs text-[var(--pl-fg)]"
          />
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={handleConfirmTranscript}
              disabled={!transcript.trim()}
              className="inline-flex items-center gap-1 rounded-lg bg-[var(--pl-accent)] px-3 py-1.5 font-semibold text-white hover:bg-[var(--pl-accent-hover)] disabled:opacity-50 cursor-pointer"
            >
              <Check className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Use this question</span>
            </button>
            <button
              type="button"
              onClick={() => void startRecording()}
              className="inline-flex items-center gap-1 rounded-lg border border-[var(--pl-border-strong)] bg-[var(--pl-surface)] px-2.5 py-1.5 font-medium text-[var(--pl-fg)] cursor-pointer"
            >
              <RotateCcw className="h-3 w-3" aria-hidden="true" />
              <span>Re-record</span>
            </button>
            <button
              type="button"
              onClick={() => {
                setPhase("idle");
                setTranscript("");
              }}
              className="rounded-lg px-2.5 py-1.5 font-medium text-[var(--pl-muted)] cursor-pointer"
            >
              Cancel
            </button>
          </div>
        </div>
      )}

      {phase === "error" && errorMessage && (
        <div
          role="alert"
          className="mt-2.5 flex items-start justify-between gap-2 rounded-lg border border-[var(--pl-danger-border)] bg-[var(--pl-danger-bg)] p-2.5 text-[var(--pl-danger-fg)]"
        >
          <div className="flex items-start gap-1.5">
            <AlertCircle className="mt-0.5 h-3.5 w-3.5 shrink-0" aria-hidden="true" />
            <span>{errorMessage}</span>
          </div>
          <div className="flex shrink-0 items-center gap-1.5">
            <button
              type="button"
              onClick={() => void startRecording()}
              className="rounded px-2 py-0.5 font-semibold hover:bg-[var(--pl-surface-muted)] cursor-pointer"
            >
              Retry
            </button>
            <button
              type="button"
              onClick={() => {
                setPhase("idle");
                setErrorMessage(null);
              }}
              className="rounded px-2 py-0.5 font-medium hover:bg-[var(--pl-surface-muted)] cursor-pointer"
            >
              Dismiss
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
