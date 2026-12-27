/**
 * The shapes the API answers with. They mirror the view interfaces of the
 * backend, one per module, with the dates as the ISO strings the JSON
 * transport carries.
 */

export interface User {
  id: string;
  email: string;
  displayName: string;
  /** IANA time zone, e.g. `Asia/Shanghai`. */
  timezone: string;
  createdAt: string;
}

export interface TokenPair {
  accessToken: string;
  refreshToken: string;
  /** Seconds until the access token expires. */
  expiresIn: number;
}

export interface SignUpResponse extends TokenPair {
  user: User;
}

export interface Page<T> {
  items: T[];
  total: number;
  page: number;
  pageSize: number;
  totalPages: number;
}

export const GrammarSource = {
  MANUAL: 'MANUAL',
  AI_ASSISTED: 'AI_ASSISTED',
} as const;
export type GrammarSource = (typeof GrammarSource)[keyof typeof GrammarSource];

/**
 * The two shapes an entry can have: a grammar point with a long explanation,
 * or an expression with only its English and its Chinese.
 */
export const EntryKind = {
  GRAMMAR: 'GRAMMAR',
  EXPRESSION: 'EXPRESSION',
} as const;
export type EntryKind = (typeof EntryKind)[keyof typeof EntryKind];

export const ExerciseType = {
  CLOZE: 'CLOZE',
  CHOICE: 'CHOICE',
  CORRECTION: 'CORRECTION',
  TRANSLATION: 'TRANSLATION',
} as const;
export type ExerciseType = (typeof ExerciseType)[keyof typeof ExerciseType];

export const ReviewRating = {
  FORGOT: 'FORGOT',
  HARD: 'HARD',
  GOOD: 'GOOD',
  EASY: 'EASY',
} as const;
export type ReviewRating = (typeof ReviewRating)[keyof typeof ReviewRating];

export const CardStatus = {
  NEW: 'NEW',
  LEARNING: 'LEARNING',
  REVIEW: 'REVIEW',
  MASTERED: 'MASTERED',
} as const;
export type CardStatus = (typeof CardStatus)[keyof typeof CardStatus];

/* ---------- Grammar items ---------- */

export interface GrammarExample {
  id: string;
  sentence: string;
  translation: string;
  note: string | null;
}

export interface GrammarPitfall {
  id: string;
  wrong: string;
  correct: string;
  explanation: string | null;
}

export interface ReviewCardBrief {
  id: string;
  status: CardStatus;
  stage: number;
  nextReviewAt: string;
}

export interface GrammarItem {
  id: string;
  kind: EntryKind;
  title: string;
  category: string;
  tags: string[];
  summary: string;
  /** Markdown. */
  explanation: string;
  /** Markdown. */
  usageNotes: string;
  difficulty: number;
  source: GrammarSource;
  examples: GrammarExample[];
  pitfalls: GrammarPitfall[];
  reviewCard: ReviewCardBrief | null;
  createdAt: string;
  updatedAt: string;
}

export interface FacetCount {
  name: string;
  count: number;
}

export interface GrammarFacets {
  categories: FacetCount[];
  tags: FacetCount[];
  kinds: FacetCount[];
}

export interface ImportFailure {
  /** 1-based position of the row in the file. */
  row: number;
  message: string;
}

export interface ImportResult {
  imported: number;
  failed: ImportFailure[];
}

/* ---------- Review ---------- */

export interface ReviewCard {
  id: string;
  grammarItemId: string;
  stage: number;
  status: CardStatus;
  intervalMinutes: number;
  nextReviewAt: string;
  lastReviewedAt: string | null;
  reviewCount: number;
  lapseCount: number;
}

export interface ReviewGrammarItem {
  id: string;
  kind: EntryKind;
  title: string;
  category: string;
  tags: string[];
  summary: string;
  explanation: string;
  usageNotes: string;
  difficulty: number;
  examples: GrammarExample[];
  pitfalls: GrammarPitfall[];
}

/** A question as the queue shows it: without its answer. */
export interface ExercisePrompt {
  id: string;
  type: ExerciseType;
  prompt: string;
  options: string[];
}

export interface ReviewQueueItem {
  card: ReviewCard;
  isNew: boolean;
  grammarItem: ReviewGrammarItem;
  exercises: ExercisePrompt[];
}

export interface ReviewQueueMeta {
  dueCount: number;
  newCount: number;
  newCardsDeferred: number;
  newStartedToday: number;
  dailyNewLimit: number;
}

export interface ReviewQueue {
  items: ReviewQueueItem[];
  meta: ReviewQueueMeta;
}

export interface ReviewOutcome {
  rating: ReviewRating;
  stageBefore: number;
  stageAfter: number;
  intervalMinutes: number;
  nextReviewAt: string;
  lapsed: boolean;
  mastered: boolean;
}

export interface SubmitReviewResponse {
  card: ReviewCard;
  outcome: ReviewOutcome;
}

/* ---------- Exercises ---------- */

export interface Exercise {
  id: string;
  grammarItemId: string;
  type: ExerciseType;
  prompt: string;
  options: string[];
  answer: string;
  acceptedAnswers: string[];
  explanation: string;
  createdAt: string;
}

export interface AttemptResult {
  exerciseId: string;
  isCorrect: boolean;
  /** The grader's comment, for the types the language model judges. */
  feedback: string | null;
  correctAnswer: string;
  explanation: string;
}

/* ---------- Mistakes ---------- */

export interface Mistake {
  id: string;
  grammarItemId: string;
  grammarItemTitle: string;
  exercise: {
    id: string;
    type: ExerciseType;
    prompt: string;
    options: string[];
    answer: string;
    explanation: string;
  };
  wrongAnswer: string;
  note: string | null;
  resolvedAt: string | null;
  createdAt: string;
  updatedAt: string;
}

/* ---------- Stats ---------- */

export interface StatsOverview {
  items: number;
  cards: { new: number; learning: number; review: number; mastered: number };
  dueNow: number;
  dueToday: number;
  reviewedToday: number;
  streakDays: number;
  /** Share of the last 30 days' reviews rated GOOD or EASY; null without reviews. */
  retention30d: number | null;
  /** Share of the last 30 days' exercise attempts that were right; null without attempts. */
  exerciseAccuracy30d: number | null;
  openMistakes: number;
}

export interface ForecastPoint {
  date: string;
  count: number;
}

export interface RetentionPoint {
  date: string;
  reviews: number;
  remembered: number;
}

export interface CategoryStat {
  category: string;
  total: number;
  new: number;
  learning: number;
  review: number;
  mastered: number;
  due: number;
}

/* ---------- Notifications ---------- */

export interface NotificationSettings {
  enabled: boolean;
  email: string;
  /** A 24-hour time of day, `HH:mm`. */
  notifyAt: string;
  lastSentAt: string | null;
}

/* ---------- AI ---------- */

/** What `POST /ai/grammar-suggestions` answers: a grammar item without its title. */
export interface GrammarSuggestion {
  category: string;
  tags: string[];
  summary: string;
  explanation: string;
  usageNotes: string;
  difficulty: number;
  examples: { sentence: string; translation: string; note?: string }[];
  pitfalls: { wrong: string; correct: string; explanation?: string }[];
}

export interface ExerciseDraft {
  type: ExerciseType;
  prompt: string;
  options: string[];
  answer: string;
  acceptedAnswers: string[];
  explanation: string;
}

export interface AnswerCheck {
  isCorrect: boolean;
  feedback: string;
  correctedAnswer: string | null;
}
