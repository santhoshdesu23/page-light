import { BULBUL_MAX_CHARS, BULBUL_SAFE_CHUNK_CHARS } from "./voice-config";

function splitOversizedSegment(segment: string, maxChars: number): string[] {
  const result: string[] = [];
  let remaining = segment.trim();

  while (remaining.length > maxChars) {
    let splitIdx = remaining.lastIndexOf(" ", maxChars);
    if (splitIdx < Math.floor(maxChars * 0.4)) {
      splitIdx = maxChars;
    }
    const piece = remaining.slice(0, splitIdx).trim();
    if (piece) result.push(piece);
    remaining = remaining.slice(splitIdx).trim();
  }

  if (remaining) {
    result.push(remaining);
  }
  return result;
}

function splitParagraphIntoSentences(paragraph: string): string[] {
  const parts = paragraph
    .split(/(?<=[.!?।\n])\s+/)
    .map((s) => s.trim())
    .filter(Boolean);
  return parts.length > 0 ? parts : [paragraph];
}

export function chunkTextForSpeech(
  rawText: string,
  maxChars = BULBUL_SAFE_CHUNK_CHARS
): string[] {
  const safeLimit = Math.min(Math.max(100, Math.trunc(maxChars)), BULBUL_MAX_CHARS);
  const normalized = rawText.replace(/\r\n/g, "\n").replace(/\r/g, "\n").trim();
  if (!normalized) return [];

  const paragraphs = normalized
    .split(/\n{2,}/)
    .map((p) => p.replace(/\s*\n\s*/g, " ").trim())
    .filter(Boolean);

  const chunks: string[] = [];
  let current = "";

  const pushCurrent = () => {
    if (current.trim()) {
      chunks.push(current.trim());
      current = "";
    }
  };

  for (const paragraph of paragraphs) {
    if (paragraph.length <= safeLimit) {
      const candidate = current ? `${current}\n\n${paragraph}` : paragraph;
      if (candidate.length <= safeLimit) {
        current = candidate;
      } else {
        pushCurrent();
        current = paragraph;
      }
      continue;
    }

    // Paragraph exceeds limit: split at sentence boundaries
    pushCurrent();
    const sentences = splitParagraphIntoSentences(paragraph);
    for (const sentence of sentences) {
      if (sentence.length <= safeLimit) {
        const candidate = current ? `${current} ${sentence}` : sentence;
        if (candidate.length <= safeLimit) {
          current = candidate;
        } else {
          pushCurrent();
          current = sentence;
        }
      } else {
        pushCurrent();
        const pieces = splitOversizedSegment(sentence, safeLimit);
        for (const piece of pieces) {
          chunks.push(piece);
        }
      }
    }
    pushCurrent();
  }

  pushCurrent();
  return chunks;
}
