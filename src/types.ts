export type BeeTier = 'one_bee' | 'two_bee' | 'three_bee';

export type PracticeMode = 'flashcards' | 'scramble' | 'voice_bee';

export type NavTab = 'daily' | 'map' | 'games' | 'badges' | 'wordbank' | 'parent';

export interface WordEntry {
  id: string;
  word: string;
  tier: BeeTier;
  listNumber: number;
  partOfSpeech: string;
  syllables: string;
  pronunciation: string;
  origin: string;
  wordHistory: string;
  definition: string;
  sentence: string;
  /** UNVERIFIED: set true on every curated seed; does NOT mean the word is on the Scripps
   *  School Spelling Bee Study List. Don't surface it in UI until set from a real list. */
  isSchoolStudyList?: boolean;
  /**
   * Where this entry's definition / part of speech / pronunciation / origin / sentence
   * came from:
   *  - 'curated'   hand-written entry in featuredWords.ts (authored, NOT yet checked
   *                against Merriam-Webster)
   *  - 'generated' produced by wordEnricher's regex/template heuristics — placeholder
   *                text, NOT real dictionary data. Hidden from the app by default.
   *  - 'official'  spelling + tier from the Scripps Words of the Champions list (loaded
   *                from data/private/, never committed). The list prints spellings only,
   *                so definition / partOfSpeech / pronunciation / origin / wordHistory /
   *                sentence / syllables are '' until filled from a real dictionary
   *                source. UI must treat '' as "not verified yet", never invent text.
   */
  contentSource: 'curated' | 'generated' | 'official';
  /** Other spellings the source list accepts (e.g. "behaviour" for "behavior"). */
  alternateSpellings?: string[];
  /** Note printed in the source next to this entry, kept verbatim (e.g. "need to add"). */
  sourceNote?: string;
  /**
   * Where an official word's clue fields came from, when filled from a dictionary
   * (data/private/mw-<year>.json via scripts/enrich-from-mw.ts). Absent = not fetched yet.
   *  - status 'filled':  fields were copied from the named dictionary; `headword` is set
   *                      when the entry is for a related form (e.g. plural → singular).
   *  - status 'blocked': the dictionary had no usable entry → needs-source, fields stay ''.
   */
  clueSource?: {
    status: 'filled' | 'blocked';
    dictionary: string;
    fetchedAt: string;
    headword?: string;
  };
}

export interface WordProgress {
  wordId: string;
  word: string;
  tier: BeeTier;
  attempts: number;
  correctCount: number;
  streak: number;
  status: 'new' | 'practicing' | 'mastered';
  updatedAtMs: number;
  /** Exact cleaned answer the child most recently submitted */
  lastAnswer?: string;
  /** Most recent wrong answer submitted by the child (shown in Red on Revision List) */
  lastWrongAnswer?: string;
  /** Outcome of the latest attempt on this word */
  lastOutcome?: 'correct' | 'wrong';
  /** True when the child missed this word and has not yet spelled it cleanly on the first try */
  needsRevision?: boolean;
  /** Which of the 3 bee modes was used on the latest attempt */
  lastMode?: PracticeMode;
}

export interface PracticeSession {
  id: string;
  dateKey: string;
  mode: PracticeMode;
  wordsPracticed: number;
  correctCount: number;
  pointsEarned: number;
  durationSec: number;
  createdAtMs: number;
}

export interface ChildProfile {
  id: string;
  name: string;
  age: number;
  avatarId: string;
  activeTier: BeeTier;
  dailyGoal: 5 | 10 | 15;
  points: number;
  spentPoints: number;
  todayPoints: number;
  bestCombo: number;
  streakDays: number;
  lastPracticeDate: string;
  unlockedBadgeIds: string[];
  focusWordIds: string[];
  dailyCompletedWordIds: string[];
  dailyCompletedDate: string;
  stageStars: Record<string, number>;
  ownedGiftIds: string[];
  equippedCostumeId: string;
  equippedGardenIds: string[];
  /** Optional 4-digit kid passcode (empty string means instant tap-to-enter) */
  kidPin: string;
}

export interface ParentSettings {
  displayName: string;
  email: string;
  parentPin: string;
  soundEnabled: boolean;
  activeChildId: string;
}

export interface BadgeDefinition {
  id: string;
  title: string;
  description: string;
  category: 'tier' | 'points' | 'streak' | 'games';
  imagePath?: string;
  svgKind?:
    | 'sprout'
    | 'voice'
    | 'scramble'
    | 'flashcard'
    | 'points_250'
    | 'points_1000'
    | 'streak_3'
    | 'streak_7'
    | 'daily_perfect';
  targetValue: number;
  getCurrentValue: (ctx: {
    child: ChildProfile;
    progressMap: Record<string, WordProgress>;
    sessions: PracticeSession[];
  }) => number;
}

