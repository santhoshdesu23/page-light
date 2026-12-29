"use client";

import { useEffect, useState } from "react";
import {
  Award,
  BookmarkCheck,
  BookmarkPlus,
  CheckCircle2,
  GraduationCap,
  Loader2,
  RotateCcw,
  Sparkles,
  Volume2,
  XCircle,
} from "lucide-react";
import { useI18n } from "@/components/i18n/I18nProvider";
import { isNarrationSupported } from "@/lib/i18n/language-capabilities";
import type { PageLightLanguageCode } from "@/lib/i18n/types";
import { evaluateCoachSession, isCoachAnswerCorrect } from "@/lib/reading-coach/schema";
import {
  listCoachSessions,
  listSavedVocabulary,
  saveCoachSession,
  saveVocabularyWord,
} from "@/lib/reading-coach/storage";
import type {
  CoachQuestion,
  CoachVocabularyItem,
  ReadingCoachSession,
  SavedVocabulary,
} from "@/lib/reading-coach/types";
import type { VoiceLanguageCode } from "@/lib/voice/types";

interface ReadingCoachPanelProps {
  bookId: string;
  bookTitle: string;
  sectionId: string;
  sectionTitle: string;
  sectionText: string;
  fallbackPage: number;
  languageCode: PageLightLanguageCode;
  onJumpToPage?: (page: number) => void;
  onNarrate?: (
    text: string,
    label: string,
    languageCode?: VoiceLanguageCode
  ) => void;
}

