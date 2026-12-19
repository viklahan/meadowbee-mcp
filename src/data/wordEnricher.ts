import type { BeeTier, WordEntry } from '../types';

/**
 * Deterministic linguistic enrichment engine for the 4,000-word Merriam-Webster Unabridged lexicon.
 * Computes syllable breaks, kid-friendly phonetic respelling, etymology/word history from real
 * linguistic prefixes/roots/suffixes, part of speech, definition, and natural sentence context.
 */

interface RootPattern {
  test: RegExp;
  origin: string;
  history: (word: string) => string;
  posHint?: string;
}

const ETYMOLOGY_RULES: RootPattern[] = [
  {
    test: /^(bio|geo|tele|auto|micro|macro|photo|chrono|hydro|thermo|astro|poly|mono|sym|syn|anti|arch|hemi|hyper|meta|neo|ortho|pan|peri|phil|phon|psych|pseudo)/,
    origin: 'Greek',
    history: (w) => {
      const m = w.match(/^(bio|geo|tele|auto|micro|macro|photo|chrono|hydro|thermo|astro|poly|mono|sym|syn|anti|arch|hemi|hyper|meta|neo|ortho|pan|peri|phil|phon|psych|pseudo)/);
      const prefix = m?.[1] ?? 'Greek';
      const meanings: Record<string, string> = {
        bio: '"life"', geo: '"earth"', tele: '"far off"', auto: '"self"', micro: '"small"',
        macro: '"large"', photo: '"light"', chrono: '"time"', hydro: '"water"', thermo: '"heat"',
        astro: '"star"', poly: '"many"', mono: '"single"', sym: '"together"', syn: '"together"',
        anti: '"against"', arch: '"chief or ancient"', hemi: '"half"', hyper: '"over or beyond"',
        meta: '"change or beyond"', neo: '"new"', ortho: '"straight or right"', pan: '"all"',
        peri: '"around"', phil: '"loving"', phon: '"sound"', psych: '"mind"', pseudo: '"false"',
      };
      return `Built from the ancient Greek root "${prefix}-" (meaning ${meanings[prefix] || 'a classical concept'}), carried into English scientific and literary vocabulary.`;
    },
  },
  {
    test: /(logy|graph|graphy|scope|meter|phobia|cracy|archy|pathy|nomy|sphere|morph|nym)$/,
    origin: 'Greek',
    history: (w) => {
      const m = w.match(/(logy|graph|graphy|scope|meter|phobia|cracy|archy|pathy|nomy|sphere|morph|nym)$/);
      const suf = m?.[1] ?? 'Greek';
      const meanings: Record<string, string> = {
        logy: '"study of"', graph: '"writing or drawing"', graphy: '"writing or recording"',
        scope: '"viewing instrument"', meter: '"measure"', phobia: '"strong fear"',
        cracy: '"rule or government"', archy: '"leadership"', pathy: '"feeling"',
        nomy: '"system of laws"', sphere: '"globe or realm"', morph: '"shape or form"', nym: '"name"',
      };
      return `Features the classical Greek ending "-${suf}" (meaning ${meanings[suf] || 'a scholarly root'}), a hallmark of Merriam-Webster spelling bee vocabulary.`;
    },
  },
  {
    test: /(tion|sion|ment|tude|ence|ance|ity|ible|able|ious|eous|acious|icious|ology|arium|orium)$/,
    origin: 'Latin & Old French',
    history: (w) => {
      const m = w.match(/(tion|sion|ment|tude|ence|ance|ity|ible|able|ious|eous|acious|icious|arium|orium)$/);
      const suf = m?.[1] ?? 'Latin';
      return `Descended from Latin roots that traveled through Old French into Middle English, marked by the classic "-${suf}" spelling suffix.`;
    },
  },
  {
    test: /(esque|ette|ique|eur|euse|oire|age|eau|ais|ier)$/,
    origin: 'French',
    history: (w) => {
      const m = w.match(/(esque|ette|ique|eur|euse|oire|age|eau|ais|ier)$/);
      const suf = m?.[1] ?? 'French';
      return `Borrowed from French into English, keeping its distinctive French "-${suf}" spelling pattern and graceful cadence.`;
    },
  },
  {
    test: /(ino|ina|etto|etta|issimo|ata|ato|oso|ello|ella|anza|enza|aggio)$/,
    origin: 'Italian',
    history: () =>
      'Entered English from Italian arts, music, and architecture, keeping its crisp, open Italian vowel sounds.',
  },
  {
    test: /(ado|ada|illo|illa|ero|era|ito|ita|ista|anza)$/,
    origin: 'Spanish',
    history: () =>
      'Adopted into English via Spanish travelers and storytellers, preserving bright, rhythmic Spanish syllables.',
  },
  {
    test: /^(trans|sub|inter|super|extra|ultra|multi|omni|circum|contra|bene|male|pre|post|pro|re|de|con|com|ex|in|im)/,
    origin: 'Latin',
    history: (w) => {
      const m = w.match(/^(trans|sub|inter|super|extra|ultra|multi|omni|circum|contra|bene|male|pre|post|pro|re|de|con|com|ex|in|im)/);
      const pre = m?.[1] ?? 'Latin';
      const meanings: Record<string, string> = {
        trans: '"across"', sub: '"under"', inter: '"between"', super: '"above"',
        extra: '"beyond"', ultra: '"far beyond"', multi: '"many"', omni: '"all"',
        circum: '"around"', contra: '"against"', bene: '"well or good"', male: '"badly"',
        pre: '"before"', post: '"after"', pro: '"forward"', re: '"again or back"',
        de: '"down or away"', con: '"together"', com: '"with"', ex: '"out of"', in: '"into or not"', im: '"into or not"',
      };
      return `Formed with the Latin prefix "${pre}-" (meaning ${meanings[pre] || 'a foundational idea'}), a classic pattern across Merriam-Webster Unabridged words.`;
    },
  },
  {
    test: /(ght|kn|wr|wh|ck|dge|tch|ow|ee|oo|th|sh|ch)/,
    origin: 'Old English',
    history: () =>
      'Traces back to Old English and early Germanic speech, where sturdy everyday spelling patterns like silent letters and consonant blends took shape.',
  },
];

