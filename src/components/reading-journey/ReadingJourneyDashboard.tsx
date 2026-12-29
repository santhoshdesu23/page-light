"use client";

import { useMemo, useState, useSyncExternalStore } from "react";
import {
  Award,
  BookOpen,
  Calendar as CalendarIcon,
  CheckCircle2,
  Clock,
  Flame,
  Target,
  TrendingUp,
} from "lucide-react";
import { useI18n } from "@/components/i18n/I18nProvider";
import type { BookDocument } from "@/lib/books/types";
import type { ReadingCoachSession, SavedVocabulary } from "@/lib/reading-coach/types";
import {
  addDaysLocal,
  buildWeeklyReport,
  computeAchievements,
  computeReadingStreaks,
  getLocalDateKey,
} from "@/lib/reading-journey/tracker";
import type { ReadingActivity, ReadingGoal } from "@/lib/reading-journey/types";

interface ReadingJourneyDashboardProps {
  books: BookDocument[];
  activities: ReadingActivity[];
  goal: ReadingGoal;
  vocab: SavedVocabulary[];
  coachSessions: ReadingCoachSession[];
  onSaveGoal: (nextGoal: ReadingGoal) => void;
}

const PAGE_GOAL_PRESETS = [5, 10, 15, 20];
const MINUTE_GOAL_PRESETS = [10, 15, 20, 30];
const emptySubscribe = () => () => {};

