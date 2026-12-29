import { resolveLanguageCode } from "@/lib/i18n/languages";
import { isTranslationSupported } from "@/lib/i18n/language-capabilities";
import type { PageLightLanguageCode } from "@/lib/i18n/types";
import { SarvamError } from "./types";

export const SARVAM_TRANSLATE_ENDPOINT = "https://api.sarvam.ai/translate";
export const SARVAM_TRANSLATE_MODEL = "sarvam-translate:v1";
export const SARVAM_TRANSLATE_MAX_CHARS_PER_REQUEST = 2000;
export const SARVAM_TRANSLATE_SAFE_CHUNK_CHARS = 1800;
export const SARVAM_TRANSLATE_MAX_TOTAL_CHARS = 15000;
export const DEFAULT_TRANSLATE_TIMEOUT_MS = 30_000;

interface SarvamTranslateApiResponse {
  translated_text?: string;
  request_id?: string | null;
  error?: {
    message?: string;
    code?: string;
  };
  message?: string;
  detail?: string;
}

export interface TranslateTextOptions {
  text: string;
  sourceLanguage: string;
  targetLanguage: string;
  timeoutMs?: number;
  fetchImpl?: typeof fetch;
  requestId?: string;
}

export interface TranslateTextResult {
  translatedText: string;
  sourceLanguage: PageLightLanguageCode;
  targetLanguage: PageLightLanguageCode;
  model: string;
  chunkCount: number;
}

interface TextSegment {
  text: string;
  separatorAfter: "\n\n" | " " | "";
}

function splitParagraphIntoSentences(paragraph: string): string[] {
  const parts = paragraph
    .split(/(?<=[.!?।॥])\s+/)
    .map((p) => p.trim())
    .filter(Boolean);
  if (parts.length <= 1) return [paragraph.trim()];
  return parts;
}

function hardSplitLongUnit(unit: string, maxChars: number): string[] {
  const chunks: string[] = [];
  let remaining = unit.trim();
  while (remaining.length > maxChars) {
    let cut = remaining.lastIndexOf(" ", maxChars);
    if (cut < Math.floor(maxChars * 0.5)) {
      cut = maxChars;
    }
    chunks.push(remaining.slice(0, cut).trim());
    remaining = remaining.slice(cut).trim();
  }
  if (remaining) chunks.push(remaining);
  return chunks;
}

export function chunkTextForTranslation(
  input: string,
  maxChunkChars: number = SARVAM_TRANSLATE_SAFE_CHUNK_CHARS
): TextSegment[] {
  const normalized = input.replace(/\r\n/g, "\n").trim();
  if (!normalized) return [];

  const paragraphs = normalized
    .split(/\n{2,}/)
    .map((p) => p.trim())
    .filter(Boolean);

  const segments: TextSegment[] = [];

  for (let pIdx = 0; pIdx < paragraphs.length; pIdx++) {
    const paragraph = paragraphs[pIdx];
    const isLastParagraph = pIdx === paragraphs.length - 1;

    if (paragraph.length <= maxChunkChars) {
      segments.push({
        text: paragraph,
        separatorAfter: isLastParagraph ? "" : "\n\n",
      });
      continue;
    }

    const sentences = splitParagraphIntoSentences(paragraph).flatMap((s) =>
      s.length > maxChunkChars ? hardSplitLongUnit(s, maxChunkChars) : [s]
    );

    let buffer = "";
    for (let sIdx = 0; sIdx < sentences.length; sIdx++) {
      const sentence = sentences[sIdx];
      const candidate = buffer ? `${buffer} ${sentence}` : sentence;
      if (candidate.length <= maxChunkChars) {
        buffer = candidate;
      } else {
        if (buffer) {
          segments.push({
            text: buffer,
            separatorAfter: " ",
          });
        }
        buffer = sentence;
      }
    }

    if (buffer) {
      segments.push({
        text: buffer,
        separatorAfter: isLastParagraph ? "" : "\n\n",
      });
    }
  }

  return segments;
}