export function ReadingCoachPanel({
  bookId,
  bookTitle,
  sectionId,
  sectionTitle,
  sectionText,
  fallbackPage,
  languageCode,
  onJumpToPage,
  onNarrate,
}: ReadingCoachPanelProps) {
  const { dict } = useI18n();
  const [questions, setQuestions] = useState<CoachQuestion[]>([]);
  const [vocabulary, setVocabulary] = useState<CoachVocabularyItem[]>([]);
  const [recommendedNextAction, setRecommendedNextAction] = useState("");
  const [userAnswers, setUserAnswers] = useState<Record<string, string>>({});
  const [checkedIds, setCheckedIds] = useState<Record<string, boolean>>({});
  const [completedSession, setCompletedSession] =
    useState<ReadingCoachSession | null>(null);
  const [pastSessions, setPastSessions] = useState<ReadingCoachSession[]>([]);
  const [savedVocabIds, setSavedVocabIds] = useState<Set<string>>(new Set());
  const [isLoading, setIsLoading] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    async function hydrate() {
      try {
        const [sessions, vocab] = await Promise.all([
          listCoachSessions(bookId),
          listSavedVocabulary(bookId),
        ]);
        if (!cancelled) {
          setPastSessions(sessions);
          setSavedVocabIds(new Set(vocab.map((v) => v.id)));
        }
      } catch {
        // Ignore IndexedDB unavailability in SSR/tests
      }
    }
    void hydrate();
    return () => {
      cancelled = true;
    };
  }, [bookId]);

  async function handleStartCoach() {
    if (isLoading) return;
    setErrorMessage(null);
    setCompletedSession(null);
    setCheckedIds({});
    setUserAnswers({});
    setIsLoading(true);

    try {
      const response = await fetch("/api/reading-coach", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          bookTitle,
          sectionTitle,
          passage: sectionText.slice(0, 7500),
          fallbackPage,
          language: languageCode,
        }),
      });

      const data = (await response.json()) as {
        questions?: CoachQuestion[];
        vocabulary?: CoachVocabularyItem[];
        recommendedNextAction?: string;
        error?: string;
      };

      if (!response.ok || !data.questions) {
        throw new Error(data.error || "Could not start Reading Coach.");
      }

      setQuestions(data.questions);
      setVocabulary(data.vocabulary ?? []);
      setRecommendedNextAction(
        data.recommendedNextAction ??
          "Keep reading at your own pace or revisit any highlighted lines."
      );
    } catch (err) {
      setErrorMessage(
        err instanceof Error ? err.message : "Failed to load Reading Coach."
      );
    } finally {
      setIsLoading(false);
    }
  }

  function handleCheckAnswer(qId: string) {
    setCheckedIds((prev) => ({ ...prev, [qId]: true }));
  }

  async function handleFinishSession() {
    const evalResult = evaluateCoachSession(questions, userAnswers);
    const session: ReadingCoachSession = {
      id:
        typeof crypto !== "undefined" && typeof crypto.randomUUID === "function"
          ? crypto.randomUUID()
          : `coach-${Date.now()}`,
      bookId,
      sectionId,
      sectionTitle,
      languageCode,
      questions,
      userAnswers,
      score: evalResult.score,
      totalQuestions: evalResult.totalQuestions,
      topicsUnderstood: evalResult.topicsUnderstood,
      topicsToRevisit: evalResult.topicsToRevisit,
      encouragingFeedback: evalResult.encouragingFeedback,
      recommendedNextAction,
      createdAt: new Date().toISOString(),
    };

    setCompletedSession(session);
    setPastSessions((prev) => [session, ...prev]);
    try {
      await saveCoachSession(session);
    } catch {
      // Ignore storage write error
    }
  }

  async function handleSaveVocab(item: CoachVocabularyItem) {
    const entry: SavedVocabulary = {
      ...item,
      bookId,
      bookTitle,
      languageCode,
      savedAt: new Date().toISOString(),
    };
    setSavedVocabIds((prev) => new Set(prev).add(item.id));
    try {
      await saveVocabularyWord(entry);
    } catch {
      // Ignore storage error
    }
  }

  const allAnswered =
    questions.length > 0 &&
    questions.every((q) => (userAnswers[q.id] ?? "").trim().length > 0);

  return (
    <div className="space-y-4">
      <div className="rounded-xl border border-[var(--pl-border)] bg-[var(--pl-surface)] p-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <GraduationCap
              className="h-4 w-4 text-[var(--pl-accent)]"
              aria-hidden="true"
            />
            <div>
              <h4 className="text-sm font-semibold text-[var(--pl-fg)]">
                Ready to test what you learned?
              </h4>
              <p className="text-[11px] text-[var(--pl-muted)]">
                {sectionTitle} · Grounded comprehension quiz & vocabulary
              </p>
            </div>
          </div>

          <button
            type="button"
            disabled={isLoading || sectionText.trim().length < 20}
            onClick={() => void handleStartCoach()}
            className="inline-flex items-center gap-1.5 rounded-lg bg-[var(--pl-accent)] px-3.5 py-2 text-xs font-semibold text-[var(--pl-accent-fg)] hover:bg-[var(--pl-accent-hover)] disabled:opacity-60 cursor-pointer"
          >
            {isLoading ? (
              <>
                <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
                <span>Preparing Coach...</span>
              </>
            ) : (
              <>
                <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
                <span>
                  {questions.length > 0 ? "New Coach Session" : "Start Reading Coach"}
                </span>
              </>
            )}
          </button>
        </div>

        {errorMessage && (
          <p
            role="alert"
            className="mt-3 rounded-lg border border-[var(--pl-danger-border)] bg-[var(--pl-danger-bg)] px-3 py-2 text-xs text-[var(--pl-danger-fg)]"
          >
            {errorMessage}
          </p>
        )}
      </div>

      {completedSession && (
        <div className="rounded-xl border border-[var(--pl-accent)] bg-[var(--pl-accent-soft)] p-4 space-y-2.5">
          <div className="flex items-center justify-between gap-2">
            <span className="inline-flex items-center gap-1.5 text-sm font-bold text-[var(--pl-fg)]">
              <Award className="h-4 w-4 text-[var(--pl-accent)]" aria-hidden="true" />
              Score: {completedSession.score} / {completedSession.totalQuestions}
            </span>
            <button
              type="button"
              onClick={() => void handleStartCoach()}
              className="inline-flex items-center gap-1 text-xs font-semibold text-[var(--pl-accent)] hover:underline cursor-pointer"
            >
              <RotateCcw className="h-3 w-3" aria-hidden="true" />
              <span>Practice again</span>
            </button>
          </div>
          <p className="text-xs text-[var(--pl-fg)]">
            {completedSession.encouragingFeedback}
          </p>
          {completedSession.topicsUnderstood.length > 0 && (
            <p className="text-[11px] text-[var(--pl-fg)]">
              <strong>Understood:</strong>{" "}
              {completedSession.topicsUnderstood.join(", ")}
            </p>
          )}
          {completedSession.topicsToRevisit.length > 0 && (
            <p className="text-[11px] text-[var(--pl-muted)]">
              <strong>Topics to revisit:</strong>{" "}
              {completedSession.topicsToRevisit.join(", ")}
            </p>
          )}
          <p className="text-[11px] text-[var(--pl-muted)]">
            <strong>Next step:</strong> {completedSession.recommendedNextAction}
          </p>
        </div>
      )}

      {questions.length > 0 && (
        <div className="space-y-3">
          {questions.map((q, idx) => {
            const answer = userAnswers[q.id] ?? "";
            const isChecked = Boolean(checkedIds[q.id] || completedSession);
            const isCorrect = isChecked ? isCoachAnswerCorrect(q, answer) : false;

            return (
              <div
                key={q.id}
                className="rounded-xl border border-[var(--pl-border)] bg-[var(--pl-surface)] p-3.5 space-y-2.5"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="rounded-full bg-[var(--pl-surface-muted)] px-2 py-0.5 text-[10px] font-semibold uppercase text-[var(--pl-muted)]">
                    Q{idx + 1} · {q.type.replace("_", " ")} · {q.topic}
                  </span>
                  {onJumpToPage && (
                    <button
                      type="button"
                      onClick={() => onJumpToPage(q.sourcePage)}
                      className="text-[11px] font-medium text-[var(--pl-accent)] hover:underline cursor-pointer"
                    >
                      Source: Page {q.sourcePage}
                    </button>
                  )}
                </div>

                <p className="text-xs font-semibold text-[var(--pl-fg)]">
                  {q.question}
                </p>

                {q.options && q.options.length > 0 ? (
                  <div className="grid gap-1.5 sm:grid-cols-2">
                    {q.options.map((option) => {
                      const selected = answer === option;
                      return (
                        <button
                          key={option}
                          type="button"
                          onClick={() =>
                            setUserAnswers((prev) => ({
                              ...prev,
                              [q.id]: option,
                            }))
                          }
                          className={`rounded-lg border px-3 py-2 text-left text-xs transition-colors cursor-pointer ${
                            selected
                              ? "border-[var(--pl-accent)] bg-[var(--pl-accent-soft)] font-semibold text-[var(--pl-fg)]"
                              : "border-[var(--pl-border)] bg-[var(--pl-bg)] text-[var(--pl-fg)] hover:bg-[var(--pl-surface-muted)]"
                          }`}
                        >
                          {option}
                        </button>
                      );
                    })}
                  </div>
                ) : (
                  <textarea
                    rows={2}
                    value={answer}
                    onChange={(e) =>
                      setUserAnswers((prev) => ({
                        ...prev,
                        [q.id]: e.target.value,
                      }))
                    }
                    placeholder="Type your answer in your own words..."
                    className="w-full rounded-lg border border-[var(--pl-border-strong)] bg-[var(--pl-bg)] px-3 py-2 text-xs text-[var(--pl-fg)] placeholder:text-[var(--pl-muted)]"
                  />
                )}

                {!isChecked && answer.trim().length > 0 && (
                  <button
                    type="button"
                    onClick={() => handleCheckAnswer(q.id)}
                    className="rounded-lg border border-[var(--pl-accent)] px-3 py-1 text-xs font-semibold text-[var(--pl-accent)] hover:bg-[var(--pl-accent-soft)] cursor-pointer"
                  >
                    Check Answer
                  </button>
                )}

                {isChecked && (
                  <div className="rounded-lg border border-[var(--pl-border)] bg-[var(--pl-bg)] p-2.5 space-y-1.5 text-xs">
                    <div className="flex items-center justify-between gap-2">
                      <span
                        className={`inline-flex items-center gap-1 font-semibold ${
                          isCorrect
                            ? "text-[var(--pl-accent)]"
                            : "text-[var(--pl-danger-fg)]"
                        }`}
                      >
                        {isCorrect ? (
                          <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
                        ) : (
                          <XCircle className="h-3.5 w-3.5" aria-hidden="true" />
                        )}
                        {isCorrect ? "Correct!" : `Suggested answer: ${q.correctAnswer}`}
                      </span>
                      {onNarrate && (
                        <button
                          type="button"
                          onClick={() =>
                            onNarrate(
                              q.explanation,
                              `Coach Q${idx + 1}`,
                              isNarrationSupported(languageCode)
                                ? (languageCode as VoiceLanguageCode)
                                : "en-IN"
                            )
                          }
                          className="inline-flex items-center gap-1 text-[11px] font-medium text-[var(--pl-accent)] hover:underline cursor-pointer"
                        >
                          <Volume2 className="h-3 w-3" aria-hidden="true" />
                          <span>{dict.voice.listenToAnswer}</span>
                        </button>
                      )}
                    </div>
                    <p className="text-[var(--pl-fg)]">{q.explanation}</p>
                    {q.relevantPassage && (
                      <blockquote className="border-l-2 border-[var(--pl-accent)] pl-2 text-[11px] italic text-[var(--pl-muted)]">
                        &ldquo;{q.relevantPassage}&rdquo;
                      </blockquote>
                    )}
                  </div>
                )}
              </div>
            );
          })}

          {!completedSession && (
            <button
              type="button"
              disabled={!allAnswered}
              onClick={() => void handleFinishSession()}
              className="w-full rounded-lg bg-[var(--pl-accent)] px-4 py-2.5 text-xs font-semibold text-[var(--pl-accent-fg)] hover:bg-[var(--pl-accent-hover)] disabled:opacity-50 cursor-pointer"
            >
              Complete Reading Coach Session
            </button>
          )}
        </div>
      )}

      {vocabulary.length > 0 && (
        <div className="rounded-xl border border-[var(--pl-border)] bg-[var(--pl-surface)] p-4 space-y-2.5">
          <h5 className="text-xs font-bold uppercase tracking-wide text-[var(--pl-muted)]">
            Vocabulary Builder
          </h5>
          <div className="space-y-2">
            {vocabulary.map((item) => {
              const isSaved = savedVocabIds.has(item.id);
              return (
                <div
                  key={item.id}
                  className="rounded-lg border border-[var(--pl-border)] bg-[var(--pl-bg)] p-3 text-xs space-y-1"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="font-bold text-[var(--pl-fg)]">
                      {item.word}
                    </span>
                    <div className="flex items-center gap-2">
                      {onNarrate && isNarrationSupported(languageCode) && (
                        <button
                          type="button"
                          onClick={() =>
                            onNarrate(
                              item.word,
                              item.word,
                              languageCode as VoiceLanguageCode
                            )
                          }
                          aria-label={`Pronounce ${item.word}`}
                          className="inline-flex items-center gap-1 text-[11px] text-[var(--pl-accent)] hover:underline cursor-pointer"
                        >
                          <Volume2 className="h-3 w-3" aria-hidden="true" />
                          <span>Pronounce</span>
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => void handleSaveVocab(item)}
                        disabled={isSaved}
                        className="inline-flex items-center gap-1 rounded-md border border-[var(--pl-border-strong)] px-2 py-0.5 text-[11px] font-medium text-[var(--pl-fg)] hover:bg-[var(--pl-surface-muted)] disabled:opacity-60 cursor-pointer"
                      >
                        {isSaved ? (
                          <BookmarkCheck className="h-3 w-3 text-[var(--pl-accent)]" />
                        ) : (
                          <BookmarkPlus className="h-3 w-3" />
                        )}
                        <span>{isSaved ? "Saved" : "Save Word"}</span>
                      </button>
                    </div>
                  </div>
                  <p className="text-[var(--pl-fg)]">{item.simpleMeaning}</p>
                  {item.translatedMeaning !== item.simpleMeaning && (
                    <p className="text-[var(--pl-accent)]">
                      {item.translatedMeaning}
                    </p>
                  )}
                  {item.exampleSentence && (
                    <p className="italic text-[var(--pl-muted)]">
                      &ldquo;{item.exampleSentence}&rdquo;
                    </p>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      )}

      {pastSessions.length > 0 && (
        <div className="rounded-xl border border-[var(--pl-border)] bg-[var(--pl-surface)] p-3.5 text-xs">
          <p className="font-semibold text-[var(--pl-fg)]">
            Past Coach Sessions ({pastSessions.length})
          </p>
          <ul className="mt-2 space-y-1 text-[11px] text-[var(--pl-muted)]">
            {pastSessions.slice(0, 3).map((s) => (
              <li key={s.id} className="flex items-center justify-between">
                <span className="truncate">{s.sectionTitle}</span>
                <span className="font-semibold text-[var(--pl-fg)]">
                  {s.score}/{s.totalQuestions}
                </span>
              </li>
            ))}
          </ul>
        </div>
      )}
    </div>
  );
}
