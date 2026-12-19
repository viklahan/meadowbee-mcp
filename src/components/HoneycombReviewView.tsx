import React, { useMemo, useState } from 'react';
import {
  AlertCircle,
  ArrowLeft,
  CheckCircle2,
  Flame,
  Layers,
  Mic,
  Play,
  Printer,
  RotateCw,
  Shuffle,
  Sparkles,
  Volume2,
} from 'lucide-react';
import type { KidRevisionItem, PracticeMode, WordEntry } from '../types';
import { useFamily } from '../context/FamilyContext';
import { ASSETS, COMEBACK_MASTERY_BONUS } from '../data/badgesAndRanks';
import { buildKidRevisionList, buildRevisionQueue } from '../utils/memoryTricks';
import { speakWord } from '../utils/speechEngine';
import { asmrAudio } from '../utils/asmrAudio';
import { getCachedLiveLookup } from '../utils/liveDictionary';
import { StorybookImage } from './MeadowArtwork';
import { GiftIconSvg } from './GiftArtwork';
import { MemoryTrickCard } from './MemoryTrickCard';
import { SpellingDiffStrip } from './SpellingDiffStrip';
import { PrintSheetModal } from './PrintSheetModal';
import { HelpTip, Tooltip } from './Tooltip';

interface HoneycombReviewViewProps {
  onLaunchPractice: (mode: PracticeMode, words: WordEntry[], label: string) => void;
  onStartFullRevision: (params: {
    orderedWords: WordEntry[];
    wrongWordIds: string[];
    wrongCount: number;
    rightCount: number;
  }) => void;
  onBack: () => void;
}

const MODE_LABELS: Record<PracticeMode, string> = {
  voice_bee: 'Voice Bee',
  flashcards: 'Flash Cards',
  scramble: 'Letter Scramble',
};

