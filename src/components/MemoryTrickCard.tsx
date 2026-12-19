import React, { useMemo, useState } from 'react';
import { Lightbulb, Sparkles, Volume2 } from 'lucide-react';
import type { OfflineMemoryTrick, WordEntry } from '../types';
import { generateSpellingMemoryTrick } from '../utils/memoryTricks';
import { speakText } from '../utils/speechEngine';
import { asmrAudio } from '../utils/asmrAudio';

interface MemoryTrickCardProps {
  entry: WordEntry;
  trick?: OfflineMemoryTrick;
  /**
   * When true, shows ONLY the spoiler-free pattern clue so kids can retry spelling
   * without seeing the answer letters.
   */
  quizSafe?: boolean;
  compact?: boolean;
}

export const MemoryTrickCard: React.FC<MemoryTrickCardProps> = ({
  entry,
  trick: providedTrick,
  quizSafe = false,
  compact = false,
}) => {
  const [speaking, setSpeaking] = useState(false);

  const trick = useMemo(
    () => providedTrick ?? generateSpellingMemoryTrick(entry),
    [providedTrick, entry]
  );

  const trickySet = useMemo(() => new Set(trick.trickyIndices), [trick.trickyIndices]);

  // Build syllable letter spans aligned with lowercase word indices so watch-out letters glow
  const renderedSyllables = useMemo(() => {
    let cursor = 0;
    return trick.syllableChunks.map((chunk, chunkIdx) => {
      const letters = chunk.split('').map((ch, localIdx) => {
        const isLetter = /[a-z]/i.test(ch);
        const wordIndex = cursor;
        if (isLetter) cursor += 1;
        return {
          key: `${chunkIdx}_${localIdx}`,
          char: ch,
          isTricky: isLetter && trickySet.has(wordIndex),
        };
      });
      return { chunkIdx, letters };
    });
  }, [trick.syllableChunks, trickySet]);

  const handleHearTrick = () => {
    asmrAudio.playHoneyPlop();
    const spoken = quizSafe ? trick.safeRetryHint : trick.spokenSummary;
    speakText(spoken, {
      onStart: () => setSpeaking(true),
      onEnd: () => setSpeaking(false),
    });
  };

  if (quizSafe) {
    return (
      <div className="rounded-xl bg-[#FEF5DF]/85 border border-[#EFE0B8] dark:border-[#5A461C] px-4 py-3 text-left flex items-start justify-between gap-3">
        <div className="flex items-start gap-2.5 min-w-0">
          <div className="w-7 h-7 rounded-lg bg-[#E09114]/15 text-[#9A5F08] dark:text-[#FDE68A] flex items-center justify-center shrink-0 mt-0.5">
            <Lightbulb className="w-4 h-4" />
          </div>
          <div className="min-w-0 space-y-0.5">
            <div className="text-[11px] font-semibold text-[#9A5F08] dark:text-[#FDE68A]">
              Memory Trick Clue · {trick.patternLabel}
            </div>
            <p className="text-xs sm:text-sm text-[#1C2B1E] dark:text-[#F2F7F0] leading-snug">
              {trick.safeRetryHint}
            </p>
          </div>
        </div>
        <button
          type="button"
          onClick={handleHearTrick}
          className="inline-flex items-center gap-1 px-2.5 py-1.5 min-h-[34px] rounded-lg bg-white dark:bg-[#18251C] border border-[#EFE0B8] dark:border-[#5A461C] text-[11px] font-semibold text-[#8A5A0A] dark:text-[#FDE68A] hover:bg-[#FFF9E8] shrink-0 cursor-pointer whitespace-nowrap"
        >
          <Volume2 className={`w-3.5 h-3.5 ${speaking ? 'animate-pulse text-[#E09114]' : ''}`} />
          <span>{speaking ? 'Reading…' : 'Hear Clue'}</span>
        </button>
      </div>
    );
  }

  return (
    <div
      className={`rounded-2xl bg-[#FBFDF7] dark:bg-[#131E16] border border-[#DCE5D5] dark:border-[#2D4234] text-left space-y-3 ${
        compact ? 'p-3.5' : 'p-4 sm:p-5'
      }`}
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#9A5F08] dark:text-[#FDE68A]">
          <Sparkles className="w-3.5 h-3.5 text-[#E09114]" />
          <span>Memory Trick</span>
          <span className="text-[#9AA89B]">·</span>
          <span className="text-[#516354] dark:text-[#A9BBA8]">{trick.patternLabel}</span>
        </div>

        <button
          type="button"
          onClick={handleHearTrick}
          className="inline-flex items-center gap-1.5 px-3 py-1.5 min-h-[34px] rounded-xl bg-white dark:bg-[#18251C] border border-[#DCE5D5] dark:border-[#2D4234] text-xs font-semibold text-[#1C2B1E] dark:text-[#F2F7F0] hover:bg-[#FEF5DF] dark:hover:bg-[#3A2E18] hover:border-[#EFE0B8] dark:hover:border-[#7A5D24] transition-colors cursor-pointer whitespace-nowrap"
        >
          <Volume2 className={`w-3.5 h-3.5 text-[#E09114] ${speaking ? 'animate-pulse' : ''}`} />
          <span>{speaking ? 'Speaking…' : 'Hear Trick Aloud'}</span>
        </button>
      </div>

      {/* Syllable Chunks with Spotlighted Tricky Letters */}
      <div className="flex flex-wrap items-center gap-x-2 gap-y-1.5 py-1">
        {renderedSyllables.map((syl, idx) => (
          <React.Fragment key={syl.chunkIdx}>
            <span className="inline-flex items-baseline font-display text-lg sm:text-xl font-bold tracking-wide text-[#1C2B1E] dark:text-[#F2F7F0]">
              {syl.letters.map((l) => (
                <span
                  key={l.key}
                  className={
                    l.isTricky
                      ? 'bg-[#FEF5DF] dark:bg-[#2E2514] text-[#9A5F08] dark:text-[#FDE68A] border-b-2 border-[#E09114] rounded-sm px-0.5 mx-[0.5px]'
                      : ''
                  }
                >
                  {l.char}
                </span>
              ))}
            </span>
            {idx < renderedSyllables.length - 1 && (
              <span className="text-[#9AA89B] font-bold select-none">·</span>
            )}
          </React.Fragment>
        ))}
      </div>

      <p className="text-xs sm:text-sm text-[#354638] leading-relaxed">{trick.mnemonicTip}</p>
    </div>
  );
};
