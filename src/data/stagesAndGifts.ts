import type { DigitalGift, ParentReward, StageDefinition, WordEntry } from '../types';
import { WORD_BANK_BY_TIER } from './wordBank';

export const MEADOW_STAGES: StageDefinition[] = [
  // Chapter 1: Clover Valley (One Bee)
  {
    id: 'stage_1',
    number: 1,
    title: 'Morning Dewdrop Path',
    chapter: 'Clover Valley',
    tier: 'one_bee',
    description: 'Warm up with breezy One Bee nature words along the sunlit meadow path.',
    wordCount: 5,
    sliceOffset: 0,
    isBoss: false,
    firstClearBonus: 35,
  },
  {
    id: 'stage_2',
    number: 2,
    title: 'Sunflower Stepping Stones',
    chapter: 'Clover Valley',
    tier: 'one_bee',
    description: 'Hop across golden petals while practicing friendly everyday phonics.',
    wordCount: 6,
    sliceOffset: 8,
    isBoss: false,
    firstClearBonus: 40,
  },
  {
    id: 'stage_3',
    number: 3,
    title: 'Apple Blossom Orchard',
    chapter: 'Clover Valley',
    tier: 'one_bee',
    description: 'Gather crisp two-syllable words beneath the flowering orchard canopy.',
    wordCount: 6,
    sliceOffset: 18,
    isBoss: false,
    firstClearBonus: 45,
  },
  {
    id: 'stage_4',
    number: 4,
    title: 'Clover Meadow Jubilee',
    chapter: 'Clover Valley',
    tier: 'one_bee',
    description: 'One Bee Boss Round! Clear Zinnia’s sunny stage to unlock Honeybrook Ridge and earn the Wildflower Crown.',
    wordCount: 8,
    sliceOffset: 30,
    isBoss: true,
    firstClearBonus: 90,
    bossGiftId: 'costume_flower_crown',
  },

  // Chapter 2: Honeybrook Ridge (Two Bee)
  {
    id: 'stage_5',
    number: 5,
    title: 'Willow Creek Crossing',
    chapter: 'Honeybrook Ridge',
    tier: 'two_bee',
    description: 'Cross the wooden footbridge into lively Two Bee multi-syllable spelling.',
    wordCount: 6,
    sliceOffset: 0,
    isBoss: false,
    firstClearBonus: 55,
  },
  {
    id: 'stage_6',
    number: 6,
    title: 'Whispering Pine Trail',
    chapter: 'Honeybrook Ridge',
    tier: 'two_bee',
    description: 'Explore French, Latin, and Greek word roots echoing through the pines.',
    wordCount: 7,
    sliceOffset: 10,
    isBoss: false,
    firstClearBonus: 60,
  },
  {
    id: 'stage_7',
    number: 7,
    title: 'Lantern Firefly Glade',
    chapter: 'Honeybrook Ridge',
    tier: 'two_bee',
    description: 'Master glowing Two Bee challenge patterns under twilight lanterns.',
    wordCount: 7,
    sliceOffset: 22,
    isBoss: false,
    firstClearBonus: 65,
  },
  {
    id: 'stage_8',
    number: 8,
    title: 'Golden Hive Championship',
    chapter: 'Honeybrook Ridge',
    tier: 'two_bee',
    description: 'Two Bee Boss Round! Conquer tricky world-origin words to open Sunbeam Summit and win the Honeycomb Lantern.',
    wordCount: 9,
    sliceOffset: 36,
    isBoss: true,
    firstClearBonus: 120,
    bossGiftId: 'garden_honey_lantern',
  },

  // Chapter 3: Sunbeam Summit (Three Bee)
  {
    id: 'stage_9',
    number: 9,
    title: 'Cloudberry Cliffs',
    chapter: 'Sunbeam Summit',
    tier: 'three_bee',
    description: 'Climb into crisp mountain air with Three Bee championship vocabulary.',
    wordCount: 7,
    sliceOffset: 0,
    isBoss: false,
    firstClearBonus: 80,
  },
  {
    id: 'stage_10',
    number: 10,
    title: 'Starlight Observatory',
    chapter: 'Sunbeam Summit',
    tier: 'three_bee',
    description: 'Decode scholarly scientific and classical spellings under the stars.',
    wordCount: 8,
    sliceOffset: 12,
    isBoss: false,
    firstClearBonus: 90,
  },
  {
    id: 'stage_11',
    number: 11,
    title: 'Royal Nectar Terrace',
    chapter: 'Sunbeam Summit',
    tier: 'three_bee',
    description: 'Polish rare spelling-bee showstoppers just before the grand finale.',
    wordCount: 8,
    sliceOffset: 24,
    isBoss: false,
    firstClearBonus: 100,
  },
  {
    id: 'stage_12',
    number: 12,
    title: 'Crown of the Meadow',
    chapter: 'Sunbeam Summit',
    tier: 'three_bee',
    description: 'Grand Boss Bee Finale! Master 10 championship words to claim the Royal Champion Crown for Zinnia Bee.',
    wordCount: 10,
    sliceOffset: 38,
    isBoss: true,
    firstClearBonus: 200,
    bossGiftId: 'costume_royal_crown',
  },
];

