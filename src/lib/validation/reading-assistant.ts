import { ALL_LANGUAGE_CODES, resolveLanguageCode } from "@/lib/i18n/languages";
import type {
  ReadingAssistantRequest,
  ReadingTaskType,
  SupportedLanguage,
} from "@/types/reading";

export const ALLOWED_LANGUAGES: readonly SupportedLanguage[] = [
  "English",
  "Telugu",
  ...ALL_LANGUAGE_CODES,
];

export const ALLOWED_TASK_TYPES: readonly ReadingTaskType[] = [
  "explain",
  "ask",
  "summarize",
  "recap",
  "extract_notes",
];
export const MAX_PASSAGE_LENGTH = 8000;
export const MAX_QUESTION_LENGTH = 1000;
export const MAX_BOOK_TITLE_LENGTH = 200;

export type ValidationResult =
  | { ok: true; data: ReadingAssistantRequest }
  | { ok: false; error: string; fieldErrors: Record<string, string> };

export function validateReadingAssistantInput(input: unknown): ValidationResult {
  if (!input || typeof input !== "object" || Array.isArray(input)) {
    return {
      ok: false,
      error: "Request body must be a JSON object.",
      fieldErrors: {},
    };
  }

  const record = input as Record<string, unknown>;
  const fieldErrors: Record<string, string> = {};

  const rawPassage = typeof record.passage === "string" ? record.passage.trim() : "";
  const rawQuestion = typeof record.question === "string" ? record.question.trim() : "";
  const rawLanguage = typeof record.language === "string" ? record.language.trim() : "";
  const resolvedLanguage = resolveLanguageCode(rawLanguage);
  const rawSourceLanguage =
    typeof record.sourceLanguage === "string"
      ? resolveLanguageCode(record.sourceLanguage) ?? undefined
      : undefined;
  const rawTaskType =
    record.taskType === undefined
      ? "explain"
      : typeof record.taskType === "string"
        ? record.taskType.trim()
        : "";
  const rawBookTitle =
    typeof record.bookTitle === "string"
      ? record.bookTitle.trim().slice(0, MAX_BOOK_TITLE_LENGTH)
      : undefined;
  const rawSummaryLength =
    record.summaryLength === "quick" || record.summaryLength === "detailed"
      ? record.summaryLength
      : undefined;

  if (!rawPassage) {
    fieldErrors.passage = "Please paste a passage from your book.";
  } else if (rawPassage.length > MAX_PASSAGE_LENGTH) {
    fieldErrors.passage = `Passage must be ${MAX_PASSAGE_LENGTH.toLocaleString()} characters or fewer.`;
  }

  if (!rawQuestion) {
    fieldErrors.question = "Please enter a question about the passage.";
  } else if (rawQuestion.length > MAX_QUESTION_LENGTH) {
    fieldErrors.question = `Question must be ${MAX_QUESTION_LENGTH.toLocaleString()} characters or fewer.`;
  }

  if (!resolvedLanguage) {
    fieldErrors.language =
      "Language must be English or one of the 22 supported Indian languages.";
  }

  if (!ALLOWED_TASK_TYPES.includes(rawTaskType as ReadingTaskType)) {
    fieldErrors.taskType = `Task type must be one of: ${ALLOWED_TASK_TYPES.join(", ")}.`;
  }

  if (Object.keys(fieldErrors).length > 0) {
    const firstError = Object.values(fieldErrors)[0];
    return {
      ok: false,
      error: firstError,
      fieldErrors,
    };
  }

  return {
    ok: true,
    data: {
      passage: rawPassage,
      question: rawQuestion,
      language: rawLanguage as SupportedLanguage,
      ...(rawSourceLanguage ? { sourceLanguage: rawSourceLanguage } : {}),
      taskType: rawTaskType as ReadingTaskType,
      ...(rawBookTitle ? { bookTitle: rawBookTitle } : {}),
      ...(rawSummaryLength ? { summaryLength: rawSummaryLength } : {}),
    },
  };
}
