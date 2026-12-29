export type SarvamMessageRole = "system" | "user" | "assistant";

export interface SarvamChatMessage {
  role: SarvamMessageRole;
  content: string;
}

export interface SarvamChatCompletionRequest {
  model: string;
  messages: SarvamChatMessage[];
  temperature?: number;
  max_tokens?: number;
  reasoning_effort?: "none" | "low" | "medium" | "high";
}

export interface SarvamChatChoice {
  index?: number;
  message?: {
    role?: string;
    content?: string | null;
  };
  finish_reason?: string;
}

export interface SarvamUsage {
  prompt_tokens?: number;
  completion_tokens?: number;
  total_tokens?: number;
}

export interface SarvamChatCompletionResponse {
  id?: string;
  model?: string;
  choices?: SarvamChatChoice[];
  usage?: SarvamUsage;
}

export interface SarvamClientConfig {
  apiKey: string;
  model: string;
  endpoint: string;
  timeoutMs: number;
}

export type SarvamErrorCode =
  | "MISSING_API_KEY"
  | "AUTH_ERROR"
  | "RATE_LIMIT"
  | "TIMEOUT"
  | "UPSTREAM_ERROR"
  | "INVALID_RESPONSE";

export class SarvamError extends Error {
  readonly code: SarvamErrorCode;
  readonly statusCode: number;
  readonly sarvamStatus?: number;
  readonly attempts?: number;

  constructor(
    code: SarvamErrorCode,
    message: string,
    statusCode: number,
    options?: { sarvamStatus?: number; attempts?: number }
  ) {
    super(message);
    this.name = "SarvamError";
    this.code = code;
    this.statusCode = statusCode;
    this.sarvamStatus = options?.sarvamStatus;
    this.attempts = options?.attempts;
  }
}
