import { NextResponse } from "next/server";
import { isSpeechInputSupported } from "@/lib/i18n/language-capabilities";
import { transcribeAudioWithSaaras } from "@/lib/voice/saaras-client";
import {
  VoiceError,
  type SaarasLanguageOption,
  type SaarasMode,
} from "@/lib/voice/types";
import {
  ALLOWED_AUDIO_EXTENSIONS,
  ALLOWED_SAARAS_MODES,
  SAARAS_MAX_AUDIO_BYTES,
  SAARAS_MAX_DURATION_SECONDS,
  normalizeAudioMimeType,
} from "@/lib/voice/voice-config";

export const maxDuration = 60;

function isSupportedAudioFile(file: File): boolean {
  const mime = normalizeAudioMimeType(file.type);
  if (mime.startsWith("audio/") || mime === "video/webm") {
    return true;
  }
  const ext = file.name.split(".").pop()?.toLowerCase() ?? "";
  return ALLOWED_AUDIO_EXTENSIONS.has(ext);
}

export async function POST(request: Request) {
  const requestId =
    request.headers.get("x-request-id")?.trim() || crypto.randomUUID();
  const startMs = Date.now();

  let formData: FormData;
  try {
    formData = await request.formData();
  } catch {
    return NextResponse.json(
      {
        error: "Expected multipart/form-data audio upload.",
        code: "VALIDATION_ERROR",
      },
      { status: 400, headers: { "X-Request-Id": requestId } }
    );
  }

  const audioEntry = formData.get("file");
  if (!(audioEntry instanceof File)) {
    return NextResponse.json(
      { error: "Audio file is required.", code: "INVALID_AUDIO" },
      { status: 400, headers: { "X-Request-Id": requestId } }
    );
  }

  if (audioEntry.size <= 0) {
    return NextResponse.json(
      { error: "Recording is empty. Please try again.", code: "INVALID_AUDIO" },
      { status: 400, headers: { "X-Request-Id": requestId } }
    );
  }

  if (audioEntry.size > SAARAS_MAX_AUDIO_BYTES) {
    return NextResponse.json(
      {
        error: "Audio file exceeds the 10 MB upload limit.",
        code: "INVALID_AUDIO",
      },
      { status: 400, headers: { "X-Request-Id": requestId } }
    );
  }

  if (!isSupportedAudioFile(audioEntry)) {
    return NextResponse.json(
      {
        error: "This audio format is not supported by Saaras.",
        code: "INVALID_AUDIO",
      },
      { status: 400, headers: { "X-Request-Id": requestId } }
    );
  }

  const rawDuration = formData.get("durationSeconds");
  const parsedDuration =
    typeof rawDuration === "string" && rawDuration.trim()
      ? Number(rawDuration)
      : undefined;

  if (
    parsedDuration !== undefined &&
    Number.isFinite(parsedDuration) &&
    parsedDuration > SAARAS_MAX_DURATION_SECONDS
  ) {
    return NextResponse.json(
      {
        error: `Your voice recording is too long. Please record a question under ${SAARAS_MAX_DURATION_SECONDS} seconds.`,
        code: "INVALID_AUDIO",
      },
      { status: 400, headers: { "X-Request-Id": requestId } }
    );
  }

  const rawLang = (formData.get("language") as string | null)?.trim() || "auto";
  if (
    rawLang !== "auto" &&
    rawLang !== "unknown" &&
    !isSpeechInputSupported(rawLang)
  ) {
    return NextResponse.json(
      { error: "Unsupported transcription language.", code: "VALIDATION_ERROR" },
      { status: 400, headers: { "X-Request-Id": requestId } }
    );
  }

  const rawMode =
    (formData.get("mode") as string | null)?.trim() || "transcribe";
  if (!ALLOWED_SAARAS_MODES.includes(rawMode as SaarasMode)) {
    return NextResponse.json(
      { error: "Unsupported transcription mode.", code: "VALIDATION_ERROR" },
      { status: 400, headers: { "X-Request-Id": requestId } }
    );
  }

  const normalizedMime = normalizeAudioMimeType(audioEntry.type);

  try {
    const result = await transcribeAudioWithSaaras(
      audioEntry,
      audioEntry.name || "question.webm",
      {
        language: rawLang as SaarasLanguageOption,
        mode: rawMode as SaarasMode,
        requestId,
      }
    );

    console.info(
      JSON.stringify({
        event: "voice_transcribe",
        requestId,
        durationMs: Date.now() - startMs,
        audioSizeBytes: audioEntry.size,
        rawMimeType: audioEntry.type || null,
        normalizedMimeType: normalizedMime,
        language: rawLang,
        detectedLanguage: result.languageCode,
        outcome: "success",
        httpStatus: 200,
      })
    );

    return NextResponse.json(result, {
      status: 200,
      headers: { "X-Request-Id": requestId },
    });
  } catch (error) {
    if (error instanceof VoiceError) {
      console.error(
        JSON.stringify({
          event: "voice_transcribe",
          requestId,
          durationMs: Date.now() - startMs,
          audioSizeBytes: audioEntry.size,
          rawMimeType: audioEntry.type || null,
          normalizedMimeType: normalizedMime,
          language: rawLang,
          errorCode: error.code,
          sarvamStatus: error.sarvamStatus ?? null,
          sarvamCode: error.sarvamCode ?? null,
          sarvamRequestId: error.sarvamRequestId ?? null,
          outcome: "error",
          httpStatus: error.statusCode,
        })
      );

      return NextResponse.json(
        { error: error.message, code: error.code },
        { status: error.statusCode, headers: { "X-Request-Id": requestId } }
      );
    }

    return NextResponse.json(
      {
        error: "Voice transcription failed. Please try again.",
        code: "UPSTREAM_ERROR",
      },
      { status: 500, headers: { "X-Request-Id": requestId } }
    );
  }
}
