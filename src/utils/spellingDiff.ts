import { spellingKey } from './spelling';

export type DiffOpKind = 'match' | 'substitute' | 'missing' | 'extra';

export interface DiffCell {
  kind: DiffOpKind;
  /** Letter the child typed/spelled (empty string for 'missing') */
  typed: string;
  /** Expected target letter (empty string for 'extra') */
  expected: string;
}

/**
 * Aligns a child's spelling attempt against the target word using Levenshtein DP,
 * producing letter-by-letter match / substitute / missing / extra cells so kids
 * can immediately spot exact typos (like "ie" vs "ei" or a missing silent letter).
 */
export function computeSpellingDiff(attemptRaw: string, targetRaw: string): DiffCell[] {
  const a = spellingKey(attemptRaw);
  const b = spellingKey(targetRaw);
  const m = a.length;
  const n = b.length;

  const dp: number[][] = Array.from({ length: m + 1 }, () => new Array<number>(n + 1).fill(0));
  for (let i = 0; i <= m; i++) dp[i][0] = i;
  for (let j = 0; j <= n; j++) dp[0][j] = j;

  for (let i = 1; i <= m; i++) {
    for (let j = 1; j <= n; j++) {
      if (a[i - 1] === b[j - 1]) {
        dp[i][j] = dp[i - 1][j - 1];
      } else {
        dp[i][j] = 1 + Math.min(dp[i - 1][j - 1], dp[i - 1][j], dp[i][j - 1]);
      }
    }
  }

  const cells: DiffCell[] = [];
  let i = m;
  let j = n;
  while (i > 0 || j > 0) {
    if (i > 0 && j > 0 && a[i - 1] === b[j - 1] && dp[i][j] === dp[i - 1][j - 1]) {
      cells.push({ kind: 'match', typed: a[i - 1], expected: b[j - 1] });
      i -= 1;
      j -= 1;
    } else if (i > 0 && j > 0 && dp[i][j] === dp[i - 1][j - 1] + 1) {
      cells.push({ kind: 'substitute', typed: a[i - 1], expected: b[j - 1] });
      i -= 1;
      j -= 1;
    } else if (i > 0 && dp[i][j] === dp[i - 1][j] + 1) {
      cells.push({ kind: 'extra', typed: a[i - 1], expected: '' });
      i -= 1;
    } else {
      cells.push({ kind: 'missing', typed: '', expected: b[j - 1] });
      j -= 1;
    }
  }

  cells.reverse();
  return cells;
}

/**
 * Summarizes the diff into a gentle, human-readable note (only use when revealing the word).
 */
export function describeSpellingDiff(cells: DiffCell[]): string {
  const subs = cells.filter((c) => c.kind === 'substitute').length;
  const missing = cells.filter((c) => c.kind === 'missing').length;
  const extra = cells.filter((c) => c.kind === 'extra').length;
  const parts: string[] = [];
  if (subs > 0) parts.push(`${subs} ${subs === 1 ? 'swapped letter' : 'swapped letters'}`);
  if (missing > 0) parts.push(`${missing} ${missing === 1 ? 'missing letter' : 'missing letters'}`);
  if (extra > 0) parts.push(`${extra} ${extra === 1 ? 'extra letter' : 'extra letters'}`);
  return parts.length ? parts.join(' · ') : 'Exact match!';
}
