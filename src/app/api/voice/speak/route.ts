import { NextResponse } from "next/server";
import { isNarrationSupported } from "@/lib/i18n/language-capabilities";
import { synthesizeSpeechWithBulbul } from "@/lib/voice/bulbul-client";
import { VoiceError, type BulbulLanguageCode } from "@/lib/voice/types";
import {
  ALLOWED_BULBUL_LANGUAGES,
  BULBUL_MAX_CHARS,
} from "@/lib/voice/voice-config";

export const maxDuration = 60;

export async function POST(request: Request) {
  const requestId =
    request.headers.get("x-request-id")?.trim() || crypto.randomUUID();
  const startMs = Date.now();

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json(
      { error: "Invalid JSON request body.", code: "VALIDATION_ERROR" },
      { status: 400, headers: { "X-Request-Id": requestId } }
    );
  }

  if (!body || typeof body !== "object" || Array.isArray(body)) {
    return NextResponse.json(
      { error: "Request body must be a JSON object.", code: "VALIDATION_ERROR" },
      { status: 400, headers: { "X-Request-Id": requestId } }
    );
  }

  const record = body as Record<string, unknown>;
  const text = typeof record.text === "string" ? record.text.trim() : "";
  const languageCode =
    typeof record.languageCode === "string" ? record.languageCode.trim() : "";
  const speaker =
    typeof record.speaker === "string" ? record.speaker.trim() : undefined;
  const pace = record.pace as number | undefined;

  if (!text) {
    return NextResponse.json(
      { error: "Text to narrate cannot be empty.", code: "VALIDATION_ERROR" },
      { status: 400, headers: { "X-Request-Id": requestId } }
    );
  }

  if (text.length > BULBUL_MAX_CHARS) {
    return NextResponse.json(
      {
        error: `Text must be ${BULBUL_MAX_CHARS.toLocaleString()} characters or fewer per request.`,
        code: "VALIDATION_ERROR",
      },
      { status: 400, headers: { "X-Request-Id": requestId } }
    );
  }

  if (!isNarrationSupported(languageCode)) {
    return NextResponse.json(
      {
        error: `languageCode must be one of: ${ALLOWED_BULBUL_LANGUAGES.join(", ")}.`,
        code: "VALIDATION_ERROR",
      },
      { status: 400, headers: { "X-Request-Id": requestId } }
    );
  }

  try {
    const result = await synthesizeSpeechWithBulbul({
      text,
      languageCode: languageCode as BulbulLanguageCode,
      speaker,
      pace,
    });

    console.info(
      JSON.stringify({
        event: "voice_speak",
        requestId,
        durationMs: Date.now() - startMs,
        languageCode,
        speaker: result.speaker,
        textLength: text.length,
        audioBytes: result.audioBytes.byteLength,
        outcome: "success",
        httpStatus: 200,
      })
    );

    return new Response(Buffer.from(result.audioBytes), {
      status: 200,
      headers: {
        "Content-Type": result.contentType,
        "Content-Length": String(result.audioBytes.byteLength),
        "Cache-Control": "no-store",
        "X-Request-Id": requestId,
      },
    });
  } catch (error) {
    if (error instanceof VoiceError) {
      console.error(
        JSON.stringify({
          event: "voice_speak",
          requestId,
          durationMs: Date.now() - startMs,
          languageCode,
          errorCode: error.code,
          sarvamStatus: error.sarvamStatus ?? null,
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
        error: "An unexpected error occurred while generating speech.",
        code: "UPSTREAM_ERROR",
      },
      { status: 500, headers: { "X-Request-Id": requestId } }
    );
  }
}
