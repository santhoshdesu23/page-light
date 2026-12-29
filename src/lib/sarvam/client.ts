import type { ReadingAssistantUsage } from "@/types/reading";
import {
  SarvamError,
  type SarvamChatCompletionRequest,
  type SarvamChatCompletionResponse,
  type SarvamChatMessage,
  type SarvamClientConfig,
} from "./types";

export const DEFAULT_SARVAM_ENDPOINT = "https://api.sarvam.ai/v2/chat/completions";
export const DEFAULT_SARVAM_MODEL = "sarvam-105b";
export const DEFAULT_TIMEOUT_MS = 30_000;
export const MAX_TRANSIENT_RETRIES = 1;
export const TRANSIENT_RETRY_DELAY_MS = 300;

const TRANSIENT_HTTP_STATUSES = new Set([502, 503, 504]);

export function getSarvamConfig(): SarvamClientConfig {
  const apiKey = process.env.SARVAM_API_KEY?.trim() ?? "";
  if (!apiKey) {
    throw new SarvamError(
      "MISSING_API_KEY",
      "Sarvam AI is not configured yet. Set SARVAM_API_KEY in your local .env.local file and restart the server.",
      503
    );
  }

  const model = process.env.SARVAM_MODEL?.trim() || DEFAULT_SARVAM_MODEL;

  return {
    apiKey,
    model,
    endpoint: DEFAULT_SARVAM_ENDPOINT,
    timeoutMs: DEFAULT_TIMEOUT_MS,
  };
}

export interface SarvamCompletionResult {
  answer: string;
  model: string;
  usage?: ReadingAssistantUsage;
  sarvamStatus: number;
  attempts: number;
}

export interface SarvamCallOptions {
  timeoutMs?: number;
  temperature?: number;
  maxTokens?: number;
  reasoningEffort?: "none" | "low" | "medium" | "high";
  fetchImpl?: typeof fetch;
  requestId?: string;
  retryDelayMs?: number;
}

function sleep(ms: number): Promise<void> {
  if (ms <= 0) return Promise.resolve();
  return new Promise((resolve) => setTimeout(resolve, ms));
}

export async function createSarvamChatCompletion(
  messages: SarvamChatMessage[],
  options: SarvamCallOptions = {}
): Promise<SarvamCompletionResult> {
  const config = getSarvamConfig();
  const timeoutMs = options.timeoutMs ?? config.timeoutMs;
  const fetchImpl = options.fetchImpl ?? fetch;
  const retryDelayMs = options.retryDelayMs ?? TRANSIENT_RETRY_DELAY_MS;
  const maxAttempts = 1 + MAX_TRANSIENT_RETRIES;

  const payload: SarvamChatCompletionRequest = {
    model: config.model,
    messages,
    temperature: options.temperature ?? 0.3,
    max_tokens: options.maxTokens ?? 4096,
    ...(options.reasoningEffort
      ? { reasoning_effort: options.reasoningEffort }
      : {}),
  };

  let lastError: SarvamError | null = null;

  for (let attempt = 1; attempt <= maxAttempts; attempt++) {
    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), timeoutMs);

    let response: Response;
    try {
      response = await fetchImpl(config.endpoint, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "api-subscription-key": config.apiKey,
        },
        body: JSON.stringify(payload),
        signal: controller.signal,
        cache: "no-store",
      });
    } catch (error) {
      if (error instanceof Error && error.name === "AbortError") {
        throw new SarvamError(
          "TIMEOUT",
          "Sarvam AI took too long to respond. Please try again.",
          504,
          { attempts: attempt }
        );
      }

      lastError = new SarvamError(
        "UPSTREAM_ERROR",
        "Unable to reach Sarvam AI right now. Please check your connection and try again.",
        502,
        { attempts: attempt }
      );

      if (attempt < maxAttempts) {
        await sleep(retryDelayMs);
        continue;
      }
      throw lastError;
    } finally {
      clearTimeout(timeoutId);
    }

    if (!response.ok) {
      if (response.status === 401 || response.status === 403) {
        throw new SarvamError(
          "AUTH_ERROR",
          "Sarvam AI authentication failed. Please verify SARVAM_API_KEY in your environment.",
          502,
          { sarvamStatus: response.status, attempts: attempt }
        );
      }

      if (response.status === 429) {
        throw new SarvamError(
          "RATE_LIMIT",
          "Sarvam AI rate limit reached. Please wait a moment and try again.",
          429,
          { sarvamStatus: response.status, attempts: attempt }
        );
      }

      lastError = new SarvamError(
        "UPSTREAM_ERROR",
        `Sarvam AI returned an error (HTTP ${response.status}). Please try again.`,
        502,
        { sarvamStatus: response.status, attempts: attempt }
      );

      if (TRANSIENT_HTTP_STATUSES.has(response.status) && attempt < maxAttempts) {
        await sleep(retryDelayMs);
        continue;
      }

      throw lastError;
    }

    let data: SarvamChatCompletionResponse;
    try {
      data = (await response.json()) as SarvamChatCompletionResponse;
    } catch {
      throw new SarvamError(
        "INVALID_RESPONSE",
        "Received an unreadable response from Sarvam AI.",
        502,
        { sarvamStatus: response.status, attempts: attempt }
      );
    }

    const content = data?.choices?.[0]?.message?.content;
    if (typeof content !== "string" || !content.trim()) {
      lastError = new SarvamError(
        "INVALID_RESPONSE",
        "Sarvam AI returned an empty or unexpected response format.",
        502,
        { sarvamStatus: response.status, attempts: attempt }
      );
      if (attempt < maxAttempts) {
        await sleep(retryDelayMs);
        continue;
      }
      throw lastError;
    }

    const usage: ReadingAssistantUsage | undefined = data.usage
      ? {
          promptTokens: data.usage.prompt_tokens,
          completionTokens: data.usage.completion_tokens,
          totalTokens: data.usage.total_tokens,
        }
      : undefined;

    return {
      answer: content.trim(),
      model: data.model || config.model,
      usage,
      sarvamStatus: response.status,
      attempts: attempt,
    };
  }

  throw (
    lastError ??
    new SarvamError(
      "UPSTREAM_ERROR",
      "Unable to reach Sarvam AI right now. Please try again.",
      502
    )
  );
}
