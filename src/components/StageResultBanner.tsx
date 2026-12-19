import React from 'react';
import { ArrowRight, Crown, Map, Sparkles, Star } from 'lucide-react';
import type { StageCompletionSummary } from '../types';
import { getDigitalGiftById } from '../data/stagesAndGifts';

interface StageResultBannerProps {
  summary: StageCompletionSummary;
  hasNextStage: boolean;
  onNextStage?: () => void;
  onBackToMap: () => void;
}

export const StageResultBanner: React.FC<StageResultBannerProps> = ({
  summary,
  hasNextStage,
  onNextStage,
  onBackToMap,
}) => {
  const bossGift = summary.unlockedBossGiftId
    ? getDigitalGiftById(summary.unlockedBossGiftId)
    : null;

  return (
    <div className="mb-6 p-5 rounded-2xl bg-[#FEF5DF]/80 dark:bg-[#2E2514]/85 border border-[#EFE0B8] dark:border-[#5A461C] text-center space-y-3">
      <div className="text-xs font-semibold text-[#8A5A0A] dark:text-[#FDE68A] flex items-center justify-center gap-1.5">
        {summary.stage.isBoss && <Crown className="w-4 h-4 text-[#C27A0A] dark:text-[#F5B82E]" />}
        <span>
          Stage {summary.stage.number} · {summary.stage.title}
        </span>
      </div>

      {/* 3-Star Showcase */}
      <div className="flex items-center justify-center gap-2 py-1" aria-label={`Earned ${summary.starsEarned} of 3 stars`}>
        {[1, 2, 3].map((n) => (
          <Star
            key={n}
            className={`w-9 h-9 transition-transform ${
              n <= summary.starsEarned ? 'text-[#E09114] scale-105' : 'text-[#DFCFA5]'
            }`}
            fill={n <= summary.starsEarned ? 'currentColor' : 'none'}
          />
        ))}
      </div>

      <div className="font-display text-lg font-bold text-[#1C2B1E] dark:text-[#F2F7F0]">
        {summary.passed
          ? summary.starsEarned === 3
            ? 'Perfect 3-Star Clear!'
            : 'Stage Cleared! Next Stepping Stone Unlocked!'
          : 'Almost There! Score 60% or Higher to Earn 1 Star'}
      </div>

      {summary.bonusPoints > 0 && (
        <div className="inline-flex items-center gap-1.5 text-xs font-mono font-bold text-[#2A7D4F] dark:text-[#4ADE80] bg-white dark:bg-[#18251C] px-3 py-1 rounded-lg border border-[#C6E5D0] dark:border-[#28543C]">
          <Sparkles className="w-3.5 h-3.5" />
          <span>+{summary.bonusPoints} First-Clear Stage Bonus!</span>
        </div>
      )}

      {bossGift && (
        <div className="p-3 rounded-xl bg-[#E8F5EC] dark:bg-[#152E21] border border-[#A7D7B8] dark:border-[#2E6246] text-xs font-semibold text-[#1C2B1E] dark:text-[#F2F7F0]">
          Boss Treasure Unlocked: <strong>{bossGift.name}</strong> has been placed in your Rewards Vault!
        </div>
      )}

      <div className="flex flex-wrap items-center justify-center gap-2.5 pt-2">
        {summary.passed && hasNextStage && onNextStage && (
          <button
            type="button"
            onClick={onNextStage}
            className="inline-flex items-center gap-2 px-5 py-2.5 min-h-[44px] rounded-xl bg-[#2A7D4F] text-white font-semibold text-sm hover:bg-[#226640] transition-colors cursor-pointer"
          >
            <span>Next Stage</span>
            <ArrowRight className="w-4 h-4" />
          </button>
        )}
        <button
          type="button"
          onClick={onBackToMap}
          className="inline-flex items-center gap-2 px-4 py-2.5 min-h-[44px] rounded-xl bg-white dark:bg-[#18251C] border border-[#DCE5D5] dark:border-[#2D4234] text-[#1C2B1E] dark:text-[#F2F7F0] font-semibold text-sm hover:bg-[#F2F6EC] dark:hover:bg-[#273B2D] transition-colors cursor-pointer"
        >
          <Map className="w-4 h-4 text-[#C27A0A] dark:text-[#F5B82E]" />
          <span>Back to Meadow Map</span>
        </button>
      </div>
    </div>
  );
};