export function isStageUnlocked(
  stage: StageDefinition,
  stageStars: Record<string, number>
): boolean {
  if (stage.number === 1) return true;
  const prevStage = MEADOW_STAGES.find((s) => s.number === stage.number - 1);
  if (!prevStage) return true;
  return (stageStars[prevStage.id] || 0) >= 1;
}

export function computeStageStars(correctCount: number, totalCount: number): number {
  if (totalCount <= 0) return 0;
  const ratio = correctCount / totalCount;
  if (ratio >= 0.999) return 3;
  if (ratio >= 0.8) return 2;
  if (ratio >= 0.6) return 1;
  return 0;
}

export function getStageWords(stage: StageDefinition): WordEntry[] {
  const pool = WORD_BANK_BY_TIER[stage.tier];
  if (!pool.length) return [];
  // Lay a tier's stages back-to-back through its word pool so stages don't repeat each
  // other; only wrap around (re-using earliest words, e.g. in a Boss review) when the
  // tier's stages need more words than the pool holds. (The old fixed sliceOffset
  // assumed ~1,333 words per tier and overlapped heavily on a small, real list.)
  const start = MEADOW_STAGES.filter((s) => s.tier === stage.tier && s.number < stage.number).reduce(
    (sum, s) => sum + s.wordCount,
    0
  );
  const count = Math.min(stage.wordCount, pool.length);
  return Array.from({ length: count }, (_, i) => pool[(start + i) % pool.length]);
}

