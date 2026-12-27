import type { BookDocument } from "@/lib/books/types";
import { getEligibleVisitedPages } from "./history";
import type { BookMemory } from "./types";

const STOPWORDS = new Set([
  "the",
  "is",
  "at",
  "which",
  "on",
  "a",
  "an",
  "and",
  "or",
  "of",
  "to",
  "in",
  "for",
  "with",
  "by",
  "from",
  "as",
  "it",
  "this",
  "that",
  "was",
  "were",
  "be",
  "are",
  "been",
  "what",
  "who",
  "where",
  "when",
  "why",
  "how",
  "did",
  "does",
  "do",
  "about",
  "into",
  "so",
  "far",
  "me",
  "my",
  "i",
  "you",
]);

export interface RetrievalChunk {
  pageNumber: number;
  text: string;
  score: number;
}

export interface RetrievalResult {
  contextText: string;
  sourcePages: number[];
  hasEvidence: boolean;
  eligiblePageCount: number;
  chunks: RetrievalChunk[];
}

export function tokenizeText(text: string): string[] {
  return text
    .toLowerCase()
    .replace(/[^\p{L}\p{N}\s]/gu, " ")
    .split(/\s+/)
    .filter((token) => token.length > 1 && !STOPWORDS.has(token));
}

const BROAD_OVERVIEW_REGEX =
  /\b(main\s+ideas?|summary|summarise|summarize|so\s+far|recap|what\s+happened|last\s+few\s+pages|overview)\b/i;

export function retrieveRelevantContext({
  book,
  memory,
  query,
  currentPage,
  maxChars = 7200,
}: {
  book: BookDocument;
  memory: BookMemory;
  query: string;
  currentPage: number;
  maxChars?: number;
}): RetrievalResult {
  const eligiblePages = getEligibleVisitedPages(memory, currentPage);
  if (eligiblePages.length === 0) {
    return {
      contextText: "",
      sourcePages: [],
      hasEvidence: false,
      eligiblePageCount: 0,
      chunks: [],
    };
  }

  const eligibleSet = new Set(eligiblePages);
  const allChunks: Array<{ pageNumber: number; text: string; tokens: string[] }> = [];

  for (const page of book.pages) {
    if (!eligibleSet.has(page.pageNumber)) continue;
    const paragraphs = page.content
      .split(/\n{2,}/)
      .map((p) => p.trim())
      .filter((p) => p.length > 0);

    for (const para of paragraphs) {
      allChunks.push({
        pageNumber: page.pageNumber,
        text: para,
        tokens: tokenizeText(para),
      });
    }
  }

  if (allChunks.length === 0) {
    return {
      contextText: "",
      sourcePages: [],
      hasEvidence: false,
      eligiblePageCount: eligiblePages.length,
      chunks: [],
    };
  }

  const queryTokens = tokenizeText(query);
  const docCount = allChunks.length;
  const docFreq = new Map<string, number>();

  for (const chunk of allChunks) {
    const unique = new Set(chunk.tokens);
    for (const token of unique) {
      docFreq.set(token, (docFreq.get(token) ?? 0) + 1);
    }
  }

  const avgLen =
    allChunks.reduce((sum, c) => sum + c.tokens.length, 0) / Math.max(1, docCount);
  const k1 = 1.2;
  const b = 0.75;

  const scored: RetrievalChunk[] = allChunks.map((chunk) => {
    let score = 0;
    if (queryTokens.length > 0) {
      const tfMap = new Map<string, number>();
      for (const t of chunk.tokens) {
        tfMap.set(t, (tfMap.get(t) ?? 0) + 1);
      }

      for (const q of queryTokens) {
        const tf = tfMap.get(q) ?? 0;
        if (tf === 0) continue;
        const df = docFreq.get(q) ?? 0;
        const idf = Math.log(1 + (docCount - df + 0.5) / (df + 0.5));
        const norm = tf + k1 * (1 - b + b * (chunk.tokens.length / Math.max(1, avgLen)));
        score += idf * ((tf * (k1 + 1)) / norm);
      }
    }

    return {
      pageNumber: chunk.pageNumber,
      text: chunk.text,
      score,
    };
  });

  const matching = scored
    .filter((c) => c.score > 0)
    .sort((a, bScore) => bScore.score - a.score);

  let selectedPool: RetrievalChunk[] = matching;
  if (selectedPool.length === 0 && BROAD_OVERVIEW_REGEX.test(query)) {
    // For broad overview questions ("main ideas so far"), fall back to recent visited chunks
    selectedPool = [...scored].reverse();
  }

  if (selectedPool.length === 0) {
    return {
      contextText: "",
      sourcePages: [],
      hasEvidence: false,
      eligiblePageCount: eligiblePages.length,
      chunks: [],
    };
  }

  const seenText = new Set<string>();
  const chosen: RetrievalChunk[] = [];
  let totalChars = 0;

  for (const chunk of selectedPool) {
    const normalizedKey = chunk.text.toLowerCase();
    if (seenText.has(normalizedKey)) continue;

    const formatted = `[Page ${chunk.pageNumber}]\n${chunk.text}`;
    const addition = formatted.length + (chosen.length > 0 ? 2 : 0);

    if (chosen.length > 0 && totalChars + addition > maxChars) {
      break;
    }
    if (chosen.length === 0 && addition > maxChars) {
      chosen.push({
        ...chunk,
        text: chunk.text.slice(0, Math.max(200, maxChars - 30)),
      });
      break;
    }

    seenText.add(normalizedKey);
    chosen.push(chunk);
    totalChars += addition;
  }

  // Sort chosen chunks in natural reading order for coherent LLM comprehension
  chosen.sort((a, bChunk) => a.pageNumber - bChunk.pageNumber);

  const sourcePages = Array.from(new Set(chosen.map((c) => c.pageNumber))).sort(
    (a, bPage) => a - bPage
  );
  const contextText = chosen
    .map((c) => `[Page ${c.pageNumber}]\n${c.text}`)
    .join("\n\n");

  return {
    contextText,
    sourcePages,
    hasEvidence: chosen.length > 0,
    eligiblePageCount: eligiblePages.length,
    chunks: chosen,
  };
}
