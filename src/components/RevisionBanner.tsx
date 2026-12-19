import React from 'react';
import { CheckCircle2, Flame, RotateCw } from 'lucide-react';
import type { ActiveRevisionContext, WordEntry } from '../types';

interface RevisionBannerProps {
  revisionContext: ActiveRevisionContext;
  currentWord: WordEntry;
  currentIndex: number;
  totalWords: number;
}

const ROUND_STEPS = ['1. Flash Cards', '2. Letter Scramble', '3. Voice Bee'];

export const RevisionBanner: React.FC<RevisionBannerProps> = ({
  revisionContext,
  currentWord,
  currentIndex,
  totalWords,
}) => {
  const isRedWord = revisionContext.wrongWordIds.includes(currentWord.id);
  const redIndex = isRedWord
    ? revisionContext.wrongWordIds.indexOf(currentWord.id) + 1
    : null;
  const greenIndex = !isRedWord
    ? Math.max(1, currentIndex - revisionContext.wrongCount + 1)
    : null;

  return (
    <div
      className={`mb-5 rounded-2xl border p-3.5 sm:px-5 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 ${
        isRedWord
          ? 'bg-[#FCECE8]/80 dark:bg-[#331B18]/85 border-[#F2C3B7] dark:border-[#66332B]'
          : 'bg-[#E8F5EC]/80 border-[#C6E5D0] dark:border-[#28543C]'
      }`}
    >
      <div className="flex flex-wrap items-center gap-2.5 min-w-0">
        <span className="inline-flex items-center gap-1.5 font-display text-xs font-extrabold text-[#1C2B1E] dark:text-[#F2F7F0] whitespace-nowrap">
          <RotateCw className="w-3.5 h-3.5 text-[#E09114]" />
          <span>
            Revision Round {revisionContext.roundIndex + 1} of {revisionContext.totalRounds} ·{' '}
            {revisionContext.roundLabel}
          </span>
        </span>
        <span aria-hidden="true" className="text-[#8A998C] dark:text-[#8CA38D] hidden sm:inline">
          ·
        </span>
        {isRedWord ? (
          <span className="inline-flex items-center gap-1 text-xs font-bold text-[#A63A24] dark:text-[#FCA5A5] font-mono tabular-nums">
            <Flame className="w-3.5 h-3.5 text-[#D95B43] dark:text-[#F27E66]" />
            <span>
              Red Word {redIndex} of {revisionContext.wrongCount} (Wrong First)
            </span>
          </span>
        ) : (
          <span className="inline-flex items-center gap-1 text-xs font-bold text-[#2A7D4F] dark:text-[#4ADE80] font-mono tabular-nums">
            <CheckCircle2 className="w-3.5 h-3.5 text-[#2A7D4F] dark:text-[#4ADE80]" />
            <span>
              Green Word {greenIndex} of {revisionContext.rightCount} (Right Check)
            </span>
          </span>
        )}
      </div>

      <div className="flex items-center gap-2 text-[11px] font-semibold shrink-0">
        {ROUND_STEPS.map((label, idx) => {
          const isDone = idx < revisionContext.roundIndex;
          const isActive = idx === revisionContext.roundIndex;
          return (
            <span
              key={label}
              className={`whitespace-nowrap ${
                isActive
                  ? 'text-[#1C2B1E] dark:text-[#F2F7F0] underline decoration-[#E09114] decoration-2 underline-offset-4'
                  : isDone
                    ? 'text-[#2A7D4F] dark:text-[#4ADE80]'
                    : 'text-[#7B8B7D] dark:text-[#8CA38D]'
              }`}
            >
              {isDone ? '✓ ' : ''}
              {label}
            </span>
          );
        })}
        <span className="font-mono text-[#516354] dark:text-[#A9BBA8] tabular-nums ml-1">
          ({currentIndex + 1}/{totalWords})
        </span>
      </div>
    </div>
  );
};