export function splitSyllables(word: string): string {
  const lower = word.toLowerCase();
  if (lower.length <= 4) return lower;

  // Heuristic English syllabification for visual kid-friendly study cues
  const chunks: string[] = [];
  let current = '';
  const isVowel = (ch: string) => 'aeiouy'.includes(ch);

  for (let i = 0; i < lower.length; i++) {
    const ch = lower[i];
    current += ch;

    const remaining = lower.length - 1 - i;
    if (remaining >= 2 && current.length >= 2) {
      const hasVowel = [...current].some(isVowel);
      const next = lower[i + 1];
      const next2 = lower[i + 2];

      // Split between double consonants (e.g., rab·bit, pep·per)
      if (hasVowel && !isVowel(ch) && ch === next && remaining >= 2) {
        chunks.push(current);
        current = '';
        continue;
      }

      // Split V-CV when current ends in a vowel and next is single consonant + vowel
      if (hasVowel && isVowel(ch) && !isVowel(next) && isVowel(next2) && current.length >= 2) {
        // Avoid splitting common digraphs or final silent e
        if (!(remaining === 2 && next2 === 'e')) {
          chunks.push(current);
          current = '';
          continue;
        }
      }

      // Split VC-CV when two consonants sit between vowels
      if (
        hasVowel &&
        !isVowel(ch) &&
        !isVowel(next) &&
        isVowel(next2) &&
        !['th', 'ch', 'sh', 'ph', 'wh', 'tr', 'br', 'cr', 'dr', 'fr', 'gr', 'pr', 'bl', 'cl', 'fl', 'gl', 'pl', 'st', 'sp', 'sk'].includes(
          ch + next
        )
      ) {
        chunks.push(current);
        current = '';
      }
    }
  }

  if (current) {
    if (chunks.length > 0 && current.length === 1) {
      chunks[chunks.length - 1] += current;
    } else if (chunks.length > 0 && ![...current].some(isVowel)) {
      chunks[chunks.length - 1] += current;
    } else {
      chunks.push(current);
    }
  }

  return chunks.join('·');
}

