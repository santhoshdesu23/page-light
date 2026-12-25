import { NextResponse } from "next/server";
import { buildReadingAssistantMessages } from "@/lib/sarvam/prompts";
import { createSarvamChatCompletion } from "@/lib/sarvam/client";
import { SarvamError } from "@/lib/sarvam/types";
import { validateReadingAssistantInput } from "@/lib/validation/reading-assistant";
import type {
  ReadingAssistantErrorResponse,
  ReadingAssistantResponse,
} from "@/types/reading";

export async function POST(request: Request) {
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    const errorPayload: ReadingAssistantErrorResponse = {
      error: "Invalid JSON request body.",
      code: "VALIDATION_ERROR",
    };
    return NextResponse.json(errorPayload, { status: 400 });
  }

  const validation = validateReadingAssistantInput(body);
  if (!validation.ok) {
    const errorPayload: ReadingAssistantErrorResponse = {
      error: validation.error,
      code: "VALIDATION_ERROR",
      fieldErrors: validation.fieldErrors,
    };
    return NextResponse.json(errorPayload, { status: 400 });
  }

  try {
    const messages = buildReadingAssistantMessages(validation.data);
    const result = await createSarvamChatCompletion(messages);

    const responsePayload: ReadingAssistantResponse = {
      answer: result.answer,
      language: validation.data.language,
      model: result.model,
      usage: result.usage,
    };

    return NextResponse.json(responsePayload, { status: 200 });
  } catch (error) {
    if (error instanceof SarvamError) {
      const errorPayload: ReadingAssistantErrorResponse = {
        error: error.message,
        code: error.code,
      };
      return NextResponse.json(errorPayload, { status: error.statusCode });
    }

    const fallbackPayload: ReadingAssistantErrorResponse = {
      error: "An unexpected error occurred while contacting the reading assistant.",
      code: "UPSTREAM_ERROR",
    };
    return NextResponse.json(fallbackPayload, { status: 500 });
  }
}
