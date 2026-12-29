import { resolveLanguageCode } from "@/lib/i18n/languages";
import { isSpeechInputSupported } from "@/lib/i18n/language-capabilities";
import type { PageLightLanguageCode } from "@/lib/i18n/types";
import {
  VoiceError,
  type SaarasLanguageOption,
  type SaarasMode,
  type TranscribeResult,
} from "./types";
import {
  SAARAS_ENDPOINT,
  SAARAS_MODEL,
  getAudioFileExtension,
  normalizeAudioMimeType,
} from "./voice-config";

export const DEFAULT_SAARAS_TIMEOUT_MS = 30_000;

interface SarvamSttResponse {
  transcript?: string;
  language_code?: string | null;
  language_probability?: number | null;
  request_id?: string;
}

interface SarvamErrorEnvelope {
  error?: {
    code?: string;
    message?: string;
    request_id?: string;
  };
  message?: string;
  detail?: string;
}

export interface TranscribeOptions {
  language?: SaarasLanguageOption;
  mode?: SaarasMode;
  timeoutMs?: number;
  fetchImpl?: typeof fetch;
  requestId?: string;
}

export function mapSaarasLanguageCode(
  language?: SaarasLanguageOption | string | null
): "unknown" | PageLightLanguageCode {
  if (!language || language === "auto" || language === "unknown") {
    return "unknown";
  }
  const resolved = resolveLanguageCode(language);
  if (resolved && isSpeechInputSupported(resolved)) {
    return resolved;
  }
  return "unknown";
}

function classifySarvamSttError(
  status: number,
  rawBody: string
): VoiceError {
  let parsed: SarvamErrorEnvelope | null = null;
  if (rawBody) {
    try {
      parsed = JSON.parse(rawBody) as SarvamErrorEnvelope;
    } catch {
      parsed = null;
    }
  }

  const sarvamCode = parsed?.error?.code;
  const sarvamMessage =
    parsed?.error?.message || parsed?.message || parsed?.detail || "";
  const sarvamRequestId = parsed?.error?.request_id;
  const lowerMsg = sarvamMessage.toLowerCase();

  if (status === 401 || status === 403) {
    return new VoiceError(
      "AUTH_ERROR",
      "Sarvam authentication failed. Please check the server configuration.",
      502,
      status,
      { sarvamCode, sarvamRequestId }
    );
  }

  if (status === 429) {
    return new VoiceError(
      "RATE_LIMIT",
      "Voice transcription is temporarily rate limited. Please try again shortly.",
      429,
      status,
      { sarvamCode, sarvamRequestId }
    );
  }

  if (status === 400 || status === 415) {
    if (lowerMsg.includes("empty") || lowerMsg.includes("zero")) {
      return new VoiceError(
        "INVALID_AUDIO",
        "Recording is empty. Please try again.",
        400,
        status,
        { sarvamCode, sarvamRequestId }
      );
    }
    if (
      lowerMsg.includes("duration") ||
      lowerMsg.includes("30 second") ||
      lowerMsg.includes("too long")
    ) {
      return new VoiceError(
        "INVALID_AUDIO",
        "Your recording exceeds the 30-second transcription limit.",
        400,
        status,
        { sarvamCode, sarvamRequestId }
      );
    }
    if (lowerMsg.includes("language")) {
      return new VoiceError(
        "VALIDATION_ERROR",
        "Unsupported transcription language.",
        400,
        status,
        { sarvamCode, sarvamRequestId }
      );
    }
    if (
      status === 415 ||
      lowerMsg.includes("file type") ||
      lowerMsg.includes("format") ||
      lowerMsg.includes("codec")
    ) {
      return new VoiceError(
        "INVALID_AUDIO",
        "This audio format is not supported by Saaras.",
        400,
        status,
        { sarvamCode, sarvamRequestId }
      );
    }
    return new VoiceError(
      "INVALID_AUDIO",
      sarvamMessage || "Voice transcription request was rejected by Saaras.",
      400,
      status,
      { sarvamCode, sarvamRequestId }
    );
  }

  return new VoiceError(
    "UPSTREAM_ERROR",
    "Voice transcription failed. Please try again.",
    502,
    status,
    { sarvamCode, sarvamRequestId }
  );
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
      "Recording is empty. Please try again.",
      400
    );
  }

  // Strip codec parameters (e.g. "audio/webm;codecs=opus" -> "audio/webm")
  // because Sarvam /speech-to-text validates against base MIME types only.
  const normalizedMime = normalizeAudioMimeType(audioBlob.type);
  const ext = getAudioFileExtension(normalizedMime);
  const safeFileName = fileName.includes(".")
    ? fileName.replace(/\.[^.]+$/, `.${ext}`)
    : `question.${ext}`;

  const buffer = await audioBlob.arrayBuffer();
  if (buffer.byteLength <= 0) {
    throw new VoiceError(
      "INVALID_AUDIO",
      "Recording is empty. Please try again.",
      400
    );
  }

  const normalizedBlob = new Blob([buffer], { type: normalizedMime });
  const mappedLanguage = mapSaarasLanguageCode(options.language);

  const formData = new FormData();
  formData.append("file", normalizedBlob, safeFileName);
  formData.append("model", SAARAS_MODEL);
  formData.append("mode", options.mode ?? "transcribe");
  formData.append("language_code", mappedLanguage);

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
    const rawErrorBody = await response.text().catch(() => "");
    throw classifySarvamSttError(response.status, rawErrorBody);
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
