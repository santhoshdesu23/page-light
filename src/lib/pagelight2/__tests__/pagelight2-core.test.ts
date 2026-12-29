import { IDBFactory } from "fake-indexeddb";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { POST as adaptivePost } from "@/app/api/adaptive-reading/route";
import { POST as discussionPost } from "@/app/api/book-discussion/route";
import { POST as coachPost } from "@/app/api/reading-coach/route";
import { POST as storyWorldPost } from "@/app/api/story-world/route";
import {
  BOOKS_DB_NAME,
  deleteBook,
  getBook,
  listBooks,
  saveBook,
} from "@/lib/books/storage";
import type { BookDocument } from "@/lib/books/types";
import {
  evaluateCoachSession,
  isCoachAnswerCorrect,
  validateCoachPayload,
} from "@/lib/reading-coach/schema";
import { listCoachSessions, saveCoachSession } from "@/lib/reading-coach/storage";
import {
  buildWeeklyReport,
  computeAchievements,
  computeReadingStreaks,
  DEFAULT_READING_GOAL,
  recordActiveReadingTick,
  recordDailyPageActivity,
} from "@/lib/reading-journey/tracker";
import {
  mergeStoryWorldRecords,
  validateStoryWorldPayload,
} from "@/lib/story-world/merge";
import { createEmptyStoryWorld } from "@/lib/story-world/storage";

