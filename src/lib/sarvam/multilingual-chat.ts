import { getLanguageEntry, resolveLanguageCode } from "@/lib/i18n/languages";
import { isChatSupported } from "@/lib/i18n/language-capabilities";
import type { PageLightLanguageCode } from "@/lib/i18n/types";
import { createSarvamChatCompletion } from "./client";
import { translateTextWithSarvam } from "./translation";
import { SarvamError, type SarvamChatMessage } from "./types";

export interface MultilingualChatOptions {
  systemPrompt: string;
  userPrompt: string;
  targetLanguage: string;
  sourceLanguage?: string;
  temperature?: number;
  maxTokens?: number;
  requestId?: string;
  /** Set true when requesting strict JSON so output is generated in English and fields translated or parsed cleanly */
  expectJson?: boolean;
}

export interface MultilingualChatResult {
  text: string;
  languageCode: PageLightLanguageCode;
  pipeline: "direct" | "translated";
  fallbackToEnglish: boolean;
  model: string;
}

export async function runMultilingualSarvamChat(
  options: MultilingualChatOptions
): Promise<MultilingualChatResult> {
  const targetCode = resolveLanguageCode(options.targetLanguage) ?? "en-IN";
  const targetEntry = getLanguageEntry(targetCode);
  const targetLabel = targetEntry
    ? `${targetEntry.englishName} (${targetEntry.code})`
    : targetCode;

  const directSupported = isChatSupported(targetCode);

  if (directSupported) {
    const messages: SarvamChatMessage[] = [
      { role: "system", content: options.systemPrompt },
      {
        role: "user",
        content: `${options.userPrompt}\n\nRespond in ${targetLabel}.`,
      },
    ];
    const result = await createSarvamChatCompletion(messages, {
      temperature: options.temperature,
      maxTokens: options.expectJson ? 4096 : options.maxTokens,
      reasoningEffort: options.expectJson ? "none" : undefined,
      requestId: options.requestId,
    });
    return {
      text: result.answer,
      languageCode: targetCode,
      pipeline: "direct",
      fallbackToEnglish: false,
      model: result.model,
    };
  }

  // Translation pipeline for the 12 Indian languages not directly supported by Sarvam 105B
  let userPromptInEnglish = options.userPrompt;
  if (targetCode !== "en-IN" && !options.expectJson) {
    try {
      const translatedPrompt = await translateTextWithSarvam({
        text: options.userPrompt.slice(0, 6000),
        sourceLanguage: targetCode,
        targetLanguage: "en-IN",
        requestId: options.requestId,
      });
      userPromptInEnglish = translatedPrompt.translatedText;
    } catch {
      // Keep original prompt if source translation fails
    }
  }

  const messages: SarvamChatMessage[] = [
    { role: "system", content: options.systemPrompt },
    {
      role: "user",
      content: `${userPromptInEnglish}\n\nRespond in English (en-IN).`,
    },
  ];
  const result = await createSarvamChatCompletion(messages, {
    temperature: options.temperature,
    maxTokens: options.expectJson ? 4096 : options.maxTokens,
    reasoningEffort: options.expectJson ? "none" : undefined,
    requestId: options.requestId,
  });

  if (options.expectJson) {
    // Callers with structured JSON translate individual human-facing string fields safely
    return {
      text: result.answer,
      languageCode: targetCode,
      pipeline: "translated",
      fallbackToEnglish: false,
      model: result.model,
    };
  }

  try {
    const translated = await translateTextWithSarvam({
      text: result.answer,
      sourceLanguage: "en-IN",
      targetLanguage: targetCode,
      requestId: options.requestId,
    });
    return {
      text: translated.translatedText,
      languageCode: targetCode,
      pipeline: "translated",
      fallbackToEnglish: false,
      model: result.model,
    };
  } catch {
    return {
      text: result.answer,
      languageCode: targetCode,
      pipeline: "translated",
      fallbackToEnglish: true,
      model: result.model,
    };
  }
}

export function extractJsonFromAiResponse<T>(rawText: string): T {
  const withoutThink = rawText.replace(/<think>[\s\S]*?<\/think>/gi, "").trim();
  const fencedMatch = withoutThink.match(/```(?:json)?\s*([\s\S]*?)```/i);
  const candidate = fencedMatch ? fencedMatch[1].trim() : withoutThink;

  const firstBrace = candidate.indexOf("{");
  const lastBrace = candidate.lastIndexOf("}");
  const jsonSlice =
    firstBrace !== -1 && lastBrace > firstBrace
      ? candidate.slice(firstBrace, lastBrace + 1)
      : candidate;

  try {
    return JSON.parse(jsonSlice) as T;
  } catch {
    const cleaned = jsonSlice
      .replace(/,\s*([}\]])/g, "$1")
      .replace(/[\r\n]+/g, " ");
    try {
      return JSON.parse(cleaned) as T;
    } catch {
      throw new SarvamError(
        "INVALID_RESPONSE",
        "The AI returned an unexpected response format. Please try again.",
        502
      );
    }
  }
}

export async function translateTextIfNeeded(
  text: string,
  targetLanguage: PageLightLanguageCode,
  requestId?: string
): Promise<string> {
  if (!text.trim() || targetLanguage === "en-IN" || isChatSupported(targetLanguage)) {
    return text;
  }
  try {
    const res = await translateTextWithSarvam({
      text,
      sourceLanguage: "en-IN",
      targetLanguage,
      requestId,
    });
    return res.translatedText;
  } catch {
    return text;
  }
}
