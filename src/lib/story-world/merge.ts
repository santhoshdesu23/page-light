import { SarvamError } from "@/lib/sarvam/types";
import type {
  RelationshipKind,
  StoryWorldCharacter,
  StoryWorldEvent,
  StoryWorldPlace,
  StoryWorldRecord,
  StoryWorldRelationship,
} from "./types";

const VALID_REL_KINDS = new Set<RelationshipKind>([
  "friend",
  "family",
  "rival",
  "enemy",
  "ally",
  "mentor",
  "other",
]);

function slug(value: string): string {
  return value.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
}

function uniqueNums(arr: number[]): number[] {
  return Array.from(new Set(arr.filter((n) => Number.isFinite(n) && n >= 1))).sort(
    (a, b) => a - b
  );
}

function uniqueStrings(arr: string[]): string[] {
  const seen = new Set<string>();
  const out: string[] = [];
  for (const s of arr) {
    const trimmed = s.trim();
    if (!trimmed) continue;
    const key = trimmed.toLowerCase();
    if (!seen.has(key)) {
      seen.add(key);
      out.push(trimmed);
    }
  }
  return out;
}

export function validateStoryWorldPayload(
  raw: unknown,
  fallbackPage: number,
  sectionTitle: string
): {
  characters: StoryWorldCharacter[];
  relationships: StoryWorldRelationship[];
  events: StoryWorldEvent[];
  places: StoryWorldPlace[];
} {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) {
    throw new SarvamError(
      "INVALID_RESPONSE",
      "Story World Explorer received an invalid response.",
      502
    );
  }

  const record = raw as Record<string, unknown>;

  const characters: StoryWorldCharacter[] = Array.isArray(record.characters)
    ? record.characters
        .map((c) => {
          const item = c as Record<string, unknown>;
          const name = typeof item?.name === "string" ? item.name.trim() : "";
          const description =
            typeof item?.description === "string" ? item.description.trim() : "";
          if (!name || !description) return null;
          const pages = Array.isArray(item.sourcePages)
            ? uniqueNums(item.sourcePages.filter((n): n is number => typeof n === "number"))
            : [fallbackPage];
          const firstAppearancePage =
            typeof item.firstAppearancePage === "number" &&
            item.firstAppearancePage >= 1
              ? Math.floor(item.firstAppearancePage)
              : pages[0] ?? fallbackPage;
          return {
            id: `char-${slug(name) || "entity"}`,
            name,
            description,
            role:
              typeof item.role === "string" && item.role.trim()
                ? item.role.trim()
                : "Character",
            traits: Array.isArray(item.traits)
              ? uniqueStrings(
                  item.traits.filter((t): t is string => typeof t === "string")
                )
              : [],
            actions: Array.isArray(item.actions)
              ? uniqueStrings(
                  item.actions.filter((a): a is string => typeof a === "string")
                )
              : [],
            firstAppearancePage,
            sourcePages: pages.length > 0 ? pages : [fallbackPage],
          };
        })
        .filter((c): c is StoryWorldCharacter => c !== null)
    : [];

  const relationships: StoryWorldRelationship[] = Array.isArray(
    record.relationships
  )
    ? record.relationships
        .map((r) => {
          const item = r as Record<string, unknown>;
          const from = typeof item?.from === "string" ? item.from.trim() : "";
          const to = typeof item?.to === "string" ? item.to.trim() : "";
          const description =
            typeof item?.description === "string" ? item.description.trim() : "";
          if (!from || !to) return null;
          const kind = VALID_REL_KINDS.has(item.type as RelationshipKind)
            ? (item.type as RelationshipKind)
            : "other";
          const pages = Array.isArray(item.sourcePages)
            ? uniqueNums(item.sourcePages.filter((n): n is number => typeof n === "number"))
            : [fallbackPage];
          return {
            id: `rel-${slug(from)}-${slug(to)}`,
            from,
            to,
            type: kind,
            description: description || `${from} & ${to}`,
            sourcePages: pages.length > 0 ? pages : [fallbackPage],
          };
        })
        .filter((r): r is StoryWorldRelationship => r !== null)
    : [];

  const events: StoryWorldEvent[] = Array.isArray(record.events)
    ? record.events
        .map((e, idx) => {
          const item = e as Record<string, unknown>;
          const title = typeof item?.title === "string" ? item.title.trim() : "";
          const explanation =
            typeof item?.explanation === "string" ? item.explanation.trim() : "";
          if (!title || !explanation) return null;
          const sourcePage =
            typeof item.sourcePage === "number" && item.sourcePage >= 1
              ? Math.floor(item.sourcePage)
              : fallbackPage;
          return {
            id: `evt-${sourcePage}-${slug(title) || idx}`,
            title,
            explanation,
            characters: Array.isArray(item.characters)
              ? uniqueStrings(
                  item.characters.filter((c): c is string => typeof c === "string")
                )
              : [],
            sectionTitle:
              typeof item.sectionTitle === "string" && item.sectionTitle.trim()
                ? item.sectionTitle.trim()
                : sectionTitle,
            sourcePage,
          };
        })
        .filter((e): e is StoryWorldEvent => e !== null)
    : [];

  const places: StoryWorldPlace[] = Array.isArray(record.places)
    ? record.places
        .map((p) => {
          const item = p as Record<string, unknown>;
          const name = typeof item?.name === "string" ? item.name.trim() : "";
          const description =
            typeof item?.description === "string" ? item.description.trim() : "";
          if (!name || !description) return null;
          const pages = Array.isArray(item.sourcePages)
            ? uniqueNums(item.sourcePages.filter((n): n is number => typeof n === "number"))
            : [fallbackPage];
          return {
            id: `place-${slug(name) || "loc"}`,
            name,
            description,
            associatedCharacters: Array.isArray(item.associatedCharacters)
              ? uniqueStrings(
                  item.associatedCharacters.filter(
                    (c): c is string => typeof c === "string"
                  )
                )
              : [],
            sourcePages: pages.length > 0 ? pages : [fallbackPage],
          };
        })
        .filter((p): p is StoryWorldPlace => p !== null)
    : [];

  return { characters, relationships, events, places };
}

