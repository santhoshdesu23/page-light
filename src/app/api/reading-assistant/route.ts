import { NextResponse } from "next/server";
import { buildReadingAssistantMessages } from "@/lib/sarvam/prompts";
import { createSarvamChatCompletion } from "@/lib/sarvam/client";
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

  try {
    const messages = buildReadingAssistantMessages(validation.data);
    const result = await createSarvamChatCompletion(messages, { requestId });

    logDiagnostic({
      event: "reading_assistant_request",
      requestId,
      startTimestamp,
      completionTimestamp: new Date().toISOString(),
      durationMs: Date.now() - startMs,
      taskType: validation.data.taskType,
      language: validation.data.language,
      sarvamStatus: result.sarvamStatus,
      attempts: result.attempts,
      outcome: "success",
      httpStatus: 200,
    });

    const responsePayload: ReadingAssistantResponse = {
      answer: result.answer,
      language: validation.data.language,
      model: result.model,
      taskType: validation.data.taskType,
      usage: result.usage,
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
        language: validation.data.language,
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
      language: validation.data.language,
      sarvamStatus: null,
      outcome: "error",
      failureCategory: "unexpected",
      errorCode: "UPSTREAM_ERROR",
      httpStatus: 500,
    });

    const fallbackPayload: ReadingAssistantErrorResponse = {
      error: "An unexpected error occurred while contacting the reading assistant.",
      code: "UPSTREAM_ERROR",
    };
    return NextResponse.json(fallbackPayload, {
      status: 500,
      headers: { "X-Request-Id": requestId },
    });
  }
}