export const HoneycombReviewView: React.FC<HoneycombReviewViewProps> = ({
  onLaunchPractice,
  onStartFullRevision,
  onBack,
}) => {
  const { activeChild, progressMap, customWordLists } = useFamily();
  const [filterMode, setFilterMode] = useState<'all' | 'red' | 'green'>('all');
  const [includeAllRight, setIncludeAllRight] = useState(false);
  const [showPrintModal, setShowPrintModal] = useState(false);

  const revisionItems = useMemo(
    () => buildKidRevisionList(activeChild, progressMap, customWordLists),
    [activeChild, progressMap, customWordLists]
  );

  const counts = useMemo(() => {
    let red = 0;
    let green = 0;
    for (const item of revisionItems) {
      if (item.isRed) red += 1;
      else green += 1;
    }
    return { red, green, total: revisionItems.length };
  }, [revisionItems]);

  const revisionQueue = useMemo(
    () => buildRevisionQueue(revisionItems, includeAllRight),
    [revisionItems, includeAllRight]
  );

  const visibleItems = useMemo(() => {
    if (filterMode === 'red') return revisionItems.filter((item) => item.isRed);
    if (filterMode === 'green') return revisionItems.filter((item) => !item.isRed);
    return revisionItems;
  }, [revisionItems, filterMode]);

  const handleStartFullRevision = () => {
    if (revisionQueue.orderedWords.length === 0) return;
    asmrAudio.playHoneyPlop();
    onStartFullRevision({
      orderedWords: revisionQueue.orderedWords,
      wrongWordIds: revisionQueue.wrongWordIds,
      wrongCount: revisionQueue.wrongWords.length,
      rightCount: revisionQueue.rightWords.length,
    });
  };

  const handlePracticeSingleWord = (item: KidRevisionItem, mode: PracticeMode) => {
    asmrAudio.playWoodTap(4);
    onLaunchPractice(mode, [item.entry], `Revision Practice · ${item.entry.word}`);
  };

  return (
    <div className="space-y-8">
      {/* Top Navigation & Header Banner */}
      <section className="bg-white dark:bg-[#18251C] border border-[#DCE5D5] dark:border-[#2D4234] rounded-3xl p-6 sm:p-7 flex flex-col lg:flex-row lg:items-center justify-between gap-6">
        <div className="space-y-3 max-w-2xl">
          <button
            type="button"
            onClick={onBack}
            className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#516354] dark:text-[#A9BBA8] hover:text-[#1C2B1E] dark:hover:text-[#F2F7F0] cursor-pointer"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            <span>Back to Daily Meadow</span>
          </button>

          <div className="flex items-center gap-2">
            <span className="text-xs font-medium text-[#516354] dark:text-[#A9BBA8]">
              MeadowBee · Part of Beuk Studio · Kid Revision List &amp; Honeycomb Review
            </span>
            <HelpTip
              align="left"
              text="Every spelling answer you enter is saved under your account. Red words are ones you missed—tap Start Revision to run all Red (wrong) words first, then Green (right) words, across all 3 Bee Rounds!"
            />
          </div>

          <h1 className="font-display text-2xl sm:text-3xl font-extrabold text-[#1C2B1E] dark:text-[#F2F7F0] tracking-tight">
            {activeChild.name}’s Answer Revision List
          </h1>

          <p className="text-sm text-[#516354] dark:text-[#A9BBA8] leading-relaxed">
            Review every answer you’ve provided—<strong className="text-[#A63A24] dark:text-[#FCA5A5]">Red words</strong> show your exact spelling mistake alongside a Memory Trick. Tap{' '}
            <strong className="text-[#1C2B1E] dark:text-[#F2F7F0]">Start Revision</strong> to practice wrong words first, then right words across all 3 Bee Rounds and earn{' '}
            <span className="font-mono font-bold text-[#9A5F08] dark:text-[#FDE68A]">
              +{COMEBACK_MASTERY_BONUS} bonus pts
            </span>{' '}
            for every Red word you flip to Green!
          </p>
        </div>

        <div className="flex items-center gap-4 shrink-0 self-start lg:self-center">
          <div className="bg-[#FEF5DF] dark:bg-[#2E2514] border border-[#EFE0B8] dark:border-[#5A461C] rounded-2xl px-4 py-3 text-left">
            <div className="text-[11px] font-semibold text-[#8A5A0A] dark:text-[#FDE68A]">Red → Green Comeback</div>
            <div className="font-mono text-xl font-extrabold text-[#1C2B1E] dark:text-[#F2F7F0] tabular-nums mt-0.5">
              +{COMEBACK_MASTERY_BONUS} pts / word
            </div>
          </div>
          <div className="relative w-18 h-18 hidden sm:block shrink-0 animate-float-gentle">
            <div className="w-18 h-18 rounded-full overflow-hidden border-2 border-[#E09114] bg-[#FEF5DF] dark:bg-[#2E2514]">
              <StorybookImage
                src={ASSETS.mascotZinnia}
                alt="Zinnia Bee"
                className="w-full h-full object-cover"
              />
            </div>
            {activeChild.equippedCostumeId && (
              <div className="absolute -top-3 left-1/2 -translate-x-1/2 w-8 h-8 pointer-events-none">
                <GiftIconSvg giftId={activeChild.equippedCostumeId} className="w-8 h-8" />
              </div>
            )}
          </div>
        </div>
      </section>

      {/* 3 Glanceable Kid Answer Status Metrics */}
      <section className="grid grid-cols-3 gap-3 sm:gap-4">
        <div className="bg-white dark:bg-[#18251C] border border-[#F2C3B7] dark:border-[#66332B] rounded-2xl p-4">
          <div className="flex items-center gap-1.5 text-xs font-semibold text-[#A63A24] dark:text-[#FCA5A5]">
            <Flame className="w-3.5 h-3.5 text-[#D95B43] dark:text-[#F27E66]" />
            <span>Red · Wrong</span>
          </div>
          <div className="font-mono text-2xl sm:text-3xl font-bold text-[#A63A24] dark:text-[#FCA5A5] tabular-nums mt-1">
            {counts.red}
          </div>
          <div className="text-[11px] text-[#516354] dark:text-[#A9BBA8] mt-0.5">Revised first in Start Revision</div>
        </div>

        <div className="bg-white dark:bg-[#18251C] border border-[#C6E5D0] dark:border-[#28543C] rounded-2xl p-4">
          <div className="flex items-center gap-1.5 text-xs font-semibold text-[#2A7D4F] dark:text-[#4ADE80]">
            <CheckCircle2 className="w-3.5 h-3.5 text-[#2A7D4F] dark:text-[#4ADE80]" />
            <span>Green · Right</span>
          </div>
          <div className="font-mono text-2xl sm:text-3xl font-bold text-[#2A7D4F] dark:text-[#4ADE80] tabular-nums mt-1">
            {counts.green}
          </div>
          <div className="text-[11px] text-[#516354] dark:text-[#A9BBA8] mt-0.5">Confirmed after Red words</div>
        </div>

        <div className="bg-white dark:bg-[#18251C] border border-[#DCE5D5] dark:border-[#2D4234] rounded-2xl p-4">
          <div className="flex items-center gap-1.5 text-xs font-semibold text-[#1C2B1E] dark:text-[#F2F7F0]">
            <RotateCw className="w-3.5 h-3.5 text-[#E09114]" />
            <span>Total Answered</span>
          </div>
          <div className="font-mono text-2xl sm:text-3xl font-bold text-[#1C2B1E] dark:text-[#F2F7F0] tabular-nums mt-1">
            {counts.total}
          </div>
          <div className="text-[11px] text-[#516354] dark:text-[#A9BBA8] mt-0.5">Saved on {activeChild.name}’s profile</div>
        </div>
      </section>

      {revisionItems.length === 0 ? (
        /* Cheerful Empty State */
        <section className="bg-white dark:bg-[#18251C] border border-[#DCE5D5] dark:border-[#2D4234] rounded-3xl p-8 sm:p-10 text-center space-y-4">
          <div className="w-14 h-14 rounded-2xl bg-[#E8F5EC] dark:bg-[#152E21] border border-[#C6E5D0] dark:border-[#28543C] text-[#2A7D4F] dark:text-[#4ADE80] flex items-center justify-center mx-auto">
            <Sparkles className="w-7 h-7" />
          </div>
          <div className="space-y-1.5 max-w-md mx-auto">
            <h2 className="font-display text-xl sm:text-2xl font-extrabold text-[#1C2B1E] dark:text-[#F2F7F0]">
              No Answers Logged Yet!
            </h2>
            <p className="text-sm text-[#516354] dark:text-[#A9BBA8] leading-relaxed">
              Once {activeChild.name} practices any word in Flash Cards, Letter Scramble, or Voice Spelling Bee, every answer will appear here—Red for wrong attempts and Green for clean spellings—ready for 3-Round Revision!
            </p>
          </div>
          <button
            type="button"
            onClick={onBack}
            className="inline-flex items-center justify-center gap-2 px-5 py-3 min-h-[44px] rounded-2xl bg-[#E09114] text-white font-display font-bold text-sm hover:bg-[#C27A0A] transition-colors cursor-pointer"
          >
            <span>Practice Today’s Words</span>
          </button>
        </section>
      ) : (
        <>
          {/* Guided 3-Bee-Round "Start Revision" Banner */}
          <section className="bg-[#FEF5DF]/80 dark:bg-[#2E2514]/85 border-2 border-[#E09114] rounded-3xl p-5 sm:p-6 flex flex-col lg:flex-row lg:items-center justify-between gap-5">
            <div className="space-y-2 max-w-2xl">
              <div className="flex flex-wrap items-center gap-2 text-xs font-bold text-[#8A5A0A] dark:text-[#FDE68A]">
                <RotateCw className="w-4 h-4 text-[#E09114]" />
                <span>3-Round Guided Revision · Wrong First, Then Right</span>
              </div>
              <h2 className="font-display text-xl sm:text-2xl font-extrabold text-[#1C2B1E] dark:text-[#F2F7F0]">
                Run All 3 Bee Rounds in Order
              </h2>
              <p className="text-xs sm:text-sm text-[#516354] dark:text-[#A9BBA8] leading-relaxed">
                Practice{' '}
                <strong className="text-[#A63A24] dark:text-[#FCA5A5] font-mono tabular-nums">
                  {revisionQueue.wrongWords.length} Red (wrong)
                </strong>{' '}
                word{revisionQueue.wrongWords.length === 1 ? '' : 's'} first, then{' '}
                <strong className="text-[#2A7D4F] dark:text-[#4ADE80] font-mono tabular-nums">
                  {revisionQueue.rightWords.length} Green (right)
                </strong>{' '}
                word{revisionQueue.rightWords.length === 1 ? '' : 's'} across{' '}
                <strong className="text-[#1C2B1E] dark:text-[#F2F7F0]">1. Flash Cards</strong> →{' '}
                <strong className="text-[#1C2B1E] dark:text-[#F2F7F0]">2. Letter Scramble</strong> →{' '}
                <strong className="text-[#1C2B1E] dark:text-[#F2F7F0]">3. Voice Spelling Bee</strong>.
              </p>

              {counts.green > 10 && (
                <div className="inline-flex p-1 bg-white dark:bg-[#18251C] rounded-xl border border-[#EFE0B8] dark:border-[#5A461C] mt-1">
                  <button
                    type="button"
                    onClick={() => {
                      asmrAudio.playWoodTap(2);
                      setIncludeAllRight(false);
                    }}
                    className={`px-3 py-1.5 rounded-lg text-[11px] font-semibold cursor-pointer ${
                      !includeAllRight ? 'bg-[#1C2B1E] text-white dark:bg-[#F5B82E] dark:text-[#1C2B1E]' : 'text-[#516354] dark:text-[#A9BBA8]'
                    }`}
                  >
                    All Red + 10 Recent Green ({counts.red + Math.min(10, counts.green)})
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      asmrAudio.playWoodTap(3);
                      setIncludeAllRight(true);
                    }}
                    className={`px-3 py-1.5 rounded-lg text-[11px] font-semibold cursor-pointer ${
                      includeAllRight ? 'bg-[#1C2B1E] text-white dark:bg-[#F5B82E] dark:text-[#1C2B1E]' : 'text-[#516354] dark:text-[#A9BBA8]'
                    }`}
                  >
                    All Red + All Green ({counts.total})
                  </button>
                </div>
              )}
            </div>

            <button
              type="button"
              onClick={handleStartFullRevision}
              className="inline-flex items-center justify-center gap-2.5 px-6 py-4 min-h-[52px] rounded-2xl bg-[#E09114] text-white font-display font-extrabold text-base hover:bg-[#C27A0A] transition-colors cursor-pointer whitespace-nowrap shrink-0 shadow-[0_6px_18px_rgba(224,145,20,0.25)]"
            >
              <Play className="w-5 h-5" fill="currentColor" />
              <span>Start Revision ({revisionQueue.orderedWords.length} words)</span>
            </button>
          </section>

          {/* Filter Bar */}
          <section className="flex flex-wrap items-center justify-between gap-3">
            <div className="inline-flex p-1 bg-[#F2F6EC] dark:bg-[#203025] rounded-xl border border-[#DCE5D5] dark:border-[#2D4234]">
              {(
                [
                  { id: 'all', label: `All Answers (${counts.total})` },
                  { id: 'red', label: `Red · Wrong (${counts.red})` },
                  { id: 'green', label: `Green · Right (${counts.green})` },
                ] as const
              ).map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => {
                    asmrAudio.playWoodTap(2);
                    setFilterMode(tab.id);
                  }}
                  className={`px-3.5 py-2 min-h-[38px] rounded-lg text-xs font-semibold cursor-pointer transition-colors whitespace-nowrap ${
                    filterMode === tab.id
                      ? tab.id === 'red'
                        ? 'bg-[#D95B43] text-white'
                        : tab.id === 'green'
                          ? 'bg-[#2A7D4F] text-white'
                          : 'bg-white dark:bg-[#18251C] text-[#1C2B1E] dark:text-[#F2F7F0] shadow-xs'
                      : 'text-[#516354] dark:text-[#A9BBA8] hover:text-[#1C2B1E] dark:hover:text-[#F2F7F0]'
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>

            <div className="flex flex-wrap items-center gap-3">
              <span className="text-xs text-[#516354] dark:text-[#A9BBA8]">
                Red words stay at the top until spelled cleanly on Try 1.
              </span>
              {visibleItems.length > 0 && (
                <Tooltip content="Print a Study Sheet or blank Quiz Sheet for these revision words">
                  <button
                    type="button"
                    onClick={() => {
                      asmrAudio.playPaperFlip();
                      setShowPrintModal(true);
                    }}
                    className="inline-flex items-center gap-1.5 px-3 py-2 min-h-[36px] rounded-xl bg-white dark:bg-[#18251C] border border-[#DCE5D5] dark:border-[#2D4234] text-xs font-semibold text-[#1C2B1E] dark:text-[#F2F7F0] hover:bg-[#F2F6EC] dark:hover:bg-[#273B2D] cursor-pointer"
                  >
                    <Printer className="w-3.5 h-3.5 text-[#2A7D4F] dark:text-[#4ADE80]" />
                    <span>Print Sheet</span>
                  </button>
                </Tooltip>
              )}
            </div>
          </section>

          {/* Word-by-Word Answer Comparison Cards */}
          {visibleItems.length === 0 ? (
            <div className="bg-white dark:bg-[#18251C] border border-[#DCE5D5] dark:border-[#2D4234] rounded-2xl p-8 text-center text-sm text-[#516354] dark:text-[#A9BBA8]">
              {filterMode === 'red'
                ? 'Zero Red words right now—every answered word is Green!'
                : 'No Green words yet—spell a word cleanly on Try 1 to turn it Green!'}
            </div>
          ) : (
            <section className="grid md:grid-cols-2 gap-5">
              {visibleItems.map((item) => {
                const modeLabel = item.lastMode ? MODE_LABELS[item.lastMode] : 'Spelling Practice';
                return (
                  <article
                    key={item.entry.id}
                    className={`bg-white dark:bg-[#18251C] rounded-2xl p-5 flex flex-col justify-between gap-4 border-2 ${
                      item.isRed ? 'border-[#F2C3B7] dark:border-[#66332B]' : 'border-[#C6E5D0] dark:border-[#28543C]'
                    }`}
                  >
                    <div className="space-y-3">
                      <div className="flex items-start justify-between gap-3">
                        <div className="min-w-0">
                          <div className="flex flex-wrap items-center gap-2">
                            <h3 className="font-display text-xl font-extrabold text-[#1C2B1E] dark:text-[#F2F7F0]">
                              {item.entry.word}
                            </h3>
                            <Tooltip content="Hear this word pronounced clearly">
                              <button
                                type="button"
                                aria-label={`Pronounce ${item.entry.word}`}
                                onClick={() => speakWord(item.entry.word)}
                                className="w-8 h-8 rounded-lg bg-[#F2F6EC] dark:bg-[#203025] border border-[#DCE5D5] dark:border-[#2D4234] text-[#2A7D4F] dark:text-[#4ADE80] hover:bg-[#E7EFE0] dark:hover:bg-[#293D2F] flex items-center justify-center cursor-pointer"
                              >
                                <Volume2 className="w-4 h-4" />
                              </button>
                            </Tooltip>
                          </div>
                          <div className="text-xs text-[#516354] dark:text-[#A9BBA8] font-mono tabular-nums mt-0.5">
                            {item.sourceLabel} · {modeLabel} · {item.accuracyPct}% accuracy
                          </div>
                        </div>

                        {item.isRed ? (
                          <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-[#FCECE8] dark:bg-[#331B18] border border-[#F2C3B7] dark:border-[#66332B] text-[#A63A24] dark:text-[#FCA5A5] text-[11px] font-bold shrink-0">
                            <AlertCircle className="w-3.5 h-3.5 text-[#D95B43] dark:text-[#F27E66]" />
                            <span>Red · Revise</span>
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-[#E8F5EC] dark:bg-[#152E21] border border-[#C6E5D0] dark:border-[#28543C] text-[#2A7D4F] dark:text-[#4ADE80] text-[11px] font-bold shrink-0">
                            <CheckCircle2 className="w-3.5 h-3.5 text-[#2A7D4F] dark:text-[#4ADE80]" />
                            <span>Green · Right</span>
                          </span>
                        )}
                      </div>

                      {/* Kid's Provided Answer Comparison Box */}
                      {item.isRed ? (
                        (item.wrongAnswer || item.kidAnswer) ? (
                          <SpellingDiffStrip
                            attempt={item.wrongAnswer || item.kidAnswer}
                            targetWord={item.entry.word}
                            revealCorrect={true}
                            compact
                          />
                        ) : (
                          <div className="rounded-xl bg-[#FCECE8]/75 dark:bg-[#331B18]/80 border border-[#F2C3B7] dark:border-[#66332B] p-3 flex items-center justify-between gap-3 text-xs">
                            <span className="italic text-[#A63A24] dark:text-[#FCA5A5]">Missed attempt</span>
                            <span className="font-mono font-bold text-[#2A7D4F] dark:text-[#4ADE80]">
                              Correct: {item.entry.word}
                            </span>
                          </div>
                        )
                      ) : (
                        <div className="rounded-xl bg-[#E8F5EC]/70 dark:bg-[#152E21]/80 border border-[#C6E5D0] dark:border-[#28543C] p-3 flex items-center justify-between gap-3 text-xs">
                          <div>
                            <span className="text-[#516354] dark:text-[#A9BBA8]">{activeChild.name}’s Answer: </span>
                            <span className="font-mono font-bold text-[#2A7D4F] dark:text-[#4ADE80]">
                              {item.kidAnswer || item.entry.word}
                            </span>
                          </div>
                          <span className="font-mono text-[11px] font-semibold text-[#2A7D4F] dark:text-[#4ADE80] tabular-nums">
                            {item.progress.streak}x streak
                          </span>
                        </div>
                      )}

                      {(() => {
                        const live = !item.entry.definition ? getCachedLiveLookup(item.entry.word) : null;
                        const def = item.entry.definition || live?.definition || '';
                        const pos = item.entry.partOfSpeech || live?.partOfSpeech || '';
                        return (
                          <p className="text-xs text-[#516354] dark:text-[#A9BBA8] leading-relaxed">
                            {def ? (
                              <>
                                {pos && <span className="italic">{pos} — </span>}
                                {def}
                              </>
                            ) : (
                              <span className="italic">Open in Word Bank to fetch live definition.</span>
                            )}
                          </p>
                        );
                      })()}

                      {item.isRed && <MemoryTrickCard entry={item.entry} trick={item.trick} compact />}
                    </div>

                    {/* Single-Word Instant Practice Row */}
                    <div className="pt-3 border-t border-[#EDF3E7] dark:border-[#24362A] flex flex-wrap items-center justify-between gap-2">
                      <span className="text-[11px] font-medium text-[#516354] dark:text-[#A9BBA8]">
                        Practice this word now:
                      </span>
                      <div className="flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => handlePracticeSingleWord(item, 'flashcards')}
                          className="inline-flex items-center gap-1 px-2.5 py-1.5 min-h-[34px] rounded-lg bg-[#E8F5EC] dark:bg-[#152E21] text-[#2A7D4F] dark:text-[#4ADE80] text-xs font-semibold hover:bg-[#D8EEDF] dark:hover:bg-[#214834] cursor-pointer"
                        >
                          <Layers className="w-3.5 h-3.5" />
                          <span>Cards</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => handlePracticeSingleWord(item, 'scramble')}
                          className="inline-flex items-center gap-1 px-2.5 py-1.5 min-h-[34px] rounded-lg bg-[#E9F4FB] dark:bg-[#152836] text-[#1F6899] dark:text-[#7DD3FC] text-xs font-semibold hover:bg-[#D7EAF7] cursor-pointer"
                        >
                          <Shuffle className="w-3.5 h-3.5" />
                          <span>Scramble</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => handlePracticeSingleWord(item, 'voice_bee')}
                          className="inline-flex items-center gap-1 px-2.5 py-1.5 min-h-[34px] rounded-lg bg-[#FEF5DF] dark:bg-[#2E2514] text-[#8A5A0A] dark:text-[#FDE68A] text-xs font-semibold hover:bg-[#FBEBC2] cursor-pointer"
                        >
                          <Mic className="w-3.5 h-3.5" />
                          <span>Voice</span>
                        </button>
                      </div>
                    </div>
                  </article>
                );
              })}
            </section>
          )}
        </>
      )}
      {showPrintModal && (
        <PrintSheetModal
          title={`${activeChild.name}’s Revision Sheet`}
          subtitle={`${
            filterMode === 'red'
              ? 'Red (Missed) Words'
              : filterMode === 'green'
              ? 'Green (Mastered) Words'
              : 'All Revision Words'
          } · ${visibleItems.length} words`}
          childName={activeChild.name}
          words={visibleItems.map((item) => item.entry)}
          onClose={() => setShowPrintModal(false)}
        />
      )}
    </div>
  );
};