export function ReadingJourneyDashboard({
  books,
  activities,
  goal,
  vocab,
  coachSessions,
  onSaveGoal,
}: ReadingJourneyDashboardProps) {
  const { languagePreferences } = useI18n();
  const todayKey = useSyncExternalStore(
    emptySubscribe,
    () => getLocalDateKey(),
    () => ""
  );
  const [selectedDayOverride, setSelectedDayOverride] = useState<string | null>(
    null
  );
  const selectedDayKey = selectedDayOverride ?? todayKey;
  const [customPagesInput, setCustomPagesInput] = useState<string>(
    String(goal.dailyPagesGoal)
  );

  const streaks = useMemo(
    () =>
      todayKey
        ? computeReadingStreaks(activities, todayKey)
        : {
            currentStreak: 0,
            longestStreak: 0,
            totalReadingDays: 0,
            completedGoalsCount: 0,
          },
    [activities, todayKey]
  );

  // Celebrate real streak increases / milestones (1, 3, 7, 30) once per day in sessionStorage
  const streakCelebration = useMemo(() => {
    if (!todayKey || streaks.currentStreak <= 0) return false;
    if (typeof window === "undefined") return false;
    try {
      const seenKey = `pagelight:streak-celebrated:${todayKey}:${streaks.currentStreak}`;
      if (!window.sessionStorage.getItem(seenKey)) {
        window.sessionStorage.setItem(seenKey, "1");
        return true;
      }
    } catch {
      return false;
    }
    return false;
  }, [todayKey, streaks.currentStreak]);

  const milestoneLabel =
    streaks.currentStreak >= 30
      ? "30-Day Milestone!"
      : streaks.currentStreak >= 7
        ? "7-Day Milestone!"
        : streaks.currentStreak >= 3
          ? "3-Day Streak!"
          : streaks.currentStreak === 1
            ? "First Reading Day!"
            : null;

  const weeklyReport = useMemo(
    () =>
      todayKey
        ? buildWeeklyReport(activities, books, vocab, coachSessions, todayKey)
        : {
            readingDays: 0,
            pagesCompleted: 0,
            activeMinutes: 0,
            goalsCompleted: 0,
            mostReadBookTitle: null,
            newVocabularyCount: 0,
            coachAverageScore: null,
          },
    [activities, books, vocab, coachSessions, todayKey]
  );

  const achievements = useMemo(
    () =>
      computeAchievements({
        books,
        streaks,
        vocabCount: vocab.length,
        coachSessions,
        usedMultilingual:
          languagePreferences.appLanguage !== "en-IN" ||
          languagePreferences.aiResponseLanguage !== "en-IN",
      }),
    [
      books,
      streaks,
      vocab.length,
      coachSessions,
      languagePreferences.appLanguage,
      languagePreferences.aiResponseLanguage,
    ]
  );

  const activityByDate = useMemo(
    () => new Map(activities.map((a) => [a.date, a])),
    [activities]
  );

  const calendarDays = useMemo(() => {
    if (!todayKey) return [];
    const days: string[] = [];
    for (let i = 27; i >= 0; i--) {
      days.push(addDaysLocal(todayKey, -i));
    }
    return days;
  }, [todayKey]);

  const selectedActivity = activityByDate.get(selectedDayKey) ?? null;
  const activeBooks = books.filter((b) => !b.archived);
  const currentlyReading = activeBooks.filter(
    (b) => b.readingProgress.percentage > 0 && b.readingProgress.percentage < 100
  ).length;
  const completedBooks = books.filter(
    (b) => b.readingProgress.percentage >= 100
  ).length;
  const totalActiveMinutes = Math.round(
    activities.reduce((sum, a) => sum + a.activeSeconds, 0) / 60
  );
  const totalPagesRead = activities.reduce((sum, a) => sum + a.pagesCount, 0);

  return (
    <section
      id="reading-journey"
      aria-labelledby="reading-journey-heading"
      className="mx-auto w-full max-w-5xl px-4 pb-10 sm:px-6"
    >
      <div className="space-y-6 rounded-2xl border border-[var(--pl-border)] bg-[var(--pl-surface)] p-5 shadow-xs sm:p-8">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[var(--pl-border)] pb-4">
          <div>
            <div className="flex items-center gap-2">
              <TrendingUp
                className="h-5 w-5 text-[var(--pl-accent)]"
                aria-hidden="true"
              />
              <h2
                id="reading-journey-heading"
                className="text-2xl font-bold tracking-tight text-[var(--pl-fg)]"
              >
                My Reading Journey
              </h2>
            </div>
            <p className="mt-1 text-sm text-[var(--pl-muted)]">
              Track daily goals, real reading streaks, active reading time, and
              weekly milestones.
            </p>
          </div>
          <div
            className={`inline-flex items-center gap-2 rounded-full bg-[var(--pl-accent-soft)] px-3.5 py-1.5 text-xs font-semibold text-[var(--pl-accent)] ${
              streakCelebration ? "pl-streak-animate" : ""
            }`}
          >
            <Flame className="h-4 w-4" aria-hidden="true" />
            <span>
              {streaks.currentStreak} day streak
              {streakCelebration && milestoneLabel ? ` · ${milestoneLabel}` : ""}
            </span>
          </div>
        </div>

        {/* Summary Stats */}
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
          <div className="rounded-xl border border-[var(--pl-border)] bg-[var(--pl-bg)] p-3.5">
            <div className="flex items-center gap-1.5 text-xs text-[var(--pl-muted)]">
              <Flame className="h-3.5 w-3.5 text-[var(--pl-accent)]" />
              <span>Current / Best Streak</span>
            </div>
            <p className="mt-1 text-lg font-bold text-[var(--pl-fg)]">
              {streaks.currentStreak}d{" "}
              <span className="text-xs font-normal text-[var(--pl-muted)]">
                (Best {streaks.longestStreak}d)
              </span>
            </p>
          </div>

          <div className="rounded-xl border border-[var(--pl-border)] bg-[var(--pl-bg)] p-3.5">
            <div className="flex items-center gap-1.5 text-xs text-[var(--pl-muted)]">
              <BookOpen className="h-3.5 w-3.5 text-[var(--pl-accent)]" />
              <span>Books</span>
            </div>
            <p className="mt-1 text-lg font-bold text-[var(--pl-fg)]">
              {currentlyReading} active{" "}
              <span className="text-xs font-normal text-[var(--pl-muted)]">
                · {completedBooks} done
              </span>
            </p>
          </div>

          <div className="rounded-xl border border-[var(--pl-border)] bg-[var(--pl-bg)] p-3.5">
            <div className="flex items-center gap-1.5 text-xs text-[var(--pl-muted)]">
              <Target className="h-3.5 w-3.5 text-[var(--pl-accent)]" />
              <span>Pages / Goals Met</span>
            </div>
            <p className="mt-1 text-lg font-bold text-[var(--pl-fg)]">
              {totalPagesRead}{" "}
              <span className="text-xs font-normal text-[var(--pl-muted)]">
                · {streaks.completedGoalsCount} goals
              </span>
            </p>
          </div>

          <div className="rounded-xl border border-[var(--pl-border)] bg-[var(--pl-bg)] p-3.5">
            <div className="flex items-center gap-1.5 text-xs text-[var(--pl-muted)]">
              <Clock className="h-3.5 w-3.5 text-[var(--pl-accent)]" />
              <span>Active Reading</span>
            </div>
            <p className="mt-1 text-lg font-bold text-[var(--pl-fg)]">
              {totalActiveMinutes} min{" "}
              <span className="text-xs font-normal text-[var(--pl-muted)]">
                ({streaks.totalReadingDays} days)
              </span>
            </p>
          </div>
        </div>

        {/* Daily Goal & Weekly Report */}
        <div className="grid gap-4 lg:grid-cols-2">
          <div className="rounded-xl border border-[var(--pl-border)] bg-[var(--pl-bg)] p-4 space-y-3">
            <h3 className="text-sm font-bold text-[var(--pl-fg)]">
              Daily Reading Goal
            </h3>
            <div className="space-y-2">
              <p className="text-xs text-[var(--pl-muted)]">Pages per day</p>
              <div className="flex flex-wrap items-center gap-1.5">
                {PAGE_GOAL_PRESETS.map((preset) => {
                  const active = goal.dailyPagesGoal === preset;
                  return (
                    <button
                      key={preset}
                      type="button"
                      onClick={() => {
                        setCustomPagesInput(String(preset));
                        onSaveGoal({
                          ...goal,
                          dailyPagesGoal: preset,
                          updatedAt: new Date().toISOString(),
                        });
                      }}
                      className={`rounded-lg px-3 py-1.5 text-xs font-semibold cursor-pointer ${
                        active
                          ? "bg-[var(--pl-accent)] text-[var(--pl-accent-fg)]"
                          : "border border-[var(--pl-border-strong)] bg-[var(--pl-surface)] text-[var(--pl-fg)] hover:bg-[var(--pl-surface-muted)]"
                      }`}
                    >
                      {preset} pages
                    </button>
                  );
                })}
                <div className="flex items-center gap-1">
                  <input
                    type="number"
                    min={1}
                    max={500}
                    aria-label="Custom daily pages goal"
                    value={customPagesInput}
                    onChange={(e) => setCustomPagesInput(e.target.value)}
                    className="w-16 rounded-lg border border-[var(--pl-border-strong)] bg-[var(--pl-surface)] px-2 py-1 text-xs text-[var(--pl-fg)]"
                  />
                  <button
                    type="button"
                    onClick={() => {
                      const val = Math.max(
                        1,
                        Math.min(500, Number(customPagesInput) || 10)
                      );
                      setCustomPagesInput(String(val));
                      onSaveGoal({
                        ...goal,
                        dailyPagesGoal: val,
                        updatedAt: new Date().toISOString(),
                      });
                    }}
                    className="rounded-lg border border-[var(--pl-border-strong)] bg-[var(--pl-surface)] px-2.5 py-1 text-xs font-medium text-[var(--pl-fg)] hover:bg-[var(--pl-surface-muted)] cursor-pointer"
                  >
                    Set
                  </button>
                </div>
              </div>
            </div>

            <div className="space-y-2 pt-1">
              <p className="text-xs text-[var(--pl-muted)]">
                Optional daily time goal
              </p>
              <div className="flex flex-wrap gap-1.5">
                {MINUTE_GOAL_PRESETS.map((mins) => {
                  const active = goal.dailyMinutesGoal === mins;
                  return (
                    <button
                      key={mins}
                      type="button"
                      onClick={() =>
                        onSaveGoal({
                          ...goal,
                          dailyMinutesGoal: mins,
                          updatedAt: new Date().toISOString(),
                        })
                      }
                      className={`rounded-lg px-3 py-1.5 text-xs font-semibold cursor-pointer ${
                        active
                          ? "bg-[var(--pl-accent)] text-[var(--pl-accent-fg)]"
                          : "border border-[var(--pl-border-strong)] bg-[var(--pl-surface)] text-[var(--pl-fg)] hover:bg-[var(--pl-surface-muted)]"
                      }`}
                    >
                      {mins} min
                    </button>
                  );
                })}
              </div>
            </div>
          </div>

          <div className="rounded-xl border border-[var(--pl-border)] bg-[var(--pl-bg)] p-4 space-y-2.5">
            <h3 className="text-sm font-bold text-[var(--pl-fg)]">
              Weekly Report (Last 7 Days)
            </h3>
            <dl className="grid grid-cols-2 gap-2 text-xs">
              <div>
                <dt className="text-[var(--pl-muted)]">Reading days</dt>
                <dd className="font-semibold text-[var(--pl-fg)]">
                  {weeklyReport.readingDays} / 7
                </dd>
              </div>
              <div>
                <dt className="text-[var(--pl-muted)]">Pages completed</dt>
                <dd className="font-semibold text-[var(--pl-fg)]">
                  {weeklyReport.pagesCompleted}
                </dd>
              </div>
              <div>
                <dt className="text-[var(--pl-muted)]">Active reading time</dt>
                <dd className="font-semibold text-[var(--pl-fg)]">
                  {weeklyReport.activeMinutes} min
                </dd>
              </div>
              <div>
                <dt className="text-[var(--pl-muted)]">Goals completed</dt>
                <dd className="font-semibold text-[var(--pl-fg)]">
                  {weeklyReport.goalsCompleted}
                </dd>
              </div>
              <div>
                <dt className="text-[var(--pl-muted)]">Vocabulary saved</dt>
                <dd className="font-semibold text-[var(--pl-fg)]">
                  {weeklyReport.newVocabularyCount} words
                </dd>
              </div>
              <div>
                <dt className="text-[var(--pl-muted)]">Coach average</dt>
                <dd className="font-semibold text-[var(--pl-fg)]">
                  {weeklyReport.coachAverageScore !== null
                    ? `${weeklyReport.coachAverageScore}%`
                    : "No sessions yet"}
                </dd>
              </div>
            </dl>
            {weeklyReport.mostReadBookTitle && (
              <p className="text-[11px] text-[var(--pl-muted)]">
                Most-read book:{" "}
                <strong className="text-[var(--pl-fg)]">
                  {weeklyReport.mostReadBookTitle}
                </strong>
              </p>
            )}
          </div>
        </div>

        {/* 28-Day Reading Calendar */}
        <div className="rounded-xl border border-[var(--pl-border)] bg-[var(--pl-bg)] p-4 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <CalendarIcon
                className="h-4 w-4 text-[var(--pl-accent)]"
                aria-hidden="true"
              />
              <h3 className="text-sm font-bold text-[var(--pl-fg)]">
                Reading Calendar (Last 28 Days)
              </h3>
            </div>
            <span className="text-[11px] text-[var(--pl-muted)]">
              Click a day to inspect activity
            </span>
          </div>

          <div className="grid grid-cols-7 gap-1.5 sm:grid-cols-14">
            {calendarDays.map((dateKey) => {
              const act = activityByDate.get(dateKey);
              const isSelected = selectedDayKey === dateKey;
              const hasActivity = Boolean(
                act && (act.pagesCount > 0 || act.activeSeconds >= 30)
              );
              const goalDone = Boolean(act?.goalCompleted);

              return (
                <button
                  key={dateKey}
                  type="button"
                  onClick={() => setSelectedDayOverride(dateKey)}
                  aria-label={`Activity for ${dateKey}`}
                  className={`flex flex-col items-center justify-center rounded-lg border py-1.5 text-[10px] transition-colors cursor-pointer ${
                    isSelected
                      ? "ring-2 ring-[var(--pl-accent)] border-[var(--pl-accent)]"
                      : "border-[var(--pl-border)]"
                  } ${
                    goalDone
                      ? "bg-[var(--pl-accent)] text-[var(--pl-accent-fg)] font-bold"
                      : hasActivity
                        ? "bg-[var(--pl-accent-soft)] text-[var(--pl-fg)] font-semibold"
                        : "bg-[var(--pl-surface)] text-[var(--pl-muted)]"
                  }`}
                >
                  <span>{dateKey.slice(8)}</span>
                  {goalDone && <CheckCircle2 className="h-2.5 w-2.5 mt-0.5" />}
                </button>
              );
            })}
          </div>

          <div className="rounded-lg border border-[var(--pl-border)] bg-[var(--pl-surface)] px-3 py-2 text-xs text-[var(--pl-fg)]">
            <strong>{selectedDayKey}:</strong>{" "}
            {selectedActivity ? (
              <span>
                {selectedActivity.pagesCount} pages read ·{" "}
                {Math.round(selectedActivity.activeSeconds / 60)} min active ·{" "}
                {selectedActivity.goalCompleted
                  ? "Daily goal completed!"
                  : "In progress"}
              </span>
            ) : (
              <span className="text-[var(--pl-muted)]">
                No reading activity recorded on this day.
              </span>
            )}
          </div>
        </div>

        {/* Achievements */}
        <div className="space-y-2.5">
          <div className="flex items-center gap-2">
            <Award
              className="h-4 w-4 text-[var(--pl-accent)]"
              aria-hidden="true"
            />
            <h3 className="text-sm font-bold text-[var(--pl-fg)]">
              Reading Achievements
            </h3>
          </div>
          <div className="grid gap-2.5 sm:grid-cols-2 lg:grid-cols-4">
            {achievements.map((ach) => (
              <div
                key={ach.id}
                className={`rounded-xl border p-3 text-xs ${
                  ach.unlocked
                    ? "border-[var(--pl-accent)] bg-[var(--pl-accent-soft)] text-[var(--pl-fg)]"
                    : "border-[var(--pl-border)] bg-[var(--pl-bg)] text-[var(--pl-muted)] opacity-75"
                }`}
              >
                <div className="flex items-center justify-between gap-1">
                  <span className="font-bold">{ach.title}</span>
                  {ach.unlocked && (
                    <CheckCircle2 className="h-3.5 w-3.5 text-[var(--pl-accent)]" />
                  )}
                </div>
                <p className="mt-1 text-[11px]">{ach.description}</p>
              </div>
            ))}
          </div>
        </div>
      </div>
    </section>
  );
}
