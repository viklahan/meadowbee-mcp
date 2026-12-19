import type { BadgeDefinition, BeeTier, ChildProfile, MeadowRank, PracticeMode, PracticeSession, WordProgress } from '../types';

export const ASSETS = {
  heroBackdrop: '/src/assets/images/meadow_hero_backdrop_1797311374113.jpg',
  mascotZinnia: '/src/assets/images/mascot_barnaby_bee_1797311374723.jpg',
  badgeOneBee: '/src/assets/images/badge_one_bee_sprout_1797311376702.jpg',
  badgeTwoBee: '/src/assets/images/badge_two_bee_blossom_1797311374043.jpg',
  badgeThreeBee: '/src/assets/images/badge_three_bee_crown_1797311374541.jpg',
} as const;

export const TIER_META: Record<
  BeeTier,
  {
    label: string;
    shortLabel: string;
    subtitle: string;
    basePoints: number;
    firstTryBonus: number;
    accentColor: string;
    softBg: string;
    badgeImage: string;
  }
> = {
  one_bee: {
    label: 'One Bee',
    shortLabel: '1 Bee',
    subtitle: 'Foundational phonetic words to start with',
    basePoints: 10,
    firstTryBonus: 5,
    accentColor: '#2A7D4F',
    softBg: '#E8F5EC',
    badgeImage: ASSETS.badgeOneBee,
  },
  two_bee: {
    label: 'Two Bee',
    shortLabel: '2 Bee',
    subtitle: 'Multi-syllable patterns & world-origin vocabulary',
    basePoints: 20,
    firstTryBonus: 5,
    accentColor: '#C27A0A',
    softBg: '#FEF5DF',
    badgeImage: ASSETS.badgeTwoBee,
  },
  three_bee: {
    label: 'Three Bee',
    shortLabel: '3 Bee',
    subtitle: 'Championship challenge words & classical roots',
    basePoints: 30,
    firstTryBonus: 10,
    accentColor: '#1F6899',
    softBg: '#E9F4FB',
    badgeImage: ASSETS.badgeThreeBee,
  },
};

export const CHILD_AVATARS = [
  { id: 'zinnia', label: 'Zinnia Bee', bg: '#FEF5DF', accent: '#E09114' },
  { id: 'clover', label: 'Clover Bunny', bg: '#E8F5EC', accent: '#2A7D4F' },
  { id: 'sunny', label: 'Sunny Chick', bg: '#FFF4CC', accent: '#D97706' },
  { id: 'pippin', label: 'Pippin Fox', bg: '#FCECE8', accent: '#D95B43' },
  { id: 'bluebell', label: 'Bluebell Owl', bg: '#E9F4FB', accent: '#1F6899' },
  { id: 'daisy', label: 'Daisy Lamb', bg: '#F2F6EC', accent: '#4D7C0F' },
] as const;

export const MEADOW_RANKS: MeadowRank[] = [
  { name: 'Clover Sprout', minPoints: 0, nextPoints: 100, tagline: 'Just stepping into the sunny meadow' },
  { name: 'Pollen Scout', minPoints: 100, nextPoints: 300, tagline: 'Gathering bright words every day' },
  { name: 'Honey Builder', minPoints: 300, nextPoints: 700, tagline: 'Spinning tricky spellings into gold' },
  { name: 'Sunbeam Scholar', minPoints: 700, nextPoints: 1500, tagline: 'Fluent across syllables and origins' },
  { name: 'Meadow Champion', minPoints: 1500, nextPoints: null, tagline: 'Master speller of the whole hive' },
];

export function getMeadowRank(points: number): MeadowRank {
  let current = MEADOW_RANKS[0];
  for (const rank of MEADOW_RANKS) {
    if (points >= rank.minPoints) {
      current = rank;
    }
  }
  return current;
}

export interface PointAwardBreakdown {
  basePoints: number;
  firstTryBonus: number;
  voiceBonus: number;
  comebackBonus: number;
  multiplier: number;
  totalPoints: number;
}

export const COMEBACK_MASTERY_BONUS = 15;

export function calculateSpellingPoints(params: {
  tier: BeeTier;
  mode: PracticeMode;
  firstTry: boolean;
  comboCount: number;
  isComebackMastery?: boolean;
}): PointAwardBreakdown {
  const meta = TIER_META[params.tier];
  const basePoints = meta.basePoints;
  const firstTryBonus = params.firstTry ? meta.firstTryBonus : 0;
  const voiceBonus = params.mode === 'voice_bee' ? 5 : 0;
  const comebackBonus = params.isComebackMastery ? COMEBACK_MASTERY_BONUS : 0;

  let multiplier = 1;
  if (params.comboCount >= 5) multiplier = 2;
  else if (params.comboCount >= 3) multiplier = 1.5;

  const totalPoints =
    Math.round((basePoints + firstTryBonus + voiceBonus) * multiplier) + comebackBonus;
  return { basePoints, firstTryBonus, voiceBonus, comebackBonus, multiplier, totalPoints };
}

export const DAILY_LIST_COMPLETION_BONUS = 50;

