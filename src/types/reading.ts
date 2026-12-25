export type SupportedLanguage = "English" | "Telugu";

export interface ReadingAssistantRequest {
  passage: string;
  question: string;
  language: SupportedLanguage;
}

export interface ReadingAssistantUsage {
  promptTokens?: number;
  completionTokens?: number;
  totalTokens?: number;
}

export interface ReadingAssistantResponse {
  answer: string;
  language: SupportedLanguage;
  model: string;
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
