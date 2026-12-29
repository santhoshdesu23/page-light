import { NextResponse } from "next/server";
import { resolveLanguageCode } from "@/lib/i18n/languages";
import { isChatSupported } from "@/lib/i18n/language-capabilities";
import {
  extractJsonFromAiResponse,
  runMultilingualSarvamChat,
  translateTextIfNeeded,
} from "@/lib/sarvam/multilingual-chat";
import { SarvamError } from "@/lib/sarvam/types";
import { validateStoryWorldPayload } from "@/lib/story-world/merge";

export const maxDuration = 60;

const STORY_WORLD_SYSTEM_PROMPT = `You are PageLight Story World Explorer.
Extract up to 4 main characters, 3 relationships, 3 timeline events, and 3 places STRICTLY from <visited_text>.

RULES:
- Base everything ONLY on evidence inside <visited_text>.
- Keep descriptions concise (1 short sentence each).
- Never invent real-world geographical facts or future plot events.
- Use [Page X] markers in <visited_text> for accurate page numbers.
- Output ONLY compact valid JSON with no markdown or unescaped quotes:
{
  "characters": [
    {
      "name": "Character Name",
      "description": "Brief grounded description",
      "role": "Protagonist / Mentor / etc.",
      "traits": ["Trait 1"],
      "actions": ["Key action in visited text"],
      "firstAppearancePage": 1,
      "sourcePages": [1]
    }
  ],
  "relationships": [
    {
      "from": "Character A",
      "to": "Character B",
      "type": "friend",
      "description": "How they relate in <visited_text>",
      "sourcePages": [1]
    }
  ],
  "events": [
    {
      "title": "Short event title",
      "explanation": "What happened",
      "characters": ["Character A"],
      "sectionTitle": "Section",
      "sourcePage": 1
    }
  ],
  "places": [
    {
      "name": "Place Name",
      "description": "Description from <visited_text>",
      "associatedCharacters": ["Character A"],
      "sourcePages": [1]
    }
  ]
}`;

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
      : "Visited Section";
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
        error: "Visit more of the book before exploring the Story World.",
        code: "VALIDATION_ERROR",
      },
      { status: 400, headers: { "X-Request-Id": requestId } }
    );
  }

  if (passage.length > 8000) {
    return NextResponse.json(
      { error: "Context exceeds 8,000 characters.", code: "VALIDATION_ERROR" },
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
      systemPrompt: STORY_WORLD_SYSTEM_PROMPT,
      userPrompt: `<section_title>${sectionTitle}</section_title>\n<visited_text>\n${passage}\n</visited_text>`,
      targetLanguage: languageCode,
      expectJson: true,
      maxTokens: 4096,
      requestId,
    });

    const parsed = extractJsonFromAiResponse<unknown>(aiResult.text);
    const validated = validateStoryWorldPayload(
      parsed,
      fallbackPage,
      sectionTitle
    );

    if (!isChatSupported(languageCode)) {
      for (const c of validated.characters) {
        c.description = await translateTextIfNeeded(
          c.description,
          languageCode,
          requestId
        );
      }
      for (const r of validated.relationships) {
        r.description = await translateTextIfNeeded(
          r.description,
          languageCode,
          requestId
        );
      }
      for (const e of validated.events) {
        e.title = await translateTextIfNeeded(e.title, languageCode, requestId);
        e.explanation = await translateTextIfNeeded(
          e.explanation,
          languageCode,
          requestId
        );
      }
      for (const p of validated.places) {
        p.description = await translateTextIfNeeded(
          p.description,
          languageCode,
          requestId
        );
      }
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
      { error: "Failed to extract Story World details.", code: "UPSTREAM_ERROR" },
      { status: 500, headers: { "X-Request-Id": requestId } }
    );
  }
}
