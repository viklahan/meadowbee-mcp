import type { WordEntry } from '../types';
import { cleanArchaicChars, maskSpellingLeak } from './clueSafety';

export interface LiveWordAudioUrls {
  us?: string;
  uk?: string;
  any?: string;
}

export interface LiveWordLookup {
  word: string;
  definition: string;
  partOfSpeech: string;
  sentence: string;
  origin: string;
  wordHistory: string;
  pronunciation: string;
  audioUrls?: LiveWordAudioUrls;
  sourceName: string;
  sourceUrl: string;
  fetchedAt: string;
}

const CACHE_KEY = 'meadowbee_live_dict_v3';
const MAX_CACHE_ENTRIES = 800;

const memoryCache = new Map<string, LiveWordLookup | null>();
const inFlight = new Map<string, Promise<LiveWordLookup | null>>();
let storageLoaded = false;

function normalizeKey(word: string): string {
  return word.trim().toLowerCase();
}

function ensureStorageLoaded(): void {
  if (storageLoaded) return;
  storageLoaded = true;
  if (typeof window === 'undefined' || !window.localStorage) return;
  try {
    const raw = window.localStorage.getItem(CACHE_KEY);
    if (!raw) return;
    const parsed = JSON.parse(raw) as Record<string, LiveWordLookup | null>;
    if (parsed && typeof parsed === 'object') {
      for (const [k, v] of Object.entries(parsed)) {
        memoryCache.set(k, v);
      }
    }
  } catch {
    // Ignore storage read errors (private browsing / corrupted cache)
  }
}

function persistCache(): void {
  if (typeof window === 'undefined' || !window.localStorage) return;
  try {
    const entries = Array.from(memoryCache.entries());
    const trimmed = entries.length > MAX_CACHE_ENTRIES ? entries.slice(entries.length - MAX_CACHE_ENTRIES) : entries;
    const obj: Record<string, LiveWordLookup | null> = {};
    for (const [k, v] of trimmed) {
      obj[k] = v;
    }
    window.localStorage.setItem(CACHE_KEY, JSON.stringify(obj));
  } catch {
    // Ignore quota errors
  }
}

export function getCachedLiveLookup(word: string): LiveWordLookup | null | undefined {
  ensureStorageLoaded();
  const key = normalizeKey(word);
  if (!memoryCache.has(key)) return undefined;
  return memoryCache.get(key) ?? null;
}

export function needsLiveLookup(entry: WordEntry | null | undefined): boolean {
  if (!entry) return false;
  if (entry.contentSource === 'curated') return false;
  return !entry.definition.trim() || !entry.sentence.trim() || !entry.wordHistory.trim();
}

