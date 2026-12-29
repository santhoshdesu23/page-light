import { SarvamError } from "@/lib/sarvam/types";
import type {
  CoachQuestion,
  CoachQuestionType,
  CoachVocabularyItem,
} from "./types";

export interface RawCoachPayload {
  questions?: unknown;
  vocabulary?: unknown;
  recommendedNextAction?: unknown;
}

export interface ValidatedCoachPayload {
  questions: CoachQuestion[];
  vocabulary: CoachVocabularyItem[];
  recommendedNextAction: string;
}

const VALID_TYPES = new Set<CoachQuestionType>([
  "multiple_choice",
  "short_answer",
  "vocabulary",
  "concept",
]);

export function validateCoachPayload(
  raw: unknown,
  fallbackPage: number
): ValidatedCoachPayload {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) {
    throw new SarvamError(
      "INVALID_RESPONSE",
      "Reading Coach received an invalid response structure.",
      502
    );
  }

  const record = raw as RawCoachPayload;
  if (!Array.isArray(record.questions) || record.questions.length === 0) {
    throw new SarvamError(
      "INVALID_RESPONSE",
      "Reading Coach did not return any valid questions.",
      502
    );
  }

  const questions: CoachQuestion[] = [];
  for (let i = 0; i < Math.min(record.questions.length, 5); i++) {
    const item = record.questions[i] as Record<string, unknown> | null;
    if (!item || typeof item !== "object") continue;

    const qText = typeof item.question === "string" ? item.question.trim() : "";
    const correctAnswer =
      typeof item.correctAnswer === "string" ? item.correctAnswer.trim() : "";
    const explanation =
      typeof item.explanation === "string" ? item.explanation.trim() : "";
    const relevantPassage =
      typeof item.relevantPassage === "string"
        ? item.relevantPassage.trim()
        : "";
    const topic =
      typeof item.topic === "string" && item.topic.trim()
        ? item.topic.trim()
        : "Key Idea";
    const type: CoachQuestionType = VALID_TYPES.has(
      item.type as CoachQuestionType
    )
      ? (item.type as CoachQuestionType)
      : "concept";

    if (!qText || !correctAnswer || !explanation) continue;

    const options = Array.isArray(item.options)
      ? item.options
          .filter((o): o is string => typeof o === "string" && o.trim().length > 0)
          .map((o) => o.trim())
      : undefined;

    const sourcePage =
      typeof item.sourcePage === "number" &&
      Number.isFinite(item.sourcePage) &&
      item.sourcePage >= 1
        ? Math.floor(item.sourcePage)
        : fallbackPage;

    questions.push({
      id: `q-${i + 1}`,
      type: type === "multiple_choice" && (!options || options.length < 2)
        ? "short_answer"
        : type,
      topic,
      question: qText,
      ...(options && options.length >= 2 ? { options } : {}),
      correctAnswer,
      explanation,
      relevantPassage: relevantPassage || explanation,
      sourcePage,
    });
  }

  if (questions.length === 0) {
    throw new SarvamError(
      "INVALID_RESPONSE",
      "Reading Coach could not parse valid comprehension questions.",
      502
    );
  }

  const vocabulary: CoachVocabularyItem[] = [];
  if (Array.isArray(record.vocabulary)) {
    for (let i = 0; i < Math.min(record.vocabulary.length, 6); i++) {
      const v = record.vocabulary[i] as Record<string, unknown> | null;
      if (!v || typeof v !== "object") continue;
      const word = typeof v.word === "string" ? v.word.trim() : "";
      const simpleMeaning =
        typeof v.simpleMeaning === "string" ? v.simpleMeaning.trim() : "";
      if (!word || !simpleMeaning) continue;

      vocabulary.push({
        id: `vocab-${i + 1}-${word.toLowerCase().replace(/[^a-z0-9]/g, "")}`,
        word,
        simpleMeaning,
        translatedMeaning:
          typeof v.translatedMeaning === "string" && v.translatedMeaning.trim()
            ? v.translatedMeaning.trim()
            : simpleMeaning,
        exampleSentence:
          typeof v.exampleSentence === "string" ? v.exampleSentence.trim() : "",
        sourcePage:
          typeof v.sourcePage === "number" && v.sourcePage >= 1
            ? Math.floor(v.sourcePage)
            : fallbackPage,
      });
    }
  }

  const recommendedNextAction =
    typeof record.recommendedNextAction === "string" &&
    record.recommendedNextAction.trim()
      ? record.recommendedNextAction.trim()
      : "Continue to the next section when you feel ready, or revisit the highlighted passages above.";

  return {
    questions,
    vocabulary,
    recommendedNextAction,
  };
}

export function isCoachAnswerCorrect(
  question: CoachQuestion,
  userAnswer: string
): boolean {
  const normalizedUser = userAnswer.trim().toLowerCase();
  const normalizedCorrect = question.correctAnswer.trim().toLowerCase();
  if (!normalizedUser) return false;

  if (question.options && question.options.length > 0) {
    return normalizedUser === normalizedCorrect;
  }

  // For open-ended short answer / concept questions, check keyword overlap or direct match
  if (
    normalizedUser === normalizedCorrect ||
    normalizedUser.includes(normalizedCorrect) ||
    normalizedCorrect.includes(normalizedUser)
  ) {
    return normalizedUser.length >= 3;
  }

  const correctTokens = normalizedCorrect
    .split(/\s+/)
    .filter((w) => w.length >= 4);
  if (correctTokens.length === 0) return false;
  const matched = correctTokens.filter((tok) => normalizedUser.includes(tok));
  return matched.length >= Math.max(1, Math.ceil(correctTokens.length * 0.4));
}

export function evaluateCoachSession(
  questions: CoachQuestion[],
  userAnswers: Record<string, string>
): {
  score: number;
  totalQuestions: number;
  topicsUnderstood: string[];
  topicsToRevisit: string[];
  encouragingFeedback: string;
} {
  let score = 0;
  const understood = new Set<string>();
  const revisit = new Set<string>();

  for (const q of questions) {
    const ans = userAnswers[q.id] ?? "";
    if (isCoachAnswerCorrect(q, ans)) {
      score += 1;
      understood.add(q.topic);
    } else {
      revisit.add(q.topic);
    }
  }

  const total = questions.length;
  const ratio = total > 0 ? score / total : 0;
  const encouragingFeedback =
    ratio >= 0.8
      ? "Great comprehension! You have a strong grasp of this section."
      : ratio >= 0.5
        ? "Good progress! Reviewing a couple of passages will make these ideas crystal clear."
        : "Nice effort! Reading is about building understanding step by step—revisit the highlighted passages whenever you like.";

  return {
    score,
    totalQuestions: total,
    topicsUnderstood: Array.from(understood),
    topicsToRevisit: Array.from(revisit),
    encouragingFeedback,
  };
}
