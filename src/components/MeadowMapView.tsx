import React, { useEffect, useMemo, useState } from 'react';
import {
  CheckCircle2,
  Crown,
  Layers,
  Lock,
  Mic,
  Play,
  Puzzle,
  Sparkles,
  Star,
  Trophy,
  X,
} from 'lucide-react';
import type { PracticeMode, StageDefinition, WordEntry } from '../types';
import { useFamily } from '../context/FamilyContext';
import { TIER_META } from '../data/badgesAndRanks';
import {
  getDigitalGiftById,
  getStageWords,
  isStageUnlocked,
  MEADOW_STAGES,
} from '../data/stagesAndGifts';
import { asmrAudio } from '../utils/asmrAudio';
import { HelpTip, Tooltip } from './Tooltip';

interface MeadowMapViewProps {
  onStartStage: (stage: StageDefinition, mode: PracticeMode, words: WordEntry[]) => void;
}

const CHAPTERS: Array<{
  name: StageDefinition['chapter'];
  tierLabel: string;
  tagline: string;
  accent: string;
  softBg: string;
  border: string;
}> = [
  {
    name: 'Clover Valley',
    tierLabel: 'One Bee · Stages 1–4',
    tagline: 'Sunny starter phonics and friendly nature words leading to the Clover Jubilee Boss.',
    accent: '#2A7D4F',
    softBg: '#E8F5EC',
    border: '#C6E5D0',
  },
  {
    name: 'Honeybrook Ridge',
    tierLabel: 'Two Bee · Stages 5–8',
    tagline: 'Multi-syllable trails and world word roots culminating in the Golden Hive Boss.',
    accent: '#C27A0A',
    softBg: '#FEF5DF',
    border: '#EFE0B8',
  },
  {
    name: 'Sunbeam Summit',
    tierLabel: 'Three Bee · Stages 9–12',
    tagline: 'Championship challenge peaks leading to the Grand Boss Crown.',
    accent: '#1F6899',
    softBg: '#E9F4FB',
    border: '#C4E0F2',
  },
];

