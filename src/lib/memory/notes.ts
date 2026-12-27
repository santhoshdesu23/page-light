import type { ConceptNote } from "./types";

export interface IncomingConceptItem {
  name: string;
  kind: "concept" | "character";
  description: string;
}

export function parseConceptNotesFromAiText(text: string): IncomingConceptItem[] {
  const lines = text
    .split(/\n+/)
    .map((line) => line.trim())
    .filter(Boolean);

  const items: IncomingConceptItem[] = [];
  for (const line of lines) {
    const cleaned = line.replace(/^[-*•\d.)\s]+/, "").trim();
    const match = cleaned.match(
      /^(?:\[(concept|character)\]\s*)?([^:–-]{2,60})\s*[:–-]\s*(.+)$/i
    );
    if (!match) continue;

    const rawKind = (match[1] ?? "concept").toLowerCase();
    const kind: "concept" | "character" =
      rawKind === "character" ? "character" : "concept";
    const name = match[2].replace(/[*_`]/g, "").trim();
    const description = match[3].trim();

    if (name && description) {
      items.push({ name, kind, description });
    }
  }

  return items;
}

export function mergeConceptNotes(
  existingNotes: ConceptNote[],
  incoming: IncomingConceptItem[],
  sourcePages: number[],
  now = new Date().toISOString()
): ConceptNote[] {
  const next = [...existingNotes];

  for (const item of incoming) {
    const key = item.name.toLowerCase().trim();
    if (!key) continue;

    const existingIdx = next.findIndex(
      (note) => note.name.toLowerCase().trim() === key
    );

    if (existingIdx >= 0) {
      const prev = next[existingIdx];
      const mergedPages = Array.from(
        new Set([...prev.sourcePages, ...sourcePages])
      ).sort((a, b) => a - b);

      next[existingIdx] = {
        ...prev,
        kind: item.kind,
        description:
          item.description.length > prev.description.length
            ? item.description
            : prev.description,
        sourcePages: mergedPages,
        updatedAt: now,
      };
    } else {
      next.push({
        id:
          typeof crypto !== "undefined" && typeof crypto.randomUUID === "function"
            ? crypto.randomUUID()
            : `note-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
        name: item.name,
        kind: item.kind,
        description: item.description,
        sourcePages: [...sourcePages].sort((a, b) => a - b),
        updatedAt: now,
      });
    }
  }

  return next;
}

export function deleteConceptNote(
  notes: ConceptNote[],
  noteId: string
): ConceptNote[] {
  return notes.filter((n) => n.id !== noteId);
}
