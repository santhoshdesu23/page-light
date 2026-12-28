"use client";

import { useState, type FormEvent } from "react";
import {
  AlertCircle,
  BookOpenCheck,
  Brain,
  History,
  Layers,
  Loader2,
  RefreshCw,
  ShieldCheck,
  Sparkles,
  Trash2,
  Volume2,
} from "lucide-react";
import { VoiceQuestionRecorder } from "@/components/voice/VoiceQuestionRecorder";
import type { BookDocument } from "@/lib/books/types";
import type { VoiceLanguageCode } from "@/lib/voice/types";
import { getEligibleVisitedPages, hashContent } from "@/lib/memory/history";
import {
  deleteConceptNote,
  mergeConceptNotes,
  parseConceptNotesFromAiText,
} from "@/lib/memory/notes";
import { retrieveRelevantContext } from "@/lib/memory/retrieval";
import { detectBookSections, getSectionForPage } from "@/lib/memory/sections";
import type {
  BookConversation,
  BookMemory,
  CachedRecap,
  SectionSummary,
  SummaryLength,
} from "@/lib/memory/types";
import { ALLOWED_LANGUAGES } from "@/lib/validation/reading-assistant";
import type {
  ReadingAssistantErrorResponse,
  ReadingAssistantResponse,
  ReadingTaskType,
  SupportedLanguage,
} from "@/types/reading";

type CompanionTab = "ask" | "recap" | "summarize" | "knowledge";

interface BookCompanionPanelProps {
  book: BookDocument;
  memory: BookMemory;
  onUpdateMemory: (next: BookMemory) => void;
  onJumpToPage: (pageNumber: number) => void;
  onNarrate?: (
    text: string,
    label: string,
    languageCode?: VoiceLanguageCode
  ) => void;
}

const SUGGESTED_QUESTIONS = [
  "What are the main ideas I've read so far?",
  "What did the author explain earlier?",
  "What are the important points from the last few pages?",
];

async function callCompanionApi(payload: {
  passage: string;
  question: string;
  language: SupportedLanguage;
  taskType: ReadingTaskType;
  bookTitle: string;
  summaryLength?: SummaryLength;
}): Promise<ReadingAssistantResponse> {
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
    body: JSON.stringify(payload),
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
    const err = data as ReadingAssistantErrorResponse | null;
    throw new Error(
      err?.error || `Request failed (HTTP ${response.status}). Please try again.`
    );
  }

  if (!data || !("answer" in data)) {
    throw new Error("Received an unexpected response from the server.");
  }

  return data;
}