export const MeadowMapView: React.FC<MeadowMapViewProps> = ({ onStartStage }) => {
  const { activeChild } = useFamily();
  const [selectedStage, setSelectedStage] = useState<StageDefinition | null>(null);
  const [selectedMode, setSelectedMode] = useState<PracticeMode>('voice_bee');
  // Tapping a locked stage used to only play a sound; tell the child what unlocks it.
  const [lockedHint, setLockedHint] = useState<string | null>(null);
  useEffect(() => {
    if (!lockedHint) return;
    const t = window.setTimeout(() => setLockedHint(null), 3200);
    return () => window.clearTimeout(t);
  }, [lockedHint]);

  const stageStars = activeChild.stageStars || {};

  const stats = useMemo(() => {
    const totalStars = MEADOW_STAGES.reduce((sum, s) => sum + (stageStars[s.id] || 0), 0);
    const clearedCount = MEADOW_STAGES.filter((s) => (stageStars[s.id] || 0) >= 1).length;
    const bossCleared = MEADOW_STAGES.filter((s) => s.isBoss && (stageStars[s.id] || 0) >= 1).length;
    const currentFrontier =
      MEADOW_STAGES.find((s) => isStageUnlocked(s, stageStars) && (stageStars[s.id] || 0) === 0) ||
      MEADOW_STAGES[MEADOW_STAGES.length - 1];
    return { totalStars, clearedCount, bossCleared, currentFrontier };
  }, [stageStars]);

  const handleOpenStage = (stage: StageDefinition) => {
    const unlocked = isStageUnlocked(stage, stageStars);
    if (!unlocked) {
      asmrAudio.playGentleRetry();
      setLockedHint(
        `Stage ${stage.number} is still locked. Earn at least 1 star on Stage ${stage.number - 1} to open it!`
      );
      return;
    }
    asmrAudio.playHoneyPlop();
    setSelectedStage(stage);
    setSelectedMode(stage.isBoss ? 'voice_bee' : 'scramble');
  };

  const handleLaunch = () => {
    if (!selectedStage) return;
    asmrAudio.playWoodTap(4);
    const words = getStageWords(selectedStage);
    const stageToLaunch = selectedStage;
    setSelectedStage(null);
    onStartStage(stageToLaunch, selectedMode, words);
  };

  return (
    <div className="space-y-8">
      {lockedHint && (
        <div
          role="status"
          aria-live="polite"
          className="fixed left-1/2 -translate-x-1/2 bottom-24 md:bottom-8 z-40 max-w-sm w-[calc(100%-2rem)] px-4 py-3 rounded-xl bg-[#1C2B1E] text-[#FBFDF7] text-sm font-medium text-center shadow-lg"
        >
          {lockedHint}
        </div>
      )}
      {/* Top Adventure Header & Frontier CTA */}
      <section className="bg-white dark:bg-[#18251C] border border-[#DCE5D5] dark:border-[#2D4234] rounded-3xl p-6 sm:p-8 flex flex-col lg:flex-row lg:items-center justify-between gap-6">
        <div className="space-y-2 max-w-2xl">
          <div className="text-xs font-medium text-[#516354] dark:text-[#A9BBA8]">
            MeadowBee · Part of Beuk Studio · {activeChild.name}’s Storybook Adventure · 12 Stages · 3 Boss Rounds
          </div>
          <h1 className="font-display text-3xl sm:text-4xl font-extrabold text-[#1C2B1E] dark:text-[#F2F7F0] text-balance">
            Meadow Spelling Adventure Map
          </h1>
          <p className="text-sm text-[#516354] dark:text-[#A9BBA8] leading-relaxed">
            Earn at least 1 Golden Star on each stepping stone to open the next stage. Conquer each chapter’s Boss Bee round to claim bonus Spelling Points and rare Treasure Chest gifts!
          </p>
        </div>

        <div className="flex flex-col sm:flex-row lg:flex-col items-stretch sm:items-center lg:items-end gap-3 shrink-0">
          <div className="flex items-center gap-4 px-4 py-3 rounded-2xl bg-[#FEF5DF] dark:bg-[#2E2514] border border-[#EFE0B8] dark:border-[#5A461C]">
            <Tooltip content="Score 60% for 1★, 80% for 2★, or 100% for 3★ on every stage">
              <div className="flex items-center gap-2">
                <Star className="w-5 h-5 text-[#E09114]" fill="currentColor" />
                <div>
                  <div className="font-mono text-lg font-bold text-[#1C2B1E] dark:text-[#F2F7F0] tabular-nums leading-none">
                    {stats.totalStars} / {MEADOW_STAGES.length * 3}
                  </div>
                  <div className="text-[11px] text-[#8A5A0A] dark:text-[#FDE68A] mt-0.5">Golden Stars</div>
                </div>
              </div>
            </Tooltip>
            <div className="h-8 w-px bg-[#EFE0B8]" />
            <div>
              <div className="font-mono text-lg font-bold text-[#1C2B1E] dark:text-[#F2F7F0] tabular-nums leading-none">
                {stats.clearedCount} / {MEADOW_STAGES.length}
              </div>
              <div className="text-[11px] text-[#8A5A0A] dark:text-[#FDE68A] mt-0.5">Stages Cleared</div>
            </div>
          </div>

          <Tooltip content={`Jump straight into Stage ${stats.currentFrontier.number}: ${stats.currentFrontier.title}`}>
            <button
              type="button"
              onClick={() => handleOpenStage(stats.currentFrontier)}
              className="inline-flex items-center justify-center gap-2 px-5 py-3 min-h-[48px] rounded-xl bg-[#E09114] text-white font-display font-bold text-sm hover:bg-[#C27A0A] transition-colors cursor-pointer whitespace-nowrap"
            >
              <Play className="w-4 h-4" fill="currentColor" />
              <span>Play Stage {stats.currentFrontier.number}</span>
            </button>
          </Tooltip>
        </div>
      </section>

      {/* Three Winding Chapter Zones */}
      <div className="space-y-8">
        {CHAPTERS.map((chapter, chapterIdx) => {
          const chapterStages = MEADOW_STAGES.filter((s) => s.chapter === chapter.name);
          const chapterStars = chapterStages.reduce((sum, s) => sum + (stageStars[s.id] || 0), 0);
          const chapterUnlocked = isStageUnlocked(chapterStages[0], stageStars);

          return (
            <section
              key={chapter.name}
              className="bg-white dark:bg-[#18251C] border border-[#DCE5D5] dark:border-[#2D4234] rounded-3xl p-5 sm:p-7 space-y-6"
            >
              {/* Chapter Title Strip */}
              <div className="flex flex-wrap items-center justify-between gap-4 pb-4 border-b border-[#EDF3E7] dark:border-[#24362A]">
                <div>
                  <div className="text-xs font-semibold mb-1" style={{ color: chapter.accent }}>
                    Chapter {chapterIdx + 1} · {chapter.tierLabel}
                  </div>
                  <h2 className="font-display text-2xl font-bold text-[#1C2B1E] dark:text-[#F2F7F0]">{chapter.name}</h2>
                  <p className="text-xs text-[#516354] dark:text-[#A9BBA8] mt-0.5">{chapter.tagline}</p>
                </div>

                <div className="flex items-center gap-2 text-xs font-mono text-[#516354] dark:text-[#A9BBA8] tabular-nums">
                  <Star className="w-4 h-4 text-[#E09114]" fill={chapterStars > 0 ? 'currentColor' : 'none'} />
                  <span>
                    {chapterStars} / {chapterStages.length * 3} Stars
                  </span>
                  {!chapterUnlocked && (
                    <span className="inline-flex items-center gap-1 ml-2 text-[#7B8B7D] dark:text-[#8CA38D]">
                      <Lock className="w-3.5 h-3.5" />
                      <span>Clear previous Boss</span>
                    </span>
                  )}
                </div>
              </div>

              {/* Winding Stepping-Stone Trail */}
              <div className="relative">
                {/* Connecting horizontal path line on desktop */}
                <div
                  aria-hidden="true"
                  className="hidden md:block absolute top-14 left-12 right-12 h-1.5 rounded-full bg-[#EDF3E7] dark:bg-[#24362A]"
                />

                <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-4 gap-4 relative">
                  {chapterStages.map((stage, idx) => {
                    const stars = stageStars[stage.id] || 0;
                    const unlocked = isStageUnlocked(stage, stageStars);
                    const isFrontier = stats.currentFrontier.id === stage.id;
                    const bossGift = stage.bossGiftId ? getDigitalGiftById(stage.bossGiftId) : null;

                    return (
                      <div
                        key={stage.id}
                        className={`flex flex-col ${idx % 2 === 1 ? 'md:mt-5' : ''}`}
                      >
                        <button
                          type="button"
                          onClick={() => handleOpenStage(stage)}
                          aria-label={`Stage ${stage.number}: ${stage.title}${unlocked ? '' : ' (Locked)'}`}
                          className={`group text-left rounded-2xl p-4 border transition-all duration-150 min-h-[168px] flex flex-col justify-between ${
                            unlocked
                              ? isFrontier
                                ? 'bg-[#FEF5DF]/70 dark:bg-[#2E2514]/80 border-2 border-[#E09114] shadow-[0_6px_18px_rgba(224,145,20,0.14)] hover:-translate-y-0.5 cursor-pointer'
                                : stage.isBoss
                                ? 'bg-[#FFF9EB] dark:bg-[#2E2514]/85 border-[#E5C97B] dark:border-[#7A5D24] hover:border-[#E09114] hover:-translate-y-0.5 cursor-pointer'
                                : 'bg-[#FBFDF7] dark:bg-[#131E16] border-[#DCE5D5] dark:border-[#2D4234] hover:border-[#2A7D4F] dark:hover:border-[#4ADE80] hover:-translate-y-0.5 cursor-pointer'
                              : 'bg-[#F5F7F2] dark:bg-[#131E16] border-[#E4EBDF] dark:border-[#24362A] opacity-70 cursor-not-allowed'
                          }`}
                        >
                          {/* Top Node Medallion + Stars */}
                          <div className="flex items-start justify-between gap-2">
                            <div
                              className={`w-11 h-11 rounded-2xl flex items-center justify-center font-display font-extrabold text-base shrink-0 ${
                                !unlocked
                                  ? 'bg-[#E6ECE1] text-[#7B8B7D] dark:text-[#8CA38D]'
                                  : stage.isBoss
                                  ? 'bg-[#E09114] text-white'
                                  : stars >= 1
                                  ? 'bg-[#2A7D4F] text-white'
                                  : 'bg-white dark:bg-[#18251C] border-2 border-[#E09114] text-[#C27A0A] dark:text-[#F5B82E]'
                              }`}
                            >
                              {!unlocked ? (
                                <Lock className="w-4 h-4" />
                              ) : stage.isBoss ? (
                                <Crown className="w-5 h-5" />
                              ) : stars >= 1 ? (
                                <CheckCircle2 className="w-5 h-5" />
                              ) : (
                                stage.number
                              )}
                            </div>

                            {/* 3-Star Rating Row */}
                            <div className="flex items-center gap-0.5 pt-1" role="img" title="1 star = 60% right · 2 stars = 80% · 3 stars = every word right" aria-label={`${stars} of 3 stars`}>
                              {[1, 2, 3].map((n) => (
                                <Star
                                  key={n}
                                  className={`w-4 h-4 ${
                                    n <= stars ? 'text-[#E09114]' : 'text-[#D3DEC9]'
                                  }`}
                                  fill={n <= stars ? 'currentColor' : 'none'}
                                />
                              ))}
                            </div>
                          </div>

                          {/* Stage Title & Metadata */}
                          <div className="mt-3">
                            <div className="text-[11px] font-semibold text-[#516354] dark:text-[#A9BBA8]">
                              {stage.isBoss ? `Stage ${stage.number} · Boss Bee Round` : `Stage ${stage.number}`}
                            </div>
                            <div className="font-display text-base font-bold text-[#1C2B1E] dark:text-[#F2F7F0] leading-snug mt-0.5">
                              {stage.title}
                            </div>
                          </div>

                          {/* Bottom Reward / Action Cue */}
                          <div className="mt-3 pt-2.5 border-t border-[#E6EFE0] flex items-center justify-between text-[11px] font-mono text-[#516354] dark:text-[#A9BBA8] tabular-nums">
                            <span>
                              {stage.wordCount} words · +{stage.firstClearBonus} pts
                            </span>
                            <span
                              className={`font-sans font-semibold ${
                                !unlocked
                                  ? 'text-[#7B8B7D] dark:text-[#8CA38D]'
                                  : isFrontier
                                  ? 'text-[#C27A0A] dark:text-[#F5B82E]'
                                  : 'text-[#2A7D4F] dark:text-[#4ADE80]'
                              }`}
                            >
                              {!unlocked ? 'Locked' : stars > 0 ? 'Replay' : 'Start'}
                            </span>
                          </div>

                          {bossGift && (
                            <div className="mt-2 text-[11px] font-medium text-[#8A5A0A] dark:text-[#FDE68A] flex items-center gap-1">
                              <Trophy className="w-3 h-3 shrink-0" />
                              <span className="truncate">Gift: {bossGift.name}</span>
                            </div>
                          )}
                        </button>
                      </div>
                    );
                  })}
                </div>
              </div>
            </section>
          );
        })}
      </div>

      {/* Stage Launch Sheet Modal */}
      {selectedStage && (
        <div
          className="fixed inset-0 z-50 bg-[#1C2B1E]/45 dark:bg-black/65 backdrop-blur-[2px] flex items-end sm:items-center justify-center p-0 sm:p-4"
          onClick={() => setSelectedStage(null)}
        >
          <div
            className="bg-white dark:bg-[#18251C] border border-[#DCE5D5] dark:border-[#2D4234] rounded-t-3xl sm:rounded-3xl max-w-lg w-full p-6 sm:p-7 shadow-2xl max-h-[90vh] overflow-y-auto"
            onClick={(e) => e.stopPropagation()}
          >
            {/* Mobile Drag Handle */}
            <div className="sm:hidden w-10 h-1.5 rounded-full bg-[#DCE5D5] dark:bg-[#2D4234] mx-auto mb-4" />

            <div className="flex items-start justify-between gap-4 mb-4">
              <div>
                <div className="text-xs font-semibold text-[#C27A0A] dark:text-[#F5B82E] mb-1">
                  {selectedStage.chapter} · {TIER_META[selectedStage.tier].label} ·{' '}
                  {selectedStage.isBoss ? 'Boss Bee Round' : `Stage ${selectedStage.number}`}
                </div>
                <h3 className="font-display text-2xl font-extrabold text-[#1C2B1E] dark:text-[#F2F7F0]">
                  {selectedStage.title}
                </h3>
              </div>
              <button
                type="button"
                aria-label="Close stage sheet"
                onClick={() => setSelectedStage(null)}
                className="w-10 h-10 rounded-xl bg-[#F2F6EC] dark:bg-[#203025] text-[#516354] dark:text-[#A9BBA8] hover:text-[#1C2B1E] dark:hover:text-[#F2F7F0] flex items-center justify-center shrink-0 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <p className="text-sm text-[#516354] dark:text-[#A9BBA8] leading-relaxed mb-5">
              {selectedStage.description}
            </p>

            {/* Stage Rewards & Star Goals */}
            <div className="p-4 rounded-2xl bg-[#F2F6EC] dark:bg-[#203025] border border-[#DCE5D5] dark:border-[#2D4234] space-y-2 mb-5 text-xs text-[#516354] dark:text-[#A9BBA8]">
              <div className="flex items-center justify-between">
                <span className="font-semibold text-[#1C2B1E] dark:text-[#F2F7F0]">Stage Words &amp; First-Clear Bonus</span>
                <span className="font-mono font-bold text-[#C27A0A] dark:text-[#F5B82E] tabular-nums">
                  {selectedStage.wordCount} words · +{selectedStage.firstClearBonus} pts
                </span>
              </div>
              <div className="flex items-center justify-between">
                <span>Star Thresholds</span>
                <span className="font-mono tabular-nums">1★ ≥ 60% · 2★ ≥ 80% · 3★ = 100%</span>
              </div>
              {selectedStage.bossGiftId && (
                <div className="flex items-center gap-1.5 pt-1 text-[#2A7D4F] dark:text-[#4ADE80] font-semibold">
                  <Sparkles className="w-3.5 h-3.5 shrink-0" />
                  <span>
                    Boss Clear Gift: {getDigitalGiftById(selectedStage.bossGiftId)?.name} (Free for your Treasure Chest!)
                  </span>
                </div>
              )}
            </div>

            {/* Choose Game Mode for this Stage */}
            <div className="mb-6">
              <div className="flex items-center gap-1.5 text-xs font-semibold text-[#1C2B1E] dark:text-[#F2F7F0] mb-2.5">
                <span>Choose how to play this stage</span>
                <HelpTip
                  align="left"
                  text="All three modes count toward your stage Golden Stars! Voice Bee gives +5 bonus points per word and Boss Honey Shields."
                />
              </div>
              <div className="grid grid-cols-3 gap-2.5">
                {(
                  [
                    { id: 'voice_bee', label: 'Voice Bee', sub: '+5 bonus/word', hint: 'Hear the word, then spell it out loud or tap the letter pad, just like a real bee.', icon: <Mic className="w-4 h-4" /> },
                    { id: 'scramble', label: 'Scramble', sub: 'Wooden tiles', hint: 'Put the mixed-up letter tiles in the right order.', icon: <Puzzle className="w-4 h-4" /> },
                    { id: 'flashcards', label: 'Flash Cards', sub: 'Listen & type', hint: 'Listen to the word and type it. Flip the card for clues.', icon: <Layers className="w-4 h-4" /> },
                  ] as const
                ).map((m) => (
                  <button
                    key={m.id}
                    type="button"
                    title={m.hint}
                    aria-pressed={selectedMode === m.id}
                    onClick={() => {
                      asmrAudio.playWoodTap(2);
                      setSelectedMode(m.id);
                    }}
                    className={`p-3 rounded-xl border text-left transition-colors min-h-[68px] cursor-pointer ${
                      selectedMode === m.id
                        ? 'bg-[#FEF5DF] dark:bg-[#2E2514] border-2 border-[#E09114] text-[#1C2B1E] dark:text-[#F2F7F0]'
                        : 'bg-[#FBFDF7] dark:bg-[#131E16] border-[#DCE5D5] dark:border-[#2D4234] text-[#516354] dark:text-[#A9BBA8] hover:border-[#B6C7AC] dark:hover:border-[#496953]'
                    }`}
                  >
                    <div className="text-[#C27A0A] dark:text-[#F5B82E] mb-1">{m.icon}</div>
                    <div className="font-display text-xs font-bold text-[#1C2B1E] dark:text-[#F2F7F0] whitespace-nowrap">
                      {m.label}
                    </div>
                    <div className="text-[10px] text-[#516354] dark:text-[#A9BBA8]">{m.sub}</div>
                  </button>
                ))}
              </div>
            </div>

            <button
              type="button"
              onClick={handleLaunch}
              className="w-full py-3.5 min-h-[48px] rounded-xl bg-[#2A7D4F] text-white font-display font-bold text-base hover:bg-[#226640] transition-colors cursor-pointer flex items-center justify-center gap-2"
            >
              {selectedStage.isBoss ? <Crown className="w-5 h-5" /> : <Play className="w-4 h-4" fill="currentColor" />}
              <span>
                {selectedStage.isBoss
                  ? `Enter Boss Stage ${selectedStage.number}`
                  : `Start Stage ${selectedStage.number}`}
              </span>
            </button>
          </div>
        </div>
      )}
    </div>
  );
};
