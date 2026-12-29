import { NextResponse } from "next/server";
import { resolveLanguageCode } from "@/lib/i18n/languages";
import { isTranslationSupported } from "@/lib/i18n/language-capabilities";
import {
  SARVAM_TRANSLATE_MAX_TOTAL_CHARS,
  translateTextWithSarvam,
} from "@/lib/sarvam/translation";
import { SarvamError } from "@/lib/sarvam/types";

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
  const rawSource =
    typeof record.sourceLanguage === "string" ? record.sourceLanguage : "";
  const rawTarget =
    typeof record.targetLanguage === "string" ? record.targetLanguage : "";

  const sourceCode = resolveLanguageCode(rawSource);
  const targetCode = resolveLanguageCode(rawTarget);

  if (!text) {
    return NextResponse.json(
      { error: "Text to translate cannot be empty.", code: "VALIDATION_ERROR" },
      { status: 400, headers: { "X-Request-Id": requestId } }
    );
  }

  if (text.length > SARVAM_TRANSLATE_MAX_TOTAL_CHARS) {
    return NextResponse.json(
      {
        error: `Text must be ${SARVAM_TRANSLATE_MAX_TOTAL_CHARS.toLocaleString()} characters or fewer.`,
        code: "VALIDATION_ERROR",
      },
      { status: 400, headers: { "X-Request-Id": requestId } }
    );
  }

  if (!sourceCode || !isTranslationSupported(sourceCode)) {
    return NextResponse.json(
      { error: "Unsupported source language.", code: "VALIDATION_ERROR" },
      { status: 400, headers: { "X-Request-Id": requestId } }
    );
  }

  if (!targetCode || !isTranslationSupported(targetCode)) {
    return NextResponse.json(
      { error: "Unsupported target language.", code: "VALIDATION_ERROR" },
      { status: 400, headers: { "X-Request-Id": requestId } }
    );
  }

  try {
    const result = await translateTextWithSarvam({
      text,
      sourceLanguage: sourceCode,
      targetLanguage: targetCode,
      requestId,
    });

    console.info(
      JSON.stringify({
        event: "translate_request",
        requestId,
        durationMs: Date.now() - startMs,
        sourceLanguage: result.sourceLanguage,
        targetLanguage: result.targetLanguage,
        chunkCount: result.chunkCount,
        outcome: "success",
      })
    );

    return NextResponse.json(result, {
      status: 200,
      headers: { "X-Request-Id": requestId },
    });
  } catch (error) {
    if (error instanceof SarvamError) {
      console.error(
        JSON.stringify({
          event: "translate_request",
          requestId,
          durationMs: Date.now() - startMs,
          sourceLanguage: sourceCode,
          targetLanguage: targetCode,
          errorCode: error.code,
          httpStatus: error.statusCode,
          outcome: "error",
        })
      );
      return NextResponse.json(
        { error: error.message, code: error.code },
        { status: error.statusCode, headers: { "X-Request-Id": requestId } }
      );
    }

    return NextResponse.json(
      { error: "Translation failed unexpectedly.", code: "UPSTREAM_ERROR" },
      { status: 500, headers: { "X-Request-Id": requestId } }
    );
  }
}
