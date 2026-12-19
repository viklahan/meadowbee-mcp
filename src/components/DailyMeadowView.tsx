import React, { useMemo, useState } from 'react';
import {
  Award,
  BookOpen,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Download,
  Flame,
  Layers,
  Mic,
  Pencil,
  Play,
  Printer,
  Puzzle,
  Sparkles,
  Star,
  Trash2,
  Upload,
  Volume2,
  X,
} from 'lucide-react';
import type { BeeTier, CustomWordList, PracticeMode, WordEntry } from '../types';
import { useFamily } from '../context/FamilyContext';
import { MeadowBeeLogo } from './MeadowBeeLogo';
import { buildDailyWordList, getTierCounts, TOTAL_WORD_COUNT } from '../data/wordBank';
import { ASSETS, COMEBACK_MASTERY_BONUS, getMeadowRank, TIER_META } from '../data/badgesAndRanks';
import { asmrAudio } from '../utils/asmrAudio';
import { speakWord } from '../utils/speechEngine';
import {
  buildKidRevisionList,
  buildRevisionQueue,
  exportCustomListToCsv,
  getAssignedSchoolLists,
  getCustomListEntries,
  MINI_ROUND_SIZE,
  triggerTextDownload,
} from '../utils/memoryTricks';
import { ChildAvatarIcon, StorybookImage } from './MeadowArtwork';
import { GiftIconSvg } from './GiftArtwork';
import { MemoryTrickCard } from './MemoryTrickCard';
import { WordCluePanel } from './WordCluePanel';
import { PersonalListImportModal } from './PersonalListImportModal';
import { PrintSheetModal } from './PrintSheetModal';
import { FamilyWordOfDayCard } from './FamilyWordOfDayCard';
import { MiniRoundPicker } from './MiniRoundPicker';
import { HelpTip, Tooltip } from './Tooltip';

import { useWordBank } from '../hooks/useWordBank';
function formatTestCountdown(testDate: string): string {
  if (!testDate || !/^\d{4}-\d{2}-\d{2}$/.test(testDate)) return '';
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const target = new Date(`${testDate}T00:00:00`);
  const diffDays = Math.round((target.getTime() - today.getTime()) / (1000 * 60 * 60 * 24));
  if (diffDays === 0) return 'Test Today!';
  if (diffDays === 1) return 'Test Tomorrow';
  if (diffDays > 1 && diffDays <= 14) return `Test in ${diffDays} days`;
  return `Test ${testDate}`;
}

interface DailyMeadowViewProps {
  onStartMode: (mode: PracticeMode, customWords?: WordEntry[]) => void;
  onOpenAccounts: () => void;
  onOpenHoneycombReview: () => void;
  onStartFullRevision: (params: {
    orderedWords: WordEntry[];
    wrongWordIds: string[];
    wrongCount: number;
    rightCount: number;
  }) => void;
}