export const BADGE_DEFINITIONS: BadgeDefinition[] = [
  {
    id: 'first_sprout',
    title: 'First Sprout',
    description: 'Spell your very first word accurately in the meadow.',
    category: 'games',
    svgKind: 'sprout',
    targetValue: 1,
    getCurrentValue: ({ progressMap }) =>
      Object.values(progressMap).filter((p) => p.correctCount > 0).length,
  },
  {
    id: 'one_bee_explorer',
    title: 'One Bee Explorer',
    description: 'Master 10 words from the One Bee tier.',
    category: 'tier',
    imagePath: ASSETS.badgeOneBee,
    targetValue: 10,
    getCurrentValue: ({ progressMap }) =>
      Object.values(progressMap).filter((p) => p.tier === 'one_bee' && p.status === 'mastered').length,
  },
  {
    id: 'two_bee_adventurer',
    title: 'Two Bee Adventurer',
    description: 'Master 10 words from the Two Bee tier.',
    category: 'tier',
    imagePath: ASSETS.badgeTwoBee,
    targetValue: 10,
    getCurrentValue: ({ progressMap }) =>
      Object.values(progressMap).filter((p) => p.tier === 'two_bee' && p.status === 'mastered').length,
  },
  {
    id: 'three_bee_champion',
    title: 'Three Bee Champion',
    description: 'Master 10 words from the Three Bee challenge tier.',
    category: 'tier',
    imagePath: ASSETS.badgeThreeBee,
    targetValue: 10,
    getCurrentValue: ({ progressMap }) =>
      Object.values(progressMap).filter((p) => p.tier === 'three_bee' && p.status === 'mastered').length,
  },
  {
    id: 'voice_whisperer',
    title: 'Voice Whisperer',
    description: 'Complete 3 Voice Spelling Bee sessions aloud.',
    category: 'games',
    svgKind: 'voice',
    targetValue: 3,
    getCurrentValue: ({ sessions }) => sessions.filter((s) => s.mode === 'voice_bee').length,
  },
  {
    id: 'scramble_star',
    title: 'Scramble Star',
    description: 'Complete 3 Letter Scramble rounds.',
    category: 'games',
    svgKind: 'scramble',
    targetValue: 3,
    getCurrentValue: ({ sessions }) => sessions.filter((s) => s.mode === 'scramble').length,
  },
  {
    id: 'flashcard_whiz',
    title: 'Flashcard Whiz',
    description: 'Study 3 Animated Flash Card decks.',
    category: 'games',
    svgKind: 'flashcard',
    targetValue: 3,
    getCurrentValue: ({ sessions }) => sessions.filter((s) => s.mode === 'flashcards').length,
  },
  {
    id: 'points_250',
    title: 'Point Collector',
    description: 'Earn 250 Spelling Points across your practices.',
    category: 'points',
    svgKind: 'points_250',
    targetValue: 250,
    getCurrentValue: ({ child }) => child.points,
  },
  {
    id: 'points_1000',
    title: 'Golden Speller',
    description: 'Earn 1,000 Spelling Points to shine in the hive.',
    category: 'points',
    svgKind: 'points_1000',
    targetValue: 1000,
    getCurrentValue: ({ child }) => child.points,
  },
  {
    id: 'streak_3',
    title: 'Sunny Streak 3',
    description: 'Practice spelling 3 days in a row.',
    category: 'streak',
    svgKind: 'streak_3',
    targetValue: 3,
    getCurrentValue: ({ child }) => child.streakDays,
  },
  {
    id: 'streak_7',
    title: 'Meadow Keeper 7',
    description: 'Keep a blooming 7-day spelling streak.',
    category: 'streak',
    svgKind: 'streak_7',
    targetValue: 7,
    getCurrentValue: ({ child }) => child.streakDays,
  },
  {
    id: 'daily_perfect',
    title: 'Full Bouquet',
    description: 'Finish every word in your Daily Word List.',
    category: 'games',
    svgKind: 'daily_perfect',
    targetValue: 1,
    getCurrentValue: ({ child }) =>
      child.dailyCompletedWordIds.length >= child.dailyGoal ? 1 : 0,
  },
  {
    id: 'boss_clover_valley',
    title: 'Clover Valley Victor',
    description: 'Clear the Stage 4 Clover Meadow Jubilee Boss Round.',
    category: 'tier',
    imagePath: ASSETS.badgeOneBee,
    targetValue: 1,
    getCurrentValue: ({ child }) => ((child.stageStars?.stage_4 || 0) >= 1 ? 1 : 0),
  },
  {
    id: 'boss_honeybrook',
    title: 'Honeybrook Trailblazer',
    description: 'Clear the Stage 8 Golden Hive Championship Boss Round.',
    category: 'tier',
    imagePath: ASSETS.badgeTwoBee,
    targetValue: 1,
    getCurrentValue: ({ child }) => ((child.stageStars?.stage_8 || 0) >= 1 ? 1 : 0),
  },
  {
    id: 'boss_sunbeam_summit',
    title: 'Summit Crown Legend',
    description: 'Conquer the Stage 12 Grand Boss Bee Finale.',
    category: 'tier',
    imagePath: ASSETS.badgeThreeBee,
    targetValue: 1,
    getCurrentValue: ({ child }) => ((child.stageStars?.stage_12 || 0) >= 1 ? 1 : 0),
  },
];

export function evaluateNewlyUnlockedBadges(ctx: {
  child: ChildProfile;
  progressMap: Record<string, WordProgress>;
  sessions: PracticeSession[];
}): BadgeDefinition[] {
  const existing = new Set(ctx.child.unlockedBadgeIds);
  const newlyUnlocked: BadgeDefinition[] = [];
  for (const badge of BADGE_DEFINITIONS) {
    if (!existing.has(badge.id) && badge.getCurrentValue(ctx) >= badge.targetValue) {
      newlyUnlocked.push(badge);
    }
  }
  return newlyUnlocked;
}

export function getTodayDateKey(): string {
  const d = new Date();
  const year = d.getFullYear();
  const month = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}
