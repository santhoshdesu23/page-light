import { NextResponse } from "next/server";
import { resolveLanguageCode } from "@/lib/i18n/languages";
import { isChatSupported } from "@/lib/i18n/language-capabilities";
import {
  extractJsonFromAiResponse,
  runMultilingualSarvamChat,
  translateTextIfNeeded,
} from "@/lib/sarvam/multilingual-chat";
import { SarvamError } from "@/lib/sarvam/types";
import type { DiscussionRole } from "@/lib/book-discussion/types";

export const maxDuration = 60;

const ROLE_DESCRIPTIONS: Record<DiscussionRole, string> = {
  facilitator:
    "Discussion Facilitator: guide a thoughtful, encouraging conversation with open-ended follow-up reflections.",
  character_advocate:
    "Character Advocate: empathize with the characters' choices and explore their motivations using evidence from the text.",
  critical_thinker:
    "Critical Thinker: examine arguments, cause-and-effect, and deeper implications grounded in the text.",
  alternate_perspective:
    "Alternate Perspective: gently offer a contrasting viewpoint or 'what if' angle supported by the text.",
};

const START_DISCUSSION_PROMPT = `You are PageLight AI Book Club Facilitator.
Based strictly on <visited_text>, generate 3 thought-provoking discussion questions and a brief, warm opening prompt.

RULES:
- Never invent scenes, characters, or future plot events outside <visited_text>.
- Return ONLY valid JSON:
{
  "starterQuestions": ["Question 1", "Question 2", "Question 3"],
  "openingMessage": "Warm 1-2 sentence welcome to start the discussion"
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
  const action = record.action === "start" ? "start" : "reply";
  const passage = typeof record.passage === "string" ? record.passage.trim() : "";
  const userMessage =
    typeof record.userMessage === "string" ? record.userMessage.trim() : "";
  const role: DiscussionRole =
    record.role === "character_advocate" ||
    record.role === "critical_thinker" ||
    record.role === "alternate_perspective"
      ? record.role
      : "facilitator";
  const languageCode = resolveLanguageCode(
    typeof record.language === "string" ? record.language : "en-IN"
  );

  if (!passage || passage.length < 20) {
    return NextResponse.json(
      {
        error: "Read a section first before starting a Book Club discussion.",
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

  if (action === "reply" && !userMessage) {
    return NextResponse.json(
      { error: "Please enter a message for the discussion.", code: "VALIDATION_ERROR" },
      { status: 400, headers: { "X-Request-Id": requestId } }
    );
  }

  try {
    if (action === "start") {
      const aiResult = await runMultilingualSarvamChat({
        systemPrompt: `${START_DISCUSSION_PROMPT}\nRole: ${ROLE_DESCRIPTIONS[role]}`,
        userPrompt: `<visited_text>\n${passage.slice(0, 7500)}\n</visited_text>`,
        targetLanguage: languageCode,
        expectJson: true,
        requestId,
      });

      const parsed = extractJsonFromAiResponse<{
        starterQuestions?: unknown;
        openingMessage?: unknown;
      }>(aiResult.text);

      let starterQuestions = Array.isArray(parsed.starterQuestions)
        ? parsed.starterQuestions
            .filter((q): q is string => typeof q === "string" && q.trim().length > 0)
            .slice(0, 3)
        : [];
      if (starterQuestions.length === 0) {
        starterQuestions = [
          "What stood out to you most in this section?",
          "Do you agree with the key decision made here?",
          "What is the biggest takeaway so far?",
        ];
      }
      let openingMessage =
        typeof parsed.openingMessage === "string" && parsed.openingMessage.trim()
          ? parsed.openingMessage.trim()
          : "Welcome to your personal AI Book Club! Pick any question below or share your own thoughts.";

      if (!isChatSupported(languageCode)) {
        starterQuestions = await Promise.all(
          starterQuestions.map((q) =>
            translateTextIfNeeded(q, languageCode, requestId)
          )
        );
        openingMessage = await translateTextIfNeeded(
          openingMessage,
          languageCode,
          requestId
        );
      }

      return NextResponse.json(
        {
          starterQuestions,
          openingMessage,
          role,
          languageCode,
          pipeline: aiResult.pipeline,
        },
        { status: 200, headers: { "X-Request-Id": requestId } }
      );
    }

    const replyResult = await runMultilingualSarvamChat({
      systemPrompt: `You are PageLight AI Book Club.\nActive Role: ${ROLE_DESCRIPTIONS[role]}\nRULES:\n- Stay strictly grounded in <visited_text>. Cite [Page X] markers when referencing evidence.\n- Never invent scenes, character actions, or future plot details.\n- Respond as a thoughtful discussion partner (2-4 concise sentences), not a dry summary.`,
      userPrompt: `<visited_text>\n${passage.slice(0, 7200)}\n</visited_text>\n\n<reader_comment>\n${userMessage}\n</reader_comment>`,
      targetLanguage: languageCode,
      requestId,
    });

    return NextResponse.json(
      {
        reply: replyResult.text,
        role,
        languageCode: replyResult.languageCode,
        pipeline: replyResult.pipeline,
        fallbackToEnglish: replyResult.fallbackToEnglish,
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
      { error: "Book Club discussion failed.", code: "UPSTREAM_ERROR" },
      { status: 500, headers: { "X-Request-Id": requestId } }
    );
  }
}
