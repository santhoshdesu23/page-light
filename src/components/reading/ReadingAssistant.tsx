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
import { AudioNarrationBar } from "@/components/voice/AudioNarrationBar";
import { VoiceQuestionRecorder } from "@/components/voice/VoiceQuestionRecorder";
import { useAudioPlayback } from "@/lib/voice/useAudioPlayback";
import type { VoiceLanguageCode } from "@/lib/voice/types";
import { getSpeakersForLanguage } from "@/lib/voice/voice-config";
import {
  ALLOWED_LANGUAGES,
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
  const questionInputRef = useRef<HTMLTextAreaElement | null>(null);
  const [passage, setPassage] = useState(initialPassage);
  const [question, setQuestion] = useState("");
  const [language, setLanguage] = useState<SupportedLanguage>("English");
  const [isLoading, setIsLoading] = useState(false);
  const [result, setResult] = useState<ReadingAssistantResponse | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const isSubmittingRef = useRef(false);
  const [voiceLang, setVoiceLang] = useState<VoiceLanguageCode>("en-IN");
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
      <div className="rounded-2xl border border-[#E6E0D4] bg-white p-5 shadow-xs sm:p-8">
        <div className="flex flex-col gap-3 border-b border-[#E6E0D4] pb-5 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <h2
              id="assistant-heading"
              className="text-2xl font-bold tracking-tight text-[#1E1B18]"
            >
              Ask Your AI Reading Companion
            </h2>
            <p className="mt-1 text-sm text-[#575049] sm:text-base">
              Understand difficult passages, explore new ideas and make reading
              easier.
            </p>
          </div>

          <button
            type="button"
            onClick={handleLoadSample}
            className="self-start rounded-lg border border-[#D8D0C1] bg-[#FAF8F4] px-3 py-1.5 text-xs font-medium text-[#1E1B18] transition-colors hover:bg-[#F3EFE6] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#2B5B4E] cursor-pointer sm:self-auto"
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
                  className="block text-sm font-semibold text-[#1E1B18]"
                >
                  Paste a passage from your book
                </label>
                <span className="text-xs text-[#575049]">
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
                className="mt-2 w-full rounded-xl border border-[#D8D0C1] bg-[#FAF8F4] px-3.5 py-3 text-base leading-relaxed text-[#1E1B18] placeholder:text-[#7A7167] focus:border-[#2B5B4E] focus:bg-white focus:outline-none focus-visible:ring-2 focus-visible:ring-[#2B5B4E]/30"
              />
              {fieldErrors.passage ? (
                <p id="passage-error" className="mt-1.5 text-xs font-medium text-[#B42318]">
                  {fieldErrors.passage}
                </p>
              ) : (
                <p id="passage-hint" className="mt-1.5 text-xs text-[#575049]">
                  Day 1 answers are grounded strictly in the passage you provide.
                </p>
              )}
            </div>

            <div>
              <div className="flex items-center justify-between gap-2">
                <label
                  htmlFor="question-input"
                  className="block text-sm font-semibold text-[#1E1B18]"
                >
                  What would you like to understand?
                </label>
                <span className="text-xs text-[#575049]">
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
                className="mt-2 w-full rounded-xl border border-[#D8D0C1] bg-[#FAF8F4] px-3.5 py-2.5 text-base leading-relaxed text-[#1E1B18] placeholder:text-[#7A7167] focus:border-[#2B5B4E] focus:bg-white focus:outline-none focus-visible:ring-2 focus-visible:ring-[#2B5B4E]/30"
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
                    className="rounded-full border border-[#E6E0D4] bg-[#FAF8F4] px-3 py-1 text-xs text-[#575049] transition-colors hover:border-[#2B5B4E] hover:text-[#1E1B18] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#2B5B4E] cursor-pointer"
                  >
                    {suggestion}
                  </button>
                ))}
              </div>
            </div>

            <fieldset>
              <legend className="text-sm font-semibold text-[#1E1B18]">
                Explanation language
              </legend>
              <div className="mt-2 inline-flex rounded-lg border border-[#D8D0C1] bg-[#FAF8F4] p-1">
                {ALLOWED_LANGUAGES.map((lang) => {
                  const isSelected = language === lang;
                  return (
                    <label
                      key={lang}
                      className={`cursor-pointer rounded-md px-4 py-1.5 text-sm font-medium transition-colors ${
                        isSelected
                          ? "bg-[#2B5B4E] text-white"
                          : "text-[#575049] hover:text-[#1E1B18]"
                      }`}
                    >
                      <input
                        type="radio"
                        name="language"
                        value={lang}
                        checked={isSelected}
                        onChange={() => setLanguage(lang)}
                        className="sr-only"
                      />
                      {lang}
                    </label>
                  );
                })}
              </div>
            </fieldset>

            <div className="flex flex-wrap items-center gap-3 pt-1">
              <button
                type="submit"
                disabled={isLoading}
                className="inline-flex items-center justify-center gap-2 rounded-lg bg-[#2B5B4E] px-5 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-[#21473D] disabled:cursor-not-allowed disabled:opacity-65 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#2B5B4E] cursor-pointer"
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
                className="inline-flex items-center justify-center gap-1.5 rounded-lg border border-[#D8D0C1] bg-white px-4 py-2.5 text-sm font-medium text-[#575049] transition-colors hover:bg-[#F3EFE6] hover:text-[#1E1B18] disabled:cursor-not-allowed disabled:opacity-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#2B5B4E] cursor-pointer"
              >
                <RotateCcw className="h-4 w-4" aria-hidden="true" />
                <span>Clear</span>
              </button>
            </div>
          </form>

          <div
            className="flex flex-col rounded-xl border border-[#E6E0D4] bg-[#FAF8F4] p-5 lg:col-span-5"
            aria-live="polite"
          >
            <div className="flex items-center justify-between gap-2 border-b border-[#E6E0D4] pb-3">
              <h3 className="text-sm font-semibold text-[#1E1B18]">
                Companion Explanation
              </h3>
              {result && (
                <span className="rounded-full bg-[#E8F2EE] px-2.5 py-0.5 text-xs font-medium text-[#2B5B4E]">
                  {result.language} · {result.model}
                </span>
              )}
            </div>

            {isLoading && (
              <div className="flex flex-1 flex-col items-center justify-center py-12 text-center">
                <Loader2
                  className="h-6 w-6 animate-spin text-[#2B5B4E]"
                  aria-hidden="true"
                />
                <p className="mt-3 text-sm font-medium text-[#1E1B18]">
                  Reading your passage with Sarvam 105B...
                </p>
                <p className="mt-1 text-xs text-[#575049]">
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
                      className="mt-3 inline-flex items-center gap-1.5 rounded-lg border border-[#F2B8B5] bg-white px-3 py-1.5 text-xs font-semibold text-[#912018] transition-colors hover:bg-[#FEE4E2] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#B42318] cursor-pointer"
                    >
                      Retry
                    </button>
                  </div>
                </div>
              </div>
            )}

            {!isLoading && !errorMessage && result && (
              <div className="mt-4 flex-1 space-y-4">
                <div className="whitespace-pre-wrap text-base leading-relaxed text-[#1E1B18]">
                  {result.answer}
                </div>
                <div className="space-y-2.5">
                  <button
                    type="button"
                    onClick={() => {
                      const targetLang: VoiceLanguageCode =
                        result.language === "Telugu" ? "te-IN" : "en-IN";
                      setVoiceLang(targetLang);
                      const chosenSpeaker =
                        targetLang === voiceLang
                          ? speakerId
                          : getSpeakersForLanguage(targetLang)[0]?.id ??
                            speakerId;
                      setSpeakerId(chosenSpeaker);
                      void startNarration({
                        text: result.answer,
                        label: "AI Explanation",
                        languageCode: targetLang,
                        speaker: chosenSpeaker,
                        pace,
                      });
                    }}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-[#D8D0C1] bg-white px-3 py-1.5 text-xs font-semibold text-[#1E1B18] hover:bg-[#F3EFE6] cursor-pointer"
                  >
                    <Volume2 className="h-3.5 w-3.5 text-[#2B5B4E]" aria-hidden="true" />
                    <span>Listen to Answer</span>
                  </button>
                  {audioState.status !== "idle" && (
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
                      onReplay={replayAudio}
                    />
                  )}
                </div>
                <p className="border-t border-[#E6E0D4] pt-3 text-xs text-[#575049]">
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
                <p className="mt-3 text-sm font-medium text-[#1E1B18]">
                  Your explanation will appear here
                </p>
                <p className="mt-1 max-w-xs text-xs leading-relaxed text-[#575049]">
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
