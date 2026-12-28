import {
  VoiceError,
  type SaarasMode,
  type VoiceLanguageCode,
  type VoiceOption,
} from "./types";

export const SAARAS_ENDPOINT = "https://api.sarvam.ai/speech-to-text";
export const SAARAS_MODEL = "saaras:v4";
export const SAARAS_MAX_DURATION_SECONDS = 25;
export const SAARAS_MAX_AUDIO_BYTES = 10 * 1024 * 1024; // 10 MB

export function normalizeAudioMimeType(rawMime: string | undefined | null): string {
  const base = (rawMime ?? "")
    .split(";")[0]
    .trim()
    .toLowerCase();
  if (!base) return "audio/webm";
  if (base === "video/webm") return "audio/webm";
  if (base === "audio/x-m4a") return "audio/mp4";
  return base;
}

export function getAudioFileExtension(mimeType: string): string {
  const base = normalizeAudioMimeType(mimeType);
  if (base.includes("mp4") || base.includes("m4a")) return "m4a";
  if (base.includes("ogg") || base.includes("opus")) return "ogg";
  if (base.includes("wav")) return "wav";
  if (base.includes("mpeg") || base.includes("mp3")) return "mp3";
  if (base.includes("aac")) return "aac";
  if (base.includes("flac")) return "flac";
  return "webm";
}

export const BULBUL_ENDPOINT = "https://api.sarvam.ai/text-to-speech";
export const BULBUL_MODEL = "bulbul:v4-flash";
export const BULBUL_MAX_CHARS = 2500;
export const BULBUL_SAFE_CHUNK_CHARS = 2200;
export const BULBUL_MIN_PACE = 0.5;
export const BULBUL_MAX_PACE = 2.0;

export const ALLOWED_VOICE_LANGUAGES: readonly VoiceLanguageCode[] = [
  "en-IN",
  "te-IN",
];

export const ALLOWED_SAARAS_MODES: readonly SaarasMode[] = [
  "transcribe",
  "codemix",
];

export const ALLOWED_AUDIO_EXTENSIONS = new Set([
  "webm",
  "wav",
  "mp3",
  "m4a",
  "mp4",
  "ogg",
  "opus",
  "aac",
  "flac",
]);

export const VERIFIED_BULBUL_SPEAKERS: readonly VoiceOption[] = [
  {
    id: "aparna_en_companion",
    label: "Aparna (English · Companion)",
    languageCode: "en-IN",
  },
  {
    id: "chandrika_en_stories",
    label: "Chandrika (English · Stories)",
    languageCode: "en-IN",
  },
  {
    id: "aditi_en_stories",
    label: "Aditi (English · Narration)",
    languageCode: "en-IN",
  },
  {
    id: "simran_en_customer",
    label: "Simran (English · Clear)",
    languageCode: "en-IN",
  },
  {
    id: "kavitha_te_narration",
    label: "Kavitha (Telugu · Narration)",
    languageCode: "te-IN",
  },
  {
    id: "tarun_te_narration",
    label: "Tarun (Telugu · Narration)",
    languageCode: "te-IN",
  },
  {
    id: "sravani_te_companion",
    label: "Sravani (Telugu · Companion)",
    languageCode: "te-IN",
  },
  {
    id: "lavanya_te_narration",
    label: "Lavanya (Telugu · Stories)",
    languageCode: "te-IN",
  },
];

const SPEAKER_ID_SET = new Set(VERIFIED_BULBUL_SPEAKERS.map((s) => s.id));

export function getSpeakersForLanguage(
  languageCode: VoiceLanguageCode
): VoiceOption[] {
  return VERIFIED_BULBUL_SPEAKERS.filter(
    (speaker) => speaker.languageCode === languageCode
  );
}

export function resolveBulbulSpeaker(
  languageCode: VoiceLanguageCode,
  requestedSpeaker?: string
): string {
  if (requestedSpeaker !== undefined) {
    const trimmed = requestedSpeaker.trim();
    if (!trimmed || !SPEAKER_ID_SET.has(trimmed)) {
      throw new VoiceError(
        "INVALID_SPEAKER",
        "The selected voice speaker is not supported for Bulbul v4 Flash.",
        400
      );
    }
    return trimmed;
  }

  const envSpeaker =
    languageCode === "te-IN"
      ? process.env.SARVAM_BULBUL_TE_SPEAKER?.trim()
      : process.env.SARVAM_BULBUL_EN_SPEAKER?.trim();

  if (envSpeaker && SPEAKER_ID_SET.has(envSpeaker)) {
    return envSpeaker;
  }

  return languageCode === "te-IN"
    ? "kavitha_te_narration"
    : "aparna_en_companion";
}

export function validateVoicePace(pace: unknown): number {
  if (pace === undefined || pace === null) return 1.0;
  if (typeof pace !== "number" || !Number.isFinite(pace)) {
    throw new VoiceError(
      "VALIDATION_ERROR",
      "Playback pace must be a valid number.",
      400
    );
  }
  if (pace < BULBUL_MIN_PACE || pace > BULBUL_MAX_PACE) {
    throw new VoiceError(
      "VALIDATION_ERROR",
      `Playback pace must be between ${BULBUL_MIN_PACE} and ${BULBUL_MAX_PACE}.`,
      400
    );
  }
  return pace;
}
