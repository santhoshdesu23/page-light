export type VoiceLanguageCode = "en-IN" | "te-IN";
export type SaarasLanguageOption = "auto" | VoiceLanguageCode;
export type SaarasMode = "transcribe" | "codemix";

export interface VoiceOption {
  id: string;
  label: string;
  languageCode: VoiceLanguageCode;
}

export interface TranscribeResult {
  transcript: string;
  languageCode: string | null;
  languageProbability?: number | null;
  requestId: string;
}

export interface SpeakRequest {
  text: string;
  languageCode: VoiceLanguageCode;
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

  constructor(
    code: VoiceErrorCode,
    message: string,
    statusCode: number,
    sarvamStatus?: number
  ) {
    super(message);
    this.name = "VoiceError";
    this.code = code;
    this.statusCode = statusCode;
    this.sarvamStatus = sarvamStatus;
  }
}
