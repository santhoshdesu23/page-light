import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { POST as translatePost } from "@/app/api/translate/route";
import { POST as assistantPost } from "@/app/api/reading-assistant/route";
import {
  chunkTextForTranslation,
  SARVAM_TRANSLATE_MAX_CHARS_PER_REQUEST,
  translateTextWithSarvam,
} from "@/lib/sarvam/translation";
import { mapSaarasLanguageCode } from "@/lib/voice/saaras-client";
import { ALL_LANGUAGE_CODES } from "@/lib/i18n/languages";

describe("Sarvam Translate & Multilingual 105B Pipeline", () => {
  const originalKey = process.env.SARVAM_API_KEY;

  beforeEach(() => {
    process.env.SARVAM_API_KEY = "test-sarvam-key";
  });

  afterEach(() => {
    process.env.SARVAM_API_KEY = originalKey;
    vi.restoreAllMocks();
  });

  it("chunks long text below 2,000 characters and preserves paragraph order", () => {
    const p1 = "Sentence one. ".repeat(90).trim();
    const p2 = "Sentence two. ".repeat(90).trim();
    const longText = `${p1}\n\n${p2}`;

    const chunks = chunkTextForTranslation(longText);
    expect(chunks.length).toBeGreaterThanOrEqual(2);
    for (const chunk of chunks) {
      expect(chunk.text.length).toBeLessThanOrEqual(
        SARVAM_TRANSLATE_MAX_CHARS_PER_REQUEST
      );
    }
    const reassembled = chunks.map((c) => c.text + c.separatorAfter).join("");
    expect(reassembled).toContain("\n\n");
  });

  it("calls sarvam-translate:v1 with correct schema and supports Indian-to-Indian translation", async () => {
    const fetchMock = vi.fn().mockResolvedValue(
      new Response(
        JSON.stringify({
          request_id: "req-tr-1",
          translated_text: "నమస్కారం",
        }),
        { status: 200, headers: { "Content-Type": "application/json" } }
      )
    );

    const result = await translateTextWithSarvam({
      text: "नमस्ते",
      sourceLanguage: "hi-IN",
      targetLanguage: "te-IN",
      fetchImpl: fetchMock as unknown as typeof fetch,
    });

    expect(result.translatedText).toBe("నమస్కారం");
    expect(result.sourceLanguage).toBe("hi-IN");
    expect(result.targetLanguage).toBe("te-IN");

    const [, init] = fetchMock.mock.calls[0] as [string, RequestInit];
    const body = JSON.parse(String(init.body)) as Record<string, string>;
    expect(body.model).toBe("sarvam-translate:v1");
    expect(body.source_language_code).toBe("hi-IN");
    expect(body.target_language_code).toBe("te-IN");
  });

  it("validates /api/translate inputs cleanly", async () => {
    const res = await translatePost(
      new Request("http://localhost/api/translate", {
        method: "POST",
        body: JSON.stringify({
          text: "",
          sourceLanguage: "en-IN",
          targetLanguage: "hi-IN",
        }),
      })
    );
    expect(res.status).toBe(400);
  });

  it("routes directly to Sarvam 105B for supported languages like hi-IN", async () => {
    const fetchMock = vi.spyOn(globalThis, "fetch").mockResolvedValue(
      new Response(
        JSON.stringify({
          id: "chat-1",
          model: "sarvam-105b",
          choices: [{ message: { role: "assistant", content: "सरल व्याख्या" } }],
        }),
        { status: 200, headers: { "Content-Type": "application/json" } }
      )
    );

    const res = await assistantPost(
      new Request("http://localhost/api/reading-assistant", {
        method: "POST",
        body: JSON.stringify({
          passage: "Gravity attracts objects with mass.",
          question: "Explain this simply.",
          language: "hi-IN",
        }),
      })
    );
    const json = (await res.json()) as {
      answer: string;
      pipeline: string;
      languageCode: string;
    };

    expect(res.status).toBe(200);
    expect(json.pipeline).toBe("direct");
    expect(json.languageCode).toBe("hi-IN");
    expect(json.answer).toBe("सरल व्याख्या");
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it("uses translation pipeline for the 12 languages not directly supported by 105B (e.g. ur-IN)", async () => {
    const fetchMock = vi
      .spyOn(globalThis, "fetch")
      .mockResolvedValueOnce(
        new Response(
          JSON.stringify({ translated_text: "Explain this simply." }),
          { status: 200 }
        )
      )
      .mockResolvedValueOnce(
        new Response(
          JSON.stringify({
            id: "chat-2",
            model: "sarvam-105b",
            choices: [
              {
                message: {
                  role: "assistant",
                  content: "[Page 2] Gravity pulls objects together.",
                },
              },
            ],
          }),
          { status: 200 }
        )
      )
      .mockResolvedValueOnce(
        new Response(
          JSON.stringify({
            translated_text: "[Page 2] کشش ثقل اشیاء کو کھینچتی ہے۔",
          }),
          { status: 200 }
        )
      );

    const res = await assistantPost(
      new Request("http://localhost/api/reading-assistant", {
        method: "POST",
        body: JSON.stringify({
          passage: "[Page 2] Gravity attracts objects with mass.",
          question: "اس کی وضاحت کریں۔",
          language: "ur-IN",
        }),
      })
    );
    const json = (await res.json()) as {
      answer: string;
      pipeline: string;
      languageCode: string;
    };

    expect(res.status).toBe(200);
    expect(json.pipeline).toBe("translated");
    expect(json.languageCode).toBe("ur-IN");
    expect(json.answer).toContain("[Page 2]");
    expect(fetchMock).toHaveBeenCalledTimes(3);
  });

  it("falls back gracefully to English if answer translation fails", async () => {
    vi.spyOn(globalThis, "fetch")
      .mockResolvedValueOnce(
        new Response(
          JSON.stringify({ translated_text: "Explain this." }),
          { status: 200 }
        )
      )
      .mockResolvedValueOnce(
        new Response(
          JSON.stringify({
            id: "chat-3",
            model: "sarvam-105b",
            choices: [
              { message: { role: "assistant", content: "English fallback answer." } },
            ],
          }),
          { status: 200 }
        )
      )
      .mockResolvedValueOnce(new Response("Upstream error", { status: 502 }));

    const res = await assistantPost(
      new Request("http://localhost/api/reading-assistant", {
        method: "POST",
        body: JSON.stringify({
          passage: "Some book passage.",
          question: "Question",
          language: "ne-IN",
        }),
      })
    );
    const json = (await res.json()) as {
      answer: string;
      fallbackToEnglish?: boolean;
    };

    expect(res.status).toBe(200);
    expect(json.fallbackToEnglish).toBe(true);
    expect(json.answer).toBe("English fallback answer.");
  });

  it("maps all 23 Saaras language codes plus auto detection", () => {
    expect(mapSaarasLanguageCode("auto")).toBe("unknown");
    for (const code of ALL_LANGUAGE_CODES) {
      expect(mapSaarasLanguageCode(code)).toBe(code);
    }
  });
});
