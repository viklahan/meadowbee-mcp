export type BeeTier = 'one_bee' | 'two_bee' | 'three_bee';

export interface CuratedWord {
  word: string;
  tier: BeeTier;
  partOfSpeech: string;
  syllables: string;
  pronunciation: string;
  origin: string;
  wordHistory: string;
  definition: string;
  sentence: string;
  isSchoolStudyList?: boolean;
}

export interface StickerItem {
  id: string;
  name: string;
  category: 'characters' | 'meadow';
  spellingWord: string;
  spelledOut: string;
  tagline: string;
  blurb: string;
  accentColor: string;
}

export interface FamilyAuthContext {
  /** Authenticated Firebase ID token (from Authorization: Bearer header or local env). */
  idToken?: string;
  /** Verified parent UID owning users/{parentUid}/... in Cloud Firestore. */
  parentUid?: string;
  /** Optional Firebase refresh token for local desktop auto-refresh. */
  refreshToken?: string;
  /** Firebase project ID (from FIREBASE_PROJECT_ID env). */
  projectId?: string;
  /** Firestore database ID (defaults to "(default)"). */
  databaseId?: string;
  /** Firebase Web API key (needed only when refreshing a local refreshToken). */
  apiKey?: string;
}

export interface ChildSummary {
  id: string;
  name: string;
  age: number;
  avatarId: string;
  activeTier: BeeTier;
  dailyGoal: number;
  lifetimePoints: number;
  spentPoints: number;
  spendablePoints: number;
  todayPoints: number;
  streakDays: number;
  bestCombo: number;
  meadowRank: string;
  lastPracticeDate: string;
}

export interface WordProgressSummary {
  wordId: string;
  word: string;
  tier: BeeTier;
  attempts: number;
  correctCount: number;
  streak: number;
  status: 'new' | 'practicing' | 'mastered';
  needsRevision: boolean;
  lastWrongAnswer?: string;
  lastOutcome?: 'correct' | 'wrong';
  /** When Firestore last wrote this progress document (its updateTime), if known. */
  lastUpdated?: string;
}

export interface FamilyWish {
  id: string;
  title: string;
  description: string;
  costPoints: number;
  iconKind: string;
  active: boolean;
}

export interface RewardClaim {
  id: string;
  childId: string;
  childName: string;
  rewardId: string;
  rewardTitle: string;
  costPoints: number;
  status: 'pending' | 'approved' | 'refunded';
}
