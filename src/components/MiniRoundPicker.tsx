import React, { useMemo, useState } from 'react';
import { CheckCircle2, Layers, Mic, Puzzle, Sparkles } from 'lucide-react';
import type { PracticeMode, WordEntry, WordProgress } from '../types';
import { buildMiniRounds, MINI_ROUND_SIZE } from '../utils/memoryTricks';
import { asmrAudio } from '../utils/asmrAudio';

interface MiniRoundPickerProps {
  entries: WordEntry[];
  progressMap: Record<string, WordProgress>;
  onLaunch: (mode: PracticeMode, words: WordEntry[]) => void;
  /** Optional controlled mode for Mini-Games Hub where user picks round first */
  selectedRoundId?: string;
  onSelectRound?: (roundId: string, words: WordEntry[]) => void;
  compact?: boolean;
}

export const MiniRoundPicker: React.FC<MiniRoundPickerProps> = ({
  entries,
  progressMap,
  onLaunch,
  selectedRoundId,
  onSelectRound,
  compact = false,
}) => {
  const rounds = useMemo(() => buildMiniRounds(entries, progressMap, MINI_ROUND_SIZE), [
    entries,
    progressMap,
  ]);
  const [internalSelectedId, setInternalSelectedId] = useState<string>(rounds[0]?.id || 'round_1');

  const activeId = selectedRoundId || internalSelectedId;
  const activeRound = rounds.find((r) => r.id === activeId) || rounds[0];

  if (!activeRound) return null;

  const handleChooseRound = (roundId: string, roundWords: WordEntry[]) => {
    asmrAudio.playWoodTap(2);
    setInternalSelectedId(roundId);
    onSelectRound?.(roundId, roundWords);
  };

  return (
    <div className="space-y-3 pt-2 border-t border-[#EDF3E7] dark:border-[#24362A]">
      <div className="flex items-center justify-between gap-2 text-[11px]">
        <span className="font-semibold text-[#1C2B1E] dark:text-[#F2F7F0]">
          Choose a 10-Word Mini Round ({rounds.length} rounds)
        </span>
        <span className="font-mono text-[#516354] dark:text-[#A9BBA8] tabular-nums">
          {activeRound.label} · {activeRound.entries.length} words
        </span>
      </div>

      <div className={`grid gap-2 ${compact ? 'grid-cols-2 sm:grid-cols-3' : 'grid-cols-2 sm:grid-cols-3 lg:grid-cols-4'}`}>
        {rounds.map((round) => {
          const isSelected = round.id === activeRound.id;
          const isAllMastered = !round.isUnmasteredOnly && round.masteredCount >= round.entries.length;

          return (
            <button
              key={round.id}
              type="button"
              onClick={() => handleChooseRound(round.id, round.entries)}
              className={`text-left p-2.5 rounded-xl border transition-colors cursor-pointer min-h-[54px] ${
                isSelected
                  ? 'bg-[#FEF5DF] dark:bg-[#2E2514] border-[#E09114] text-[#1C2B1E] dark:text-[#F2F7F0]'
                  : round.isUnmasteredOnly
                    ? 'bg-[#FCECE8]/60 dark:bg-[#331B18]/75 border-[#F2C3B7] dark:border-[#66332B] text-[#1C2B1E] dark:text-[#F2F7F0] hover:bg-[#FCECE8] dark:hover:bg-[#44231E]'
                    : 'bg-white dark:bg-[#18251C] border-[#DCE5D5] dark:border-[#2D4234] text-[#1C2B1E] dark:text-[#F2F7F0] hover:border-[#B6C7AC] dark:hover:border-[#496953]'
              }`}
            >
              <div className="flex items-center justify-between gap-1">
                <span className="font-display font-bold text-xs truncate flex items-center gap-1">
                  {round.isUnmasteredOnly && <Sparkles className="w-3 h-3 text-[#D95B43] dark:text-[#F27E66] shrink-0" />}
                  {round.label}
                </span>
                {isAllMastered && <CheckCircle2 className="w-3.5 h-3.5 text-[#2A7D4F] dark:text-[#4ADE80] shrink-0" />}
              </div>
              <div className="text-[10px] font-mono text-[#516354] dark:text-[#A9BBA8] tabular-nums mt-0.5 truncate">
                {round.isUnmasteredOnly
                  ? round.subtitle
                  : `${round.subtitle} · ${round.masteredCount}/${round.entries.length}`}
              </div>
            </button>
          );
        })}
      </div>

      {!onSelectRound && (
        <div className="flex flex-wrap items-center gap-1.5 pt-1">
          <button
            type="button"
            onClick={() => {
              asmrAudio.playHoneyPlop();
              onLaunch('voice_bee', activeRound.entries);
            }}
            className="inline-flex items-center gap-1.5 px-3 py-2 min-h-[38px] rounded-xl bg-[#E09114] text-white text-xs font-semibold hover:bg-[#C27A0A] cursor-pointer"
          >
            <Mic className="w-3.5 h-3.5" />
            <span>Voice ({activeRound.label})</span>
          </button>
          <button
            type="button"
            onClick={() => {
              asmrAudio.playPaperFlip();
              onLaunch('flashcards', activeRound.entries);
            }}
            className="inline-flex items-center gap-1.5 px-3 py-2 min-h-[38px] rounded-xl bg-white dark:bg-[#18251C] border border-[#DCE5D5] dark:border-[#2D4234] text-[#1C2B1E] dark:text-[#F2F7F0] text-xs font-semibold hover:bg-[#F2F6EC] dark:hover:bg-[#273B2D] cursor-pointer"
          >
            <Layers className="w-3.5 h-3.5 text-[#2A7D4F] dark:text-[#4ADE80]" />
            <span>Cards</span>
          </button>
          <button
            type="button"
            onClick={() => {
              asmrAudio.playWoodTap(3);
              onLaunch('scramble', activeRound.entries);
            }}
            className="inline-flex items-center gap-1.5 px-3 py-2 min-h-[38px] rounded-xl bg-white dark:bg-[#18251C] border border-[#DCE5D5] dark:border-[#2D4234] text-[#1C2B1E] dark:text-[#F2F7F0] text-xs font-semibold hover:bg-[#F2F6EC] dark:hover:bg-[#273B2D] cursor-pointer"
          >
            <Puzzle className="w-3.5 h-3.5 text-[#C27A0A] dark:text-[#F5B82E]" />
            <span>Scramble</span>
          </button>
        </div>
      )}
    </div>
  );
};
