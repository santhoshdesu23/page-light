import { NextResponse } from "next/server";
import { getLanguageEntry, resolveLanguageCode } from "@/lib/i18n/languages";
import { isChatSupported } from "@/lib/i18n/language-capabilities";
import { buildReadingAssistantMessages } from "@/lib/sarvam/prompts";
import { createSarvamChatCompletion } from "@/lib/sarvam/client";
import { translateTextWithSarvam } from "@/lib/sarvam/translation";
import { SarvamError } from "@/lib/sarvam/types";
import { validateReadingAssistantInput } from "@/lib/validation/reading-assistant";
import type {
  ReadingAssistantErrorResponse,
  ReadingAssistantResponse,
} from "@/types/reading";

export const maxDuration = 60;

interface DiagnosticLog {
  event: "reading_assistant_request";
  requestId: string;
  startTimestamp: string;
  completionTimestamp: string;
  durationMs: number;
  taskType?: string;
  language?: string;
  pipeline?: "direct" | "translated";
  sarvamStatus?: number | null;
  attempts?: number;
  outcome: "success" | "error";
  failureCategory?: string;
  errorCode?: string;
  httpStatus: number;
}

function logDiagnostic(entry: DiagnosticLog) {
  const serialized = JSON.stringify(entry);
  if (entry.outcome === "error") {
    console.error(serialized);
  } else {
    console.info(serialized);
  }
}