export const DailyMeadowView: React.FC<DailyMeadowViewProps> = ({
  onStartMode,
  onOpenAccounts,
  onOpenHoneycombReview,
  onStartFullRevision,
}) => {
  const { activeChild, progressMap, customWordLists, updateChildProfile, deleteCustomWordList } =
    useFamily();
  const [inspectWord, setInspectWord] = useState<WordEntry | null>(null);
  const [showImportModal, setShowImportModal] = useState(false);
  const [editingPersonalList, setEditingPersonalList] = useState<CustomWordList | null>(null);
  const [expandedListId, setExpandedListId] = useState<string | null>(null);
  const [printSheet, setPrintSheet] = useState<{
    title: string;
    subtitle: string;
    words: WordEntry[];
  } | null>(null);

  const { version: wordBankVersion } = useWordBank();
  const dailyWords = useMemo(
    () => buildDailyWordList(activeChild, progressMap),
    [activeChild, progressMap, wordBankVersion]
  );

  const assignedSchoolLists = useMemo(
    () => getAssignedSchoolLists(customWordLists, activeChild.id),
    [customWordLists, activeChild.id]
  );

  const revisionItems = useMemo(
    () => buildKidRevisionList(activeChild, progressMap, customWordLists),
    [activeChild, progressMap, customWordLists]
  );

  const redRevisionCount = useMemo(
    () => revisionItems.filter((i) => i.isRed).length,
    [revisionItems]
  );
  const greenRevisionCount = revisionItems.length - redRevisionCount;

  const quickRevisionQueue = useMemo(
    () => buildRevisionQueue(revisionItems, false),
    [revisionItems]
  );

  const tierCounts = useMemo(() => getTierCounts(), [wordBankVersion]);
  const rank = getMeadowRank(activeChild.points);
  const completedTodayCount = activeChild.dailyCompletedWordIds.length;
  const dailyPct = Math.min(100, Math.round((completedTodayCount / activeChild.dailyGoal) * 100));

  const rankProgressPct = rank.nextPoints
    ? Math.min(
        100,
        Math.round(((activeChild.points - rank.minPoints) / (rank.nextPoints - rank.minPoints)) * 100)
      )
    : 100;

  const handleTierSwitch = (tier: BeeTier) => {
    asmrAudio.playWoodTap(tier === 'one_bee' ? 1 : tier === 'two_bee' ? 3 : 5);
    void updateChildProfile(activeChild.id, { activeTier: tier });
  };

  const activeTierMeta = TIER_META[activeChild.activeTier];

  return (
    <div className="space-y-8">
      {/* Sunny Storybook Hero Banner */}
      <section className="relative overflow-hidden rounded-3xl border border-[#DCE5D5] dark:border-[#2D4234] bg-white dark:bg-[#18251C]">
        <div className="grid grid-cols-1 lg:grid-cols-12 items-stretch">
          {/* Left Content */}
          <div className="lg:col-span-7 p-7 sm:p-10 flex flex-col justify-between gap-6">
            <div>
              {/* Title Page Brand Lockup */}
              <div className="mb-5 pb-4 border-b border-[#EDF3E7] dark:border-[#24362A]">
                <MeadowBeeLogo variant="title" as="h1" subtitle="— from Beuk Studio" />
              </div>

              {/* Child switcher & clean inline metadata (Zero-pill discipline) */}
              <div className="flex flex-wrap items-center justify-between gap-3 mb-5">
                <div className="flex items-center gap-3">
                  <ChildAvatarIcon avatarId={activeChild.avatarId} size="md" />
                  <div>
                    <div className="text-xs font-medium text-[#516354] dark:text-[#A9BBA8]">
                      Active Speller · {activeTierMeta.label} · {TOTAL_WORD_COUNT.toLocaleString()} Practice Words
                    </div>
                    <div className="flex items-center gap-2 mt-0.5">
                      <span className="font-display text-lg font-bold text-[#1C2B1E] dark:text-[#F2F7F0]">
                        Hi, {activeChild.name}!
                      </span>
                      <Tooltip content="Switch Kid Account, add a sibling, or sign in as a Parent">
                        <button
                          type="button"
                          onClick={() => {
                            asmrAudio.playWoodTap(2);
                            onOpenAccounts();
                          }}
                          className="text-xs font-semibold text-[#2A7D4F] dark:text-[#4ADE80] bg-[#F2F6EC] dark:bg-[#203025] border border-[#DCE5D5] dark:border-[#2D4234] hover:bg-[#E7EFE0] dark:hover:bg-[#293D2F] rounded-lg px-2.5 py-1 cursor-pointer transition-colors"
                        >
                          Switch Account
                        </button>
                      </Tooltip>
                      <HelpTip
                        align="left"
                        text="Every child can have their own Kid Account with separate points, Meadow Map stars, and Slime & K-Pop locker."
                      />
                    </div>
                  </div>
                </div>
              </div>

              <h2 className="font-display text-2xl sm:text-3xl font-extrabold tracking-tight text-[#1C2B1E] dark:text-[#F2F7F0] leading-[1.15] text-balance mb-3">
                Ready to spell your sunny daily words?
              </h2>
              <p className="text-base text-[#516354] dark:text-[#A9BBA8] max-w-xl leading-relaxed">
                Listen to pronunciation, uncover each word’s history, hear it in a sentence, and earn Spelling Points for every correct word.
              </p>
            </div>

            {/* Primary CTA + Secondary Mini-Game Shortcuts */}
            <div className="flex flex-wrap items-center gap-3">
              <Tooltip content="Spell aloud using your microphone or letter pad (+5 Voice Bee bonus)">
                <button
                  type="button"
                  onClick={() => {
                    asmrAudio.playHoneyPlop();
                    onStartMode('voice_bee', dailyWords);
                  }}
                  className="inline-flex items-center gap-2.5 px-6 py-3.5 min-h-[50px] rounded-2xl bg-[#E09114] text-white font-display font-bold text-base hover:bg-[#C27A0A] transition-colors cursor-pointer whitespace-nowrap shrink-0"
                >
                  <Mic className="w-5 h-5" />
                  <span>Start Voice Spelling Bee</span>
                </button>
              </Tooltip>

              <Tooltip content="Hear each word pronounced and type the spelling to advance">
                <button
                  type="button"
                  onClick={() => {
                    asmrAudio.playPaperFlip();
                    onStartMode('flashcards', dailyWords);
                  }}
                  className="inline-flex items-center gap-2 px-5 py-3.5 min-h-[50px] rounded-2xl bg-[#F2F6EC] dark:bg-[#203025] text-[#1C2B1E] dark:text-[#F2F7F0] border border-[#DCE5D5] dark:border-[#2D4234] font-semibold text-sm hover:bg-[#E7EFE0] dark:hover:bg-[#293D2F] transition-colors cursor-pointer whitespace-nowrap shrink-0"
                >
                  <Layers className="w-4 h-4 text-[#2A7D4F] dark:text-[#4ADE80]" />
                  <span>Flash Cards</span>
                </button>
              </Tooltip>

              <Tooltip content="Arrange scrambled wooden letter tiles to build each word">
                <button
                  type="button"
                  onClick={() => {
                    asmrAudio.playWoodTap(3);
                    onStartMode('scramble', dailyWords);
                  }}
                  className="inline-flex items-center gap-2 px-5 py-3.5 min-h-[50px] rounded-2xl bg-[#F2F6EC] dark:bg-[#203025] text-[#1C2B1E] dark:text-[#F2F7F0] border border-[#DCE5D5] dark:border-[#2D4234] font-semibold text-sm hover:bg-[#E7EFE0] dark:hover:bg-[#293D2F] transition-colors cursor-pointer whitespace-nowrap shrink-0"
                >
                  <Puzzle className="w-4 h-4 text-[#C27A0A] dark:text-[#F5B82E]" />
                  <span>Letter Scramble</span>
                </button>
              </Tooltip>
            </div>
          </div>

          {/* Right Storybook Illustration Split */}
          <div className="lg:col-span-5 relative min-h-[240px] lg:min-h-full bg-[#FEF5DF] dark:bg-[#2E2514]">
            <StorybookImage
              src={ASSETS.heroBackdrop}
              alt="Sunlit storybook wildflower meadow with beehive under flowering apple tree"
              className="w-full h-full object-cover"
              fallbackLabel="Sunny Storybook Meadow"
            />
            <div className="absolute inset-0 bg-gradient-to-t from-[#1C2B1E]/65 via-transparent to-transparent flex items-end p-5">
              <div className="flex items-center gap-3 bg-white/95 dark:bg-[#18251C]/95 backdrop-blur-sm rounded-2xl p-3 border border-[#EFE0B8] dark:border-[#5A461C] w-full">
                <div className="relative w-12 h-12 shrink-0 animate-float-gentle">
                  <div className="w-12 h-12 rounded-full overflow-hidden border border-[#E09114] bg-[#FEF5DF] dark:bg-[#2E2514]">
                    <StorybookImage
                      src={ASSETS.mascotZinnia}
                      alt="Zinnia Bee"
                      className="w-full h-full object-cover"
                    />
                  </div>
                  {activeChild.equippedCostumeId && (
                    <div className="absolute -top-3 left-1/2 -translate-x-1/2 w-7 h-7 pointer-events-none">
                      <GiftIconSvg giftId={activeChild.equippedCostumeId} className="w-7 h-7" />
                    </div>
                  )}
                </div>
                <div className="min-w-0">
                  <div className="font-display text-sm font-bold text-[#1C2B1E] dark:text-[#F2F7F0]">
                    Zinnia Bee’s Tip
                  </div>
                  <p className="text-xs text-[#516354] dark:text-[#A9BBA8] leading-snug">
                    Finish today’s {activeChild.dailyGoal} words for a <span className="font-mono font-bold text-[#C27A0A] dark:text-[#F5B82E]">+50 pt</span> bouquet bonus!
                  </p>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Full-Width 4-Column Kid Progress & Points Strip */}
      <section className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <Tooltip content="Earn +10 to +30 points for every correct spelling, plus streak multipliers!" className="w-full">
          <div className="w-full p-5 rounded-2xl bg-white dark:bg-[#18251C] border border-[#DCE5D5] dark:border-[#2D4234]">
            <div className="flex items-center justify-between text-xs font-medium text-[#516354] dark:text-[#A9BBA8] mb-1">
              <span>Spelling Points</span>
              <Star className="w-4 h-4 text-[#E09114]" />
            </div>
            <div className="font-mono text-2xl sm:text-3xl font-bold text-[#1C2B1E] dark:text-[#F2F7F0] tabular-nums">
              {activeChild.points.toLocaleString()}
            </div>
            <div className="text-xs text-[#2A7D4F] dark:text-[#4ADE80] font-medium mt-1 tabular-nums">
              +{activeChild.todayPoints} earned today
            </div>
          </div>
        </Tooltip>

        <Tooltip content="Complete all daily words to unlock a +50 pt Daily Bouquet Bonus!" className="w-full">
          <div className="w-full p-5 rounded-2xl bg-white dark:bg-[#18251C] border border-[#DCE5D5] dark:border-[#2D4234]">
            <div className="flex items-center justify-between text-xs font-medium text-[#516354] dark:text-[#A9BBA8] mb-1">
              <span>Today’s Bouquet</span>
              <Sparkles className="w-4 h-4 text-[#2A7D4F] dark:text-[#4ADE80]" />
            </div>
            <div className="font-mono text-2xl sm:text-3xl font-bold text-[#1C2B1E] dark:text-[#F2F7F0] tabular-nums">
              {Math.min(completedTodayCount, activeChild.dailyGoal)} / {activeChild.dailyGoal}
            </div>
            <div className="w-full h-2 bg-[#EDF3E7] dark:bg-[#24362A] rounded-full overflow-hidden mt-2">
              <div
                className="h-full bg-[#2A7D4F] rounded-full transition-all duration-300"
                style={{ width: `${dailyPct}%` }}
              />
            </div>
          </div>
        </Tooltip>

        <Tooltip content="Practice at least one word each day to keep your sunny streak growing" className="w-full">
          <div className="w-full p-5 rounded-2xl bg-white dark:bg-[#18251C] border border-[#DCE5D5] dark:border-[#2D4234]">
            <div className="flex items-center justify-between text-xs font-medium text-[#516354] dark:text-[#A9BBA8] mb-1">
              <span>Meadow Streak</span>
              <Flame className="w-4 h-4 text-[#D95B43] dark:text-[#F27E66]" />
            </div>
            <div className="font-mono text-2xl sm:text-3xl font-bold text-[#1C2B1E] dark:text-[#F2F7F0] tabular-nums">
              {activeChild.streakDays} {activeChild.streakDays === 1 ? 'day' : 'days'}
            </div>
            <div className="text-xs text-[#516354] dark:text-[#A9BBA8] mt-1 tabular-nums">
              Best combo: {activeChild.bestCombo} in a row
            </div>
          </div>
        </Tooltip>

        <Tooltip content="Level up your Meadow Rank from Clover Sprout to Meadow Champion as points grow" className="w-full">
          <div className="w-full p-5 rounded-2xl bg-white dark:bg-[#18251C] border border-[#DCE5D5] dark:border-[#2D4234]">
            <div className="flex items-center justify-between text-xs font-medium text-[#516354] dark:text-[#A9BBA8] mb-1">
              <span>Meadow Rank</span>
              <Award className="w-4 h-4 text-[#1F6899] dark:text-[#7DD3FC]" />
            </div>
            <div className="font-display text-xl font-bold text-[#1C2B1E] dark:text-[#F2F7F0] truncate">
              {rank.name}
            </div>
            <div className="w-full h-2 bg-[#FEF5DF] dark:bg-[#2E2514] rounded-full overflow-hidden mt-2">
              <div
                className="h-full bg-[#E09114] rounded-full transition-all duration-300"
                style={{ width: `${rankProgressPct}%` }}
              />
            </div>
            <div className="text-xs text-[#516354] dark:text-[#A9BBA8] mt-1 tabular-nums">
              {rank.nextPoints ? `${rank.nextPoints - activeChild.points} pts to next rank` : 'Top Meadow Rank!'}
            </div>
          </div>
        </Tooltip>
      </section>

      {/* Family Word of the Day Shared Challenge */}
      <FamilyWordOfDayCard />

      {/* Kid Answer Revision List + Personal & School Spelling Lists */}
      <section className="space-y-4">
        <div className="grid gap-4 lg:grid-cols-12">
          {/* Kid Answer Revision List & 3-Round Start Revision Card */}
          <div className="lg:col-span-5 bg-white dark:bg-[#18251C] border border-[#DCE5D5] dark:border-[#2D4234] rounded-2xl p-5 flex flex-col justify-between gap-4">
            <div className="space-y-2">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-1.5">
                  <Sparkles className="w-4 h-4 text-[#E09114]" />
                  <h2 className="font-display text-lg font-bold text-[#1C2B1E] dark:text-[#F2F7F0]">
                    {activeChild.name}’s Revision List
                  </h2>
                  <HelpTip
                    align="left"
                    text="Every spelling answer is saved here—Red for wrong answers, Green for clean spellings. Tap Start Revision to run Red words first, then Green words across all 3 Bee Rounds!"
                  />
                </div>
                <span className="font-mono text-xs font-semibold text-[#9A5F08] dark:text-[#FDE68A] tabular-nums">
                  +{COMEBACK_MASTERY_BONUS} pt Red→Green
                </span>
              </div>

              {revisionItems.length === 0 ? (
                <p className="text-xs text-[#516354] dark:text-[#A9BBA8] leading-relaxed">
                  Practice any word to start building your personal Revision List! Every wrong answer lands in Red with an instant offline Memory Trick.
                </p>
              ) : (
                <p className="text-xs text-[#516354] dark:text-[#A9BBA8] leading-relaxed">
                  <strong className="font-mono text-[#A63A24] dark:text-[#FCA5A5] tabular-nums">
                    {redRevisionCount} Red (wrong)
                  </strong>{' '}
                  ·{' '}
                  <strong className="font-mono text-[#2A7D4F] dark:text-[#4ADE80] tabular-nums">
                    {greenRevisionCount} Green (right)
                  </strong>
                  . Start Revision runs all Red words first, then Green words across Flash Cards, Letter Scramble, and Voice Bee!
                </p>
              )}
            </div>

            <div className="flex flex-wrap items-center gap-2.5">
              {quickRevisionQueue.orderedWords.length > 0 && (
                <button
                  type="button"
                  onClick={() => {
                    asmrAudio.playHoneyPlop();
                    onStartFullRevision({
                      orderedWords: quickRevisionQueue.orderedWords,
                      wrongWordIds: quickRevisionQueue.wrongWordIds,
                      wrongCount: quickRevisionQueue.wrongWords.length,
                      rightCount: quickRevisionQueue.rightWords.length,
                    });
                  }}
                  className="inline-flex items-center gap-1.5 px-4 py-2.5 min-h-[42px] rounded-xl bg-[#E09114] text-white font-display font-bold text-xs hover:bg-[#C27A0A] transition-colors cursor-pointer"
                >
                  <Play className="w-3.5 h-3.5" fill="currentColor" />
                  <span>Start Revision (3 Rounds)</span>
                </button>
              )}

              <button
                type="button"
                onClick={onOpenHoneycombReview}
                className="inline-flex items-center gap-1.5 px-4 py-2.5 min-h-[42px] rounded-xl bg-[#FEF5DF] dark:bg-[#2E2514] border border-[#EFE0B8] dark:border-[#5A461C] text-[#8A5A0A] dark:text-[#FDE68A] font-display font-bold text-xs hover:bg-[#FBEBC2] transition-colors cursor-pointer"
              >
                <Sparkles className="w-3.5 h-3.5" />
                <span>
                  {revisionItems.length > 0
                    ? `View Answers (${revisionItems.length})`
                    : 'Open Revision List'}
                </span>
              </button>
            </div>
          </div>

          {/* My Personal & School Spelling Lists (CSV / TXT Import up to 100 words) */}
          <div className="lg:col-span-7 bg-white dark:bg-[#18251C] border border-[#DCE5D5] dark:border-[#2D4234] rounded-2xl p-5 space-y-3.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-1.5">
                <BookOpen className="w-4 h-4 text-[#2A7D4F] dark:text-[#4ADE80]" />
                <h2 className="font-display text-lg font-bold text-[#1C2B1E] dark:text-[#F2F7F0]">
                  My Personal &amp; School Lists
                </h2>
                <HelpTip
                  align="left"
                  text="Import your own .CSV or .TXT list (or paste up to 100 words) right on your profile! Lists over 10 words auto-split into bite-sized 10-word Mini Rounds."
                />
              </div>
              <button
                type="button"
                onClick={() => {
                  asmrAudio.playHoneyPlop();
                  setEditingPersonalList(null);
                  setShowImportModal(true);
                }}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 min-h-[38px] rounded-xl bg-[#2A7D4F] text-white text-xs font-semibold hover:bg-[#226640] transition-colors cursor-pointer whitespace-nowrap"
              >
                <Upload className="w-3.5 h-3.5" />
                <span>Import List (CSV / TXT)</span>
              </button>
            </div>

            {assignedSchoolLists.length === 0 ? (
              <div className="p-4 rounded-xl bg-[#FBFDF7] dark:bg-[#131E16] border border-dashed border-[#C9D8C0] flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div className="text-xs text-[#516354] dark:text-[#A9BBA8] leading-relaxed">
                  <strong className="text-[#1C2B1E] dark:text-[#F2F7F0]">Bring your own word list!</strong> Upload a{' '}
                  <code className="font-mono">.csv</code> or <code className="font-mono">.txt</code> file—or paste up to 100 words—and MeadowBee auto-splits them into 10-word Mini Rounds offline.
                </div>
                <button
                  type="button"
                  onClick={() => {
                    asmrAudio.playWoodTap(3);
                    setEditingPersonalList(null);
                    setShowImportModal(true);
                  }}
                  className="px-3.5 py-2 min-h-[38px] rounded-xl bg-white dark:bg-[#18251C] border border-[#DCE5D5] dark:border-[#2D4234] text-[#1C2B1E] dark:text-[#F2F7F0] text-xs font-semibold hover:bg-[#F2F6EC] dark:hover:bg-[#273B2D] cursor-pointer whitespace-nowrap shrink-0"
                >
                  Create First List
                </button>
              </div>
            ) : (
              <div className="grid sm:grid-cols-2 gap-3">
                {assignedSchoolLists.map((list) => {
                  const entries = getCustomListEntries(list, activeChild.activeTier);
                  const masteredCount = entries.filter(
                    (e) => progressMap[e.id]?.status === 'mastered'
                  ).length;
                  const pct =
                    entries.length > 0 ? Math.round((masteredCount / entries.length) * 100) : 0;
                  const countdown = formatTestCountdown(list.testDate);
                  const isLargeList = entries.length > MINI_ROUND_SIZE;
                  const isExpanded = expandedListId === list.id;
                  const isKidOwned = list.createdBy === 'kid';
                  const miniRoundCount = Math.ceil(entries.length / MINI_ROUND_SIZE);

                  return (
                    <div
                      key={list.id}
                      className={`p-4 rounded-xl bg-[#FBFDF7] dark:bg-[#131E16] border border-[#DCE5D5] dark:border-[#2D4234] flex flex-col justify-between gap-3 ${
                        isExpanded ? 'sm:col-span-2' : ''
                      }`}
                    >
                      <div className="space-y-1.5">
                        <div className="flex items-start justify-between gap-2">
                          <div className="min-w-0">
                            <div className="font-display font-bold text-sm text-[#1C2B1E] dark:text-[#F2F7F0] leading-snug truncate">
                              {list.title}
                            </div>
                            <div className="text-[11px] font-mono text-[#516354] dark:text-[#A9BBA8] tabular-nums mt-0.5">
                              {isKidOwned ? 'Personal' : 'From Parent'} · {entries.length} words
                              {isLargeList ? ` · ${miniRoundCount} rounds` : ''}
                              {countdown ? ` · ${countdown}` : ''}
                            </div>
                          </div>

                          <div className="flex items-center gap-1 shrink-0">
                            <Tooltip content="Print study or blank quiz sheet">
                              <button
                                type="button"
                                aria-label={`Print ${list.title}`}
                                onClick={() => {
                                  asmrAudio.playPaperFlip();
                                  setPrintSheet({
                                    title: list.title,
                                    subtitle: `${entries.length} words${countdown ? ` · ${countdown}` : ''}`,
                                    words: entries,
                                  });
                                }}
                                className="w-7 h-7 rounded-lg text-[#516354] dark:text-[#A9BBA8] hover:text-[#1C2B1E] dark:hover:text-[#F2F7F0] hover:bg-[#E7EFE0] dark:hover:bg-[#293D2F] flex items-center justify-center cursor-pointer"
                              >
                                <Printer className="w-3.5 h-3.5" />
                              </button>
                            </Tooltip>
                            <Tooltip content="Export this list to CSV">
                              <button
                                type="button"
                                aria-label={`Export ${list.title} to CSV`}
                                onClick={() => {
                                  asmrAudio.playPaperFlip();
                                  const slug = list.title
                                    .toLowerCase()
                                    .replace(/[^a-z0-9]+/g, '_')
                                    .replace(/^_|_$/g, '');
                                  triggerTextDownload(
                                    `${slug || 'meadowbee_list'}.csv`,
                                    exportCustomListToCsv(list)
                                  );
                                }}
                                className="w-7 h-7 rounded-lg text-[#516354] dark:text-[#A9BBA8] hover:text-[#1C2B1E] dark:hover:text-[#F2F7F0] hover:bg-[#E7EFE0] dark:hover:bg-[#293D2F] flex items-center justify-center cursor-pointer"
                              >
                                <Download className="w-3.5 h-3.5" />
                              </button>
                            </Tooltip>
                            {isKidOwned && (
                              <>
                                <Tooltip content="Edit your personal list">
                                  <button
                                    type="button"
                                    aria-label={`Edit ${list.title}`}
                                    onClick={() => {
                                      setEditingPersonalList(list);
                                      setShowImportModal(true);
                                    }}
                                    className="w-7 h-7 rounded-lg text-[#516354] dark:text-[#A9BBA8] hover:text-[#2A7D4F] dark:hover:text-[#4ADE80] hover:bg-[#E8F5EC] dark:hover:bg-[#1C3D2C] flex items-center justify-center cursor-pointer"
                                  >
                                    <Pencil className="w-3.5 h-3.5" />
                                  </button>
                                </Tooltip>
                                <Tooltip content="Delete your personal list">
                                  <button
                                    type="button"
                                    aria-label={`Delete ${list.title}`}
                                    onClick={() => void deleteCustomWordList(list.id)}
                                    className="w-7 h-7 rounded-lg text-[#7B8B7D] dark:text-[#8CA38D] hover:text-[#D95B43] dark:hover:text-[#F27E66] hover:bg-[#FCECE8] dark:hover:bg-[#44231E] flex items-center justify-center cursor-pointer"
                                  >
                                    <Trash2 className="w-3.5 h-3.5" />
                                  </button>
                                </Tooltip>
                              </>
                            )}
                          </div>
                        </div>

                        <div className="flex items-center justify-between text-[11px] font-mono text-[#516354] dark:text-[#A9BBA8] tabular-nums">
                          <span>
                            {masteredCount}/{entries.length} mastered
                          </span>
                          <span>{pct}%</span>
                        </div>
                        <div className="w-full h-1.5 bg-[#E8EFE2] rounded-full overflow-hidden">
                          <div
                            className="h-full bg-[#2A7D4F] rounded-full transition-all duration-300"
                            style={{ width: `${pct}%` }}
                          />
                        </div>
                      </div>

                      {isLargeList ? (
                        <div className="space-y-2">
                          <button
                            type="button"
                            onClick={() => {
                              asmrAudio.playWoodTap(2);
                              setExpandedListId(isExpanded ? null : list.id);
                            }}
                            className="w-full inline-flex items-center justify-between gap-2 px-3 py-2 min-h-[38px] rounded-xl bg-white dark:bg-[#18251C] border border-[#DCE5D5] dark:border-[#2D4234] text-xs font-semibold text-[#1C2B1E] dark:text-[#F2F7F0] hover:bg-[#FEF5DF] dark:hover:bg-[#3A2E18] hover:border-[#EFE0B8] dark:hover:border-[#7A5D24] transition-colors cursor-pointer"
                          >
                            <span>
                              {isExpanded
                                ? 'Hide Mini Rounds'
                                : `Choose Mini Round (${miniRoundCount} rounds of 10)`}
                            </span>
                            {isExpanded ? (
                              <ChevronUp className="w-4 h-4 text-[#516354] dark:text-[#A9BBA8]" />
                            ) : (
                              <ChevronDown className="w-4 h-4 text-[#516354] dark:text-[#A9BBA8]" />
                            )}
                          </button>

                          {isExpanded && (
                            <MiniRoundPicker
                              entries={entries}
                              progressMap={progressMap}
                              onLaunch={(mode, roundWords) => onStartMode(mode, roundWords)}
                              compact
                            />
                          )}
                        </div>
                      ) : (
                        <div className="flex flex-wrap items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => {
                              asmrAudio.playHoneyPlop();
                              onStartMode('voice_bee', entries);
                            }}
                            className="inline-flex items-center gap-1 px-2.5 py-1.5 min-h-[34px] rounded-lg bg-[#E09114] text-white text-[11px] font-semibold hover:bg-[#C27A0A] cursor-pointer"
                          >
                            <Mic className="w-3 h-3" />
                            <span>Voice</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              asmrAudio.playPaperFlip();
                              onStartMode('flashcards', entries);
                            }}
                            className="inline-flex items-center gap-1 px-2.5 py-1.5 min-h-[34px] rounded-lg bg-white dark:bg-[#18251C] border border-[#DCE5D5] dark:border-[#2D4234] text-[#1C2B1E] dark:text-[#F2F7F0] text-[11px] font-semibold hover:bg-[#F2F6EC] dark:hover:bg-[#273B2D] cursor-pointer"
                          >
                            <Layers className="w-3 h-3 text-[#2A7D4F] dark:text-[#4ADE80]" />
                            <span>Cards</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              asmrAudio.playWoodTap(3);
                              onStartMode('scramble', entries);
                            }}
                            className="inline-flex items-center gap-1 px-2.5 py-1.5 min-h-[34px] rounded-lg bg-white dark:bg-[#18251C] border border-[#DCE5D5] dark:border-[#2D4234] text-[#1C2B1E] dark:text-[#F2F7F0] text-[11px] font-semibold hover:bg-[#F2F6EC] dark:hover:bg-[#273B2D] cursor-pointer"
                          >
                            <Puzzle className="w-3 h-3 text-[#C27A0A] dark:text-[#F5B82E]" />
                            <span>Scramble</span>
                          </button>
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      </section>

      {/* Bee Tier Selector (One Bee / Two Bee / Three Bee) */}
      <section className="space-y-4">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div>
            <h2 className="font-display text-2xl font-bold text-[#1C2B1E] dark:text-[#F2F7F0]">
              Choose Your Spelling Bee Level
            </h2>
            <p className="text-sm text-[#516354] dark:text-[#A9BBA8]">
              Practice words organized from beginner to champion.
            </p>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          {(['one_bee', 'two_bee', 'three_bee'] as BeeTier[]).map((tier) => {
            const meta = TIER_META[tier];
            const isSelected = activeChild.activeTier === tier;
            return (
              <button
                key={tier}
                type="button"
                onClick={() => handleTierSwitch(tier)}
                className={`text-left p-5 rounded-2xl border transition-all cursor-pointer flex items-center gap-4 ${
                  isSelected
                    ? 'bg-white dark:bg-[#18251C] border-2 border-[#E09114] shadow-[0_6px_20px_rgba(224,145,20,0.12)]'
                    : 'bg-white dark:bg-[#18251C] border-[#DCE5D5] dark:border-[#2D4234] hover:border-[#B6C7AC] dark:hover:border-[#496953]'
                }`}
              >
                <div className="w-14 h-14 rounded-full overflow-hidden border border-[#E5CFA0] bg-[#FEF5DF] dark:bg-[#2E2514] shrink-0">
                  <StorybookImage
                    src={meta.badgeImage}
                    alt={meta.label}
                    className="w-full h-full object-cover scale-105"
                  />
                </div>
                <div className="min-w-0">
                  <div className="flex items-center gap-2">
                    <span className="font-display text-lg font-bold text-[#1C2B1E] dark:text-[#F2F7F0]">
                      {meta.label}
                    </span>
                    <span className="font-mono text-xs font-semibold text-[#C27A0A] dark:text-[#F5B82E] tabular-nums">
                      +{meta.basePoints} pts/word
                    </span>
                  </div>
                  <p className="text-xs text-[#516354] dark:text-[#A9BBA8] mt-0.5 line-clamp-2">{meta.subtitle}</p>
                  <div className="text-xs font-mono text-[#516354] dark:text-[#A9BBA8] mt-1 tabular-nums">
                    {tierCounts[tier].toLocaleString()} words{isSelected ? ' · Active' : ''}
                  </div>
                </div>
              </button>
            );
          })}
        </div>
      </section>

      {/* Today's Daily Word List */}
      <section className="space-y-4">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div>
            <h2 className="font-display text-2xl font-bold text-[#1C2B1E] dark:text-[#F2F7F0]">
              Today’s Daily Word List
            </h2>
            <p className="text-sm text-[#516354] dark:text-[#A9BBA8]">
              Tap any word to hear pronunciation, read the history of the word, and see it in a sentence.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-3">
            <span className="text-xs font-medium text-[#516354] dark:text-[#A9BBA8] tabular-nums">
              Showing {dailyWords.length} personalized {activeTierMeta.label} words
            </span>
            <Tooltip content="Open printable Study Sheet or blank-line Quiz Sheet for offline practice">
              <button
                type="button"
                onClick={() => {
                  asmrAudio.playPaperFlip();
                  setPrintSheet({
                    title: `${activeChild.name}’s Daily Word List`,
                    subtitle: `${activeTierMeta.label} · ${dailyWords.length} words`,
                    words: dailyWords,
                  });
                }}
                className="inline-flex items-center gap-1.5 px-3 py-2 min-h-[36px] rounded-xl bg-white dark:bg-[#18251C] border border-[#DCE5D5] dark:border-[#2D4234] text-xs font-semibold text-[#1C2B1E] dark:text-[#F2F7F0] hover:bg-[#F2F6EC] dark:hover:bg-[#273B2D] cursor-pointer"
              >
                <Printer className="w-3.5 h-3.5 text-[#2A7D4F] dark:text-[#4ADE80]" />
                <span>Print Sheet</span>
              </button>
            </Tooltip>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-2 gap-3.5">
          {dailyWords.map((entry, idx) => {
            const wp = progressMap[entry.id];
            const isDoneToday = activeChild.dailyCompletedWordIds.includes(entry.id);
            const isFocus = activeChild.focusWordIds.includes(entry.id);
            const tierMeta = TIER_META[entry.tier];

            return (
              <div
                key={entry.id}
                className="bg-white dark:bg-[#18251C] border border-[#DCE5D5] dark:border-[#2D4234] rounded-2xl p-4 sm:p-5 flex flex-wrap sm:flex-nowrap items-center justify-between gap-x-4 gap-y-3 min-w-0 hover:border-[#B6C7AC] dark:hover:border-[#496953] transition-colors"
              >
                <div className="flex items-center gap-3.5 min-w-0">
                  <div
                    className={`w-10 h-10 rounded-xl flex items-center justify-center font-mono text-sm font-bold shrink-0 ${
                      isDoneToday
                        ? 'bg-[#E8F5EC] dark:bg-[#152E21] text-[#2A7D4F] dark:text-[#4ADE80]'
                        : 'bg-[#F2F6EC] dark:bg-[#203025] text-[#516354] dark:text-[#A9BBA8]'
                    }`}
                  >
                    {isDoneToday ? <CheckCircle2 className="w-5 h-5" /> : idx + 1}
                  </div>
                  <div className="min-w-0">
                    <div className="flex items-baseline gap-2 flex-wrap">
                      <span className="font-display text-xl font-bold text-[#1C2B1E] dark:text-[#F2F7F0]">
                        {entry.word}
                      </span>
                      {entry.pronunciation && (
                        <span className="font-mono text-xs text-[#516354] dark:text-[#A9BBA8]">
                          /{entry.pronunciation}/
                        </span>
                      )}
                    </div>
                    <div
                      className="text-xs text-[#516354] dark:text-[#A9BBA8] mt-0.5 truncate"
                      title="Mastered = spelled right on the first try, or right twice. Practicing = still learning it. Parent Focus = a grown-up picked this word for you."
                    >
                      {[entry.partOfSpeech, entry.origin].filter(Boolean).join(' · ') || 'Official list word'}
                      {wp?.status === 'mastered' ? ' · Mastered' : wp?.status === 'practicing' ? ' · Practicing' : ''}
                      {isFocus ? ' · Parent Focus' : ''} · +{tierMeta.basePoints} pts
                    </div>
                  </div>
                </div>

                <div className="flex items-center gap-2 shrink-0">
                  <Tooltip content="Hear pronunciation aloud">
                    <button
                      type="button"
                      aria-label={`Hear pronunciation of ${entry.word}`}
                      onClick={() => {
                        asmrAudio.playHoneyPlop();
                        speakWord(entry.word);
                      }}
                      className="w-10 h-10 rounded-xl bg-[#FEF5DF] dark:bg-[#2E2514] text-[#C27A0A] dark:text-[#F5B82E] hover:bg-[#FCEBBF] dark:hover:bg-[#46371B] flex items-center justify-center transition-colors cursor-pointer"
                    >
                      <Volume2 className="w-4 h-4" />
                    </button>
                  </Tooltip>
                  <Tooltip content="See pronunciation, word history & example sentence">
                    <button
                      type="button"
                      onClick={() => {
                        asmrAudio.playPaperFlip();
                        setInspectWord(entry);
                      }}
                      className="inline-flex items-center gap-1.5 px-3.5 py-2.5 rounded-xl bg-[#F2F6EC] dark:bg-[#203025] text-[#1C2B1E] dark:text-[#F2F7F0] text-xs font-semibold hover:bg-[#E6EFE0] transition-colors cursor-pointer whitespace-nowrap shrink-0"
                    >
                      <BookOpen className="w-3.5 h-3.5 text-[#2A7D4F] dark:text-[#4ADE80]" />
                      <span>Word Story</span>
                    </button>
                  </Tooltip>
                </div>
              </div>
            );
          })}
        </div>
      </section>

      {/* Word Story Modal (Pronunciation, History of the Word, Word in a Sentence) */}
      {inspectWord && (
        <div
          className="fixed inset-0 z-50 bg-[#1C2B1E]/45 dark:bg-black/65 backdrop-blur-[2px] flex items-center justify-center p-4"
          onClick={() => setInspectWord(null)}
        >
          <div
            className="bg-white dark:bg-[#18251C] border border-[#DCE5D5] dark:border-[#2D4234] rounded-3xl max-w-2xl w-full p-6 sm:p-8 shadow-xl max-h-[90vh] overflow-y-auto"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-4 mb-5">
              <div>
                <div className="text-xs font-medium text-[#516354] dark:text-[#A9BBA8] mb-1">
                  {TIER_META[inspectWord.tier].label}
                </div>
                <h3 className="font-display text-3xl sm:text-4xl font-extrabold text-[#1C2B1E] dark:text-[#F2F7F0]">
                  {inspectWord.word}
                </h3>
              </div>
              <button
                type="button"
                aria-label="Close word story"
                onClick={() => setInspectWord(null)}
                className="w-10 h-10 rounded-xl bg-[#F2F6EC] dark:bg-[#203025] text-[#516354] dark:text-[#A9BBA8] hover:text-[#1C2B1E] dark:hover:text-[#F2F7F0] flex items-center justify-center cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="space-y-4">
              <WordCluePanel entry={inspectWord} quizMode={false} />
              <MemoryTrickCard entry={inspectWord} compact />
            </div>

            <div className="mt-6 pt-5 border-t border-[#DCE5D5] dark:border-[#2D4234] flex flex-wrap items-center justify-end gap-3">
              <button
                type="button"
                onClick={() => {
                  const target = inspectWord;
                  setInspectWord(null);
                  onStartMode('voice_bee', [target, ...dailyWords.filter((w) => w.id !== target.id).slice(0, 4)]);
                }}
                className="px-5 py-2.5 rounded-xl bg-[#E09114] text-white font-semibold text-sm hover:bg-[#C27A0A] transition-colors cursor-pointer"
              >
                Spell This Word Aloud
              </button>
              <button
                type="button"
                onClick={() => setInspectWord(null)}
                className="px-4 py-2.5 rounded-xl bg-[#F2F6EC] dark:bg-[#203025] text-[#1C2B1E] dark:text-[#F2F7F0] font-semibold text-sm hover:bg-[#E7EFE0] dark:hover:bg-[#293D2F] transition-colors cursor-pointer"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}
      {/* Personal CSV / TXT List Import Modal */}
      {showImportModal && (
        <PersonalListImportModal
          editingList={editingPersonalList}
          onClose={() => {
            setShowImportModal(false);
            setEditingPersonalList(null);
          }}
        />
      )}
      {printSheet && (
        <PrintSheetModal
          title={printSheet.title}
          subtitle={printSheet.subtitle}
          childName={activeChild.name}
          words={printSheet.words}
          onClose={() => setPrintSheet(null)}
        />
      )}
    </div>
  );
};