export const DIGITAL_GIFTS: DigitalGift[] = [
  // Zinnia Costumes & Accessories (6)
  {
    id: 'costume_flower_crown',
    name: 'Wildflower Crown',
    description: 'A woven garland of daisies and golden buttercups for Zinnia Bee.',
    category: 'costume',
    costPoints: 80,
    accentColor: '#2A7D4F',
    softBg: '#E8F5EC',
    unlockStageId: 'stage_4',
  },
  {
    id: 'costume_explorer_hat',
    name: 'Meadow Explorer Hat',
    description: 'A cozy khaki pith hat with a clover leaf tucked into the ribbon.',
    category: 'costume',
    costPoints: 100,
    accentColor: '#C27A0A',
    softBg: '#FEF5DF',
  },
  {
    id: 'costume_sun_glasses',
    name: 'Sunbeam Shades',
    description: 'Warm amber star-shaped sunglasses for sunny spelling sessions.',
    category: 'costume',
    costPoints: 120,
    accentColor: '#D95B43',
    softBg: '#FCECE8',
  },
  {
    id: 'costume_rainbow_scarf',
    name: 'Meadow Knit Scarf',
    description: 'A cheerful striped scarf for breezy days on Honeybrook Ridge.',
    category: 'costume',
    costPoints: 150,
    accentColor: '#1F6899',
    softBg: '#E9F4FB',
  },
  {
    id: 'costume_wizard_hat',
    name: 'Starlight Word Wizard Hat',
    description: 'A midnight-blue pointed hat embroidered with glowing golden stars.',
    category: 'costume',
    costPoints: 220,
    accentColor: '#4338CA',
    softBg: '#EEF2FF',
  },
  {
    id: 'costume_royal_crown',
    name: 'Royal Champion Crown',
    description: 'The shimmering golden crown of a Three Bee spelling legend.',
    category: 'costume',
    costPoints: 350,
    accentColor: '#B45309',
    softBg: '#FEF5DF',
    unlockStageId: 'stage_12',
  },

  // Meadow Garden Items (6)
  {
    id: 'garden_butterfly_bench',
    name: 'Butterfly Wooden Bench',
    description: 'A warm cedar bench where butterflies rest between spelling rounds.',
    category: 'garden',
    costPoints: 90,
    accentColor: '#2A7D4F',
    softBg: '#E8F5EC',
  },
  {
    id: 'garden_honey_lantern',
    name: 'Honeycomb Lantern',
    description: 'Casts a soft golden glow over your personal meadow garden.',
    category: 'garden',
    costPoints: 130,
    accentColor: '#C27A0A',
    softBg: '#FEF5DF',
    unlockStageId: 'stage_8',
  },
  {
    id: 'garden_windchime',
    name: 'Bamboo ASMR Windchime',
    description: 'Sways gently in the breeze with soft pentatonic chimes.',
    category: 'garden',
    costPoints: 140,
    accentColor: '#0F766E',
    softBg: '#E6F7F5',
  },
  {
    id: 'garden_koi_pond',
    name: 'Lilypad Reading Pond',
    description: 'A peaceful pebble pond with floating pink lotus blossoms.',
    category: 'garden',
    costPoints: 180,
    accentColor: '#1F6899',
    softBg: '#E9F4FB',
  },
  {
    id: 'garden_rainbow_arch',
    name: 'Wildflower Rainbow Arch',
    description: 'A blooming archway welcoming every newly mastered word.',
    category: 'garden',
    costPoints: 240,
    accentColor: '#D95B43',
    softBg: '#FCECE8',
  },
  {
    id: 'garden_treehouse',
    name: 'Storybook Library Treehouse',
    description: 'A cozy treetop nook stacked with illustrated dictionary pages.',
    category: 'garden',
    costPoints: 320,
    accentColor: '#2A7D4F',
    softBg: '#E8F5EC',
  },

  // Collectible Stickers (6)
  {
    id: 'sticker_golden_acorn',
    name: 'Golden Acorn Sticker',
    description: 'A shiny woodland treasure for your personal sticker album.',
    category: 'sticker',
    costPoints: 50,
    accentColor: '#C27A0A',
    softBg: '#FEF5DF',
  },
  {
    id: 'sticker_honey_jar',
    name: 'Sweet Clover Honey Jar',
    description: 'Dripping with golden nectar earned from accurate spelling.',
    category: 'sticker',
    costPoints: 60,
    accentColor: '#D97706',
    softBg: '#FEF5DF',
  },
  {
    id: 'sticker_reading_owl',
    name: 'Dictionary Owl Sticker',
    description: 'Bluebell Owl perched proudly atop an open unabridged lexicon.',
    category: 'sticker',
    costPoints: 75,
    accentColor: '#1F6899',
    softBg: '#E9F4FB',
  },
  {
    id: 'sticker_sunflower',
    name: 'Giant Sunburst Sticker',
    description: 'Turns toward the brightest spellers in the meadow.',
    category: 'sticker',
    costPoints: 75,
    accentColor: '#E09114',
    softBg: '#FEF5DF',
  },
  {
    id: 'sticker_paper_kite',
    name: 'Meadow Paper Kite',
    description: 'Soars high whenever you build a 5x spelling combo streak.',
    category: 'sticker',
    costPoints: 95,
    accentColor: '#D95B43',
    softBg: '#FCECE8',
  },
  {
    id: 'sticker_shooting_star',
    name: 'Sunbeam Shooting Star',
    description: 'A sparkling wish sticker saved for dedicated daily learners.',
    category: 'sticker',
    costPoints: 110,
    accentColor: '#4338CA',
    softBg: '#EEF2FF',
  },

  // Slime Lab Collectibles (6)
  {
    id: 'slime_honey_butter',
    name: 'Honey Butter Slime',
    description: 'Glossy golden-cream butter slime topped with tiny honeycomb charms and a soft squish.',
    category: 'slime',
    costPoints: 65,
    accentColor: '#C27A0A',
    softBg: '#FEF5DF',
  },
  {
    id: 'slime_strawberry_cloud',
    name: 'Strawberry Cloud Slime',
    description: 'Fluffy pastel-pink cloud slime dusted with sweet berry drizzle and star sprinkles.',
    category: 'slime',
    costPoints: 85,
    accentColor: '#DB2777',
    softBg: '#FDF2F8',
  },
  {
    id: 'slime_galaxy_glitter',
    name: 'Galaxy Glitter Slime',
    description: 'Shimmering twilight-violet clear slime swirling with tiny starlight confetti.',
    category: 'slime',
    costPoints: 115,
    accentColor: '#6D28D9',
    softBg: '#F3EEFF',
  },
  {
    id: 'slime_matcha_boba',
    name: 'Matcha Boba Crunch Slime',
    description: 'Minty green jelly-cube slime packed with shiny boba pearl beads for ASMR crunches.',
    category: 'slime',
    costPoints: 135,
    accentColor: '#2A7D4F',
    softBg: '#E8F5EC',
  },
  {
    id: 'slime_rainbow_swirl',
    name: 'Rainbow Swirl Icee Slime',
    description: 'Layered pastel rainbow icee slime that sparkles brightly on Zinnia’s display shelf.',
    category: 'slime',
    costPoints: 160,
    accentColor: '#D95B43',
    softBg: '#FCECE8',
  },
  {
    id: 'slime_crystal_unicorn',
    name: 'Crystal Pearl Unicorn Slime',
    description: 'Iridescent pearlescent slime crowned with golden sparkles and pastel pearl charms.',
    category: 'slime',
    costPoints: 210,
    accentColor: '#9333EA',
    softBg: '#FAF5FF',
  },

  // K-Pop Studio Collectibles (6)
  {
    id: 'kpop_holo_photocard',
    name: 'Holographic Idol Photocard',
    description: 'A rainbow-foil collector photocard signed with a golden star by Zinnia Bee.',
    category: 'kpop',
    costPoints: 70,
    accentColor: '#DB2777',
    softBg: '#FDF2F8',
  },
  {
    id: 'kpop_bee_lightstick',
    name: 'Zinnia Star Lightstick',
    description: 'Glowing concert lightstick with a golden bee-star crystal orb for cheering every combo.',
    category: 'kpop',
    costPoints: 95,
    accentColor: '#7C3AED',
    softBg: '#F3EEFF',
  },
  {
    id: 'kpop_heart_headband',
    name: 'Idol Neon Heart Headband',
    description: 'Cute glowing pastel-pink heart ears Zinnia Bee can wear onstage during spelling rounds!',
    category: 'kpop',
    costPoints: 110,
    accentColor: '#DB2777',
    softBg: '#FDF2F8',
    wearable: true,
  },
  {
    id: 'kpop_stage_mic',
    name: 'Sparkle Stage Microphone',
    description: 'Glittering rose-gold wireless idol mic built for encore spelling-bee performances.',
    category: 'kpop',
    costPoints: 130,
    accentColor: '#C026D3',
    softBg: '#FDF4FF',
  },
  {
    id: 'kpop_mini_album',
    name: 'Deluxe Mini-Album & CD',
    description: 'Collector K-Pop box set complete with pastel lyric book and iridescent concert disc.',
    category: 'kpop',
    costPoints: 155,
    accentColor: '#1F6899',
    softBg: '#E9F4FB',
  },
  {
    id: 'kpop_idol_beret',
    name: 'Starlight Idol Stage Beret',
    description: 'Chic lavender concert beret pinned with a golden star charm for Zinnia Bee to wear.',
    category: 'kpop',
    costPoints: 185,
    accentColor: '#6D28D9',
    softBg: '#F3EEFF',
    wearable: true,
  },
];