export async function POST(request: Request) {
  const requestId =
    request.headers.get("x-request-id")?.trim() || crypto.randomUUID();
  const startMs = Date.now();
  const startTimestamp = new Date(startMs).toISOString();

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    logDiagnostic({
      event: "reading_assistant_request",
      requestId,
      startTimestamp,
      completionTimestamp: new Date().toISOString(),
      durationMs: Date.now() - startMs,
      outcome: "error",
      failureCategory: "invalid_json",
      errorCode: "VALIDATION_ERROR",
      httpStatus: 400,
    });

    const errorPayload: ReadingAssistantErrorResponse = {
      error: "Invalid JSON request body.",
      code: "VALIDATION_ERROR",
    };
    return NextResponse.json(errorPayload, {
      status: 400,
      headers: { "X-Request-Id": requestId },
    });
  }

  const validation = validateReadingAssistantInput(body);
  if (!validation.ok) {
    logDiagnostic({
      event: "reading_assistant_request",
      requestId,
      startTimestamp,
      completionTimestamp: new Date().toISOString(),
      durationMs: Date.now() - startMs,
      outcome: "error",
      failureCategory: "validation",
      errorCode: "VALIDATION_ERROR",
      httpStatus: 400,
    });

    const errorPayload: ReadingAssistantErrorResponse = {
      error: validation.error,
      code: "VALIDATION_ERROR",
      fieldErrors: validation.fieldErrors,
    };
    return NextResponse.json(errorPayload, {
      status: 400,
      headers: { "X-Request-Id": requestId },
    });
  }

  const targetCode = resolveLanguageCode(validation.data.language) ?? "en-IN";
  const directSupported = isChatSupported(targetCode);

  try {
    if (directSupported) {
      const messages = buildReadingAssistantMessages(validation.data);
      const result = await createSarvamChatCompletion(messages, { requestId });

      logDiagnostic({
        event: "reading_assistant_request",
        requestId,
        startTimestamp,
        completionTimestamp: new Date().toISOString(),
        durationMs: Date.now() - startMs,
        taskType: validation.data.taskType,
        language: targetCode,
        pipeline: "direct",
        sarvamStatus: result.sarvamStatus,
        attempts: result.attempts,
        outcome: "success",
        httpStatus: 200,
      });

      const responsePayload: ReadingAssistantResponse = {
        answer: result.answer,
        language: validation.data.language,
        languageCode: targetCode,
        pipeline: "direct",
        model: result.model,
        taskType: validation.data.taskType,
        usage: result.usage,
      };

      return NextResponse.json(responsePayload, {
        status: 200,
        headers: { "X-Request-Id": requestId },
      });
    }

    // Translation-based pipeline for the 12 Indian languages not directly supported by Sarvam 105B
    let englishQuestion = validation.data.question;
    try {
      const translatedQ = await translateTextWithSarvam({
        text: validation.data.question,
        sourceLanguage: targetCode,
        targetLanguage: "en-IN",
        requestId,
      });
      englishQuestion = translatedQ.translatedText;
    } catch {
      // Keep original question if translation of question fails
    }

    let englishPassage = validation.data.passage;
    const sourceCode = validation.data.sourceLanguage;
    if (sourceCode && sourceCode !== "en-IN" && !isChatSupported(sourceCode)) {
      try {
        const translatedP = await translateTextWithSarvam({
          text: validation.data.passage,
          sourceLanguage: sourceCode,
          targetLanguage: "en-IN",
          requestId,
        });
        englishPassage = translatedP.translatedText;
      } catch {
        // Keep original passage if passage translation fails
      }
    }

    const englishMessages = buildReadingAssistantMessages({
      ...validation.data,
      passage: englishPassage,
      question: englishQuestion,
      language: "English",
    });

    const chatResult = await createSarvamChatCompletion(englishMessages, {
      requestId,
    });

    let finalAnswer = chatResult.answer;
    let fallbackToEnglish = false;
    let notice: string | undefined;

    try {
      const translatedA = await translateTextWithSarvam({
        text: chatResult.answer,
        sourceLanguage: "en-IN",
        targetLanguage: targetCode,
        requestId,
      });
      finalAnswer = translatedA.translatedText;
    } catch {
      fallbackToEnglish = true;
      const entry = getLanguageEntry(targetCode);
      notice = `Translation to ${entry?.englishName ?? targetCode} is temporarily unavailable. Showing English response.`;
    }

    logDiagnostic({
      event: "reading_assistant_request",
      requestId,
      startTimestamp,
      completionTimestamp: new Date().toISOString(),
      durationMs: Date.now() - startMs,
      taskType: validation.data.taskType,
      language: targetCode,
      pipeline: "translated",
      sarvamStatus: chatResult.sarvamStatus,
      attempts: chatResult.attempts,
      outcome: "success",
      httpStatus: 200,
    });

    const responsePayload: ReadingAssistantResponse = {
      answer: finalAnswer,
      language: validation.data.language,
      languageCode: targetCode,
      pipeline: "translated",
      ...(fallbackToEnglish ? { fallbackToEnglish: true, notice } : {}),
      model: chatResult.model,
      taskType: validation.data.taskType,
      usage: chatResult.usage,
    };

    return NextResponse.json(responsePayload, {
      status: 200,
      headers: { "X-Request-Id": requestId },
    });
  } catch (error) {
    if (error instanceof SarvamError) {
      logDiagnostic({
        event: "reading_assistant_request",
        requestId,
        startTimestamp,
        completionTimestamp: new Date().toISOString(),
        durationMs: Date.now() - startMs,
        language: targetCode,
        sarvamStatus: error.sarvamStatus ?? null,
        attempts: error.attempts,
        outcome: "error",
        failureCategory: error.code.toLowerCase(),
        errorCode: error.code,
        httpStatus: error.statusCode,
      });

      const errorPayload: ReadingAssistantErrorResponse = {
        error: error.message,
        code: error.code,
      };
      return NextResponse.json(errorPayload, {
        status: error.statusCode,
        headers: { "X-Request-Id": requestId },
      });
    }

    logDiagnostic({
      event: "reading_assistant_request",
      requestId,
      startTimestamp,
      completionTimestamp: new Date().toISOString(),
      durationMs: Date.now() - startMs,
      language: targetCode,
      sarvamStatus: null,
      outcome: "error",
      failureCategory: "unexpected_error",
      errorCode: "UPSTREAM_ERROR",
      httpStatus: 500,
    });

    const errorPayload: ReadingAssistantErrorResponse = {
      error: "Something went wrong while contacting PageLight AI.",
      code: "UPSTREAM_ERROR",
    };
    return NextResponse.json(errorPayload, {
      status: 500,
      headers: { "X-Request-Id": requestId },
    });
  }
}
