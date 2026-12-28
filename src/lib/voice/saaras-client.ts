import {
  VoiceError,
  type SaarasLanguageOption,
  type SaarasMode,
  type TranscribeResult,
} from "./types";
import { SAARAS_ENDPOINT, SAARAS_MODEL } from "./voice-config";

export const DEFAULT_SAARAS_TIMEOUT_MS = 30_000;

interface SarvamSttResponse {
  transcript?: string;
  language_code?: string | null;
  language_probability?: number | null;
  request_id?: string;
}

export interface TranscribeOptions {
  language?: SaarasLanguageOption;
  mode?: SaarasMode;
  timeoutMs?: number;
  fetchImpl?: typeof fetch;
  requestId?: string;
}

export async function transcribeAudioWithSaaras(
  audioBlob: Blob,
  fileName: string,
  options: TranscribeOptions = {}
): Promise<TranscribeResult> {
  const apiKey = process.env.SARVAM_API_KEY?.trim() ?? "";
  if (!apiKey) {
    throw new VoiceError(
      "MISSING_API_KEY",
      "Sarvam AI is not configured yet. Set SARVAM_API_KEY in your environment.",
      503
    );
  }

  if (!audioBlob || audioBlob.size <= 0) {
    throw new VoiceError(
      "INVALID_AUDIO",
      "Recorded audio is empty. Please try speaking again.",
      400
    );
  }

  const formData = new FormData();
  formData.append("file", audioBlob, fileName);
  formData.append("model", SAARAS_MODEL);
  formData.append("mode", options.mode ?? "transcribe");

  if (options.language && options.language !== "auto") {
    formData.append("language_code", options.language);
  }

  const fetchImpl = options.fetchImpl ?? fetch;
  const timeoutMs = options.timeoutMs ?? DEFAULT_SAARAS_TIMEOUT_MS;
  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), timeoutMs);

  let response: Response;
  try {
    response = await fetchImpl(SAARAS_ENDPOINT, {
      method: "POST",
      headers: {
        "api-subscription-key": apiKey,
      },
      body: formData,
      signal: controller.signal,
      cache: "no-store",
    });
  } catch (error) {
    if (error instanceof Error && error.name === "AbortError") {
      throw new VoiceError(
        "TIMEOUT",
        "Voice transcription timed out. Please try a shorter question.",
        504
      );
    }
    throw new VoiceError(
      "UPSTREAM_ERROR",
      "Unable to reach Sarvam Speech-to-Text right now. Please try again.",
      502
    );
  } finally {
    clearTimeout(timeoutId);
  }

  if (!response.ok) {
    if (response.status === 401 || response.status === 403) {
      throw new VoiceError(
        "AUTH_ERROR",
        "Sarvam AI authentication failed. Please verify SARVAM_API_KEY.",
        502,
        response.status
      );
    }
    if (response.status === 429) {
      throw new VoiceError(
        "RATE_LIMIT",
        "Sarvam voice rate limit reached. Please wait a moment and try again.",
        429,
        response.status
      );
    }
    if (response.status === 400 || response.status === 415) {
      throw new VoiceError(
        "INVALID_AUDIO",
        "Audio format or duration was rejected by Sarvam Saaras.",
        400,
        response.status
      );
    }
    throw new VoiceError(
      "UPSTREAM_ERROR",
      `Sarvam Speech-to-Text returned an error (HTTP ${response.status}).`,
      502,
      response.status
    );
  }

  let data: SarvamSttResponse;
  try {
    data = (await response.json()) as SarvamSttResponse;
  } catch {
    throw new VoiceError(
      "INVALID_RESPONSE",
      "Received an unreadable response from Sarvam Speech-to-Text.",
      502,
      response.status
    );
  }

  if (typeof data?.transcript !== "string") {
    throw new VoiceError(
      "INVALID_RESPONSE",
      "Sarvam Speech-to-Text returned an unexpected response format.",
      502,
      response.status
    );
  }

  const trimmedTranscript = data.transcript.trim();
  if (!trimmedTranscript) {
    throw new VoiceError(
      "INVALID_AUDIO",
      "No speech was detected in the recording. Please speak clearly and try again.",
      400,
      response.status
    );
  }

  return {
    transcript: trimmedTranscript,
    languageCode: data.language_code ?? null,
    languageProbability: data.language_probability ?? null,
    requestId: options.requestId ?? data.request_id ?? "",
  };
}