export const DEFAULT_PARENT_REWARDS: ParentReward[] = [
  {
    id: 'pr_storytime',
    title: 'Extra 15 Minutes of Bedtime Story',
    description: 'Pick an extra chapter or storybook tonight with Mom or Dad.',
    costPoints: 100,
    iconKind: 'book',
    active: true,
    createdAtMs: 1700000001000,
  },
  {
    id: 'pr_kpop_dance',
    title: 'K-Pop Dance Party or Music Video Pick',
    description: 'Pick your favorite K-Pop songs for a family living-room concert and dance break!',
    costPoints: 150,
    iconKind: 'kpop',
    active: true,
    createdAtMs: 1700000001500,
  },
  {
    id: 'pr_movie_night',
    title: 'Choose Friday Family Movie',
    description: 'You get the golden remote to pick our family movie & popcorn.',
    costPoints: 200,
    iconKind: 'movie',
    active: true,
    createdAtMs: 1700000002000,
  },
  {
    id: 'pr_slime_kit',
    title: 'Pick a New Slime Jar or DIY Slime Kit',
    description: 'Choose a fluffy, butter, or glitter slime jar—or make a custom batch at home!',
    costPoints: 250,
    iconKind: 'slime',
    active: true,
    createdAtMs: 1700000002500,
  },
  {
    id: 'pr_kpop_photocards',
    title: 'K-Pop Photocard Pack or Sticker Sheet',
    description: 'Earn a real-world pack of K-Pop photocards, deco stickers, or a mini poster.',
    costPoints: 300,
    iconKind: 'kpop',
    active: true,
    createdAtMs: 1700000002800,
  },
  {
    id: 'pr_park_treat',
    title: 'Weekend Park & Ice Cream Outing',
    description: 'Celebrate your spelling streak with a favorite scoop at the park.',
    costPoints: 350,
    iconKind: 'treat',
    active: true,
    createdAtMs: 1700000003000,
  },
];

export function getDigitalGiftById(id: string): DigitalGift | undefined {
  return DIGITAL_GIFTS.find((g) => g.id === id);
}
