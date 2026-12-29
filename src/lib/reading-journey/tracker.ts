import type { BookDocument } from "@/lib/books/types";
import type { ReadingCoachSession, SavedVocabulary } from "@/lib/reading-coach/types";
import type {
  ReadingAchievement,
  ReadingActivity,
  ReadingGoal,
  StreakSummary,
  WeeklyReport,
} from "./types";

export const DEFAULT_READING_GOAL: ReadingGoal = {
  key: "reading_goal",
  dailyPagesGoal: 10,
  dailyMinutesGoal: 15,
  updatedAt: new Date(0).toISOString(),
};

export const INACTIVITY_TIMEOUT_MS = 120_000; // 2 minutes

export function getLocalDateKey(date: Date = new Date()): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, "0");
  const d = String(date.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

export function addDaysLocal(dateKey: string, deltaDays: number): string {
  const [y, m, d] = dateKey.split("-").map(Number);
  const dt = new Date(y, m - 1, d + deltaDays);
  return getLocalDateKey(dt);
}

export function isGoalMet(
  activity: ReadingActivity,
  goal: ReadingGoal
): boolean {
  const pagesMet = activity.pagesCount >= goal.dailyPagesGoal;
  const minutesMet =
    typeof goal.dailyMinutesGoal === "number" &&
    goal.dailyMinutesGoal > 0 &&
    Math.floor(activity.activeSeconds / 60) >= goal.dailyMinutesGoal;
  return pagesMet || minutesMet;
}

export function recordDailyPageActivity(
  existing: ReadingActivity | null,
  bookId: string,
  pageNumber: number,
  goal: ReadingGoal,
  now: Date = new Date()
): ReadingActivity {
  const dateKey = getLocalDateKey(now);
  const base: ReadingActivity = existing ?? {
    date: dateKey,
    pagesByBook: {},
    pagesCount: 0,
    activeSeconds: 0,
    goalCompleted: false,
    lastActiveAt: now.toISOString(),
  };

  const prevPages = base.pagesByBook[bookId] ?? [];
  const nextPages = prevPages.includes(pageNumber)
    ? prevPages
    : [...prevPages, pageNumber];

  const nextPagesByBook = {
    ...base.pagesByBook,
    [bookId]: nextPages,
  };

  const totalUniquePages = Object.values(nextPagesByBook).reduce(
    (sum, arr) => sum + arr.length,
    0
  );

  const updated: ReadingActivity = {
    ...base,
    pagesByBook: nextPagesByBook,
    pagesCount: totalUniquePages,
    lastActiveAt: now.toISOString(),
  };

  return {
    ...updated,
    goalCompleted: isGoalMet(updated, goal),
  };
}

export function recordActiveReadingTick(
  existing: ReadingActivity | null,
  elapsedSeconds: number,
  goal: ReadingGoal,
  now: Date = new Date()
): ReadingActivity {
  const dateKey = getLocalDateKey(now);
  const boundedSeconds = Math.max(0, Math.min(elapsedSeconds, 120));
  const base: ReadingActivity = existing ?? {
    date: dateKey,
    pagesByBook: {},
    pagesCount: 0,
    activeSeconds: 0,
    goalCompleted: false,
    lastActiveAt: now.toISOString(),
  };

  const updated: ReadingActivity = {
    ...base,
    activeSeconds: base.activeSeconds + boundedSeconds,
    lastActiveAt: now.toISOString(),
  };

  return {
    ...updated,
    goalCompleted: isGoalMet(updated, goal),
  };
}

export function computeReadingStreaks(
  activities: ReadingActivity[],
  todayKey: string = getLocalDateKey()
): StreakSummary {
  const activeDates = activities
    .filter((a) => a.pagesCount > 0 || a.activeSeconds >= 30)
    .map((a) => a.date);
  const dateSet = new Set(activeDates);

  const completedGoalsCount = activities.filter((a) => a.goalCompleted).length;
  const totalReadingDays = dateSet.size;

  if (dateSet.size === 0) {
    return {
      currentStreak: 0,
      longestStreak: 0,
      totalReadingDays: 0,
      completedGoalsCount,
    };
  }

  // Current streak: count backwards from today (or yesterday if today has no activity yet)
  let currentStreak = 0;
  let cursor = dateSet.has(todayKey) ? todayKey : addDaysLocal(todayKey, -1);
  while (dateSet.has(cursor)) {
    currentStreak += 1;
    cursor = addDaysLocal(cursor, -1);
  }

  // Longest streak across all sorted unique dates
  const sorted = Array.from(dateSet).sort();
  let longestStreak = 0;
  let run = 0;
  for (let i = 0; i < sorted.length; i++) {
    if (i === 0 || addDaysLocal(sorted[i - 1], 1) === sorted[i]) {
      run += 1;
    } else {
      run = 1;
    }
    if (run > longestStreak) longestStreak = run;
  }

  return {
    currentStreak,
    longestStreak,
    totalReadingDays,
    completedGoalsCount,
  };
}

export function buildWeeklyReport(
  activities: ReadingActivity[],
  books: BookDocument[],
  vocab: SavedVocabulary[],
  coachSessions: ReadingCoachSession[],
  todayKey: string = getLocalDateKey()
): WeeklyReport {
  const startKey = addDaysLocal(todayKey, -6);
  const weekActivities = activities.filter(
    (a) => a.date >= startKey && a.date <= todayKey
  );

  const bookPageCounts: Record<string, number> = {};
  let pagesCompleted = 0;
  let activeSeconds = 0;
  let goalsCompleted = 0;
  let readingDays = 0;

  for (const act of weekActivities) {
    if (act.pagesCount > 0 || act.activeSeconds >= 30) {
      readingDays += 1;
    }
    pagesCompleted += act.pagesCount;
    activeSeconds += act.activeSeconds;
    if (act.goalCompleted) goalsCompleted += 1;
    for (const [bookId, pages] of Object.entries(act.pagesByBook)) {
      bookPageCounts[bookId] = (bookPageCounts[bookId] ?? 0) + pages.length;
    }
  }

  let mostReadBookId: string | null = null;
  let maxPages = 0;
  for (const [bId, count] of Object.entries(bookPageCounts)) {
    if (count > maxPages) {
      maxPages = count;
      mostReadBookId = bId;
    }
  }

  const mostReadBookTitle =
    mostReadBookId
      ? books.find((b) => b.id === mostReadBookId)?.title ?? null
      : null;

  const weekVocab = vocab.filter(
    (v) => v.savedAt.slice(0, 10) >= startKey
  );
  const weekCoach = coachSessions.filter(
    (s) => s.createdAt.slice(0, 10) >= startKey
  );

  const coachAverageScore =
    weekCoach.length > 0
      ? Math.round(
          (weekCoach.reduce(
            (sum, s) =>
              sum + (s.totalQuestions > 0 ? (s.score / s.totalQuestions) * 100 : 0),
            0
          ) /
            weekCoach.length)
        )
      : null;

  return {
    readingDays,
    pagesCompleted,
    activeMinutes: Math.round(activeSeconds / 60),
    goalsCompleted,
    mostReadBookTitle,
    newVocabularyCount: weekVocab.length,
    coachAverageScore,
  };
}

export function computeAchievements(params: {
  books: BookDocument[];
  streaks: StreakSummary;
  vocabCount: number;
  coachSessions: ReadingCoachSession[];
  usedMultilingual: boolean;
}): ReadingAchievement[] {
  const completedBooks = params.books.filter(
    (b) => b.readingProgress.percentage >= 100
  ).length;
  const totalPagesRead = params.books.reduce(
    (sum, b) => sum + b.readingProgress.currentPage,
    0
  );
  const highCoachScore = params.coachSessions.some(
    (s) => s.totalQuestions > 0 && s.score / s.totalQuestions >= 0.8
  );

  return [
    {
      id: "first-chapter",
      title: "First Chapter",
      description: "Read at least 3 pages in PageLight.",
      unlocked: totalPagesRead >= 3 || params.streaks.totalReadingDays >= 1,
    },
    {
      id: "three-day-streak",
      title: "Three-Day Streak",
      description: "Read on 3 consecutive days.",
      unlocked: params.streaks.longestStreak >= 3,
    },
    {
      id: "seven-day-reader",
      title: "Seven-Day Reader",
      description: "Build a 7-day reading streak.",
      unlocked: params.streaks.longestStreak >= 7,
    },
    {
      id: "first-completed-book",
      title: "First Completed Book",
      description: "Finish 100% of an imported book or story.",
      unlocked: completedBooks >= 1,
    },
    {
      id: "vocab-explorer",
      title: "Vocabulary Explorer",
      description: "Save 5 vocabulary words from Reading Coach.",
      unlocked: params.vocabCount >= 5,
    },
    {
      id: "coach-champion",
      title: "Reading Coach Champion",
      description: "Score 80% or higher in a Reading Coach session.",
      unlocked: highCoachScore,
    },
    {
      id: "multilingual-reader",
      title: "Multilingual Reader",
      description: "Explore PageLight in an Indian language.",
      unlocked: params.usedMultilingual,
    },
  ];
}
