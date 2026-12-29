"use client";

import { useEffect, useRef, useState, type FormEvent, type RefObject } from "react";
import {
  AlertCircle,
  BookText,
  Loader2,
  RotateCcw,
  Sparkles,
  Volume2,
} from "lucide-react";
import { useI18n } from "@/components/i18n/I18nProvider";
import { LanguageSelector } from "@/components/i18n/LanguageSelector";
import { AudioNarrationBar } from "@/components/voice/AudioNarrationBar";
import { VoiceQuestionRecorder } from "@/components/voice/VoiceQuestionRecorder";
import { getLanguageDisplayName, resolveLanguageCode } from "@/lib/i18n/languages";
import {
  getLanguageDirection,
  isNarrationSupported,
} from "@/lib/i18n/language-capabilities";
import { useAudioPlayback } from "@/lib/voice/useAudioPlayback";
import type { VoiceLanguageCode } from "@/lib/voice/types";
import { getSpeakersForLanguage } from "@/lib/voice/voice-config";
import {
  MAX_PASSAGE_LENGTH,
  MAX_QUESTION_LENGTH,
} from "@/lib/validation/reading-assistant";
import type {
  ReadingAssistantErrorResponse,
  ReadingAssistantResponse,
  SupportedLanguage,
} from "@/types/reading";

const SAMPLE_PASSAGE =
  "It was the best of times, it was the worst of times, it was the age of wisdom, it was the age of foolishness, it was the epoch of belief, it was the epoch of incredulity, it was the season of Light, it was the season of Darkness, it was the spring of hope, it was the winter of despair.";

const QUICK_QUESTIONS = [
  "Explain this paragraph in simple language",
  "What do the unfamiliar words mean here?",
  "Summarize the main idea in two sentences",
];

interface ReadingAssistantProps {
  passageInputRef?: RefObject<HTMLTextAreaElement | null>;
  initialPassage?: string;
  autoFocusQuestion?: boolean;
}

