import type { PageLightLanguageCode } from "@/lib/i18n/types";

export type SupportedLanguage = "English" | "Telugu" | PageLightLanguageCode;

export type ReadingTaskType =
  | "explain"
  | "ask"
  | "summarize"
  | "recap"
  | "extract_notes";

export interface ReadingAssistantRequest {
  passage: string;
  question: string;
  language: SupportedLanguage;
  sourceLanguage?: PageLightLanguageCode;
  taskType?: ReadingTaskType;
  bookTitle?: string;
  summaryLength?: "quick" | "detailed";
}

export interface ReadingAssistantUsage {
  promptTokens?: number;
  completionTokens?: number;
  totalTokens?: number;
}

export interface ReadingAssistantResponse {
  answer: string;
  language: SupportedLanguage;
  languageCode?: PageLightLanguageCode;
  pipeline?: "direct" | "translated";
  fallbackToEnglish?: boolean;
  notice?: string;
  model: string;
  taskType?: ReadingTaskType;
  usage?: ReadingAssistantUsage;
}

export type ReadingAssistantErrorCode =
  | "VALIDATION_ERROR"
  | "MISSING_API_KEY"
  | "AUTH_ERROR"
  | "RATE_LIMIT"
  | "TIMEOUT"
  | "UPSTREAM_ERROR"
  | "INVALID_RESPONSE";

export interface ReadingAssistantErrorResponse {
  error: string;
  code: ReadingAssistantErrorCode;
  fieldErrors?: Record<string, string>;
}