export interface MeadowRank {
  name: string;
  minPoints: number;
  nextPoints: number | null;
  tagline: string;
}

export interface StageDefinition {
  id: string;
  number: number;
  title: string;
  chapter: 'Clover Valley' | 'Honeybrook Ridge' | 'Sunbeam Summit';
  tier: BeeTier;
  description: string;
  wordCount: number;
  sliceOffset: number;
  isBoss: boolean;
  firstClearBonus: number;
  bossGiftId?: string;
}

export type GiftCategory = 'costume' | 'garden' | 'sticker' | 'slime' | 'kpop';

export interface DigitalGift {
  id: string;
  name: string;
  description: string;
  category: GiftCategory;
  costPoints: number;
  accentColor: string;
  softBg: string;
  unlockStageId?: string;
  /** True when a non-costume gift (such as a K-Pop headband or beret) can be worn on Zinnia */
  wearable?: boolean;
}

export type ParentRewardIcon =
  | 'movie'
  | 'book'
  | 'park'
  | 'treat'
  | 'craft'
  | 'star'
  | 'slime'
  | 'kpop';

export interface ParentReward {
  id: string;
  title: string;
  description: string;
  costPoints: number;
  iconKind: ParentRewardIcon;
  active: boolean;
  createdAtMs: number;
}

export interface RewardClaim {
  id: string;
  childId: string;
  childName: string;
  rewardId: string;
  rewardTitle: string;
  costPoints: number;
  status: 'pending' | 'approved' | 'refunded';
  createdAtMs: number;
  resolvedAtMs?: number;
}

export interface StageCompletionSummary {
  stage: StageDefinition;
  starsEarned: number;
  previousStars: number;
  bonusPoints: number;
  unlockedBossGiftId?: string;
  passed: boolean;
}

export interface CustomWordItem {
  word: string;
  customHint?: string;
}

export interface CustomWordList {
  id: string;
  title: string;
  /** 'all' or a specific ChildProfile.id */
  childId: string;
  /** Optional YYYY-MM-DD test date */
  testDate: string;
  words: CustomWordItem[];
  /** Distinguishes parent-assigned school lists from kid-imported personal lists */
  createdBy?: 'parent' | 'kid';
  createdAtMs: number;
  updatedAtMs: number;
}

export interface MiniRoundSlice {
  id: string;
  label: string;
  subtitle: string;
  entries: WordEntry[];
  masteredCount: number;
  isUnmasteredOnly?: boolean;
}

export type HoneycombReviewUrgency = 'due_now' | 'almost_mastered' | 'review_soon';

export interface OfflineMemoryTrick {
  word: string;
  syllableChunks: string[];
  /** Character indices in lowercase word to highlight as watch-out spots */
  trickyIndices: number[];
  patternLabel: string;
  /** Spoiler-free clue safe to display before a child finishes spelling the word */
  safeRetryHint: string;
  /** Full visual & mnemonic explanation for study and post-attempt feedback */
  mnemonicTip: string;
  /** Spoken sentence read aloud when tapping "Hear Trick" */
  spokenSummary: string;
}

export interface HoneycombReviewItem {
  entry: WordEntry;
  progress: WordProgress;
  urgency: HoneycombReviewUrgency;
  urgencyLabel: string;
  accuracyPct: number;
  mistakesCount: number;
  trick: OfflineMemoryTrick;
  sourceLabel: string;
}

export interface KidRevisionItem {
  entry: WordEntry;
  progress: WordProgress;
  isRed: boolean;
  kidAnswer: string;
  wrongAnswer?: string;
  lastMode?: PracticeMode;
  accuracyPct: number;
  mistakesCount: number;
  trick: OfflineMemoryTrick;
  sourceLabel: string;
}

export interface RevisionRoundResult {
  mode: PracticeMode;
  wordsPracticed: number;
  correctCount: number;
  pointsEarned: number;
  redFlippedCount: number;
}

export interface ActiveRevisionContext {
  roundIndex: number;
  totalRounds: number;
  roundLabel: string;
  wrongWordIds: string[];
  wrongCount: number;
  rightCount: number;
  onRoundComplete: (result: {
    wordsPracticed: number;
    correctCount: number;
    pointsEarned: number;
    cleanFirstTryWordIds: string[];
  }) => void;
}