async function translateSingleChunk(
  chunkText: string,
  sourceLanguage: PageLightLanguageCode,
  targetLanguage: PageLightLanguageCode,
  apiKey: string,
  fetchImpl: typeof fetch,
  timeoutMs: number
): Promise<string> {
  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), timeoutMs);

  let response: Response;
  try {
    response = await fetchImpl(SARVAM_TRANSLATE_ENDPOINT, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "api-subscription-key": apiKey,
      },
      body: JSON.stringify({
        input: chunkText,
        source_language_code: sourceLanguage,
        target_language_code: targetLanguage,
        model: SARVAM_TRANSLATE_MODEL,
      }),
      signal: controller.signal,
      cache: "no-store",
    });
  } catch (error) {
    if (error instanceof Error && error.name === "AbortError") {
      throw new SarvamError(
        "TIMEOUT",
        "Translation request timed out. Please try again.",
        504
      );
    }
    throw new SarvamError(
      "UPSTREAM_ERROR",
      "Unable to reach Sarvam Translate right now. Please try again.",
      502
    );
  } finally {
    clearTimeout(timeoutId);
  }

  let data: SarvamTranslateApiResponse | null = null;
  try {
    data = (await response.json()) as SarvamTranslateApiResponse;
  } catch {
    data = null;
  }

  if (!response.ok) {
    if (response.status === 401 || response.status === 403) {
      throw new SarvamError(
        "AUTH_ERROR",
        "Sarvam Translate authentication failed. Please check server credentials.",
        502,
        { sarvamStatus: response.status }
      );
    }
    if (response.status === 429) {
      throw new SarvamError(
        "RATE_LIMIT",
        "Translation is temporarily rate limited. Please try again shortly.",
        429,
        { sarvamStatus: response.status }
      );
    }
    const upstreamMsg =
      data?.error?.message || data?.message || data?.detail || "";
    throw new SarvamError(
      "UPSTREAM_ERROR",
      upstreamMsg || "Sarvam Translate returned an error.",
      response.status >= 400 && response.status < 500 ? 400 : 502,
      { sarvamStatus: response.status }
    );
  }

  const translated = data?.translated_text?.trim();
  if (!translated) {
    throw new SarvamError(
      "INVALID_RESPONSE",
      "Sarvam Translate returned an empty translation.",
      502,
      { sarvamStatus: response.status }
    );
  }

  return translated;
}

export async function translateTextWithSarvam(
  options: TranslateTextOptions
): Promise<TranslateTextResult> {
  const sourceCode = resolveLanguageCode(options.sourceLanguage);
  const targetCode = resolveLanguageCode(options.targetLanguage);

  if (!sourceCode || !isTranslationSupported(sourceCode)) {
    throw new SarvamError(
      "UPSTREAM_ERROR",
      "Unsupported source language for translation.",
      400
    );
  }
  if (!targetCode || !isTranslationSupported(targetCode)) {
    throw new SarvamError(
      "UPSTREAM_ERROR",
      "Unsupported target language for translation.",
      400
    );
  }

  const cleanedText = options.text.trim();
  if (!cleanedText) {
    throw new SarvamError(
      "UPSTREAM_ERROR",
      "Text to translate cannot be empty.",
      400
    );
  }
  if (cleanedText.length > SARVAM_TRANSLATE_MAX_TOTAL_CHARS) {
    throw new SarvamError(
      "UPSTREAM_ERROR",
      `Text to translate must be ${SARVAM_TRANSLATE_MAX_TOTAL_CHARS.toLocaleString()} characters or fewer.`,
      400
    );
  }

  if (sourceCode === targetCode) {
    return {
      translatedText: cleanedText,
      sourceLanguage: sourceCode,
      targetLanguage: targetCode,
      model: SARVAM_TRANSLATE_MODEL,
      chunkCount: 0,
    };
  }

  const apiKey = process.env.SARVAM_API_KEY?.trim() ?? "";
  if (!apiKey) {
    throw new SarvamError(
      "MISSING_API_KEY",
      "Sarvam AI is not configured yet. Set SARVAM_API_KEY in your environment.",
      503
    );
  }

  const fetchImpl = options.fetchImpl ?? fetch;
  const timeoutMs = options.timeoutMs ?? DEFAULT_TRANSLATE_TIMEOUT_MS;
  const segments = chunkTextForTranslation(cleanedText);

  const translatedParts: string[] = [];
  for (const segment of segments) {
    const translatedSegment = await translateSingleChunk(
      segment.text,
      sourceCode,
      targetCode,
      apiKey,
      fetchImpl,
      timeoutMs
    );
    translatedParts.push(translatedSegment + segment.separatorAfter);
  }

  return {
    translatedText: translatedParts.join("").trim(),
    sourceLanguage: sourceCode,
    targetLanguage: targetCode,
    model: SARVAM_TRANSLATE_MODEL,
    chunkCount: segments.length,
  };
}