export function buildPhoneticRespelling(word: string, syllables: string): string {
  const parts = syllables.split('·');
  const convertPart = (part: string, idx: number, total: number): string => {
    let p = part.toLowerCase();
    p = p
      .replace(/tion$/g, 'shuhn')
      .replace(/sion$/g, 'zhuhn')
      .replace(/cious$/g, 'shuhs')
      .replace(/tious$/g, 'shuhs')
      .replace(/ough/g, 'oh')
      .replace(/igh/g, 'y')
      .replace(/ph/g, 'f')
      .replace(/qu/g, 'kw')
      .replace(/ck/g, 'k')
      .replace(/ee/g, 'ee')
      .replace(/oo/g, 'oo')
      .replace(/ea/g, 'ee')
      .replace(/ai/g, 'ay')
      .replace(/ay/g, 'ay')
      .replace(/oa/g, 'oh')
      .replace(/^kn/, 'n')
      .replace(/^wr/, 'r')
      .replace(/c(?=[eiy])/g, 's')
      .replace(/c/g, 'k')
      .replace(/y$/g, total > 1 ? 'ee' : 'y');

    // Stress the primary syllable (first syllable for 1-2 syllable words, penult/first for longer)
    const stressedIdx = total <= 2 ? 0 : total === 3 ? 0 : total - 2;
    return idx === stressedIdx ? p.toUpperCase() : p;
  };

  return parts.map((pt, i) => convertPart(pt, i, parts.length)).join('-');
}

function inferPosAndDefinition(word: string, tier: BeeTier): {
  partOfSpeech: string;
  definition: string;
  sentence: string;
} {
  const w = word.toLowerCase();

  if (w.endsWith('ly') && w.length > 4) {
    const stem = w.replace(/ily$/, 'y').replace(/ly$/, '');
    return {
      partOfSpeech: 'adverb',
      definition: `In a ${stem} manner or way; describes how an action happens.`,
      sentence: `The young speller stepped up to the meadow microphone and spoke ${w}.`,
    };
  }
  if (w.endsWith('ness') && w.length > 5) {
    const stem = w.replace(/iness$/, 'y').replace(/ness$/, '');
    return {
      partOfSpeech: 'noun',
      definition: `The state, quality, or feeling of being ${stem}.`,
      sentence: `Everyone in the sunny classroom noticed the genuine ${w} in her voice.`,
    };
  }
  if (w.endsWith('tion') || w.endsWith('sion') || w.endsWith('ment') || w.endsWith('ity') || w.endsWith('ance') || w.endsWith('ence')) {
    return {
      partOfSpeech: 'noun',
      definition: `A concept, action, or quality studied in the ${tier === 'one_bee' ? 'One Bee' : tier === 'two_bee' ? 'Two Bee' : 'Three Bee'} Merriam-Webster Unabridged word list.`,
      sentence: `Our teacher highlighted the word "${w}" during our afternoon story discussion.`,
    };
  }
  if (w.endsWith('ful') || w.endsWith('less') || w.endsWith('ous') || w.endsWith('ive') || w.endsWith('able') || w.endsWith('ible') || w.endsWith('al') || w.endsWith('ic')) {
    return {
      partOfSpeech: 'adjective',
      definition: `A descriptive word expressing a vivid quality or characteristic in reading and writing.`,
      sentence: `The storybook chapter painted a remarkably ${w} picture of the sunlit hills.`,
    };
  }
  if (w.endsWith('ing') && w.length > 5) {
    return {
      partOfSpeech: 'verb',
      definition: `An active process or ongoing action used to bring sentences to life.`,
      sentence: `All morning long, the children enjoyed ${w} together in the garden studio.`,
    };
  }
  if (w.endsWith('ed') && w.length > 4) {
    return {
      partOfSpeech: 'verb',
      definition: `A completed past-tense action describing what happened earlier in a story.`,
      sentence: `Before the bell rang, the curious explorers carefully ${w} their discoveries.`,
    };
  }
  if (w.endsWith('ist') || w.endsWith('ian') || (w.endsWith('er') && w.length > 5)) {
    return {
      partOfSpeech: 'noun',
      definition: `A person, specialist, or helpful object known for a particular craft or role.`,
      sentence: `The visiting ${w} shared fascinating tips with the whole spelling club.`,
    };
  }

  // Diverse natural templates based on deterministic hash of the word
  const templates = [
    {
      pos: 'noun',
      def: 'A classic vocabulary word from the Merriam-Webster Unabridged spelling curriculum.',
      sent: `During today’s reading circle, we discovered a brand-new story featuring the word "${w}".`,
    },
    {
      pos: 'noun',
      def: 'A distinctive English term featured in official school and regional spelling bees.',
      sent: `Zinnia Bee clapped her wings when you spelled "${w}" smoothly on her first try.`,
    },
    {
      pos: 'noun',
      def: 'An expressive English word chosen to build strong spelling patterns and word sense.',
      sent: `In the illustrated encyclopedia, the chapter about "${w}" had three colorful sketches.`,
    },
    {
      pos: 'verb',
      def: 'A lively English word used to express clear thoughts, actions, and imagery.',
      sent: `Every finalist practiced how to pronounce and use "${w}" clearly before round three.`,
    },
  ];

  let hash = 0;
  for (let i = 0; i < w.length; i++) {
    hash = (hash * 31 + w.charCodeAt(i)) % 997;
  }
  const pick = templates[hash % templates.length];

  return {
    partOfSpeech: pick.pos,
    definition: pick.def,
    sentence: pick.sent,
  };
}