function makeId(prefix: string): string {
  return typeof crypto !== "undefined" && typeof crypto.randomUUID === "function"
    ? crypto.randomUUID()
    : `${prefix}-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
}

export function BookCompanionPanel({
  book,
  memory,
  onUpdateMemory,
  onJumpToPage,
  onNarrate,
}: BookCompanionPanelProps) {
  const [activeTab, setActiveTab] = useState<CompanionTab>("ask");
  const [language, setLanguage] = useState<SupportedLanguage>("English");
  const [summaryLength, setSummaryLength] = useState<SummaryLength>("quick");
  const [question, setQuestion] = useState("");
  const [isLoading, setIsLoading] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [noEvidenceMessage, setNoEvidenceMessage] = useState<string | null>(
    null
  );

  const currentPage = book.readingProgress.currentPage;
  const eligiblePages = getEligibleVisitedPages(memory, currentPage);
  const sections = detectBookSections(book);
  const currentSection = getSectionForPage(sections, currentPage);

  // Build spoiler-safe section pages (only visited pages within the section, or current page)
  const sectionEligiblePageNums = currentSection
    ? eligiblePages.filter(
        (p) => p >= currentSection.startPage && p <= currentSection.endPage
      )
    : [];
  const effectiveSectionPages =
    sectionEligiblePageNums.length > 0
      ? sectionEligiblePageNums
      : [currentPage];

  const sectionTextForHash = effectiveSectionPages
    .map((pNum) => {
      const p = book.pages.find((item) => item.pageNumber === pNum);
      return p ? `[Page ${p.pageNumber}]\n${p.content}` : "";
    })
    .filter(Boolean)
    .join("\n\n");

  const sectionHash = hashContent(sectionTextForHash);
  const cachedSummary: SectionSummary | undefined = currentSection
    ? memory.sectionSummaries.find(
        (s) =>
          s.sectionIdentifier === currentSection.id &&
          s.length === summaryLength &&
          s.language === language &&
          s.contentHash === sectionHash
      )
    : undefined;

  // Recent visited pages for "Where You Left Off" recap (last 5 eligible pages)
  const recapPages = eligiblePages.slice(-5);
  const recapContext = recapPages
    .map((pNum) => {
      const p = book.pages.find((item) => item.pageNumber === pNum);
      return p ? `[Page ${p.pageNumber}]\n${p.content}` : "";
    })
    .filter(Boolean)
    .join("\n\n")
    .slice(0, 7200);
  const recapHash = hashContent(recapContext);
  const cachedRecap: CachedRecap | undefined = memory.cachedRecaps.find(
    (r) =>
      r.upToPage === currentPage &&
      r.language === language &&
      r.contentHash === recapHash
  );

  const hasEnoughHistoryForRecap =
    eligiblePages.length >= 1 && recapContext.replace(/\s+/g, "").length >= 40;

  async function handleAskSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const trimmed = question.trim();
    if (!trimmed || isLoading) return;

    setErrorMessage(null);
    setNoEvidenceMessage(null);

    const retrieval = retrieveRelevantContext({
      book,
      memory,
      query: trimmed,
      currentPage,
      maxChars: 7200,
    });

    if (!retrieval.hasEvidence) {
      setNoEvidenceMessage(
        `No matching evidence was found in your previously visited pages up to ${book.format === "pdf" ? "Page" : "Section"} ${currentPage}. Try reading more pages or asking about topics covered so far.`
      );
      return;
    }

    setIsLoading(true);
    try {
      const res = await callCompanionApi({
        passage: retrieval.contextText,
        question: trimmed,
        language,
        taskType: "ask",
        bookTitle: book.title,
      });

      const now = new Date().toISOString();
      const conversation: BookConversation = {
        id: makeId("conv"),
        bookId: book.id,
        question: trimmed,
        answer: res.answer,
        sourcePages: retrieval.sourcePages,
        taskType: "ask",
        language,
        createdAt: now,
      };

      onUpdateMemory({
        ...memory,
        updatedAt: now,
        conversations: [conversation, ...memory.conversations],
      });
      setQuestion("");
    } catch (err) {
      setErrorMessage(
        err instanceof Error
          ? err.message
          : "Could not reach PageLight AI. Please try again."
      );
    } finally {
      setIsLoading(false);
    }
  }

  async function handleGenerateRecap(forceRefresh = false) {
    if (!hasEnoughHistoryForRecap || isLoading) return;
    if (!forceRefresh && cachedRecap) return;

    setErrorMessage(null);
    setIsLoading(true);

    try {
      const res = await callCompanionApi({
        passage: recapContext,
        question: `Provide a warm "Where You Left Off" recap up to ${book.format === "pdf" ? "Page" : "Section"} ${currentPage}.`,
        language,
        taskType: "recap",
        bookTitle: book.title,
      });

      const now = new Date().toISOString();
      const nextRecap: CachedRecap = {
        id: makeId("recap"),
        upToPage: currentPage,
        visitedPages: recapPages,
        recap: res.answer,
        sourcePages: recapPages,
        language,
        generatedAt: now,
        contentHash: recapHash,
      };

      const filtered = memory.cachedRecaps.filter(
        (r) => !(r.upToPage === currentPage && r.language === language)
      );

      onUpdateMemory({
        ...memory,
        updatedAt: now,
        cachedRecaps: [nextRecap, ...filtered],
      });
    } catch (err) {
      setErrorMessage(
        err instanceof Error ? err.message : "Failed to generate recap."
      );
    } finally {
      setIsLoading(false);
    }
  }

  async function handleGenerateSummary(forceRefresh = false) {
    if (!currentSection || isLoading) return;
    if (!forceRefresh && cachedSummary) return;
    if (!sectionTextForHash.trim()) {
      setErrorMessage("This section has no readable text to summarise.");
      return;
    }

    setErrorMessage(null);
    setIsLoading(true);

    try {
      // Chunk large sections (> 7,000 chars) safely without dropping content
      const CHUNK_SIZE = 7000;
      const chunks: string[] = [];
      for (let i = 0; i < sectionTextForHash.length; i += CHUNK_SIZE) {
        chunks.push(sectionTextForHash.slice(i, i + CHUNK_SIZE));
      }

      let finalSummaryText = "";
      if (chunks.length === 1) {
        const res = await callCompanionApi({
          passage: chunks[0],
          question: `Summarise "${currentSection.title}" (${summaryLength} summary).`,
          language,
          taskType: "summarize",
          bookTitle: book.title,
          summaryLength,
        });
        finalSummaryText = res.answer;
      } else {
        const partialSummaries: string[] = [];
        for (let idx = 0; idx < chunks.length; idx++) {
          const partRes = await callCompanionApi({
            passage: chunks[idx],
            question: `Summarise part ${idx + 1} of ${chunks.length} of "${currentSection.title}".`,
            language,
            taskType: "summarize",
            bookTitle: book.title,
            summaryLength: "quick",
          });
          partialSummaries.push(partRes.answer);
        }

        const combinedText = partialSummaries.join("\n\n").slice(0, 7500);
        const finalRes = await callCompanionApi({
          passage: combinedText,
          question: `Combine these section notes into a cohesive ${summaryLength} summary of "${currentSection.title}".`,
          language,
          taskType: "summarize",
          bookTitle: book.title,
          summaryLength,
        });
        finalSummaryText = finalRes.answer;
      }

      const now = new Date().toISOString();
      const newSummary: SectionSummary = {
        id: makeId("sum"),
        sectionIdentifier: currentSection.id,
        startPage: currentSection.startPage,
        endPage: currentSection.endPage,
        summary: finalSummaryText,
        keyPoints: [],
        length: summaryLength,
        sourcePages: effectiveSectionPages,
        language,
        generatedAt: now,
        contentHash: sectionHash,
      };

      const filtered = memory.sectionSummaries.filter(
        (s) =>
          !(
            s.sectionIdentifier === currentSection.id &&
            s.length === summaryLength &&
            s.language === language
          )
      );

      onUpdateMemory({
        ...memory,
        updatedAt: now,
        sectionSummaries: [newSummary, ...filtered],
      });
    } catch (err) {
      setErrorMessage(
        err instanceof Error ? err.message : "Failed to summarise section."
      );
    } finally {
      setIsLoading(false);
    }
  }

  async function handleExtractNotes() {
    if (!hasEnoughHistoryForRecap || isLoading) return;
    setErrorMessage(null);
    setIsLoading(true);

    try {
      const res = await callCompanionApi({
        passage: recapContext,
        question:
          "Extract the key concepts and characters explicitly supported by these pages.",
        language,
        taskType: "extract_notes",
        bookTitle: book.title,
      });

      const incoming = parseConceptNotesFromAiText(res.answer);
      const now = new Date().toISOString();
      const merged = mergeConceptNotes(
        memory.conceptNotes,
        incoming,
        recapPages,
        now
      );

      onUpdateMemory({
        ...memory,
        updatedAt: now,
        conceptNotes: merged,
      });
    } catch (err) {
      setErrorMessage(
        err instanceof Error ? err.message : "Failed to extract book notes."
      );
    } finally {
      setIsLoading(false);
    }
  }

  const unitLabel = book.format === "pdf" ? "Page" : "Section";

  return (
    <aside
      aria-label="Your Book Companion"
      className="flex flex-col rounded-2xl border border-[#E6E0D4] bg-[#FAF8F4] p-4 shadow-xs sm:p-5"
    >
      <div className="border-b border-[#E6E0D4] pb-3">
        <div className="flex items-center justify-between gap-2">
          <h3 className="text-base font-bold text-[#1E1B18]">
            Your Book Companion
          </h3>
          <div className="inline-flex rounded-lg border border-[#D8D0C1] bg-white p-0.5">
            {ALLOWED_LANGUAGES.map((lang) => (
              <button
                key={lang}
                type="button"
                onClick={() => setLanguage(lang)}
                className={`rounded-md px-2.5 py-1 text-xs font-medium cursor-pointer ${
                  language === lang
                    ? "bg-[#2B5B4E] text-white"
                    : "text-[#575049] hover:text-[#1E1B18]"
                }`}
              >
                {lang}
              </button>
            ))}
          </div>
        </div>
        <p className="mt-1 text-xs text-[#575049]">
          Ask questions about what you&apos;ve read. PageLight remembers your
          reading context.
        </p>
        <p className="mt-2 inline-flex items-center gap-1.5 rounded-full bg-[#E8F2EE] px-2.5 py-0.5 text-[11px] font-medium text-[#2B5B4E]">
          <ShieldCheck className="h-3.5 w-3.5" aria-hidden="true" />
          <span>
            Spoiler-safe · Based on {eligiblePages.length} visited{" "}
            {eligiblePages.length === 1 ? unitLabel.toLowerCase() : `${unitLabel.toLowerCase()}s`}
          </span>
        </p>
      </div>

      <div
        role="tablist"
        aria-label="Book companion features"
        className="mt-3 grid grid-cols-2 gap-1.5 sm:grid-cols-4"
      >
        {(
          [
            { id: "ask", label: "Ask Book", icon: Sparkles },
            { id: "recap", label: "Recap", icon: History },
            { id: "summarize", label: "Summarise", icon: Layers },
            { id: "knowledge", label: "Notes", icon: Brain },
          ] as const
        ).map((tab) => {
          const Icon = tab.icon;
          const active = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              role="tab"
              aria-selected={active}
              onClick={() => {
                setActiveTab(tab.id);
                setErrorMessage(null);
                setNoEvidenceMessage(null);
              }}
              className={`inline-flex items-center justify-center gap-1.5 rounded-lg px-2.5 py-2 text-xs font-semibold transition-colors cursor-pointer ${
                active
                  ? "bg-[#2B5B4E] text-white"
                  : "border border-[#D8D0C1] bg-white text-[#1E1B18] hover:bg-[#F3EFE6]"
              }`}
            >
              <Icon className="h-3.5 w-3.5" aria-hidden="true" />
              <span>{tab.label}</span>
            </button>
          );
        })}
      </div>

      {errorMessage && (
        <div
          role="alert"
          className="mt-3 flex items-start gap-2 rounded-xl border border-[#F2B8B5] bg-[#FEF3F2] p-3 text-xs text-[#7A271A]"
        >
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-[#B42318]" aria-hidden="true" />
          <span>{errorMessage}</span>
        </div>
      )}

      {activeTab === "ask" && (
        <div className="mt-4 space-y-4">
          <VoiceQuestionRecorder
            onUseTranscript={(text) => setQuestion(text)}
          />

          <form onSubmit={handleAskSubmit} className="space-y-3">
            <label
              htmlFor="book-qa-input"
              className="block text-xs font-semibold text-[#1E1B18]"
            >
              Ask about what you&apos;ve read so far
            </label>
            <textarea
              id="book-qa-input"
              rows={2}
              value={question}
              onChange={(e) => setQuestion(e.target.value)}
              placeholder="e.g., What are the main ideas I've read so far?"
              className="w-full rounded-xl border border-[#D8D0C1] bg-white px-3 py-2 text-sm text-[#1E1B18] placeholder:text-[#7A7167] focus:border-[#2B5B4E] focus:outline-none"
            />
            <div className="flex flex-wrap gap-1.5">
              {SUGGESTED_QUESTIONS.map((q) => (
                <button
                  key={q}
                  type="button"
                  onClick={() => setQuestion(q)}
                  className="rounded-full border border-[#E6E0D4] bg-white px-2.5 py-1 text-[11px] text-[#575049] hover:border-[#2B5B4E] hover:text-[#1E1B18] cursor-pointer"
                >
                  {q}
                </button>
              ))}
            </div>
            <button
              type="submit"
              disabled={isLoading || !question.trim()}
              className="inline-flex w-full items-center justify-center gap-2 rounded-lg bg-[#2B5B4E] px-4 py-2 text-xs font-semibold text-white hover:bg-[#21473D] disabled:opacity-55 cursor-pointer"
            >
              {isLoading ? (
                <>
                  <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
                  <span>Searching visited pages...</span>
                </>
              ) : (
                <>
                  <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Ask Your Book</span>
                </>
              )}
            </button>
          </form>

          {noEvidenceMessage && (
            <div
              role="status"
              className="rounded-xl border border-[#E6E0D4] bg-white p-3 text-xs text-[#575049]"
            >
              {noEvidenceMessage}
            </div>
          )}

          {memory.conversations.length > 0 && (
            <div className="space-y-3 border-t border-[#E6E0D4] pt-3">
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold text-[#1E1B18]">
                  Book Q&amp;A History ({memory.conversations.length})
                </span>
                <button
                  type="button"
                  onClick={() =>
                    onUpdateMemory({
                      ...memory,
                      updatedAt: new Date().toISOString(),
                      conversations: [],
                    })
                  }
                  className="text-xs font-medium text-[#575049] hover:text-[#B42318] cursor-pointer"
                >
                  Clear history
                </button>
              </div>
              <div className="max-h-80 space-y-2.5 overflow-y-auto pr-1">
                {memory.conversations.map((conv) => (
                  <div
                    key={conv.id}
                    className="rounded-xl border border-[#E6E0D4] bg-white p-3 text-xs"
                  >
                    <p className="font-semibold text-[#1E1B18]">{conv.question}</p>
                    <p className="mt-1.5 whitespace-pre-wrap leading-relaxed text-[#3B352F]">
                      {conv.answer}
                    </p>
                    {onNarrate && (
                      <div className="mt-2">
                        <button
                          type="button"
                          onClick={() =>
                            onNarrate(
                              conv.answer,
                              "AI Answer",
                              conv.language === "Telugu" ? "te-IN" : "en-IN"
                            )
                          }
                          className="inline-flex items-center gap-1 rounded-md border border-[#D8D0C1] bg-[#FAF8F4] px-2 py-1 text-[11px] font-medium text-[#1E1B18] hover:bg-[#EFEAE0] cursor-pointer"
                        >
                          <Volume2 className="h-3 w-3 text-[#2B5B4E]" aria-hidden="true" />
                          <span>Listen to Answer</span>
                        </button>
                      </div>
                    )}
                    {conv.sourcePages.length > 0 && (
                      <div className="mt-2 flex flex-wrap items-center gap-1">
                        <span className="text-[11px] text-[#575049]">Sources:</span>
                        {conv.sourcePages.map((pNum) => (
                          <button
                            key={pNum}
                            type="button"
                            onClick={() => onJumpToPage(pNum)}
                            className="rounded bg-[#E8F2EE] px-1.5 py-0.5 text-[11px] font-medium text-[#2B5B4E] hover:underline cursor-pointer"
                          >
                            {unitLabel} {pNum}
                          </button>
                        ))}
                      </div>
                    )}
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      )}

      {activeTab === "recap" && (
        <div className="mt-4 space-y-3">
          {!hasEnoughHistoryForRecap ? (
            <div className="rounded-xl border border-[#E6E0D4] bg-white p-4 text-xs leading-relaxed text-[#575049]">
              You haven&apos;t read enough of this book to generate a recap yet.
              Start reading and PageLight will build your reading memory.
            </div>
          ) : (
            <>
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="text-xs font-semibold text-[#1E1B18]">
                  Where did I leave off? ({unitLabel} {currentPage})
                </span>
                <button
                  type="button"
                  disabled={isLoading}
                  onClick={() => void handleGenerateRecap(Boolean(cachedRecap))}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-[#2B5B4E] px-3 py-1.5 text-xs font-semibold text-white hover:bg-[#21473D] disabled:opacity-60 cursor-pointer"
                >
                  {isLoading ? (
                    <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
                  ) : (
                    <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
                  )}
                  <span>{cachedRecap ? "Refresh recap" : "Generate Recap"}</span>
                </button>
              </div>

              {cachedRecap ? (
                <div className="rounded-xl border border-[#E6E0D4] bg-white p-3.5 text-xs">
                  <div className="flex items-center justify-between text-[11px] text-[#575049]">
                    <span>AI-generated recap · {cachedRecap.language}</span>
                    <span>
                      {new Date(cachedRecap.generatedAt).toLocaleTimeString([], {
                        hour: "2-digit",
                        minute: "2-digit",
                      })}
                    </span>
                  </div>
                  <p className="mt-2 whitespace-pre-wrap leading-relaxed text-[#1E1B18]">
                    {cachedRecap.recap}
                  </p>
                  {onNarrate && (
                    <div className="mt-2.5">
                      <button
                        type="button"
                        onClick={() =>
                          onNarrate(
                            cachedRecap.recap,
                            "Where You Left Off Recap",
                            cachedRecap.language === "Telugu" ? "te-IN" : "en-IN"
                          )
                        }
                        className="inline-flex items-center gap-1 rounded-md border border-[#D8D0C1] bg-[#FAF8F4] px-2.5 py-1 text-[11px] font-medium text-[#1E1B18] hover:bg-[#EFEAE0] cursor-pointer"
                      >
                        <Volume2 className="h-3 w-3 text-[#2B5B4E]" aria-hidden="true" />
                        <span>Listen to Recap</span>
                      </button>
                    </div>
                  )}
                  <div className="mt-3 flex flex-wrap items-center gap-1.5">
                    {cachedRecap.sourcePages.map((pNum) => (
                      <button
                        key={pNum}
                        type="button"
                        onClick={() => onJumpToPage(pNum)}
                        className="rounded bg-[#E8F2EE] px-1.5 py-0.5 text-[11px] font-medium text-[#2B5B4E] cursor-pointer"
                      >
                        {unitLabel} {pNum}
                      </button>
                    ))}
                  </div>
                </div>
              ) : (
                <p className="rounded-xl border border-[#E6E0D4] bg-white p-3.5 text-xs text-[#575049]">
                  Click &ldquo;Generate Recap&rdquo; for a concise summary of
                  your recently visited pages before continuing.
                </p>
              )}
            </>
          )}
        </div>
      )}

      {activeTab === "summarize" && (
        <div className="mt-4 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <p className="text-xs font-semibold text-[#1E1B18]">
                {currentSection?.title ?? `${unitLabel} ${currentPage}`}
              </p>
              <p className="text-[11px] text-[#575049]">
                Summarises visited content in this section only
              </p>
            </div>
            <div className="inline-flex rounded-lg border border-[#D8D0C1] bg-white p-0.5">
              {(["quick", "detailed"] as const).map((len) => (
                <button
                  key={len}
                  type="button"
                  onClick={() => setSummaryLength(len)}
                  className={`rounded-md px-2.5 py-1 text-[11px] font-medium capitalize cursor-pointer ${
                    summaryLength === len
                      ? "bg-[#2B5B4E] text-white"
                      : "text-[#575049]"
                  }`}
                >
                  {len}
                </button>
              ))}
            </div>
          </div>

          <button
            type="button"
            disabled={isLoading}
            onClick={() => void handleGenerateSummary(Boolean(cachedSummary))}
            className="inline-flex w-full items-center justify-center gap-1.5 rounded-lg bg-[#2B5B4E] px-3.5 py-2 text-xs font-semibold text-white hover:bg-[#21473D] disabled:opacity-60 cursor-pointer"
          >
            {isLoading ? (
              <>
                <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
                <span>Summarising section...</span>
              </>
            ) : (
              <>
                <BookOpenCheck className="h-3.5 w-3.5" aria-hidden="true" />
                <span>
                  {cachedSummary ? "Regenerate Summary" : "Summarise This Section"}
                </span>
              </>
            )}
          </button>

          {cachedSummary && (
            <div className="rounded-xl border border-[#E6E0D4] bg-white p-3.5 text-xs">
              <div className="flex items-center justify-between text-[11px] text-[#575049]">
                <span>
                  AI-generated {cachedSummary.length} summary ·{" "}
                  {cachedSummary.language}
                </span>
                <span>
                  {new Date(cachedSummary.generatedAt).toLocaleTimeString([], {
                    hour: "2-digit",
                    minute: "2-digit",
                  })}
                </span>
              </div>
              <p className="mt-2 whitespace-pre-wrap leading-relaxed text-[#1E1B18]">
                {cachedSummary.summary}
              </p>
              {onNarrate && (
                <div className="mt-2.5">
                  <button
                    type="button"
                    onClick={() =>
                      onNarrate(
                        cachedSummary.summary,
                        "Section Summary",
                        cachedSummary.language === "Telugu" ? "te-IN" : "en-IN"
                      )
                    }
                    className="inline-flex items-center gap-1 rounded-md border border-[#D8D0C1] bg-[#FAF8F4] px-2.5 py-1 text-[11px] font-medium text-[#1E1B18] hover:bg-[#EFEAE0] cursor-pointer"
                  >
                    <Volume2 className="h-3 w-3 text-[#2B5B4E]" aria-hidden="true" />
                    <span>Listen to Summary</span>
                  </button>
                </div>
              )}
            </div>
          )}
        </div>
      )}

      {activeTab === "knowledge" && (
        <div className="mt-4 space-y-3">
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-semibold text-[#1E1B18]">
              Concepts &amp; Characters ({memory.conceptNotes.length})
            </span>
            <button
              type="button"
              disabled={isLoading || !hasEnoughHistoryForRecap}
              onClick={() => void handleExtractNotes()}
              className="inline-flex items-center gap-1.5 rounded-lg bg-[#2B5B4E] px-3 py-1.5 text-xs font-semibold text-white hover:bg-[#21473D] disabled:opacity-55 cursor-pointer"
            >
              {isLoading ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
              ) : (
                <Brain className="h-3.5 w-3.5" aria-hidden="true" />
              )}
              <span>Extract from visited pages</span>
            </button>
          </div>

          {memory.conceptNotes.length === 0 ? (
            <p className="rounded-xl border border-[#E6E0D4] bg-white p-3.5 text-xs text-[#575049]">
              No concepts or characters saved yet. Click &ldquo;Extract from
              visited pages&rdquo; to build your book knowledge notes.
            </p>
          ) : (
            <ul className="max-h-80 space-y-2 overflow-y-auto pr-1">
              {memory.conceptNotes.map((note) => (
                <li
                  key={note.id}
                  className="rounded-xl border border-[#E6E0D4] bg-white p-3 text-xs"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <span className="inline-block rounded bg-[#F3EFE6] px-1.5 py-0.5 text-[10px] font-semibold uppercase text-[#2B5B4E]">
                        {note.kind}
                      </span>
                      <p className="mt-1 font-semibold text-[#1E1B18]">
                        {note.name}
                      </p>
                    </div>
                    <button
                      type="button"
                      aria-label={`Delete note ${note.name}`}
                      onClick={() =>
                        onUpdateMemory({
                          ...memory,
                          updatedAt: new Date().toISOString(),
                          conceptNotes: deleteConceptNote(
                            memory.conceptNotes,
                            note.id
                          ),
                        })
                      }
                      className="rounded p-1 text-[#575049] hover:bg-[#FEE4E2] hover:text-[#B42318] cursor-pointer"
                    >
                      <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                    </button>
                  </div>
                  <p className="mt-1 leading-relaxed text-[#3B352F]">
                    {note.description}
                  </p>
                </li>
              ))}
            </ul>
          )}
        </div>
      )}
    </aside>
  );
}