export function ReadingAssistant({
  passageInputRef,
  initialPassage = "",
  autoFocusQuestion = false,
}: ReadingAssistantProps) {
  const { dict, languagePreferences } = useI18n();
  const questionInputRef = useRef<HTMLTextAreaElement | null>(null);
  const [passage, setPassage] = useState(initialPassage);
  const [question, setQuestion] = useState("");
  const [language, setLanguage] = useState<SupportedLanguage>(
    languagePreferences.aiResponseLanguage
  );
  const [isLoading, setIsLoading] = useState(false);
  const [isTranslatingForAudio, setIsTranslatingForAudio] = useState(false);
  const [result, setResult] = useState<ReadingAssistantResponse | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const isSubmittingRef = useRef(false);
  const [voiceLang, setVoiceLang] = useState<VoiceLanguageCode>(
    languagePreferences.narrationLanguage
  );
  const [speakerId, setSpeakerId] = useState<string>(
    () => getSpeakersForLanguage("en-IN")[0]?.id ?? "aparna_en_companion"
  );
  const [pace, setPace] = useState<number>(1.0);
  const {
    state: audioState,
    startNarration,
    pause: pauseAudio,
    resume: resumeAudio,
    stop: stopAudio,
    replay: replayAudio,
  } = useAudioPlayback();

  useEffect(() => {
    if (autoFocusQuestion) {
      questionInputRef.current?.focus();
    }
  }, [autoFocusQuestion]);

  async function submitQuestion() {
    if (isSubmittingRef.current) {
      return;
    }

    const trimmedPassage = passage.trim();
    const trimmedQuestion = question.trim();
    const nextFieldErrors: Record<string, string> = {};

    if (!trimmedPassage) {
      nextFieldErrors.passage = "Please paste a passage from your book.";
    } else if (trimmedPassage.length > MAX_PASSAGE_LENGTH) {
      nextFieldErrors.passage = `Passage must be ${MAX_PASSAGE_LENGTH.toLocaleString()} characters or fewer.`;
    }

    if (!trimmedQuestion) {
      nextFieldErrors.question = "Please enter what you would like to understand.";
    } else if (trimmedQuestion.length > MAX_QUESTION_LENGTH) {
      nextFieldErrors.question = `Question must be ${MAX_QUESTION_LENGTH.toLocaleString()} characters or fewer.`;
    }

    if (Object.keys(nextFieldErrors).length > 0) {
      setFieldErrors(nextFieldErrors);
      setErrorMessage(null);
      return;
    }

    isSubmittingRef.current = true;
    setFieldErrors({});
    setErrorMessage(null);
    setIsLoading(true);

    try {
      const requestId =
        typeof crypto !== "undefined" && typeof crypto.randomUUID === "function"
          ? crypto.randomUUID()
          : `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;

      const response = await fetch("/api/reading-assistant", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "X-Request-Id": requestId,
        },
        body: JSON.stringify({
          passage: trimmedPassage,
          question: trimmedQuestion,
          language,
        }),
      });

      const rawText = await response.text();
      let data: ReadingAssistantResponse | ReadingAssistantErrorResponse | null =
        null;
      if (rawText) {
        try {
          data = JSON.parse(rawText) as
            | ReadingAssistantResponse
            | ReadingAssistantErrorResponse;
        } catch {
          data = null;
        }
      }

      if (!response.ok) {
        const errData = data as ReadingAssistantErrorResponse | null;
        setResult(null);
        setFieldErrors(errData?.fieldErrors ?? {});
        setErrorMessage(
          errData?.error ||
            `Request failed (HTTP ${response.status}). Please try again.`
        );
        return;
      }

      if (!data || !("answer" in data)) {
        setResult(null);
        setErrorMessage(
          "Received an unexpected response from the server. Please try again."
        );
        return;
      }

      setResult(data);
    } catch {
      setResult(null);
      setErrorMessage(
        "Network error while contacting the reading assistant. Please check your connection and retry."
      );
    } finally {
      isSubmittingRef.current = false;
      setIsLoading(false);
    }
  }

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    void submitQuestion();
  }

  function handleClear() {
    setPassage("");
    setQuestion("");
    setLanguage("English");
    setResult(null);
    setErrorMessage(null);
    setFieldErrors({});
  }

  function handleLoadSample() {
    setPassage(SAMPLE_PASSAGE);
    if (!question.trim()) {
      setQuestion("Explain this paragraph in simple language");
    }
    setFieldErrors({});
    setErrorMessage(null);
  }

  return (
    <section
      id="reading-assistant"
      aria-labelledby="assistant-heading"
      className="mx-auto w-full max-w-5xl px-4 pb-16 sm:px-6"
    >
      <div className="rounded-2xl border border-[var(--pl-border)] bg-[var(--pl-surface)] p-5 shadow-xs sm:p-8">
        <div className="flex flex-col gap-3 border-b border-[var(--pl-border)] pb-5 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <h2
              id="assistant-heading"
              className="text-2xl font-bold tracking-tight text-[var(--pl-fg)]"
            >
              Ask Your AI Reading Companion
            </h2>
            <p className="mt-1 text-sm text-[var(--pl-muted)] sm:text-base">
              Understand difficult passages, explore new ideas and make reading
              easier.
            </p>
          </div>

          <button
            type="button"
            onClick={handleLoadSample}
            className="self-start rounded-lg border border-[var(--pl-border-strong)] bg-[var(--pl-bg)] px-3 py-1.5 text-xs font-medium text-[var(--pl-fg)] transition-colors hover:bg-[var(--pl-surface-muted)] cursor-pointer sm:self-auto"
          >
            Load sample excerpt
          </button>
        </div>

        <div className="mt-6 grid grid-cols-1 gap-8 lg:grid-cols-12">
          <form onSubmit={handleSubmit} noValidate className="space-y-5 lg:col-span-7">
            <div>
              <div className="flex items-center justify-between gap-2">
                <label
                  htmlFor="passage-input"
                  className="block text-sm font-semibold text-[var(--pl-fg)]"
                >
                  Paste a passage from your book
                </label>
                <span className="text-xs text-[var(--pl-muted)]">
                  {passage.length.toLocaleString()} /{" "}
                  {MAX_PASSAGE_LENGTH.toLocaleString()}
                </span>
              </div>
              <textarea
                ref={passageInputRef}
                id="passage-input"
                name="passage"
                rows={6}
                value={passage}
                onChange={(e) => {
                  setPassage(e.target.value);
                  if (fieldErrors.passage) {
                    setFieldErrors((prev) => ({ ...prev, passage: "" }));
                  }
                }}
                placeholder="Paste a paragraph or excerpt you want help understanding..."
                aria-invalid={Boolean(fieldErrors.passage)}
                aria-describedby={
                  fieldErrors.passage ? "passage-error" : "passage-hint"
                }
                className="mt-2 w-full rounded-xl border border-[var(--pl-border-strong)] bg-[var(--pl-bg)] px-3.5 py-3 text-base leading-relaxed text-[var(--pl-fg)] placeholder:text-[var(--pl-muted)] focus:border-[var(--pl-accent)] focus:bg-[var(--pl-surface)] focus:outline-none focus-visible:ring-2 focus-visible:ring-[#2B5B4E]/30"
              />
              {fieldErrors.passage ? (
                <p id="passage-error" className="mt-1.5 text-xs font-medium text-[#B42318]">
                  {fieldErrors.passage}
                </p>
              ) : (
                <p id="passage-hint" className="mt-1.5 text-xs text-[var(--pl-muted)]">
                  Day 1 answers are grounded strictly in the passage you provide.
                </p>
              )}
            </div>

            <div>
              <div className="flex items-center justify-between gap-2">
                <label
                  htmlFor="question-input"
                  className="block text-sm font-semibold text-[var(--pl-fg)]"
                >
                  What would you like to understand?
                </label>
                <span className="text-xs text-[var(--pl-muted)]">
                  {question.length.toLocaleString()} /{" "}
                  {MAX_QUESTION_LENGTH.toLocaleString()}
                </span>
              </div>
              <textarea
                ref={questionInputRef}
                id="question-input"
                name="question"
                rows={3}
                value={question}
                onChange={(e) => {
                  setQuestion(e.target.value);
                  if (fieldErrors.question) {
                    setFieldErrors((prev) => ({ ...prev, question: "" }));
                  }
                }}
                placeholder="e.g., Explain this paragraph in simple English, or define unfamiliar words"
                aria-invalid={Boolean(fieldErrors.question)}
                aria-describedby={
                  fieldErrors.question ? "question-error" : undefined
                }
                className="mt-2 w-full rounded-xl border border-[var(--pl-border-strong)] bg-[var(--pl-bg)] px-3.5 py-2.5 text-base leading-relaxed text-[var(--pl-fg)] placeholder:text-[var(--pl-muted)] focus:border-[var(--pl-accent)] focus:bg-[var(--pl-surface)] focus:outline-none focus-visible:ring-2 focus-visible:ring-[#2B5B4E]/30"
              />
              {fieldErrors.question && (
                <p id="question-error" className="mt-1.5 text-xs font-medium text-[#B42318]">
                  {fieldErrors.question}
                </p>
              )}

              <div className="mt-2.5">
                <VoiceQuestionRecorder
                  onUseTranscript={(text) => {
                    setQuestion(text);
                    setFieldErrors((prev) => ({ ...prev, question: "" }));
                  }}
                />
              </div>

              <div className="mt-2.5 flex flex-wrap gap-2">
                {QUICK_QUESTIONS.map((suggestion) => (
                  <button
                    key={suggestion}
                    type="button"
                    onClick={() => {
                      setQuestion(suggestion);
                      setFieldErrors((prev) => ({ ...prev, question: "" }));
                    }}
                    className="rounded-full border border-[var(--pl-border)] bg-[var(--pl-bg)] px-3 py-1 text-xs text-[var(--pl-muted)] transition-colors hover:border-[var(--pl-accent)] hover:text-[var(--pl-fg)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#2B5B4E] cursor-pointer"
                  >
                    {suggestion}
                  </button>
                ))}
              </div>
            </div>

            <div>
              <LanguageSelector
                id="reading-assistant-lang"
                label={dict.assistant.responseLanguageLabel}
                value={resolveLanguageCode(language) ?? "en-IN"}
                capability="chat"
                supportedBadgeLabel={dict.settings.directChatBadge}
                unsupportedBadgeLabel={dict.settings.translatedChatBadge}
                searchPlaceholder={dict.settings.searchLanguagePlaceholder}
                onChange={(code) => {
                  const nextCode = code as VoiceLanguageCode;
                  setLanguage(nextCode);
                  if (isNarrationSupported(nextCode)) {
                    setVoiceLang(nextCode);
                    const firstSpeaker = getSpeakersForLanguage(nextCode)[0];
                    if (firstSpeaker) setSpeakerId(firstSpeaker.id);
                  } else {
                    setVoiceLang(nextCode);
                  }
                }}
              />
            </div>

            <div className="flex flex-wrap items-center gap-3 pt-1">
              <button
                type="submit"
                disabled={isLoading}
                className="inline-flex items-center justify-center gap-2 rounded-lg bg-[var(--pl-accent)] px-5 py-2.5 text-sm font-semibold text-[var(--pl-accent-fg)] transition-colors hover:bg-[var(--pl-accent-hover)] disabled:cursor-not-allowed disabled:opacity-65 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#2B5B4E] cursor-pointer"
              >
                {isLoading ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                    <span>Explaining...</span>
                  </>
                ) : (
                  <>
                    <Sparkles className="h-4 w-4" aria-hidden="true" />
                    <span>Explain with Sarvam AI</span>
                  </>
                )}
              </button>

              <button
                type="button"
                onClick={handleClear}
                disabled={isLoading}
                className="inline-flex items-center justify-center gap-1.5 rounded-lg border border-[var(--pl-border-strong)] bg-[var(--pl-surface)] px-4 py-2.5 text-sm font-medium text-[var(--pl-muted)] transition-colors hover:bg-[var(--pl-surface-muted)] hover:text-[var(--pl-fg)] disabled:cursor-not-allowed disabled:opacity-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#2B5B4E] cursor-pointer"
              >
                <RotateCcw className="h-4 w-4" aria-hidden="true" />
                <span>Clear</span>
              </button>
            </div>
          </form>

          <div
            className="flex flex-col rounded-xl border border-[var(--pl-border)] bg-[var(--pl-bg)] p-5 lg:col-span-5"
            aria-live="polite"
          >
            <div className="flex items-center justify-between gap-2 border-b border-[var(--pl-border)] pb-3">
              <h3 className="text-sm font-semibold text-[var(--pl-fg)]">
                Companion Explanation
              </h3>
              {result && (
                <span className="rounded-full bg-[var(--pl-accent-soft)] px-2.5 py-0.5 text-xs font-medium text-[var(--pl-accent)]">
                  {getLanguageDisplayName(
                    result.languageCode ?? resolveLanguageCode(result.language) ?? "en-IN"
                  )}{" "}
                  · {result.model}
                </span>
              )}
            </div>

            {isLoading && (
              <div className="flex flex-1 flex-col items-center justify-center py-12 text-center">
                <Loader2
                  className="h-6 w-6 animate-spin text-[var(--pl-accent)]"
                  aria-hidden="true"
                />
                <p className="mt-3 text-sm font-medium text-[var(--pl-fg)]">
                  Reading your passage with Sarvam 105B...
                </p>
                <p className="mt-1 text-xs text-[var(--pl-muted)]">
                  Preparing a clear explanation in {language}.
                </p>
              </div>
            )}

            {!isLoading && errorMessage && (
              <div
                role="alert"
                className="mt-4 rounded-xl border border-[#F2B8B5] bg-[#FEF3F2] p-4"
              >
                <div className="flex items-start gap-2.5">
                  <AlertCircle
                    className="mt-0.5 h-5 w-5 shrink-0 text-[#B42318]"
                    aria-hidden="true"
                  />
                  <div className="flex-1">
                    <p className="text-sm font-semibold text-[#912018]">
                      Could not complete request
                    </p>
                    <p className="mt-1 text-sm text-[#7A271A]">{errorMessage}</p>
                    <button
                      type="button"
                      onClick={() => void submitQuestion()}
                      className="mt-3 inline-flex items-center gap-1.5 rounded-lg border border-[#F2B8B5] bg-[var(--pl-surface)] px-3 py-1.5 text-xs font-semibold text-[#912018] transition-colors hover:bg-[#FEE4E2] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#B42318] cursor-pointer"
                    >
                      Retry
                    </button>
                  </div>
                </div>
              </div>
            )}

            {!isLoading && !errorMessage && result && (
              <div className="mt-4 flex-1 space-y-4">
                {(result.pipeline === "translated" || result.fallbackToEnglish) && (
                  <p className="rounded-lg border border-[var(--pl-border)] bg-[var(--pl-surface-muted)] px-3 py-2 text-xs text-[var(--pl-muted)]">
                    {result.notice ?? dict.assistant.translatedPipelineNote}
                  </p>
                )}
                <div
                  dir={getLanguageDirection(result.languageCode ?? result.language)}
                  className="whitespace-pre-wrap text-base leading-relaxed text-[var(--pl-fg)]"
                >
                  {result.answer}
                </div>
                <div className="space-y-2.5">
                  <button
                    type="button"
                    disabled={isTranslatingForAudio}
                    onClick={async () => {
                      const rawLang: VoiceLanguageCode =
                        result.languageCode ??
                        resolveLanguageCode(result.language) ??
                        "en-IN";
                      if (isNarrationSupported(rawLang)) {
                        setVoiceLang(rawLang);
                        const chosenSpeaker =
                          rawLang === voiceLang
                            ? speakerId
                            : getSpeakersForLanguage(rawLang)[0]?.id ??
                              speakerId;
                        setSpeakerId(chosenSpeaker);
                        void startNarration({
                          text: result.answer,
                          label: "AI Explanation",
                          languageCode: rawLang,
                          speaker: chosenSpeaker,
                          pace,
                        });
                      } else {
                        setVoiceLang(rawLang);
                        setIsTranslatingForAudio(true);
                        try {
                          const res = await fetch("/api/translate", {
                            method: "POST",
                            headers: { "Content-Type": "application/json" },
                            body: JSON.stringify({
                              text: result.answer,
                              sourceLanguage: rawLang,
                              targetLanguage: "en-IN",
                            }),
                          });
                          const data = (await res.json()) as {
                            translatedText?: string;
                          };
                          const enText = data.translatedText || result.answer;
                          const enSpeaker =
                            getSpeakersForLanguage("en-IN")[0]?.id ??
                            "aparna_en_companion";
                          setVoiceLang("en-IN");
                          setSpeakerId(enSpeaker);
                          void startNarration({
                            text: enText,
                            label: "AI Explanation (English)",
                            languageCode: "en-IN",
                            speaker: enSpeaker,
                            pace,
                          });
                        } finally {
                          setIsTranslatingForAudio(false);
                        }
                      }
                    }}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-[var(--pl-border-strong)] bg-[var(--pl-surface)] px-3 py-1.5 text-xs font-semibold text-[var(--pl-fg)] hover:bg-[var(--pl-surface-muted)] disabled:opacity-60 cursor-pointer"
                  >
                    <Volume2 className="h-3.5 w-3.5 text-[var(--pl-accent)]" aria-hidden="true" />
                    <span>{dict.voice.listenToAnswer}</span>
                  </button>
                  {(audioState.status !== "idle" ||
                    !isNarrationSupported(voiceLang)) && (
                    <AudioNarrationBar
                      state={audioState}
                      languageCode={voiceLang}
                      speakerId={speakerId}
                      pace={pace}
                      onLanguageChange={setVoiceLang}
                      onSpeakerChange={setSpeakerId}
                      onPaceChange={setPace}
                      onPause={pauseAudio}
                      onResume={() => void resumeAudio()}
                      onStop={stopAudio}
                      isTranslatingForAudio={isTranslatingForAudio}
                      onListenInEnglish={async () => {
                        setIsTranslatingForAudio(true);
                        try {
                          const res = await fetch("/api/translate", {
                            method: "POST",
                            headers: { "Content-Type": "application/json" },
                            body: JSON.stringify({
                              text: result.answer,
                              sourceLanguage: voiceLang,
                              targetLanguage: "en-IN",
                            }),
                          });
                          const data = (await res.json()) as {
                            translatedText?: string;
                          };
                          const enSpeaker =
                            getSpeakersForLanguage("en-IN")[0]?.id ??
                            "aparna_en_companion";
                          setVoiceLang("en-IN");
                          setSpeakerId(enSpeaker);
                          void startNarration({
                            text: data.translatedText || result.answer,
                            label: "AI Explanation (English)",
                            languageCode: "en-IN",
                            speaker: enSpeaker,
                            pace,
                          });
                        } finally {
                          setIsTranslatingForAudio(false);
                        }
                      }}
                      onReplay={replayAudio}
                    />
                  )}
                </div>
                <p className="border-t border-[var(--pl-border)] pt-3 text-xs text-[var(--pl-muted)]">
                  You can ask another question above using the same passage, or
                  clear to start fresh.
                </p>
              </div>
            )}

            {!isLoading && !errorMessage && !result && (
              <div className="flex flex-1 flex-col items-center justify-center py-12 text-center">
                <BookText
                  className="h-8 w-8 text-[#8C8275]"
                  aria-hidden="true"
                />
                <p className="mt-3 text-sm font-medium text-[var(--pl-fg)]">
                  Your explanation will appear here
                </p>
                <p className="mt-1 max-w-xs text-xs leading-relaxed text-[var(--pl-muted)]">
                  Paste a passage, ask a question, choose English or Telugu, and
                  select &ldquo;Explain with Sarvam AI&rdquo;.
                </p>
              </div>
            )}
          </div>
        </div>
      </div>
    </section>
  );
}
