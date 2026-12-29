import type { PageLightLanguageCode } from "@/lib/i18n/types";

export type VoiceLanguageCode = PageLightLanguageCode;
export type BulbulLanguageCode =
  | "en-IN"
  | "hi-IN"
  | "bn-IN"
  | "gu-IN"
  | "kn-IN"
  | "ml-IN"
  | "mr-IN"
  | "od-IN"
  | "pa-IN"
  | "ta-IN"
  | "te-IN";
export type SaarasLanguageOption = "auto" | PageLightLanguageCode;
export type SaarasMode = "transcribe" | "codemix";

export interface VoiceOption {
  id: string;
  label: string;
  languageCode: BulbulLanguageCode | "multi";
}

export interface TranscribeResult {
  transcript: string;
  languageCode: string | null;
  languageProbability?: number | null;
  requestId: string;
}

export interface SpeakRequest {
  text: string;
  languageCode: BulbulLanguageCode;
  speaker?: string;
  pace?: number;
}

export type VoiceErrorCode =
  | "VALIDATION_ERROR"
  | "MISSING_API_KEY"
  | "AUTH_ERROR"
  | "RATE_LIMIT"
  | "TIMEOUT"
  | "INVALID_AUDIO"
  | "INVALID_SPEAKER"
  | "UPSTREAM_ERROR"
  | "INVALID_RESPONSE";

export class VoiceError extends Error {
  readonly code: VoiceErrorCode;
  readonly statusCode: number;
  readonly sarvamStatus?: number;
  readonly sarvamCode?: string;
  readonly sarvamRequestId?: string;

  constructor(
    code: VoiceErrorCode,
    message: string,
    statusCode: number,
    sarvamStatus?: number,
    details?: { sarvamCode?: string; sarvamRequestId?: string }
  ) {
    super(message);
    this.name = "VoiceError";
    this.code = code;
    this.statusCode = statusCode;
    this.sarvamStatus = sarvamStatus;
    this.sarvamCode = details?.sarvamCode;
    this.sarvamRequestId = details?.sarvamRequestId;
  }
}