export function mergeStoryWorldRecords(
  existing: StoryWorldRecord,
  incoming: {
    characters: StoryWorldCharacter[];
    relationships: StoryWorldRelationship[];
    events: StoryWorldEvent[];
    places: StoryWorldPlace[];
    extractedPages: number[];
  }
): StoryWorldRecord {
  const charMap = new Map<string, StoryWorldCharacter>();
  for (const c of existing.characters) {
    charMap.set(c.name.toLowerCase(), c);
  }
  for (const c of incoming.characters) {
    const key = c.name.toLowerCase();
    const prev = charMap.get(key);
    if (!prev) {
      charMap.set(key, c);
    } else {
      charMap.set(key, {
        ...prev,
        description: c.description.length > prev.description.length ? c.description : prev.description,
        role: c.role || prev.role,
        traits: uniqueStrings([...prev.traits, ...c.traits]),
        actions: uniqueStrings([...prev.actions, ...c.actions]),
        firstAppearancePage: Math.min(prev.firstAppearancePage, c.firstAppearancePage),
        sourcePages: uniqueNums([...prev.sourcePages, ...c.sourcePages]),
      });
    }
  }

  const relMap = new Map<string, StoryWorldRelationship>();
  for (const r of existing.relationships) {
    relMap.set(`${r.from.toLowerCase()}::${r.to.toLowerCase()}`, r);
  }
  for (const r of incoming.relationships) {
    const key = `${r.from.toLowerCase()}::${r.to.toLowerCase()}`;
    const prev = relMap.get(key);
    if (!prev) {
      relMap.set(key, r);
    } else {
      relMap.set(key, {
        ...prev,
        type: r.type !== "other" ? r.type : prev.type,
        description: r.description.length > prev.description.length ? r.description : prev.description,
        sourcePages: uniqueNums([...prev.sourcePages, ...r.sourcePages]),
      });
    }
  }

  const eventMap = new Map<string, StoryWorldEvent>();
  for (const e of existing.events) {
    eventMap.set(`${e.sourcePage}::${e.title.toLowerCase()}`, e);
  }
  for (const e of incoming.events) {
    const key = `${e.sourcePage}::${e.title.toLowerCase()}`;
    if (!eventMap.has(key)) {
      eventMap.set(key, e);
    }
  }
  const mergedEvents = Array.from(eventMap.values()).sort(
    (a, b) => a.sourcePage - b.sourcePage
  );

  const placeMap = new Map<string, StoryWorldPlace>();
  for (const p of existing.places) {
    placeMap.set(p.name.toLowerCase(), p);
  }
  for (const p of incoming.places) {
    const key = p.name.toLowerCase();
    const prev = placeMap.get(key);
    if (!prev) {
      placeMap.set(key, p);
    } else {
      placeMap.set(key, {
        ...prev,
        description: p.description.length > prev.description.length ? p.description : prev.description,
        associatedCharacters: uniqueStrings([
          ...prev.associatedCharacters,
          ...p.associatedCharacters,
        ]),
        sourcePages: uniqueNums([...prev.sourcePages, ...p.sourcePages]),
      });
    }
  }

  return {
    ...existing,
    characters: Array.from(charMap.values()),
    relationships: Array.from(relMap.values()),
    events: mergedEvents,
    places: Array.from(placeMap.values()),
    extractedPages: uniqueNums([...existing.extractedPages, ...incoming.extractedPages]),
    updatedAt: new Date().toISOString(),
  };
}