export function stripHtmlTags(html: string): string {
  return html
    // Remove <style>...</style> and <script>...</script> contents first so MediaWiki CSS never leaks
    .replace(/<style\b[^>]*>[\s\S]*?<\/style>/gi, ' ')
    .replace(/<script\b[^>]*>[\s\S]*?<\/script>/gi, ' ')
    .replace(/<[^>]+>/g, ' ')
    .replace(/&nbsp;/gi, ' ')
    .replace(/&amp;/gi, '&')
    .replace(/&quot;/gi, '"')
    .replace(/&#39;|&apos;/gi, "'")
    .replace(/&lt;/gi, '<')
    .replace(/&gt;/gi, '>')
    .replace(/\s+/g, ' ')
    .replace(/\s+([,.;:!?])/g, '$1')
    .trim();
}

const UNSAFE_KID_TERMS =
  /\b(?:fuck\w*|shit\w*|bitch\w*|bastard\w*|damn\w*|hell\b|asshole\w*|slut\w*|whore\w*|porn\w*|sex\w*|rape\w*|murder\w*|suicid\w*|cocaine|heroin|meth\b|drunk\w*|alcohol\w*|prisoner|incarcerat\w*|slaughter\w*|corpse|kill(?:ed|ing|er)?|shoot(?:ing)?|bloody|nazi\w*|prostitut\w*|nude|naked)\b/i;

const CITATION_NOISE =
  /^(?:\d{3,4}\b|c\.\s*\d{3,4}|circa\s*\d{3,4})|\b(?:page\s+\d+|pp?\.\s*\d+|vol(?:ume)?\.?\s*\d+|chapter\s+\d+|edition|isbn|https?:\/\/|www\.)/i;

/**
 * Picks the cleanest, most natural, kid-safe dictionary example sentence for a word,
 * filtering out bibliographic citations, markup artifacts, fragments, and adult quotes.
 */
export function pickBestExampleSentence(candidates: string[], word: string): string {
  const target = word.trim();
  if (!target || candidates.length === 0) return '';

  let bestSentence = '';
  let bestScore = -Infinity;

  for (const raw of candidates) {
    if (!raw || raw.includes('\n')) continue;
    const cleaned = stripHtmlTags(raw)
      .replace(/^[\s*•\-–—]+/, '')
      .replace(/\s*\[…\]\s*/g, ' ')
      .replace(/\s*\[\.\.\.\]\s*/g, ' ')
      .replace(/\s+/g, ' ')
      .trim();

    if (cleaned.length < 18 || cleaned.length > 175) continue;
    if (CITATION_NOISE.test(cleaned)) continue;
    if (UNSAFE_KID_TERMS.test(cleaned)) continue;
    if (/\[[^\]]{2,}\]/.test(cleaned)) continue;

    // Verify our quiz masker actually detects and hides the target word (or its inflection)
    const masked = maskSpellingLeak(cleaned, target);
    if (!masked.includes('______')) continue;

    let score = 0;
    // Prefer complete sentences with normal capitalization and punctuation
    if (/^[A-Z“"']/.test(cleaned)) score += 20;
    if (/[.!?]["”']?$/.test(cleaned)) score += 25;
    // Prefer the exact base word over inflections
    if (new RegExp(`\\b${target.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}\\b`, 'i').test(cleaned)) {
      score += 18;
    }
    // Ideal kid-readable sentence length: 32–115 chars
    if (cleaned.length >= 32 && cleaned.length <= 115) score += 20;
    else if (cleaned.length <= 145) score += 8;
    // Slightly penalize heavy quote/semicolon clutter
    if (cleaned.includes(';')) score -= 6;
    if ((cleaned.match(/,/g) ?? []).length > 3) score -= 8;

    if (score > bestScore) {
      bestScore = score;
      bestSentence = cleaned;
    }
  }

  return bestSentence;
}

/**
 * Extracts the English `=== Etymology ===` (or `=== Etymology 1 ===`) paragraph
 * from a Wiktionary plain-text page extract.
 */
export function extractWiktionaryEtymology(extract: string): string {
  if (!extract) return '';
  // Limit to the English language section (starts at "== English ==" until next "\n== Other ==")
  const engStart = extract.search(/^==\s*English\s*==/m);
  if (engStart === -1) return '';
  const afterEng = extract.slice(engStart + 1);
  const nextLangOffset = afterEng.search(/\n==\s*[^=\n]+\s*==\s*(?:\n|$)/);
  const engSection = nextLangOffset === -1 ? afterEng : afterEng.slice(0, nextLangOffset);

  const etymMatch = engSection.match(/===\s*Etymology(?:\s+1)?\s*===\s*\n([\s\S]*?)(?:\n===|\n==|$)/i);
  if (!etymMatch) return '';

  const rawParagraph = etymMatch[1]
    .split(/\n{2,}/)
    .map((p) => p.replace(/\s+/g, ' ').trim())
    .find((p) => p.length > 0);

  if (!rawParagraph) return '';
  // Drop trailing "See also ..." or "Compare ..." dictionary cross-references
  const cleaned = rawParagraph
    .replace(/\s*(?:See also|Compare|Doublet of|Cognate with)\b[\s\S]*$/i, '')
    .trim();
  const base = cleaned || rawParagraph;
  return base.length > 260 ? `${base.slice(0, 257).replace(/\s+\S*$/, '')}…` : base;
}

const ORIGIN_PATTERNS = [
  'Old English',
  'Middle English',
  'Old French',
  'Middle French',
  'Anglo-French',
  'Late Latin',
  'Medieval Latin',
  'New Latin',
  'Ancient Greek',
  'Old Norse',
  'Old High German',
  'Middle Dutch',
  'French',
  'Latin',
  'Greek',
  'German',
  'Italian',
  'Spanish',
  'Portuguese',
  'Dutch',
  'Arabic',
  'Hebrew',
  'Sanskrit',
  'Japanese',
  'Chinese',
  'Russian',
  'Yiddish',
  'Persian',
  'Hindi',
  'Scottish',
  'Irish',
  'Welsh',
  'Gaelic',
  'Turkish',
  'Swahili',
  'Nahuatl',
  'Hawaiian',
  'English',
];

export function detectPrimaryOrigin(etymologyText: string): string {
  if (!etymologyText) return '';
  for (const lang of ORIGIN_PATTERNS) {
    if (new RegExp(`\\b${lang.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}\\b`).test(etymologyText)) {
      return lang;
    }
  }
  return '';
}

function firstSentence(text: string): string {
  const clean = text.replace(/\s+/g, ' ').trim();
  if (!clean) return '';
  const match = clean.match(/^[^.!?]+[.!?]/);
  const s = match ? match[0].trim() : clean;
  return s.length > 220 ? `${s.slice(0, 217).replace(/\s+\S*$/, '')}…` : s;
}

interface DictApiMeaning {
  partOfSpeech?: string;
  definitions?: Array<{ definition?: string; example?: string }>;
}

interface DictApiEntry {
  phonetic?: string;
  phonetics?: Array<{ text?: string; audio?: string }>;
  meanings?: DictApiMeaning[];
}

function extractAudioUrls(entries: DictApiEntry[]): LiveWordAudioUrls | undefined {
  const urls: LiveWordAudioUrls = {};
  for (const entry of entries) {
    for (const p of entry.phonetics ?? []) {
      const raw = (p.audio ?? '').trim();
      if (!raw || !/^https?:\/\//i.test(raw)) continue;
      if (!urls.any) urls.any = raw;
      if (!urls.us && /[-_/](?:us|am)(?:[-_.]|\.mp3|\.ogg|$)/i.test(raw)) {
        urls.us = raw;
      } else if (!urls.uk && /[-_/](?:uk|gb|au)(?:[-_.]|\.mp3|\.ogg|$)/i.test(raw)) {
        urls.uk = raw;
      }
    }
  }
  return urls.any || urls.us || urls.uk ? urls : undefined;
}

export function pickAudioUrlForAccent(
  audioUrls: LiveWordAudioUrls | undefined,
  accent: 'us' | 'uk' | 'auto'
): string | null {
  if (!audioUrls) return null;
  if (accent === 'uk') return audioUrls.uk || audioUrls.us || audioUrls.any || null;
  return audioUrls.us || audioUrls.any || audioUrls.uk || null;
}

const audioOnlyCache = new Map<string, LiveWordAudioUrls | null>();
const audioInFlight = new Map<string, Promise<LiveWordAudioUrls | null>>();

export function getCachedAudioUrl(word: string, accent: 'us' | 'uk' | 'auto' = 'us'): string | null {
  ensureStorageLoaded();
  const key = normalizeKey(word);
  if (!key) return null;
  const full = memoryCache.get(key);
  if (full?.audioUrls) {
    return pickAudioUrlForAccent(full.audioUrls, accent);
  }
  const cachedOnly = audioOnlyCache.get(key);
  if (cachedOnly) {
    return pickAudioUrlForAccent(cachedOnly, accent);
  }
  return null;
}

/**
 * Fetches a studio human pronunciation MP3 URL for any word (including curated words)
 * from Free Dictionary API, with in-memory caching and in-flight deduplication.
 */
export async function lookupWordAudioUrl(
  rawWord: string,
  accent: 'us' | 'uk' | 'auto' = 'us'
): Promise<string | null> {
  ensureStorageLoaded();
  const key = normalizeKey(rawWord);
  if (!key || /\s/.test(key)) return null;

  const full = memoryCache.get(key);
  if (full !== undefined) {
    return pickAudioUrlForAccent(full?.audioUrls, accent);
  }
  if (audioOnlyCache.has(key)) {
    return pickAudioUrlForAccent(audioOnlyCache.get(key) ?? undefined, accent);
  }

  let pending = audioInFlight.get(key);
  if (!pending) {
    pending = (async (): Promise<LiveWordAudioUrls | null> => {
      try {
        const res = await fetch(`https://api.dictionaryapi.dev/api/v2/entries/en/${encodeURIComponent(key)}`);
        if (!res.ok) {
          audioOnlyCache.set(key, null);
          return null;
        }
        const data = (await res.json()) as DictApiEntry[];
        const urls = Array.isArray(data) ? extractAudioUrls(data) ?? null : null;
        audioOnlyCache.set(key, urls);
        return urls;
      } catch {
        return null;
      } finally {
        audioInFlight.delete(key);
      }
    })();
    audioInFlight.set(key, pending);
  }

  const urls = await pending;
  return pickAudioUrlForAccent(urls ?? undefined, accent);
}

async function fetchFreeDictionary(word: string): Promise<Partial<LiveWordLookup> | null> {
  try {
    const res = await fetch(`https://api.dictionaryapi.dev/api/v2/entries/en/${encodeURIComponent(word)}`);
    if (!res.ok) return null;
    const data = (await res.json()) as DictApiEntry[];
    if (!Array.isArray(data) || data.length === 0) return null;
    const first = data[0];
    let definition = '';
    let partOfSpeech = '';
    const candidateExamples: string[] = [];

    for (const entry of data) {
      for (const meaning of entry.meanings ?? []) {
        for (const def of meaning.definitions ?? []) {
          const d = def.definition?.trim() ?? '';
          const ex = def.example?.trim() ?? '';
          if (!definition && d) {
            definition = d;
            partOfSpeech = meaning.partOfSpeech?.trim() ?? '';
          }
          if (ex) {
            candidateExamples.push(ex);
          }
        }
      }
    }

    const sentence = pickBestExampleSentence(candidateExamples, word);
    const audioUrls = extractAudioUrls(data);
    const phonetic = (first.phonetic || first.phonetics?.find((p) => p.text)?.text || '')
      .replace(/^\/|\/$/g, '')
      .trim();

    if (!definition && !sentence && !audioUrls) return null;
    return {
      definition,
      partOfSpeech,
      sentence,
      pronunciation: phonetic,
      audioUrls,
      sourceName: 'Free Dictionary (Wiktionary)',
      sourceUrl: `https://en.wiktionary.org/wiki/${encodeURIComponent(word)}`,
    };
  } catch {
    return null;
  }
}

interface WiktRestEntry {
  partOfSpeech?: string;
  definitions?: Array<{
    definition?: string;
    examples?: string[];
    parsedExamples?: Array<{ example?: string }>;
  }>;
}

async function fetchWiktionaryDefinition(word: string): Promise<Partial<LiveWordLookup> | null> {
  try {
    const res = await fetch(
      `https://en.wiktionary.org/api/rest_v1/page/definition/${encodeURIComponent(word)}`
    );
    if (!res.ok) return null;
    const data = (await res.json()) as { en?: WiktRestEntry[] };
    const enList = data?.en;
    if (!Array.isArray(enList) || enList.length === 0) return null;

    let definition = '';
    let partOfSpeech = '';
    const candidateExamples: string[] = [];

    for (const item of enList) {
      for (const def of item.definitions ?? []) {
        const cleanDef = stripHtmlTags(def.definition ?? '');
        if (!definition && cleanDef.length >= 4) {
          definition = cleanDef;
          partOfSpeech = (item.partOfSpeech ?? '').toLowerCase();
        }
        if (Array.isArray(def.parsedExamples)) {
          for (const pe of def.parsedExamples) {
            if (pe?.example) candidateExamples.push(pe.example);
          }
        }
        if (Array.isArray(def.examples)) {
          for (const ex of def.examples) {
            if (ex) candidateExamples.push(ex);
          }
        }
      }
    }

    const sentence = pickBestExampleSentence(candidateExamples, word);
    if (!definition && !sentence) return null;
    return {
      definition,
      partOfSpeech,
      sentence,
      sourceName: 'Wiktionary',
      sourceUrl: `https://en.wiktionary.org/wiki/${encodeURIComponent(word)}`,
    };
  } catch {
    return null;
  }
}

interface FreeDictV1Sense {
  definition?: string;
  examples?: string[];
  quotes?: Array<{ text?: string }>;
  subsenses?: FreeDictV1Sense[];
}

interface FreeDictV1Response {
  entries?: Array<{
    partOfSpeech?: string;
    pronunciations?: Array<{ text?: string; tags?: string[] }>;
    senses?: FreeDictV1Sense[];
  }>;
  source?: { url?: string };
}

async function fetchFreeDictionaryApiV1(word: string): Promise<Partial<LiveWordLookup> | null> {
  try {
    const res = await fetch(`https://freedictionaryapi.com/api/v1/entries/en/${encodeURIComponent(word)}`);
    if (!res.ok) return null;
    const data = (await res.json()) as FreeDictV1Response;
    const entries = data?.entries;
    if (!Array.isArray(entries) || entries.length === 0) return null;

    let definition = '';
    let partOfSpeech = '';
    let pronunciation = '';
    const exampleCandidates: string[] = [];
    const quoteCandidates: string[] = [];

    const collectSense = (sense: FreeDictV1Sense, pos: string) => {
      const defText = (sense.definition ?? '').trim();
      if (!definition && defText.length >= 4) {
        definition = defText;
        partOfSpeech = pos;
      }
      for (const ex of sense.examples ?? []) {
        if (ex) exampleCandidates.push(ex);
      }
      for (const q of sense.quotes ?? []) {
        if (q?.text) quoteCandidates.push(q.text);
      }
      for (const sub of sense.subsenses ?? []) {
        collectSense(sub, pos);
      }
    };

    for (const entry of entries) {
      const pos = (entry.partOfSpeech ?? '').toLowerCase();
      if (!pronunciation && Array.isArray(entry.pronunciations)) {
        const us = entry.pronunciations.find((p) => p.tags?.some((t) => /american|us/i.test(t)) && p.text);
        const anyPron = us || entry.pronunciations.find((p) => p.text);
        if (anyPron?.text) {
          pronunciation = anyPron.text.replace(/^\/|\/$/g, '').trim();
        }
      }
      for (const sense of entry.senses ?? []) {
        collectSense(sense, pos);
      }
    }

    // Prefer direct usage examples over literary quotes
    const sentence =
      pickBestExampleSentence(exampleCandidates, word) ||
      pickBestExampleSentence(quoteCandidates, word);

    if (!definition && !sentence) return null;
    return {
      definition,
      partOfSpeech,
      sentence,
      pronunciation,
      sourceName: 'Free Dictionary (Wiktionary)',
      sourceUrl: data.source?.url || `https://en.wiktionary.org/wiki/${encodeURIComponent(word)}`,
    };
  } catch {
    return null;
  }
}

async function fetchWiktionaryEtymology(word: string): Promise<{ wordHistory: string; origin: string } | null> {
  try {
    const url =
      `https://en.wiktionary.org/w/api.php?action=query&prop=extracts&explaintext=1` +
      `&titles=${encodeURIComponent(word)}&format=json&origin=*`;
    const res = await fetch(url);
    if (!res.ok) return null;
    const data = (await res.json()) as {
      query?: { pages?: Record<string, { missing?: string; extract?: string }> };
    };
    const pages = data?.query?.pages;
    if (!pages) return null;
    const page = Object.values(pages)[0];
    if (!page || 'missing' in page || !page.extract) return null;

    const etym = extractWiktionaryEtymology(page.extract);
    if (!etym) return null;
    return {
      wordHistory: etym,
      origin: detectPrimaryOrigin(cleanArchaicChars(etym)),
    };
  } catch {
    return null;
  }
}

async function fetchWikipediaSummary(word: string): Promise<Partial<LiveWordLookup> | null> {
  try {
    const res = await fetch(
      `https://en.wikipedia.org/api/rest_v1/page/summary/${encodeURIComponent(word)}`
    );
    if (!res.ok) return null;
    const data = (await res.json()) as {
      type?: string;
      extract?: string;
      content_urls?: { desktop?: { page?: string } };
    };
    if (!data || data.type === 'disambiguation' || !data.extract) return null;
    const summary = firstSentence(data.extract);
    if (!summary) return null;
    return {
      definition: summary,
      sourceName: 'Wikipedia',
      sourceUrl: data.content_urls?.desktop?.page || `https://en.wikipedia.org/wiki/${encodeURIComponent(word)}`,
    };
  } catch {
    return null;
  }
}

/**
 * Fetches definition, kid-safe example sentence, and word history (etymology) for a word
 * from CORS-enabled open dictionary & encyclopedia APIs (Free Dictionary API, Wiktionary,
 * FreeDictionaryAPI, and Wikipedia), with in-memory + localStorage caching and deduplication.
 */
export async function lookupLiveWord(rawWord: string): Promise<LiveWordLookup | null> {
  ensureStorageLoaded();
  const key = normalizeKey(rawWord);
  if (!key) return null;

  if (memoryCache.has(key)) {
    return memoryCache.get(key) ?? null;
  }

  const existingPromise = inFlight.get(key);
  if (existingPromise) return existingPromise;

  const task = (async (): Promise<LiveWordLookup | null> => {
    // Query Free Dictionary and Wiktionary etymology in parallel first.
    const [dictRes, etymRes] = await Promise.all([
      fetchFreeDictionary(key),
      fetchWiktionaryEtymology(key),
    ]);

    let definition = dictRes?.definition ?? '';
    let partOfSpeech = dictRes?.partOfSpeech ?? '';
    let sentence = dictRes?.sentence ?? '';
    let pronunciation = dictRes?.pronunciation ?? '';
    let sourceName = dictRes?.sourceName ?? '';
    let sourceUrl = dictRes?.sourceUrl ?? '';

    const absorb = (extra: Partial<LiveWordLookup> | null) => {
      if (!extra) return;
      if (!definition && extra.definition) {
        definition = extra.definition;
        if (!partOfSpeech && extra.partOfSpeech) partOfSpeech = extra.partOfSpeech;
        if (!sourceName && extra.sourceName) sourceName = extra.sourceName;
        if (!sourceUrl && extra.sourceUrl) sourceUrl = extra.sourceUrl;
      }
      if (!partOfSpeech && extra.partOfSpeech) partOfSpeech = extra.partOfSpeech;
      if (!sentence && extra.sentence) sentence = extra.sentence;
      if (!pronunciation && extra.pronunciation) pronunciation = extra.pronunciation;
      if (!sourceName && extra.sourceName) sourceName = extra.sourceName;
      if (!sourceUrl && extra.sourceUrl) sourceUrl = extra.sourceUrl;
    };

    // If either definition OR example sentence is still blank, query Wiktionary REST definitions
    if (!definition || !sentence) {
      absorb(await fetchWiktionaryDefinition(key));
    }
    // If either definition OR example sentence is still blank, query FreeDictionaryAPI v1 (includes usage examples & quotes)
    if (!definition || !sentence) {
      absorb(await fetchFreeDictionaryApiV1(key));
    }
    // Final fallback for rare proper nouns / encyclopedia terms
    if (!definition) {
      absorb(await fetchWikipediaSummary(key));
    }

    const hasAnything = Boolean(definition || sentence || etymRes?.wordHistory);
    if (!hasAnything) {
      memoryCache.set(key, null);
      persistCache();
      return null;
    }

    const combined: LiveWordLookup = {
      word: rawWord,
      definition,
      partOfSpeech,
      sentence,
      origin: etymRes?.origin ?? '',
      wordHistory: etymRes?.wordHistory ?? '',
      pronunciation,
      audioUrls: dictRes?.audioUrls,
      sourceName: sourceName || (etymRes ? 'Wiktionary' : 'Dictionary'),
      sourceUrl: sourceUrl || `https://en.wiktionary.org/wiki/${encodeURIComponent(key)}`,
      fetchedAt: new Date().toISOString(),
    };

    memoryCache.set(key, combined);
    persistCache();
    return combined;
  })();

  inFlight.set(key, task);
  try {
    return await task;
  } finally {
    inFlight.delete(key);
  }
}

/**
 * Non-mutating merge: fills only blank fields on a WordEntry while preserving
 * any curated or Merriam-Webster fields already stored on the entry.
 */
export function mergeLiveLookup(entry: WordEntry, lookup: LiveWordLookup | null | undefined): WordEntry {
  if (!lookup) return entry;

  const definition = entry.definition.trim() || lookup.definition;
  const partOfSpeech = entry.partOfSpeech.trim() || lookup.partOfSpeech;
  const sentence = entry.sentence.trim() || lookup.sentence;
  const origin = entry.origin.trim() || lookup.origin;
  const wordHistory = entry.wordHistory.trim() || lookup.wordHistory;
  const pronunciation = entry.pronunciation.trim() || lookup.pronunciation;

  const usedLive =
    (!entry.definition.trim() && Boolean(lookup.definition)) ||
    (!entry.wordHistory.trim() && Boolean(lookup.wordHistory)) ||
    (!entry.sentence.trim() && Boolean(lookup.sentence));

  if (!usedLive) return entry;

  return {
    ...entry,
    definition,
    partOfSpeech,
    sentence,
    origin,
    wordHistory,
    pronunciation,
    clueSource: entry.clueSource?.status === 'filled'
      ? entry.clueSource
      : {
          status: 'filled',
          dictionary: lookup.sourceName,
          headword: entry.word,
          fetchedAt: lookup.fetchedAt,
        },
  };
}
