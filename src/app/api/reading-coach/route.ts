import { NextResponse } from "next/server";
import { resolveLanguageCode } from "@/lib/i18n/languages";
import { isChatSupported } from "@/lib/i18n/language-capabilities";
import { validateCoachPayload } from "@/lib/reading-coach/schema";
import {
  extractJsonFromAiResponse,
  runMultilingualSarvamChat,
  translateTextIfNeeded,
} from "@/lib/sarvam/multilingual-chat";
import { SarvamError } from "@/lib/sarvam/types";

export const maxDuration = 60;

const COACH_SYSTEM_PROMPT = `You are PageLight AI Reading Coach.
Generate a grounded comprehension & vocabulary check based STRICTLY on <section_text>.

RULES:
- Never invent plot points, characters, or facts outside <section_text>.
- Never reference unread future pages.
- Return ONLY a valid JSON object matching this exact schema:
{
  "questions": [
    {
      "type": "multiple_choice" | "short_answer" | "vocabulary" | "concept",
      "topic": "Short topic label",
      "question": "Clear question text",
      "options": ["Option A", "Option B", "Option C", "Option D"],
      "correctAnswer": "Exact matching option text for multiple_choice, or concise answer",
      "explanation": "Helpful explanation grounded in the text",
      "relevantPassage": "Short quote or excerpt from <section_text>",
      "sourcePage": 1
    }
  ],
  "vocabulary": [
    {
      "word": "Vocabulary word from text",
      "simpleMeaning": "Simple explanation",
      "translatedMeaning": "Meaning in target language",
      "exampleSentence": "Short example sentence",
      "sourcePage": 1
    }
  ],
  "recommendedNextAction": "Encouraging next step for the reader"
}
- Generate exactly 3 concise questions (mix of multiple_choice, concept, and vocabulary) and 2 useful vocabulary items from the text. Keep strings brief and valid JSON with no unescaped quotes.`;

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
  const passage = typeof record.passage === "string" ? record.passage.trim() : "";
  const sectionTitle =
    typeof record.sectionTitle === "string" && record.sectionTitle.trim()
      ? record.sectionTitle.trim().slice(0, 200)
      : "Current Section";
  const bookTitle =
    typeof record.bookTitle === "string" && record.bookTitle.trim()
      ? record.bookTitle.trim().slice(0, 200)
      : "Book";
  const fallbackPage =
    typeof record.fallbackPage === "number" && record.fallbackPage >= 1
      ? Math.floor(record.fallbackPage)
      : 1;
  const languageCode = resolveLanguageCode(
    typeof record.language === "string" ? record.language : "en-IN"
  );

  if (!passage || passage.length < 20) {
    return NextResponse.json(
      {
        error: "Section text must be at least 20 characters to start Reading Coach.",
        code: "VALIDATION_ERROR",
      },
      { status: 400, headers: { "X-Request-Id": requestId } }
    );
  }

  if (passage.length > 8000) {
    return NextResponse.json(
      {
        error: "Section text must be 8,000 characters or fewer.",
        code: "VALIDATION_ERROR",
      },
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
    const aiResult = await runMultilingualSarvamChat({
      systemPrompt: COACH_SYSTEM_PROMPT,
      userPrompt: `<book_title>${bookTitle}</book_title>\n<section_title>${sectionTitle}</section_title>\n<section_text>\n${passage}\n</section_text>`,
      targetLanguage: languageCode,
      expectJson: true,
      maxTokens: 4096,
      requestId,
    });

    const parsed = extractJsonFromAiResponse<unknown>(aiResult.text);
    const validated = validateCoachPayload(parsed, fallbackPage);

    // If language is one of the 12 translated languages, translate human-facing fields cleanly
    if (!isChatSupported(languageCode)) {
      for (const q of validated.questions) {
        q.question = await translateTextIfNeeded(q.question, languageCode, requestId);
        q.explanation = await translateTextIfNeeded(q.explanation, languageCode, requestId);
        if (q.options) {
          q.options = await Promise.all(
            q.options.map((opt) => translateTextIfNeeded(opt, languageCode, requestId))
          );
          if (q.options.length > 0) {
            // Re-align correctAnswer if multiple choice
            const translatedCorrect = await translateTextIfNeeded(
              q.correctAnswer,
              languageCode,
              requestId
            );
            q.correctAnswer = translatedCorrect;
          }
        } else {
          q.correctAnswer = await translateTextIfNeeded(
            q.correctAnswer,
            languageCode,
            requestId
          );
        }
      }
      for (const v of validated.vocabulary) {
        v.translatedMeaning = await translateTextIfNeeded(
          v.simpleMeaning,
          languageCode,
          requestId
        );
      }
      validated.recommendedNextAction = await translateTextIfNeeded(
        validated.recommendedNextAction,
        languageCode,
        requestId
      );
    }

    return NextResponse.json(
      {
        ...validated,
        languageCode,
        pipeline: aiResult.pipeline,
        model: aiResult.model,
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
      { error: "Failed to generate Reading Coach session.", code: "UPSTREAM_ERROR" },
      { status: 500, headers: { "X-Request-Id": requestId } }
    );
  }
}
