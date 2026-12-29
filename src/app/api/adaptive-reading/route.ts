import { NextResponse } from "next/server";
import { resolveLanguageCode } from "@/lib/i18n/languages";
import { runMultilingualSarvamChat } from "@/lib/sarvam/multilingual-chat";
import { SarvamError } from "@/lib/sarvam/types";

export const maxDuration = 60;

const SIMPLE_MODE_PROMPT = `You are PageLight Adaptive Reading Assistant (Simple Mode).
Rewrite the provided <book_passage> for a reader who wants simpler, clearer language.

RULES:
- Use easy, everyday vocabulary and shorter sentences.
- Briefly clarify unfamiliar concepts inline.
- Preserve ALL original meaning, facts, and character names.
- Do NOT remove important story or informational points.
- Do NOT add fictional details or events not present in <book_passage>.`;

const DEEP_MODE_PROMPT = `You are PageLight Adaptive Reading Assistant (Deep Mode).
Provide a rich, insightful reading companion breakdown of <book_passage>.

RULES:
- Present: (1) Key Themes & Context, (2) Character Motivation or Core Ideas, (3) Important Concepts & Evidence-Based Symbolism.
- Stay strictly grounded in <book_passage>. Do not invent events or ungrounded claims.
- Keep original character names and cite details from the passage.`;

export async function POST(request: Request) {
  const requestId =
    request.headers.get("x-request-id")?.trim() || crypto.randomUUID();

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
  const mode = record.mode === "simple" || record.mode === "deep" ? record.mode : null;
  const languageCode = resolveLanguageCode(
    typeof record.language === "string" ? record.language : "en-IN"
  );
  const bookTitle =
    typeof record.bookTitle === "string" ? record.bookTitle.trim().slice(0, 200) : "Book";
  const pageNumber =
    typeof record.pageNumber === "number" && record.pageNumber >= 1
      ? Math.floor(record.pageNumber)
      : 1;

  if (!text) {
    return NextResponse.json(
      { error: "Passage text cannot be empty.", code: "VALIDATION_ERROR" },
      { status: 400, headers: { "X-Request-Id": requestId } }
    );
  }

  if (text.length > 8000) {
    return NextResponse.json(
      { error: "Passage text must be 8,000 characters or fewer.", code: "VALIDATION_ERROR" },
      { status: 400, headers: { "X-Request-Id": requestId } }
    );
  }

  if (!mode) {
    return NextResponse.json(
      { error: "Adaptive mode must be 'simple' or 'deep'.", code: "VALIDATION_ERROR" },
      { status: 400, headers: { "X-Request-Id": requestId } }
    );
  }

  if (!languageCode) {
    return NextResponse.json(
      { error: "Unsupported language selected.", code: "VALIDATION_ERROR" },
      { status: 400, headers: { "X-Request-Id": requestId } }
    );
  }

  try {
    const result = await runMultilingualSarvamChat({
      systemPrompt: mode === "simple" ? SIMPLE_MODE_PROMPT : DEEP_MODE_PROMPT,
      userPrompt: `<book_title>${bookTitle}</book_title>\n<source_page>${pageNumber}</source_page>\n<book_passage>\n${text}\n</book_passage>`,
      targetLanguage: languageCode,
      requestId,
    });

    return NextResponse.json(
      {
        adaptedText: result.text,
        mode,
        languageCode: result.languageCode,
        pipeline: result.pipeline,
        fallbackToEnglish: result.fallbackToEnglish,
        model: result.model,
        sourcePage: pageNumber,
      },
      { status: 200, headers: { "X-Request-Id": requestId } }
    );
  } catch (error) {
    if (error instanceof SarvamError) {
      return NextResponse.json(
        { error: error.message, code: error.code },
        { status: error.statusCode, headers: { "X-Request-Id": requestId } }
      );
    }
    return NextResponse.json(
      { error: "Adaptive reading transformation failed.", code: "UPSTREAM_ERROR" },
      { status: 500, headers: { "X-Request-Id": requestId } }
    );
  }
}
