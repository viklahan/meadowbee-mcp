import { useSyncExternalStore } from 'react';
import { getWordBankState, subscribeWordBank, type WordBankState } from '../data/wordBank';

/**
 * Re-renders when the word bank changes (official list installed or removed).
 * Use `version` in useMemo deps for anything derived from the bank.
 */
export function useWordBank(): WordBankState {
  return useSyncExternalStore(subscribeWordBank, getWordBankState, getWordBankState);
}
