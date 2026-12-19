import { ASSETS } from './badgesAndRanks';

export type StickerCategory = 'characters' | 'meadow';
export type StickerFrameStyle = 'diecut' | 'circle' | 'rounded';

export interface GiveawaySticker {
  id: string;
  name: string;
  category: StickerCategory;
  spellingWord: string;
  spelledOut: string;
  tagline: string;
  blurb: string;
  imagePath: string;
  accentColor: string;
  softBg: string;
  frameStyle: StickerFrameStyle;
  /** True when artwork already has a baked white die-cut contour on a solid pastel backdrop. */
  hasPreCutContour: boolean;
}

export const STICKER_ART_ASSETS = {
  cloverBunny: '/src/assets/images/sticker_clover_bunny_1797622740889.jpg',
  sunnyChick: '/src/assets/images/sticker_sunny_chick_1797622741096.jpg',
  pippinFox: '/src/assets/images/sticker_pippin_fox_1797622742151.jpg',
  bluebellOwl: '/src/assets/images/sticker_bluebell_owl_1797622743774.jpg',
  daisyLamb: '/src/assets/images/sticker_daisy_lamb_1797622744709.jpg',
  sunnyMeadowHive: '/src/assets/images/sticker_sunny_meadow_hive_1797622744501.jpg',
  meadowBeeCrest: '/assets/aistudio/MeadowBee_ee884594.png',
} as const;