describe("PageLight 2.0 Core Logic, APIs & IndexedDB v4 Migration", () => {
  const originalKey = process.env.SARVAM_API_KEY;

  beforeEach(() => {
    process.env.SARVAM_API_KEY = "test-sarvam-key";
  });

  afterEach(() => {
    process.env.SARVAM_API_KEY = originalKey;
    vi.restoreAllMocks();
  });

  it("validates Reading Coach schema, scores answers, and rejects malformed AI JSON", async () => {
    const validated = validateCoachPayload(
      {
        questions: [
          {
            type: "multiple_choice",
            topic: "Motivation",
            question: "Why did Arjun leave?",
            options: ["To study", "To sleep", "To eat", "To swim"],
            correctAnswer: "To study",
            explanation: "Page 1 states Arjun left to study.",
            relevantPassage: "Arjun left for the university.",
            sourcePage: 1,
          },
          {
            type: "concept",
            topic: "Theme",
            question: "What is the main idea?",
            correctAnswer: "Curiosity drives growth",
            explanation: "His curiosity led him forward.",
            relevantPassage: "Curiosity kept him going.",
            sourcePage: 1,
          },
        ],
        vocabulary: [
          {
            word: "perseverance",
            simpleMeaning: "continuing despite difficulty",
            translatedMeaning: "पట్టుదల",
            exampleSentence: "Perseverance helped him succeed.",
            sourcePage: 1,
          },
        ],
      },
      1
    );

    expect(validated.questions).toHaveLength(2);
    expect(validated.vocabulary).toHaveLength(1);
    expect(isCoachAnswerCorrect(validated.questions[0], "To study")).toBe(true);
    expect(isCoachAnswerCorrect(validated.questions[0], "To sleep")).toBe(false);

    const evalRes = evaluateCoachSession(validated.questions, {
      "q-1": "To study",
      "q-2": "Curiosity drives growth",
    });
    expect(evalRes.score).toBe(2);
    expect(evalRes.totalQuestions).toBe(2);
    expect(evalRes.topicsUnderstood).toContain("Motivation");

    // Malformed AI JSON returns 502 from /api/reading-coach
    vi.spyOn(globalThis, "fetch").mockResolvedValueOnce(
      new Response(
        JSON.stringify({
          choices: [{ message: { content: "Not JSON at all" } }],
        }),
        { status: 200 }
      )
    );
    const badRes = await coachPost(
      new Request("http://localhost/api/reading-coach", {
        method: "POST",
        body: JSON.stringify({
          passage: "This is a long enough passage for Reading Coach testing.",
          language: "en-IN",
        }),
      })
    );
    expect(badRes.status).toBe(502);
  });

  it("tracks Reading Journey goals, deduplicates pages, computes streaks, weekly reports, and achievements", () => {
    const goal = { ...DEFAULT_READING_GOAL, dailyPagesGoal: 2 };
    const day1 = new Date(2026, 11, 27, 10, 0, 0);
    const day2 = new Date(2026, 11, 28, 10, 0, 0);
    const day3 = new Date(2026, 11, 29, 10, 0, 0);

    let act1 = recordDailyPageActivity(null, "book-1", 1, goal, day1);
    act1 = recordDailyPageActivity(act1, "book-1", 1, goal, day1); // duplicate ignored
    expect(act1.pagesCount).toBe(1);
    expect(act1.goalCompleted).toBe(false);

    act1 = recordDailyPageActivity(act1, "book-1", 2, goal, day1);
    act1 = recordActiveReadingTick(act1, 60, goal, day1);
    expect(act1.pagesCount).toBe(2);
    expect(act1.goalCompleted).toBe(true);

    const act2 = recordDailyPageActivity(null, "book-1", 3, goal, day2);
    const act3 = recordDailyPageActivity(null, "book-1", 4, goal, day3);

    const streaks = computeReadingStreaks([act1, act2, act3], "2026-12-29");
    expect(streaks.currentStreak).toBe(3);
    expect(streaks.longestStreak).toBe(3);
    expect(streaks.totalReadingDays).toBe(3);

    const report = buildWeeklyReport(
      [act1, act2, act3],
      [],
      [],
      [],
      "2026-12-29"
    );
    expect(report.readingDays).toBe(3);
    expect(report.pagesCompleted).toBe(4);

    const achievements = computeAchievements({
      books: [],
      streaks,
      vocabCount: 5,
      coachSessions: [],
      usedMultilingual: true,
    });
    expect(
      achievements.find((a) => a.id === "three-day-streak")?.unlocked
    ).toBe(true);
    expect(
      achievements.find((a) => a.id === "vocab-explorer")?.unlocked
    ).toBe(true);
    expect(
      achievements.find((a) => a.id === "multilingual-reader")?.unlocked
    ).toBe(true);
  });

  it("merges Story World entities incrementally without duplicates and handles /api/story-world", async () => {
    const existing = createEmptyStoryWorld("book-1", "en-IN");
    const batch1 = validateStoryWorldPayload(
      {
        characters: [
          {
            name: "Meera",
            description: "An astronomer.",
            role: "Protagonist",
            traits: ["Curious"],
            actions: ["Built a telescope"],
            firstAppearancePage: 1,
            sourcePages: [1],
          },
        ],
        relationships: [
          {
            from: "Meera",
            to: "Kabir",
            type: "friend",
            description: "Childhood friends",
            sourcePages: [1],
          },
        ],
        events: [
          {
            title: "Signal Found",
            explanation: "Meera spotted a signal.",
            characters: ["Meera"],
            sectionTitle: "Ch 1",
            sourcePage: 1,
          },
        ],
        places: [
          {
            name: "Hilltop Observatory",
            description: "Quiet dome above town.",
            associatedCharacters: ["Meera"],
            sourcePages: [1],
          },
        ],
      },
      1,
      "Ch 1"
    );

    const merged1 = mergeStoryWorldRecords(existing, {
      ...batch1,
      extractedPages: [1],
    });
    const merged2 = mergeStoryWorldRecords(merged1, {
      ...batch1,
      extractedPages: [1, 2],
    });

    expect(merged2.characters).toHaveLength(1);
    expect(merged2.relationships).toHaveLength(1);
    expect(merged2.events).toHaveLength(1);
    expect(merged2.places).toHaveLength(1);
    expect(merged2.extractedPages).toEqual([1, 2]);

    vi.spyOn(globalThis, "fetch").mockResolvedValueOnce(
      new Response(
        JSON.stringify({
          choices: [{ message: { content: JSON.stringify(batch1) } }],
        }),
        { status: 200 }
      )
    );
    const apiRes = await storyWorldPost(
      new Request("http://localhost/api/story-world", {
        method: "POST",
        body: JSON.stringify({
          passage: "[Page 1] Meera stood inside the Hilltop Observatory.",
          language: "en-IN",
        }),
      })
    );
    expect(apiRes.status).toBe(200);
  });

  it("handles Adaptive Reading Modes (simple & deep) and Book Discussion roles", async () => {
    vi.spyOn(globalThis, "fetch").mockResolvedValueOnce(
      new Response(
        JSON.stringify({
          model: "sarvam-105b",
          choices: [{ message: { content: "Simple version of the page." } }],
        }),
        { status: 200 }
      )
    );
    const simpleRes = await adaptivePost(
      new Request("http://localhost/api/adaptive-reading", {
        method: "POST",
        body: JSON.stringify({
          text: "Complex philosophical prose.",
          mode: "simple",
          language: "en-IN",
          pageNumber: 1,
        }),
      })
    );
    expect(simpleRes.status).toBe(200);
    const simpleJson = (await simpleRes.json()) as { adaptedText: string };
    expect(simpleJson.adaptedText).toBe("Simple version of the page.");

    vi.spyOn(globalThis, "fetch").mockResolvedValueOnce(
      new Response(
        JSON.stringify({
          choices: [
            {
              message: {
                content: JSON.stringify({
                  starterQuestions: ["Q1?", "Q2?", "Q3?"],
                  openingMessage: "Welcome!",
                }),
              },
            },
          ],
        }),
        { status: 200 }
      )
    );
    const discRes = await discussionPost(
      new Request("http://localhost/api/book-discussion", {
        method: "POST",
        body: JSON.stringify({
          action: "start",
          passage: "Meera decided to share the discovery with the whole town.",
          role: "critical_thinker",
          language: "en-IN",
        }),
      })
    );
    expect(discRes.status).toBe(200);
    const discJson = (await discRes.json()) as { starterQuestions: string[] };
    expect(discJson.starterQuestions).toHaveLength(3);
  });

  it("migrates IndexedDB v3 to v4 safely without losing existing books and cleans up on deleteBook", async () => {
    const customIdb = new IDBFactory();

    // Seed v3 database
    await new Promise<void>((resolve, reject) => {
      const req = customIdb.open(BOOKS_DB_NAME, 3);
      req.onupgradeneeded = () => {
        const db = req.result;
        db.createObjectStore("books", { keyPath: "id" });
        db.createObjectStore("book_memories", { keyPath: "bookId" });
        db.createObjectStore("collections", { keyPath: "id" });
        db.createObjectStore("wishlist", { keyPath: "id" });
      };
      req.onsuccess = () => {
        const db = req.result;
        const tx = db.transaction("books", "readwrite");
        const book: BookDocument = {
          id: "legacy-book-1",
          title: "Legacy Book",
          originalFileName: "legacy.txt",
          format: "txt",
          fileSize: 100,
          importedAt: "2026-12-28T00:00:00Z",
          updatedAt: "2026-12-28T00:00:00Z",
          totalPages: 1,
          pages: [{ pageNumber: 1, content: "Hello world" }],
          readingProgress: {
            currentPage: 1,
            totalPages: 1,
            percentage: 100,
            lastReadAt: "2026-12-28T00:00:00Z",
          },
          bookmarks: [],
        };
        tx.objectStore("books").put(book);
        tx.oncomplete = () => {
          db.close();
          resolve();
        };
        tx.onerror = () => reject(tx.error);
      };
      req.onerror = () => reject(req.error);
    });

    // Open via v4 storage APIs
    const books = await listBooks(customIdb);
    expect(books).toHaveLength(1);
    expect(books[0].title).toBe("Legacy Book");

    await saveCoachSession(
      {
        id: "coach-1",
        bookId: "legacy-book-1",
        sectionId: "sec-1",
        sectionTitle: "Section 1",
        languageCode: "en-IN",
        questions: [],
        userAnswers: {},
        score: 1,
        totalQuestions: 1,
        topicsUnderstood: ["Intro"],
        topicsToRevisit: [],
        encouragingFeedback: "Great!",
        recommendedNextAction: "Keep going!",
        createdAt: new Date().toISOString(),
      },
      customIdb
    );

    const sessions = await listCoachSessions("legacy-book-1", customIdb);
    expect(sessions).toHaveLength(1);

    await saveBook(books[0], customIdb);
    await deleteBook("legacy-book-1", customIdb);
    expect(await getBook("legacy-book-1", customIdb)).toBeNull();
    expect(await listCoachSessions("legacy-book-1", customIdb)).toHaveLength(0);
  });
});