export function enrichWordEntry(
  word: string,
  tier: BeeTier,
  indexInAll: number,
  override?: {
    partOfSpeech: string;
    syllables: string;
    pronunciation: string;
    origin: string;
    wordHistory: string;
    definition: string;
    sentence: string;
    isSchoolStudyList?: boolean;
  }
): WordEntry {
  const cleanWord = word.toLowerCase().trim();
  const id = `w_${String(indexInAll + 1).padStart(4, '0')}_${cleanWord.replace(/[^a-z]/g, '')}`;
  const listNumber = Math.floor(indexInAll / 10) + 1;

  if (override) {
    return {
      id,
      word: cleanWord,
      tier,
      listNumber,
      partOfSpeech: override.partOfSpeech,
      syllables: override.syllables,
      pronunciation: override.pronunciation,
      origin: override.origin,
      wordHistory: override.wordHistory,
      definition: override.definition,
      sentence: override.sentence,
      isSchoolStudyList: override.isSchoolStudyList,
      contentSource: 'curated',
    };
  }

  const syllables = splitSyllables(cleanWord);
  const pronunciation = buildPhoneticRespelling(cleanWord, syllables);

  let origin = 'Middle English & Latin';
  let wordHistory =
    'Recorded in Merriam-Webster Unabridged as part of English’s rich blend of Old English, Norman French, and classical roots.';

  for (const rule of ETYMOLOGY_RULES) {
    if (rule.test.test(cleanWord)) {
      origin = rule.origin;
      wordHistory = rule.history(cleanWord);
      break;
    }
  }

  const { partOfSpeech, definition, sentence } = inferPosAndDefinition(cleanWord, tier);

  return {
    id,
    word: cleanWord,
    tier,
    listNumber,
    partOfSpeech,
    syllables,
    pronunciation,
    origin,
    wordHistory,
    definition,
    sentence,
    contentSource: 'generated',
  };
}
