export interface ReadingGoal {
  key: "reading_goal";
  dailyPagesGoal: number;
  dailyMinutesGoal?: number;
  updatedAt: string;
}

export interface ReadingActivity {
  /** Local calendar date YYYY-MM-DD */
  date: string;
  /** Map of bookId -> unique page numbers read on this date */
  pagesByBook: Record<string, number[]>;
  pagesCount: number;
  activeSeconds: number;
  goalCompleted: boolean;
  lastActiveAt: string;
}

export interface ReadingAchievement {
  id: string;
  title: string;
  description: string;
  unlocked: boolean;
}

export interface WeeklyReport {
  readingDays: number;
  pagesCompleted: number;
  activeMinutes: number;
  goalsCompleted: number;
  mostReadBookTitle: string | null;
  newVocabularyCount: number;
  coachAverageScore: number | null;
}

export interface StreakSummary {
  currentStreak: number;
  longestStreak: number;
  totalReadingDays: number;
  completedGoalsCount: number;
}