export const GIVEAWAY_STICKERS: readonly GiveawaySticker[] = [
  {
    id: 'zinnia-bee',
    name: 'Zinnia Bee',
    category: 'characters',
    spellingWord: 'bee',
    spelledOut: 'B-E-E-L-I-E-V-E',
    tagline: 'Chief Meadow Speller',
    blurb: 'Our sunny mascot cheering every kid through tricky vowels and triumphant bee rounds.',
    imagePath: ASSETS.mascotZinnia,
    accentColor: '#C27A0A',
    softBg: '#FEF5DF',
    frameStyle: 'circle',
    hasPreCutContour: false,
  },
  {
    id: 'clover-bunny',
    name: 'Clover Bunny',
    category: 'characters',
    spellingWord: 'clover',
    spelledOut: 'C-L-O-V-E-R',
    tagline: 'Lucky Pencil Buddy',
    blurb: 'Hops across the clover patch with a fresh four-leaf sprig and a honey-dipped pencil.',
    imagePath: STICKER_ART_ASSETS.cloverBunny,
    accentColor: '#2A7D4F',
    softBg: '#E8F5EC',
    frameStyle: 'diecut',
    hasPreCutContour: true,
  },
  {
    id: 'sunny-chick',
    name: 'Sunny Chick',
    category: 'characters',
    spellingWord: 'sunbeam',
    spelledOut: 'S-U-N-B-E-A-M',
    tagline: 'Bright Morning Reader',
    blurb: 'Adjusts tiny gold spectacles every sunrise to read aloud the daily bouquet of words.',
    imagePath: STICKER_ART_ASSETS.sunnyChick,
    accentColor: '#D97706',
    softBg: '#FFF4CC',
    frameStyle: 'diecut',
    hasPreCutContour: true,
  },
  {
    id: 'pippin-fox',
    name: 'Pippin Fox',
    category: 'characters',
    spellingWord: 'storybook',
    spelledOut: 'S-T-O-R-Y-B-O-O-K',
    tagline: 'Starry Tale Collector',
    blurb: 'Tucks favorite word histories into a green storybook and celebrates every bright star.',
    imagePath: STICKER_ART_ASSETS.pippinFox,
    accentColor: '#D95B43',
    softBg: '#FCECE8',
    frameStyle: 'diecut',
    hasPreCutContour: true,
  },
  {
    id: 'bluebell-owl',
    name: 'Bluebell Owl',
    category: 'characters',
    spellingWord: 'lantern',
    spelledOut: 'L-A-N-T-E-R-N',
    tagline: 'Twilight Word Scholar',
    blurb: 'Carries a warm lantern and feather quill to trace Greek, Latin, and French word roots.',
    imagePath: STICKER_ART_ASSETS.bluebellOwl,
    accentColor: '#1F6899',
    softBg: '#E9F4FB',
    frameStyle: 'diecut',
    hasPreCutContour: true,
  },
  {
    id: 'daisy-lamb',
    name: 'Daisy Lamb',
    category: 'characters',
    spellingWord: 'wildflower',
    spelledOut: 'W-I-L-D-F-L-O-W-E-R',
    tagline: 'Gentle Meadow Dreamer',
    blurb: 'Wears a fresh daisy crown and reminds every speller to breathe, listen, and try again.',
    imagePath: STICKER_ART_ASSETS.daisyLamb,
    accentColor: '#4D7C0F',
    softBg: '#F2F6EC',
    frameStyle: 'diecut',
    hasPreCutContour: true,
  },
  {
    id: 'sunny-meadow-hive',
    name: 'Golden Skep Hive',
    category: 'meadow',
    spellingWord: 'honeycomb',
    spelledOut: 'H-O-N-E-Y-C-O-M-B',
    tagline: 'Heart of the Meadow',
    blurb: 'The woven golden hive where every mastered word turns into sweet meadow honey.',
    imagePath: STICKER_ART_ASSETS.sunnyMeadowHive,
    accentColor: '#C27A0A',
    softBg: '#FEF5DF',
    frameStyle: 'diecut',
    hasPreCutContour: true,
  },
  {
    id: 'sunny-meadow-vista',
    name: 'Sunny Meadow Vista',
    category: 'meadow',
    spellingWord: 'meadow',
    spelledOut: 'M-E-A-D-O-W',
    tagline: 'Sunlit Orchard Panorama',
    blurb: 'Blossoming apple branches and rolling green hills from the MeadowBee storybook world.',
    imagePath: ASSETS.heroBackdrop,
    accentColor: '#2A7D4F',
    softBg: '#E8F5EC',
    frameStyle: 'rounded',
    hasPreCutContour: false,
  },
  {
    id: 'meadowbee-crest',
    name: 'MeadowBee Seal',
    category: 'meadow',
    spellingWord: 'meadowbee',
    spelledOut: 'M-E-A-D-O-W-B-E-E',
    tagline: 'Official Beuk Studio Emblem',
    blurb: 'The classic Beuk Studio golden hive crest—great for laptops, notebooks, and folders.',
    imagePath: STICKER_ART_ASSETS.meadowBeeCrest,
    accentColor: '#C27A0A',
    softBg: '#FEF5DF',
    frameStyle: 'circle',
    hasPreCutContour: false,
  },
  {
    id: 'one-bee-sprout',
    name: 'One Bee Sprout',
    category: 'meadow',
    spellingWord: 'sprout',
    spelledOut: 'S-P-R-O-U-T',
    tagline: 'Tier 1 Medallion Sticker',
    blurb: 'Awarded to bright young spellers planting their very first phonetic roots.',
    imagePath: ASSETS.badgeOneBee,
    accentColor: '#2A7D4F',
    softBg: '#E8F5EC',
    frameStyle: 'circle',
    hasPreCutContour: false,
  },
  {
    id: 'two-bee-blossom',
    name: 'Two Bee Blossom',
    category: 'meadow',
    spellingWord: 'blossom',
    spelledOut: 'B-L-O-S-S-O-M',
    tagline: 'Tier 2 Medallion Sticker',
    blurb: 'Celebrates multi-syllable mastery and blooming world-origin vocabulary.',
    imagePath: ASSETS.badgeTwoBee,
    accentColor: '#C27A0A',
    softBg: '#FEF5DF',
    frameStyle: 'circle',
    hasPreCutContour: false,
  },
  {
    id: 'three-bee-crown',
    name: 'Three Bee Crown',
    category: 'meadow',
    spellingWord: 'champion',
    spelledOut: 'C-H-A-M-P-I-O-N',
    tagline: 'Tier 3 Medallion Sticker',
    blurb: 'The royal spelling bee crown for tackling championship challenge words.',
    imagePath: ASSETS.badgeThreeBee,
    accentColor: '#1F6899',
    softBg: '#E9F4FB',
    frameStyle: 'circle',
    hasPreCutContour: false,
  },
] as const;

export const STICKER_PACK_COUNTS = {
  total: GIVEAWAY_STICKERS.length,
  characters: GIVEAWAY_STICKERS.filter((s) => s.category === 'characters').length,
  meadow: GIVEAWAY_STICKERS.filter((s) => s.category === 'meadow').length,
} as const;
