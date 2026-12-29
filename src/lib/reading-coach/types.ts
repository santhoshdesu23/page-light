import type { PageLightLanguageCode } from "@/lib/i18n/types";

export type CoachQuestionType =
  | "multiple_choice"
  | "short_answer"
  | "vocabulary"
  | "concept";

export interface CoachQuestion {
  id: string;
  type: CoachQuestionType;
  topic: string;
  question: string;
  options?: string[];
  correctAnswer: string;
  explanation: string;
  relevantPassage: string;
  sourcePage: number;
}

export interface CoachVocabularyItem {
  id: string;
  word: string;
  simpleMeaning: string;
  translatedMeaning: string;
  exampleSentence: string;
  sourcePage: number;
}

export interface SavedVocabulary extends CoachVocabularyItem {
  bookId: string;
  bookTitle: string;
  languageCode: PageLightLanguageCode;
  savedAt: string;
}

export interface ReadingCoachSession {
  id: string;
  bookId: string;
  sectionId: string;
  sectionTitle: string;
  languageCode: PageLightLanguageCode;
  questions: CoachQuestion[];
  userAnswers: Record<string, string>;
  score: number;
  totalQuestions: number;
  topicsUnderstood: string[];
  topicsToRevisit: string[];
  encouragingFeedback: string;
  recommendedNextAction: string;
  createdAt: string;
}
