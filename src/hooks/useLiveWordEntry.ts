import { useEffect, useMemo, useState } from 'react';
import type { WordEntry } from '../types';
import {
  getCachedLiveLookup,
  lookupLiveWord,
  mergeLiveLookup,
  needsLiveLookup,
  type LiveWordLookup,
} from '../utils/liveDictionary';

/**
 * Enriches a single WordEntry on demand when its definition or word history is blank.
 * Preserves curated and Merriam-Webster fields untouched.
 */
export function useLiveWordEntry(entry: WordEntry | null): {
  entry: WordEntry | null;
  loading: boolean;
} {
  const wordKey = entry?.word.trim().toLowerCase() ?? '';
  const shouldFetch = Boolean(entry && needsLiveLookup(entry));

  const [lookup, setLookup] = useState<LiveWordLookup | null | undefined>(() =>
    wordKey ? getCachedLiveLookup(wordKey) : undefined
  );
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (!entry || !shouldFetch) {
      setLookup(undefined);
      setLoading(false);
      return;
    }

    const cached = getCachedLiveLookup(entry.word);
    if (cached !== undefined) {
      setLookup(cached);
      setLoading(false);
      return;
    }

    let cancelled = false;
    setLoading(true);
    void lookupLiveWord(entry.word).then((res) => {
      if (cancelled) return;
      setLookup(res);
      setLoading(false);
    });

    return () => {
      cancelled = true;
    };
  }, [entry?.id, wordKey, shouldFetch]);

  const enriched = useMemo(() => {
    if (!entry) return null;
    return mergeLiveLookup(entry, lookup);
  }, [entry, lookup]);

  return { entry: enriched, loading };
}

/**
 * Gently enriches a visible page of Word Bank entries in small parallel batches
 * so cards populate with definitions & origins automatically instead of showing blanks.
 */
export function useLiveWordPage(entries: WordEntry[]): {
  entries: WordEntry[];
  loadingIds: Set<string>;
} {
  const [lookupMap, setLookupMap] = useState<Record<string, LiveWordLookup | null>>({});
  const [loadingIds, setLoadingIds] = useState<Set<string>>(() => new Set());

  const pageSignature = entries.map((e) => e.id).join('|');

  useEffect(() => {
    const targets = entries.filter((e) => needsLiveLookup(e));
    if (targets.length === 0) {
      setLoadingIds(new Set());
      return;
    }

    // Seed immediately from local cache
    const cachedHits: Record<string, LiveWordLookup | null> = {};
    const toFetch: WordEntry[] = [];
    for (const item of targets) {
      const cached = getCachedLiveLookup(item.word);
      if (cached !== undefined) {
        cachedHits[item.id] = cached;
      } else {
        toFetch.push(item);
      }
    }

    if (Object.keys(cachedHits).length > 0) {
      setLookupMap((prev) => ({ ...prev, ...cachedHits }));
    }
    if (toFetch.length === 0) {
      setLoadingIds(new Set());
      return;
    }

    let cancelled = false;
    setLoadingIds(new Set(toFetch.map((t) => t.id)));

    const CONCURRENCY = 4;
    let cursor = 0;

    const worker = async () => {
      while (!cancelled && cursor < toFetch.length) {
        const current = toFetch[cursor++];
        const result = await lookupLiveWord(current.word);
        if (cancelled) return;
        setLookupMap((prev) => ({ ...prev, [current.id]: result }));
        setLoadingIds((prev) => {
          if (!prev.has(current.id)) return prev;
          const next = new Set(prev);
          next.delete(current.id);
          return next;
        });
      }
    };

    void Promise.all(Array.from({ length: Math.min(CONCURRENCY, toFetch.length) }, () => worker()));

    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pageSignature]);

  const enrichedEntries = useMemo(
    () =>
      entries.map((entry) => {
        const live = lookupMap[entry.id] ?? getCachedLiveLookup(entry.word);
        return mergeLiveLookup(entry, live);
      }),
    [entries, lookupMap]
  );

  return { entries: enrichedEntries, loadingIds };
}
