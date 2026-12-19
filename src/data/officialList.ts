import type { BeeTier, WordEntry } from '../types';
import { spellingKey } from '../utils/spelling';
import { MW_REF_LABEL, type MwCluesFile } from './mwClues';

/**
 * Scripps "Words of the Champions" list, as produced by scripts/parse-woc.py.
 *
 * The list is copyrighted (The E.W. Scripps Company) and the repo is public, so the JSON
 * lives in data/private/ (gitignored) and is never bundled. scripts/upload-official-list.ts
 * builds entries with the functions below and uploads them to Firestore, where only
 * allow-listed accounts can read them (see officialListRemote.ts and firestore.rules).
 */
export interface OfficialListEntry {
  word: string;
  variants: string[];
  page: number;
  marks?: Record<string, number>;
  sourceNote?: string;
}

export interface OfficialListFile {
  source: string;
  tiers: Record<BeeTier, OfficialListEntry[]>;
}

export interface OfficialList {
  /** e.g. "2027", from the file name woc-2027.json */
  year: string;
  source: string;
  entries: WordEntry[];
}

const TIERS: BeeTier[] = ['one_bee', 'two_bee', 'three_bee'];

/** Stable across list years so progress on a word carries over: woc_<letters>. */
export function officialWordId(word: string): string {
  return `woc_${spellingKey(word)}`;
}

/**
 * Turns the parsed list into playable entries. Only what the list prints is used:
 * spelling, tier, alternates, and any printed note. Every clue field stays '' — the UI
 * shows those as "not verified yet" until a real dictionary source fills them.
 */
export function buildOfficialEntries(file: OfficialListFile): WordEntry[] {
  const out: WordEntry[] = [];
  const seen = new Set<string>();
  for (const tier of TIERS) {
    (file.tiers[tier] ?? []).forEach((src, i) => {
      const word = src.word.trim();
      const id = officialWordId(word);
      if (!word || word.length > 48 || id === 'woc_' || seen.has(id)) return;
      seen.add(id);
      out.push({
        id,
        word,
        tier,
        listNumber: i + 1,
        partOfSpeech: '',
        syllables: '',
        pronunciation: '',
        origin: '',
        wordHistory: '',
        definition: '',
        sentence: '',
        contentSource: 'official',
        alternateSpellings: src.variants.filter((v) => v.trim() && v.trim() !== word),
        ...(src.sourceNote ? { sourceNote: src.sourceNote } : {}),
      });
    });
  }
  return out;
}

/**
 * Copies Merriam-Webster clues (scripts/enrich-from-mw.ts output) onto official entries.
 * Only 'filled' results add text; 'blocked' ones just record that MW had nothing.
 */
export function applyMwClues(entries: WordEntry[], file: MwCluesFile): WordEntry[] {
  return entries.map((e) => {
    const r = file.words[e.id];
    if (!r) return e;
    if (r.status === 'blocked') {
      const dictionary =
        r.refs.length > 1 ? "Merriam-Webster's School or Elementary Dictionary" : MW_REF_LABEL[r.refs[0]];
      return { ...e, clueSource: { status: 'blocked', dictionary, fetchedAt: r.fetchedAt } };
    }
    return {
      ...e,
      partOfSpeech: r.partOfSpeech,
      pronunciation: r.pronunciation,
      syllables: r.syllables,
      definition: r.definition,
      wordHistory: r.etymology,
      sentence: r.sentence,
      clueSource: {
        status: 'filled',
        dictionary: MW_REF_LABEL[r.ref],
        fetchedAt: r.fetchedAt,
        ...(r.matchType === 'stem' ? { headword: r.matchedHeadword } : {}),
      },
    };
  });
}

/** The list year the app asks Firestore for. One year is installed at a time; word ids
 * (woc_<letters>) don't include the year, so progress carries over to the next list. */
export const OFFICIAL_LIST_YEAR = '2027';
