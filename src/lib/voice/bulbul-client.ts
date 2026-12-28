import { VoiceError, type VoiceLanguageCode } from "./types";
import {
  BULBUL_ENDPOINT,
  BULBUL_MAX_CHARS,
  BULBUL_MODEL,
  resolveBulbulSpeaker,
  validateVoicePace,
} from "./voice-config";

export const DEFAULT_BULBUL_TIMEOUT_MS = 30_000;

interface SarvamTtsResponse {
  audios?: string[];
  request_id?: string;
}

export interface SynthesizeOptions {
  text: string;
  languageCode: VoiceLanguageCode;
  speaker?: string;
  pace?: number;
  timeoutMs?: number;
  fetchImpl?: typeof fetch;
}

export interface SynthesizeResult {
  audioBytes: Uint8Array;
  contentType: "audio/mpeg";
  speaker: string;
  requestId?: string;
}

export async function synthesizeSpeechWithBulbul(
  options: SynthesizeOptions
): Promise<SynthesizeResult> {
  const apiKey = process.env.SARVAM_API_KEY?.trim() ?? "";
  if (!apiKey) {
    throw new VoiceError(
      "MISSING_API_KEY",
      "Sarvam AI is not configured yet. Set SARVAM_API_KEY in your environment.",
      503
    );
  }

  const text = options.text.trim();
  if (!text) {
    throw new VoiceError(
      "VALIDATION_ERROR",
      "Text to narrate cannot be empty.",
      400
    );
  }
  if (text.length > BULBUL_MAX_CHARS) {
    throw new VoiceError(
      "VALIDATION_ERROR",
      `Narration text must be ${BULBUL_MAX_CHARS.toLocaleString()} characters or fewer per request.`,
      400
    );
  }

  const speaker = resolveBulbulSpeaker(options.languageCode, options.speaker);
  const pace = validateVoicePace(options.pace);

  const fetchImpl = options.fetchImpl ?? fetch;
  const timeoutMs = options.timeoutMs ?? DEFAULT_BULBUL_TIMEOUT_MS;
  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), timeoutMs);

  let response: Response;
  try {
    response = await fetchImpl(BULBUL_ENDPOINT, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "api-subscription-key": apiKey,
      },
      body: JSON.stringify({
        text,
        language_code: options.languageCode,
        model: BULBUL_MODEL,
        speaker,
        pace,
        output_audio_codec: "mp3",
        speech_sample_rate: 22050,
      }),
      signal: controller.signal,
      cache: "no-store",
    });
  } catch (error) {
    if (error instanceof Error && error.name === "AbortError") {
      throw new VoiceError(
        "TIMEOUT",
        "Audio generation timed out. Please try again.",
        504
      );
    }
    throw new VoiceError(
      "UPSTREAM_ERROR",
      "Unable to reach Sarvam Text-to-Speech right now. Please try again.",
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
    if (response.status === 400) {
      throw new VoiceError(
        "VALIDATION_ERROR",
        "Narration request was rejected by Sarvam Bulbul.",
        400,
        response.status
      );
    }
    throw new VoiceError(
      "UPSTREAM_ERROR",
      `Sarvam Text-to-Speech returned an error (HTTP ${response.status}).`,
      502,
      response.status
    );
  }

  let data: SarvamTtsResponse;
  try {
    data = (await response.json()) as SarvamTtsResponse;
  } catch {
    throw new VoiceError(
      "INVALID_RESPONSE",
      "Received an unreadable response from Sarvam Text-to-Speech.",
      502,
      response.status
    );
  }

  const base64Audio = data?.audios?.[0];
  if (typeof base64Audio !== "string" || !base64Audio.trim()) {
    throw new VoiceError(
      "INVALID_RESPONSE",
      "Sarvam Text-to-Speech returned no audio data.",
      502,
      response.status
    );
  }

  const decoded = Buffer.from(base64Audio, "base64");
  if (decoded.byteLength === 0) {
    throw new VoiceError(
      "INVALID_RESPONSE",
      "Sarvam Text-to-Speech returned empty audio.",
      502,
      response.status
    );
  }

  return {
    audioBytes: new Uint8Array(decoded),
    contentType: "audio/mpeg",
    speaker,
    requestId: data.request_id,
  };
}
