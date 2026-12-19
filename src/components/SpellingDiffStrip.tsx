import React, { useMemo } from 'react';
import { computeSpellingDiff, describeSpellingDiff } from '../utils/spellingDiff';

interface SpellingDiffStripProps {
  attempt: string;
  targetWord: string;
  /**
   * When false (during active retries in quiz mode), NEVER reveals the correct letters—
   * shows only the child's typed letters with green matches and amber spots to double-check.
   * When true (after reveal, after solving a retry, or on Revision List), shows full side-by-side comparison.
   */
  revealCorrect: boolean;
  compact?: boolean;
}

export const SpellingDiffStrip: React.FC<SpellingDiffStripProps> = ({
  attempt,
  targetWord,
  revealCorrect,
  compact = false,
}) => {
  const cells = useMemo(() => computeSpellingDiff(attempt, targetWord), [attempt, targetWord]);
  const summary = useMemo(() => describeSpellingDiff(cells), [cells]);

  if (!attempt.trim()) return null;

  const tileCls = compact
    ? 'w-6 h-7 text-xs rounded-md'
    : 'w-8 h-9 sm:w-9 sm:h-10 text-sm sm:text-base rounded-lg';

  if (!revealCorrect) {
    // Quiz-safe view: show only the letters the child entered (no missing placeholders or target chars)
    const typedCells = cells.filter((c) => c.typed !== '');
    if (typedCells.length === 0) return null;
    const matchCount = typedCells.filter((c) => c.kind === 'match').length;

    return (
      <div className="p-3 rounded-xl bg-white/90 dark:bg-[#18251C] border border-[#F2C3B7] dark:border-[#66332B] text-left">
        <div className="flex flex-wrap items-center justify-between gap-2 mb-2">
          <span className="text-[11px] font-semibold text-[#7F2D1D] dark:text-[#FCA5A5]">
            Your try · green letters are right, check the amber ones
          </span>
          <span className="text-[11px] font-mono font-semibold text-[#2A7D4F] dark:text-[#4ADE80] tabular-nums">
            {matchCount} matched
          </span>
        </div>
        <div className="flex flex-wrap items-center justify-center gap-1">
          {typedCells.map((cell, idx) => (
            <span
              key={idx}
              className={`${tileCls} font-display font-bold uppercase inline-flex items-center justify-center border ${
                cell.kind === 'match'
                  ? 'bg-[#E8F5EC] dark:bg-[#152E21] border-[#8CCCA3] dark:border-[#2E6246] text-[#1C4D30] dark:text-[#4ADE80]'
                  : 'bg-[#FEF5DF] dark:bg-[#2E2514] border-[#E09114] dark:border-[#F5B82E] text-[#8A5A0A] dark:text-[#FDE68A]'
              }`}
            >
              {cell.typed}
            </span>
          ))}
        </div>
      </div>
    );
  }

  return (
    <div
      className={`${
        compact ? 'p-2.5' : 'p-3.5'
      } rounded-xl bg-white dark:bg-[#18251C] border border-[#DCE5D5] dark:border-[#2D4234] text-left space-y-2`}
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className="text-[11px] font-semibold text-[#516354] dark:text-[#A9BBA8]">
          Letter-by-Letter Comparison
        </span>
        <span className="text-[11px] font-mono font-semibold text-[#8A5A0A] dark:text-[#FDE68A]">
          {summary}
        </span>
      </div>

      <div className="space-y-1.5 overflow-x-auto pb-0.5">
        {/* Row 1: Child's Attempt */}
        <div className="flex items-center gap-2">
          <span className="w-16 shrink-0 text-[10px] font-semibold uppercase tracking-wide text-[#7F2D1D] dark:text-[#FCA5A5]">
            You tried
          </span>
          <div className="flex items-center gap-1">
            {cells.map((cell, idx) => (
              <span
                key={`t_${idx}`}
                className={`${tileCls} font-display font-bold uppercase inline-flex items-center justify-center border ${
                  cell.kind === 'match'
                    ? 'bg-[#E8F5EC] dark:bg-[#152E21] border-[#A7D7B8] dark:border-[#2E6246] text-[#1C4D30] dark:text-[#4ADE80]'
                    : cell.kind === 'missing'
                    ? 'bg-[#FCECE8]/60 dark:bg-[#331B18]/60 border-dashed border-[#E69E8E] dark:border-[#7F392D] text-[#A63A24]/60 dark:text-[#FCA5A5]/60'
                    : 'bg-[#FCECE8] dark:bg-[#331B18] border-[#E08A77] dark:border-[#8C3B2D] text-[#A63A24] dark:text-[#FCA5A5] line-through decoration-2'
                }`}
              >
                {cell.typed || '·'}
              </span>
            ))}
          </div>
        </div>

        {/* Row 2: Correct Spelling */}
        <div className="flex items-center gap-2">
          <span className="w-16 shrink-0 text-[10px] font-semibold uppercase tracking-wide text-[#2A7D4F] dark:text-[#4ADE80]">
            Correct
          </span>
          <div className="flex items-center gap-1">
            {cells.map((cell, idx) => (
              <span
                key={`e_${idx}`}
                className={`${tileCls} font-display font-bold uppercase inline-flex items-center justify-center border ${
                  cell.kind === 'match'
                    ? 'bg-[#E8F5EC] dark:bg-[#152E21] border-[#A7D7B8] dark:border-[#2E6246] text-[#1C4D30] dark:text-[#4ADE80]'
                    : cell.kind === 'extra'
                    ? 'bg-transparent border-transparent text-transparent'
                    : 'bg-[#FEF5DF] dark:bg-[#2E2514] border-[#E09114] dark:border-[#F5B82E] text-[#8A5A0A] dark:text-[#FDE68A]'
                }`}
              >
                {cell.expected || ' '}
              </span>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
};
