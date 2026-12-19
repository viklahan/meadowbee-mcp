import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowRight,
  BookOpen,
  CalendarCheck,
  CheckCircle2,
  ChevronDown,
  Gamepad2,
  Gift,
  Headphones,
  HelpCircle,
  Map,
  Moon,
  RotateCw,
  ShieldCheck,
  Sparkles,
  Sticker,
  Sun,
  Sunrise,
  Users,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import type {
  ActiveRevisionContext,
  NavTab,
  PracticeMode,
  RevisionRoundResult,
  StageDefinition,
  WordEntry,
} from './types';
import { ErrorBoundary } from './components/ErrorBoundary';
import { FamilyProvider, useFamily } from './context/FamilyContext';
import { ThemeProvider, useTheme } from './context/ThemeContext';
import { buildDailyWordList, WORD_LIST_SUMMARY } from './data/wordBank';
import { getStageWords, MEADOW_STAGES } from './data/stagesAndGifts';
import { asmrAudio } from './utils/asmrAudio';
import { DailyMeadowView } from './components/DailyMeadowView';
import { MeadowMapView } from './components/MeadowMapView';
import { MiniGamesHubView } from './components/MiniGamesHubView';
import { FlashcardsGame } from './components/FlashcardsGame';
import { LetterScrambleGame } from './components/LetterScrambleGame';
import { VoiceSpellingBee } from './components/VoiceSpellingBee';
import { BadgesView, type VaultSection } from './components/BadgesView';
import { WordBankView } from './components/WordBankView';
import { ParentGateModal } from './components/ParentGateModal';
import { ParentHubView } from './components/ParentHubView';
import { AccountSwitcherModal } from './components/AccountSwitcherModal';
import { HelpGuideModal } from './components/HelpGuideModal';
import { HoneycombReviewView } from './components/HoneycombReviewView';
import { BadgeMedallion, CelebrationPetals } from './components/MeadowArtwork';
import { OfflineIndicator, PWAInstallButton } from './components/PWAControls';
import { Tooltip } from './components/Tooltip';
import { FamilyGate } from './components/FamilyGate';
import { MeadowBeeLogo } from './components/MeadowBeeLogo';
import { VoiceSettingsModal } from './components/VoiceSettingsModal';
import { BuildBadge } from './components/BuildBadge';
import { getSpeechPreferences, subscribeSpeechPreferences } from './utils/speechEngine';
import {
  clearStickerGiveawayQueryParam,
  hasStickerGiveawayQueryParam,
} from './utils/stickerExport';
import {
  clearWebsiteTourQueryParam,
  hasWebsiteTourQueryParam,
  WebsiteTourModal,
} from './components/WebsiteTourModal';

const REVISION_ROUND_ORDER: PracticeMode[] = ['flashcards', 'scramble', 'voice_bee'];
const REVISION_ROUND_LABELS: Record<PracticeMode, string> = {
  flashcards: 'Flash Cards',
  scramble: 'Letter Scramble',
  voice_bee: 'Voice Spelling Bee',
};

interface RevisionRunState {
  rounds: PracticeMode[];
  currentRoundIndex: number;
  words: WordEntry[];
  wrongWordIds: string[];
  wrongCount: number;
  rightCount: number;
  phase: 'playing' | 'between_rounds' | 'finished';
  completedRounds: RevisionRoundResult[];
  flippedRedWordIds: string[];
}

const MeadowBeeShell: React.FC = () => {
  const {
    user,
    activeChild,
    selectChild,
    progressMap,
    settings,
    toggleSound,
    recentBadgeUnlock,
    dismissBadgeUnlock,
  } = useFamily();
  const { preference, isNight, periodLabel, cyclePreference } = useTheme();

  const [activeTab, setActiveTab] = useState<NavTab>(() =>
    hasStickerGiveawayQueryParam() ? 'badges' : 'daily'
  );
  const [vaultInitialSection, setVaultInitialSection] = useState<VaultSection>(() =>
    hasStickerGiveawayQueryParam() ? 'stickers' : 'treasure'
  );
  const [vaultOpenKey, setVaultOpenKey] = useState(0);
  const [showHoneycombReview, setShowHoneycombReview] = useState(false);
  const [returnAfterGame, setReturnAfterGame] = useState<'daily' | 'map' | 'review'>('daily');
  const [activeGameMode, setActiveGameMode] = useState<PracticeMode | null>(null);
  const [activeGameWords, setActiveGameWords] = useState<WordEntry[]>([]);
  const [activeStage, setActiveStage] = useState<StageDefinition | null>(null);
  const [revisionRun, setRevisionRun] = useState<RevisionRunState | null>(null);
  const [gameRunKey, setGameRunKey] = useState(0);
  const [showParentGate, setShowParentGate] = useState(false);
  const [parentUnlocked, setParentUnlocked] = useState(false);
  const [showAccountsModal, setShowAccountsModal] = useState(false);
  const [showHelpModal, setShowHelpModal] = useState(false);
  const [showTourModal, setShowTourModal] = useState(
    () => !hasStickerGiveawayQueryParam() && hasWebsiteTourQueryParam()
  );
  const [showVoiceModal, setShowVoiceModal] = useState(false);
  const [speechPrefs, setSpeechPrefs] = useState(() => getSpeechPreferences());
  const badgeKeepSpellingBtnRef = useRef<HTMLButtonElement | null>(null);

  useEffect(() => subscribeSpeechPreferences(() => setSpeechPrefs(getSpeechPreferences())), []);

  useEffect(() => {
    if (hasStickerGiveawayQueryParam()) {
      clearStickerGiveawayQueryParam();
    }
    if (hasWebsiteTourQueryParam()) {
      clearWebsiteTourQueryParam();
    }
  }, []);

  // Foreground focus & keyboard capture when a New Meadow Badge modal is open
  useEffect(() => {
    if (!recentBadgeUnlock) return;
    const raf = window.requestAnimationFrame(() => {
      badgeKeepSpellingBtnRef.current?.focus();
    });
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Enter' || e.key === 'Escape' || e.key === ' ') {
        e.preventDefault();
        e.stopPropagation();
        e.stopImmediatePropagation();
        if (!e.repeat) {
          dismissBadgeUnlock();
        }
        return;
      }
      // Keep stray letter/Backspace keys from leaking into the background game
      if (/^[a-zA-Z]$/.test(e.key) || e.key === 'Backspace') {
        e.preventDefault();
        e.stopPropagation();
        e.stopImmediatePropagation();
      }
    };
    window.addEventListener('keydown', onKeyDown, true);
    return () => {
      window.cancelAnimationFrame(raf);
      window.removeEventListener('keydown', onKeyDown, true);
    };
  }, [recentBadgeUnlock, dismissBadgeUnlock]);

  const defaultDailyWords = useMemo(
    () => buildDailyWordList(activeChild, progressMap),
    [activeChild, progressMap]
  );

  const handleNavigate = (tab: NavTab) => {
    asmrAudio.playWoodTap(2);
    setActiveGameMode(null);
    setActiveStage(null);
    // Leaving the Parent Hub re-locks it, so a child can't wander back in unlocked.
    if (tab !== 'parent') setParentUnlocked(false);
    setRevisionRun(null);
    setShowHoneycombReview(false);
    if (tab === 'parent') {
      if (parentUnlocked) {
        setActiveTab('parent');
      } else {
        setShowParentGate(true);
      }
      return;
    }
    setActiveTab(tab);
  };

  const handleOpenHoneycombReview = () => {
    asmrAudio.playHoneyPlop();
    setActiveGameMode(null);
    setActiveStage(null);
    setRevisionRun(null);
    setShowHoneycombReview(true);
  };

  const handleStartFullRevision = (params: {
    orderedWords: WordEntry[];
    wrongWordIds: string[];
    wrongCount: number;
    rightCount: number;
  }) => {
    if (params.orderedWords.length === 0) return;
    setActiveStage(null);
    setShowHoneycombReview(false);
    setReturnAfterGame('review');
    setRevisionRun({
      rounds: REVISION_ROUND_ORDER,
      currentRoundIndex: 0,
      words: params.orderedWords,
      wrongWordIds: params.wrongWordIds,
      wrongCount: params.wrongCount,
      rightCount: params.rightCount,
      phase: 'playing',
      completedRounds: [],
      flippedRedWordIds: [],
    });
    setActiveGameWords(params.orderedWords);
    setActiveGameMode(REVISION_ROUND_ORDER[0]);
    setGameRunKey((k) => k + 1);
    setActiveTab('games');
  };

  const handleRevisionRoundComplete = (result: {
    wordsPracticed: number;
    correctCount: number;
    pointsEarned: number;
    cleanFirstTryWordIds: string[];
  }) => {
    setRevisionRun((prev) => {
      if (!prev) return null;
      const mode = prev.rounds[prev.currentRoundIndex];
      const wrongSet = new Set(prev.wrongWordIds);
      const newlyFlipped = result.cleanFirstTryWordIds.filter((id) => wrongSet.has(id));
      const allFlipped = Array.from(new Set([...prev.flippedRedWordIds, ...newlyFlipped]));
      const roundSummary: RevisionRoundResult = {
        mode,
        wordsPracticed: result.wordsPracticed,
        correctCount: result.correctCount,
        pointsEarned: result.pointsEarned,
        redFlippedCount: newlyFlipped.length,
      };
      const isLastRound = prev.currentRoundIndex + 1 >= prev.rounds.length;
      if (isLastRound) {
        asmrAudio.playBadgeFanfare();
      } else {
        asmrAudio.playSuccessChime(3);
      }
      return {
        ...prev,
        phase: isLastRound ? 'finished' : 'between_rounds',
        completedRounds: [...prev.completedRounds, roundSummary],
        flippedRedWordIds: allFlipped,
      };
    });
    setActiveGameMode(null);
  };

  const handleContinueNextRevisionRound = () => {
    if (!revisionRun) return;
    const nextIdx = revisionRun.currentRoundIndex + 1;
    if (nextIdx >= revisionRun.rounds.length) return;
    asmrAudio.playHoneyPlop();
    const nextMode = revisionRun.rounds[nextIdx];
    setRevisionRun({
      ...revisionRun,
      currentRoundIndex: nextIdx,
      phase: 'playing',
    });
    setActiveGameWords(revisionRun.words);
    setActiveGameMode(nextMode);
    setGameRunKey((k) => k + 1);
  };

  const handleStartGame = (
    mode: PracticeMode,
    customWords?: WordEntry[],
    returnTo: 'daily' | 'review' = 'daily'
  ) => {
    setActiveStage(null);
    setRevisionRun(null);
    setShowHoneycombReview(false);
    setReturnAfterGame(returnTo);
    setActiveGameWords(customWords && customWords.length > 0 ? customWords : defaultDailyWords);
    setActiveGameMode(mode);
    setGameRunKey((k) => k + 1);
    setActiveTab('games');
  };

  const handleStartStage = (stage: StageDefinition, mode: PracticeMode, words: WordEntry[]) => {
    setActiveStage(stage);
    setRevisionRun(null);
    setShowHoneycombReview(false);
    setReturnAfterGame('map');
    setActiveGameWords(words);
    setActiveGameMode(mode);
    setGameRunKey((k) => k + 1);
    setActiveTab('map');
  };

  const handleNextStage = () => {
    if (!activeStage) return;
    const nextStage = MEADOW_STAGES.find((s) => s.number === activeStage.number + 1);
    if (!nextStage) {
      setActiveGameMode(null);
      setActiveStage(null);
      setActiveTab('map');
      return;
    }
    asmrAudio.playHoneyPlop();
    const nextWords = getStageWords(nextStage);
    const nextMode: PracticeMode = nextStage.isBoss ? 'voice_bee' : activeGameMode || 'scramble';
    setActiveStage(nextStage);
    setActiveGameWords(nextWords);
    setActiveGameMode(nextMode);
    setGameRunKey((k) => k + 1);
  };

  const handleExitGame = () => {
    const returnTab: NavTab = activeStage ? 'map' : 'daily';
    const wasRevision = Boolean(revisionRun);
    setActiveGameMode(null);
    setActiveStage(null);
    setRevisionRun(null);
    if ((returnAfterGame === 'review' || wasRevision) && !activeStage) {
      setShowHoneycombReview(true);
      return;
    }
    setActiveTab(returnTab);
  };

  const handleSwitchActiveGame = (mode: PracticeMode) => {
    setRevisionRun(null);
    setActiveGameMode(mode);
    setGameRunKey((k) => k + 1);
    if (!activeGameWords.length) {
      setActiveGameWords(defaultDailyWords);
    }
  };

  const activeRevisionContext: ActiveRevisionContext | null =
    revisionRun && revisionRun.phase === 'playing'
      ? {
          roundIndex: revisionRun.currentRoundIndex,
          totalRounds: revisionRun.rounds.length,
          roundLabel: REVISION_ROUND_LABELS[revisionRun.rounds[revisionRun.currentRoundIndex]],
          wrongWordIds: revisionRun.wrongWordIds,
          wrongCount: revisionRun.wrongCount,
          rightCount: revisionRun.rightCount,
          onRoundComplete: handleRevisionRoundComplete,
        }
      : null;

  const hasNextStage = Boolean(
    activeStage && MEADOW_STAGES.some((s) => s.number === activeStage.number + 1)
  );

  const navItems: Array<{
    id: Exclude<NavTab, 'parent'>;
    label: string;
    mobileLabel: string;
    icon: React.ReactNode;
  }> = [
    { id: 'daily', label: 'Daily List', mobileLabel: 'Daily', icon: <CalendarCheck className="w-5 h-5" /> },
    { id: 'map', label: 'Meadow Map', mobileLabel: 'Map', icon: <Map className="w-5 h-5" /> },
    { id: 'games', label: 'Mini-Games', mobileLabel: 'Play', icon: <Gamepad2 className="w-5 h-5" /> },
    { id: 'badges', label: 'Rewards', mobileLabel: 'Rewards', icon: <Gift className="w-5 h-5" /> },
    { id: 'wordbank', label: 'Word Bank', mobileLabel: 'Words', icon: <BookOpen className="w-5 h-5" /> },
  ];

  return (
    <div className="min-h-screen flex flex-col bg-[#FBFDF7] dark:bg-[#111A14] text-[#1C2B1E] dark:text-[#F2F7F0] transition-colors duration-200">
      {/* Strict 1-Row, 3-Zone Top Bar Contract (h-14 on mobile, h-16 on desktop) */}
      <header className="sticky top-0 z-30 bg-[#FBFDF7]/95 dark:bg-[#111A14]/95 backdrop-blur-sm border-b border-[#DCE5D5] dark:border-[#2D4234]">
        <div className="max-w-6xl mx-auto px-4 sm:px-8 h-14 md:h-16 flex items-center justify-between gap-3 sm:gap-8">
          {/* Zone 1: Brand Medallion + Wordmark + Beuk Studio Attribution */}
          <button
            type="button"
            onClick={() => handleNavigate('daily')}
            className="inline-flex items-center gap-2.5 group whitespace-nowrap shrink-0 cursor-pointer"
          >
            <MeadowBeeLogo variant="header" />
            {/* Hidden on narrow phones so the header never pushes the page sideways. */}
            <span className="hidden min-[440px]:inline text-[10px] sm:text-[11px] font-medium text-[#516354] dark:text-[#A9BBA8] border-l border-[#DCE5D5] dark:border-[#2D4234] pl-2.5">
              Part of Beuk Studio
            </span>
          </button>

          {/* Zone 2: 5 Clean Single-Line Text Navigation Links (Desktop) */}
          <nav
            aria-label="Primary navigation"
            className="hidden md:flex items-center gap-7 text-sm font-medium"
          >
            {navItems.map((item) => {
              const isCurrent = activeTab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => handleNavigate(item.id)}
                  className={`py-1 border-b-2 transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    isCurrent
                      ? 'border-[#E09114] dark:border-[#F5B82E] text-[#1C2B1E] dark:text-[#F2F7F0] font-semibold'
                      : 'border-transparent text-[#516354] dark:text-[#A9BBA8] hover:text-[#1C2B1E] dark:hover:text-[#F2F7F0] hover:border-[#DCE5D5] dark:hover:border-[#2D4234]'
                  }`}
                >
                  {item.label}
                </button>
              );
            })}
          </nav>

          {/* Zone 3: Compact Help & Kid/Parent Accounts Switcher */}
          <div className="flex items-center gap-2 shrink-0">
            <Tooltip content="Open Kid & Parent Help Guide" position="bottom" align="right">
              <button
                type="button"
                aria-label="Open Help Guide"
                onClick={() => {
                  asmrAudio.playWoodTap(2);
                  setShowHelpModal(true);
                }}
                className="w-10 h-10 rounded-xl bg-[#F2F6EC] dark:bg-[#203025] border border-[#DCE5D5] dark:border-[#2D4234] text-[#516354] dark:text-[#A9BBA8] hover:text-[#1C2B1E] dark:hover:text-[#F2F7F0] hover:bg-[#E7EFE0] dark:hover:bg-[#293D2F] flex items-center justify-center transition-colors cursor-pointer shrink-0"
              >
                <HelpCircle className="w-4 h-4" />
              </button>
            </Tooltip>

            <Tooltip
              content="Switch Kid Accounts, sign in with Google, or unlock Parent Hub"
              position="bottom"
              align="right"
            >
              <button
                type="button"
                onClick={() => {
                  asmrAudio.playWoodTap(2);
                  setShowAccountsModal(true);
                }}
                className={`inline-flex items-center gap-1.5 px-3 sm:px-3.5 py-2 min-h-[40px] rounded-xl text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  activeTab === 'parent'
                    ? 'bg-[#2A7D4F] text-white'
                    : 'bg-[#1C2B1E] text-white hover:bg-[#2E4632] dark:bg-[#203025] dark:border dark:border-[#2D4234] dark:text-[#F2F7F0] dark:hover:bg-[#2A3E30]'
                }`}
              >
                {activeTab === 'parent' ? (
                  <ShieldCheck className="w-3.5 h-3.5 text-[#FEF5DF]" />
                ) : (
                  <Users className="w-3.5 h-3.5 text-[#F5B82E]" />
                )}
                <span className="max-w-[92px] truncate">
                  {activeTab === 'parent' ? 'Parent Hub' : activeChild.name}
                </span>
                {user && (
                  <span
                    aria-label="Cloud Sync Active"
                    className="w-1.5 h-1.5 rounded-full bg-[#34D399] shrink-0"
                  />
                )}
                <ChevronDown className="w-3.5 h-3.5 opacity-80 shrink-0" />
              </button>
            </Tooltip>
          </div>
        </div>
      </header>

      {/* Main Content Container (extra bottom clearance on mobile for Fixed Bottom Tab Bar) */}
      <main className="flex-1 max-w-6xl w-full mx-auto px-4 sm:px-8 py-6 sm:py-8 pb-24 md:pb-8">
        {activeGameMode === 'flashcards' && (
          <FlashcardsGame
            key={`fc_${gameRunKey}`}
            words={activeGameWords}
            activeStage={activeStage}
            revisionContext={activeRevisionContext}
            onBack={handleExitGame}
            onSwitchMode={handleSwitchActiveGame}
            onNextStage={hasNextStage ? handleNextStage : undefined}
          />
        )}

        {activeGameMode === 'scramble' && (
          <LetterScrambleGame
            key={`sc_${gameRunKey}`}
            words={activeGameWords}
            activeStage={activeStage}
            revisionContext={activeRevisionContext}
            onBack={handleExitGame}
            onSwitchMode={handleSwitchActiveGame}
            onNextStage={hasNextStage ? handleNextStage : undefined}
          />
        )}

        {activeGameMode === 'voice_bee' && (
          <VoiceSpellingBee
            key={`vb_${gameRunKey}`}
            words={activeGameWords}
            activeStage={activeStage}
            revisionContext={activeRevisionContext}
            onBack={handleExitGame}
            onSwitchMode={handleSwitchActiveGame}
            onNextStage={hasNextStage ? handleNextStage : undefined}
          />
        )}

        {/* Guided 3-Bee-Round Revision: Between-Round Transition Card */}
        {!activeGameMode && revisionRun && revisionRun.phase === 'between_rounds' && (
          <div className="max-w-xl mx-auto bg-white dark:bg-[#18251C] border-2 border-[#E09114] dark:border-[#F5B82E] rounded-3xl p-7 sm:p-8 text-center space-y-6">
            <div className="w-16 h-16 mx-auto rounded-2xl bg-[#FEF5DF] dark:bg-[#2E2514] border border-[#EFE0B8] dark:border-[#5A461C] text-[#C27A0A] dark:text-[#F5B82E] flex items-center justify-center">
              <RotateCw className="w-8 h-8" />
            </div>

            <div className="space-y-2">
              <div className="text-xs font-bold text-[#2A7D4F] dark:text-[#4ADE80]">
                Revision Round {revisionRun.currentRoundIndex + 1} of {revisionRun.rounds.length} Complete!
              </div>
              <h2 className="font-display text-2xl sm:text-3xl font-extrabold text-[#1C2B1E] dark:text-[#F2F7F0]">
                {REVISION_ROUND_LABELS[revisionRun.rounds[revisionRun.currentRoundIndex]]} Finished!
              </h2>
              <p className="text-sm text-[#516354] dark:text-[#A9BBA8]">
                Next up: <strong className="text-[#1C2B1E] dark:text-[#F2F7F0]">Round {revisionRun.currentRoundIndex + 2} · {REVISION_ROUND_LABELS[revisionRun.rounds[revisionRun.currentRoundIndex + 1]]}</strong> (running all {revisionRun.wrongCount} Red words first, then {revisionRun.rightCount} Green words).
              </p>
            </div>

            {(() => {
              const latest = revisionRun.completedRounds[revisionRun.completedRounds.length - 1];
              if (!latest) return null;
              return (
                <div className="grid grid-cols-2 gap-3 text-left">
                  <div className="p-4 rounded-2xl bg-[#FEF5DF] dark:bg-[#2E2514] border border-[#EFE0B8] dark:border-[#5A461C]">
                    <div className="text-xs font-medium text-[#8A5A0A] dark:text-[#FDE68A]">Round Points</div>
                    <div className="font-mono text-2xl font-bold text-[#1C2B1E] dark:text-[#F2F7F0] tabular-nums mt-0.5">
                      +{latest.pointsEarned} pts
                    </div>
                  </div>
                  <div className="p-4 rounded-2xl bg-[#E8F5EC] dark:bg-[#152E21] border border-[#C6E5D0] dark:border-[#28543C]">
                    <div className="text-xs font-medium text-[#2A7D4F] dark:text-[#4ADE80]">Words Completed</div>
                    <div className="font-mono text-2xl font-bold text-[#1C2B1E] dark:text-[#F2F7F0] tabular-nums mt-0.5">
                      {latest.correctCount} / {latest.wordsPracticed}
                    </div>
                  </div>
                </div>
              );
            })()}

            <div className="flex flex-wrap items-center justify-center gap-3">
              <button
                type="button"
                onClick={handleContinueNextRevisionRound}
                className="inline-flex items-center gap-2 px-6 py-3.5 min-h-[48px] rounded-2xl bg-[#E09114] text-white font-display font-bold text-sm hover:bg-[#C27A0A] transition-colors cursor-pointer"
              >
                <span>
                  Continue to Round {revisionRun.currentRoundIndex + 2}:{' '}
                  {REVISION_ROUND_LABELS[revisionRun.rounds[revisionRun.currentRoundIndex + 1]]}
                </span>
                <ArrowRight className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={handleExitGame}
                className="px-4 py-3 min-h-[44px] rounded-xl bg-[#F2F6EC] dark:bg-[#203025] text-[#1C2B1E] dark:text-[#F2F7F0] border border-[#DCE5D5] dark:border-[#2D4234] text-xs font-semibold hover:bg-[#E7EFE0] dark:hover:bg-[#293D2F] cursor-pointer"
              >
                Back to Revision List
              </button>
            </div>
          </div>
        )}

        {/* Guided 3-Bee-Round Revision: Final Celebration Card */}
        {!activeGameMode && revisionRun && revisionRun.phase === 'finished' && (
          <div className="max-w-2xl mx-auto bg-white dark:bg-[#18251C] border-2 border-[#2A7D4F] dark:border-[#3EC47C] rounded-3xl p-7 sm:p-9 text-center space-y-6 relative">
            <CelebrationPetals active={true} />
            <div className="w-16 h-16 mx-auto rounded-2xl bg-[#E8F5EC] dark:bg-[#152E21] border border-[#C6E5D0] dark:border-[#28543C] text-[#2A7D4F] dark:text-[#4ADE80] flex items-center justify-center">
              <Sparkles className="w-8 h-8" />
            </div>

            <div className="space-y-2">
              <div className="text-xs font-bold text-[#2A7D4F] dark:text-[#4ADE80]">
                MeadowBee · Part of Beuk Studio · All 3 Bee Rounds Conquered!
              </div>
              <h2 className="font-display text-2xl sm:text-3xl font-extrabold text-[#1C2B1E] dark:text-[#F2F7F0]">
                Full Revision Complete, {activeChild.name}!
              </h2>
              <p className="text-sm text-[#516354] dark:text-[#A9BBA8] max-w-lg mx-auto">
                You completed Flash Cards, Letter Scramble, and Voice Spelling Bee—tackling your Red words first and locking in your Green words!
              </p>
            </div>

            <div className="grid grid-cols-3 gap-3 text-left">
              <div className="p-4 rounded-2xl bg-[#FEF5DF] dark:bg-[#2E2514] border border-[#EFE0B8] dark:border-[#5A461C]">
                <div className="text-xs font-medium text-[#8A5A0A] dark:text-[#FDE68A]">Total Points</div>
                <div className="font-mono text-2xl font-bold text-[#1C2B1E] dark:text-[#F2F7F0] tabular-nums mt-0.5">
                  +{revisionRun.completedRounds.reduce((sum, r) => sum + r.pointsEarned, 0)}
                </div>
              </div>
              <div className="p-4 rounded-2xl bg-[#E8F5EC] dark:bg-[#152E21] border border-[#C6E5D0] dark:border-[#28543C]">
                <div className="text-xs font-medium text-[#2A7D4F] dark:text-[#4ADE80]">Red → Green</div>
                <div className="font-mono text-2xl font-bold text-[#2A7D4F] dark:text-[#4ADE80] tabular-nums mt-0.5">
                  {revisionRun.flippedRedWordIds.length} / {revisionRun.wrongCount}
                </div>
              </div>
              <div className="p-4 rounded-2xl bg-[#F2F6EC] dark:bg-[#203025] border border-[#DCE5D5] dark:border-[#2D4234]">
                <div className="text-xs font-medium text-[#516354] dark:text-[#A9BBA8]">Bee Rounds</div>
                <div className="font-mono text-2xl font-bold text-[#1C2B1E] dark:text-[#F2F7F0] tabular-nums mt-0.5">
                  3 / 3
                </div>
              </div>
            </div>

            <div className="grid sm:grid-cols-3 gap-2.5 text-left">
              {revisionRun.completedRounds.map((r, idx) => (
                <div key={r.mode} className="p-3 rounded-xl bg-[#FBFDF7] dark:bg-[#131E16] border border-[#DCE5D5] dark:border-[#2D4234]">
                  <div className="flex items-center gap-1.5 text-xs font-bold text-[#1C2B1E] dark:text-[#F2F7F0]">
                    <CheckCircle2 className="w-3.5 h-3.5 text-[#2A7D4F] dark:text-[#4ADE80]" />
                    <span>
                      {idx + 1}. {REVISION_ROUND_LABELS[r.mode]}
                    </span>
                  </div>
                  <div className="text-[11px] font-mono text-[#516354] dark:text-[#A9BBA8] tabular-nums mt-1">
                    {r.correctCount}/{r.wordsPracticed} right · +{r.pointsEarned} pts
                  </div>
                </div>
              ))}
            </div>

            <div className="flex flex-wrap items-center justify-center gap-3 pt-1">
              <button
                type="button"
                onClick={handleExitGame}
                className="px-6 py-3.5 min-h-[48px] rounded-2xl bg-[#2A7D4F] text-white font-display font-bold text-sm hover:bg-[#226640] transition-colors cursor-pointer"
              >
                View Updated Revision List
              </button>
              <button
                type="button"
                onClick={() => handleNavigate('daily')}
                className="px-5 py-3.5 min-h-[48px] rounded-2xl bg-[#F2F6EC] dark:bg-[#203025] text-[#1C2B1E] dark:text-[#F2F7F0] border border-[#DCE5D5] dark:border-[#2D4234] font-semibold text-sm hover:bg-[#E7EFE0] dark:hover:bg-[#293D2F] cursor-pointer"
              >
                Back to Daily Meadow
              </button>
            </div>
          </div>
        )}

        {!activeGameMode && !revisionRun && showHoneycombReview && (
          <HoneycombReviewView
            onLaunchPractice={(mode, words) => handleStartGame(mode, words, 'review')}
            onStartFullRevision={handleStartFullRevision}
            onBack={() => {
              setShowHoneycombReview(false);
              setActiveTab('daily');
            }}
          />
        )}

        {!activeGameMode && !revisionRun && !showHoneycombReview && activeTab === 'daily' && (
          <DailyMeadowView
            onStartMode={handleStartGame}
            onOpenAccounts={() => setShowAccountsModal(true)}
            onOpenHoneycombReview={handleOpenHoneycombReview}
            onStartFullRevision={handleStartFullRevision}
          />
        )}

        {!activeGameMode && !revisionRun && !showHoneycombReview && activeTab === 'map' && (
          <MeadowMapView onStartStage={handleStartStage} />
        )}

        {!activeGameMode && !revisionRun && !showHoneycombReview && activeTab === 'games' && (
          <MiniGamesHubView
            onLaunchGame={handleStartGame}
            onOpenHoneycombReview={handleOpenHoneycombReview}
          />
        )}

        {!activeGameMode && !revisionRun && !showHoneycombReview && activeTab === 'badges' && (
          <BadgesView key={`vault_${vaultOpenKey}`} initialSection={vaultInitialSection} />
        )}

        {!activeGameMode && !revisionRun && !showHoneycombReview && activeTab === 'wordbank' && (
          <WordBankView onPracticeWord={handleStartGame} />
        )}

        {!activeGameMode && !revisionRun && !showHoneycombReview && activeTab === 'parent' && (
          <ParentHubView
            onReturnToKidMode={() => {
              setParentUnlocked(false);
              setActiveTab('daily');
            }}
          />
        )}
      </main>

      {/* Quiet, Kid-Safe Footer with Day/Night Theme Toggle, Sound Toggle & In-App Install Button */}
      <footer className="border-t border-[#DCE5D5] dark:border-[#2D4234] bg-[#F2F6EC]/60 dark:bg-[#18251C]/80 mt-8 mb-16 md:mb-0 transition-colors duration-200">
        <div className="max-w-6xl mx-auto px-5 sm:px-8 py-5 flex flex-wrap items-center justify-between gap-4 text-xs text-[#516354] dark:text-[#A9BBA8]">
          <div className="flex flex-wrap items-center gap-2">
            <MeadowBeeLogo variant="footer" />
            <span>
              · Part of <strong className="font-semibold text-[#1C2B1E] dark:text-[#F2F7F0]">Beuk Studio</strong> · Kid-Safe Spelling Bee Practice · {WORD_LIST_SUMMARY}
            </span>
          </div>
          <div className="flex flex-wrap items-center gap-4">
            <PWAInstallButton variant="compact" />
            <Tooltip content="Download or print 12 free MeadowBee character & meadow vinyl stickers" position="top">
              <button
                type="button"
                onClick={() => {
                  asmrAudio.playHoneyPlop();
                  setVaultInitialSection('stickers');
                  setVaultOpenKey((k) => k + 1);
                  handleNavigate('badges');
                }}
                className="inline-flex items-center gap-1.5 font-semibold text-[#1C2B1E] dark:text-[#F2F7F0] hover:text-[#2A7D4F] dark:hover:text-[#4ADE80] transition-colors cursor-pointer whitespace-nowrap"
              >
                <Sticker className="w-4 h-4 text-[#E09114] dark:text-[#F5B82E]" />
                <span>Free Sticker Pack</span>
              </button>
            </Tooltip>
            <Tooltip content="Read the Kid & Parent Guide for accounts, stages, and offline mode" position="top">
              <button
                type="button"
                onClick={() => {
                  asmrAudio.playWoodTap(2);
                  setShowHelpModal(true);
                }}
                className="inline-flex items-center gap-1.5 font-semibold text-[#1C2B1E] dark:text-[#F2F7F0] hover:text-[#2A7D4F] dark:hover:text-[#4ADE80] transition-colors cursor-pointer whitespace-nowrap"
              >
                <HelpCircle className="w-4 h-4 text-[#C27A0A] dark:text-[#F5B82E]" />
                <span>Help &amp; Guide</span>
              </button>
            </Tooltip>
            <Tooltip
              content={
                preference === 'auto'
                  ? `Auto local-time theme (${periodLabel} · 6am–7pm Day, 7pm–6am Night). Click to switch.`
                  : `Manual ${preference === 'night' ? 'Night' : 'Day'} theme. Click to cycle Day / Night / Auto.`
              }
              position="top"
            >
              <button
                type="button"
                onClick={() => {
                  asmrAudio.playWoodTap(2);
                  cyclePreference();
                }}
                className="inline-flex items-center gap-1.5 font-semibold text-[#1C2B1E] dark:text-[#F2F7F0] hover:text-[#2A7D4F] dark:hover:text-[#4ADE80] transition-colors cursor-pointer whitespace-nowrap"
              >
                {preference === 'auto' ? (
                  <>
                    <Sunrise className="w-4 h-4 text-[#C27A0A] dark:text-[#F5B82E]" />
                    <span>Auto · {isNight ? 'Night' : 'Day'}</span>
                  </>
                ) : preference === 'night' ? (
                  <>
                    <Moon className="w-4 h-4 text-[#F5B82E]" />
                    <span>Night Theme</span>
                  </>
                ) : (
                  <>
                    <Sun className="w-4 h-4 text-[#C27A0A]" />
                    <span>Day Theme</span>
                  </>
                )}
              </button>
            </Tooltip>
            <Tooltip content="Choose real human dictionary audio, US/UK accent, and speaking speed" position="top">
              <button
                type="button"
                onClick={() => {
                  asmrAudio.playWoodTap(2);
                  setShowVoiceModal(true);
                }}
                className="inline-flex items-center gap-1.5 font-semibold text-[#1C2B1E] dark:text-[#F2F7F0] hover:text-[#2A7D4F] dark:hover:text-[#4ADE80] transition-colors cursor-pointer whitespace-nowrap"
              >
                <Headphones className="w-4 h-4 text-[#1F6899] dark:text-[#7DD3FC]" />
                <span>
                  Voice · {speechPrefs.accent === 'uk' ? 'UK' : speechPrefs.accent === 'auto' ? 'Auto' : 'US'}
                  {speechPrefs.speed !== 'normal' ? ` (${speechPrefs.speed})` : ''}
                </span>
              </button>
            </Tooltip>
            <Tooltip content="Toggle gentle wooden clicks, paper flips, and harp chimes" position="top" align="right">
              <button
                type="button"
                onClick={toggleSound}
                className="inline-flex items-center gap-1.5 font-semibold text-[#1C2B1E] dark:text-[#F2F7F0] hover:text-[#2A7D4F] dark:hover:text-[#4ADE80] transition-colors cursor-pointer whitespace-nowrap"
              >
                {settings.soundEnabled ? (
                  <Volume2 className="w-4 h-4 text-[#2A7D4F] dark:text-[#4ADE80]" />
                ) : (
                  <VolumeX className="w-4 h-4 text-[#8A998C]" />
                )}
                <span>ASMR Sounds {settings.soundEnabled ? 'On' : 'Off'}</span>
              </button>
            </Tooltip>
            <BuildBadge variant="inline" className="md:hidden" />
          </div>
        </div>
      </footer>

      {/* Mobile-First Android Fixed Bottom Tab Bar (Thumb Zone, ≥44x44px hitboxes) */}
      <nav
        aria-label="Mobile bottom navigation"
        className="md:hidden fixed bottom-0 left-0 right-0 z-40 bg-[#FBFDF7]/95 dark:bg-[#111A14]/95 backdrop-blur-md border-t border-[#DCE5D5] dark:border-[#2D4234] pb-safe"
      >
        <div className="grid grid-cols-5 items-center h-15">
          {navItems.map((item) => {
            const isCurrent = activeTab === item.id && !activeGameMode;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => handleNavigate(item.id)}
                className={`flex flex-col items-center justify-center min-h-[48px] py-1 transition-colors cursor-pointer ${
                  isCurrent
                    ? 'text-[#C27A0A] dark:text-[#F5B82E]'
                    : 'text-[#516354] dark:text-[#A9BBA8] hover:text-[#1C2B1E] dark:hover:text-[#F2F7F0]'
                }`}
              >
                <span className={isCurrent ? 'scale-105 transition-transform' : ''}>{item.icon}</span>
                <span className="text-[10px] font-semibold tracking-tight mt-0.5 whitespace-nowrap">
                  {item.mobileLabel}
                </span>
              </button>
            );
          })}
        </div>
      </nav>

      {/* Offline Connectivity Banner */}
      <OfflineIndicator />

      {/* Kid & Parent Family Accounts Modal */}
      {showAccountsModal && (
        <AccountSwitcherModal
          isParentMode={activeTab === 'parent'}
          onClose={() => setShowAccountsModal(false)}
          onSelectKidAccount={(childId) => {
            selectChild(childId);
            setParentUnlocked(false);
            setActiveGameMode(null);
            setActiveStage(null);
            setRevisionRun(null);
            setShowHoneycombReview(false);
            if (activeTab === 'parent') {
              setActiveTab('daily');
            }
          }}
          onOpenParentHub={() => handleNavigate('parent')}
        />
      )}

      {/* Kid & Parent Help Guide Modal */}
      {showHelpModal && (
        <HelpGuideModal
          initialSection={activeTab === 'parent' ? 'parents' : 'kids'}
          onClose={() => setShowHelpModal(false)}
          onOpenAccounts={() => setShowAccountsModal(true)}
          onOpenTour={() => setShowTourModal(true)}
        />
      )}

      {/* Interactive 7-Chapter Visual Tour Modal */}
      {showTourModal && (
        <WebsiteTourModal
          onClose={() => setShowTourModal(false)}
          onOpenStickers={() => {
            setVaultInitialSection('stickers');
            setVaultOpenKey((k) => k + 1);
            handleNavigate('badges');
          }}
        />
      )}

      {/* Parent Gate Modal */}
      {showParentGate && (
        <ParentGateModal
          onSuccess={() => {
            setShowParentGate(false);
            setParentUnlocked(true);
            setActiveTab('parent');
          }}
          onCancel={() => setShowParentGate(false)}
        />
      )}

      {/* Voice & Speed Picker Modal */}
      {showVoiceModal && <VoiceSettingsModal onClose={() => setShowVoiceModal(false)} />}

      {/* Celebratory Badge Unlock Modal */}
      {recentBadgeUnlock && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="badge-unlock-title"
          className="fixed inset-0 z-50 bg-[#1C2B1E]/45 dark:bg-black/65 backdrop-blur-[2px] flex items-center justify-center p-4"
          onClick={dismissBadgeUnlock}
        >
          <CelebrationPetals active={true} />
          <div
            className="bg-white dark:bg-[#18251C] border-2 border-[#E09114] dark:border-[#F5B82E] rounded-3xl max-w-sm w-full p-7 text-center shadow-2xl relative"
            onClick={(e) => e.stopPropagation()}
          >
            <button
              type="button"
              aria-label="Close badge celebration"
              onClick={dismissBadgeUnlock}
              className="absolute top-4 right-4 w-9 h-9 rounded-lg bg-[#F2F6EC] dark:bg-[#203025] text-[#516354] dark:text-[#A9BBA8] flex items-center justify-center cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
            <div className="flex justify-center mb-4">
              <BadgeMedallion badge={recentBadgeUnlock} unlocked={true} size="lg" />
            </div>
            <div className="text-xs font-semibold text-[#C27A0A] dark:text-[#F5B82E] mb-1">
              New Meadow Badge Unlocked!
            </div>
            <h3
              id="badge-unlock-title"
              className="font-display text-2xl font-extrabold text-[#1C2B1E] dark:text-[#F2F7F0] mb-2"
            >
              {recentBadgeUnlock.title}
            </h3>
            <p className="text-sm text-[#516354] dark:text-[#A9BBA8] mb-6">{recentBadgeUnlock.description}</p>
            <button
              ref={badgeKeepSpellingBtnRef}
              type="button"
              onClick={dismissBadgeUnlock}
              className="w-full py-3 rounded-xl bg-[#E09114] text-white font-display font-bold text-sm hover:bg-[#C27A0A] focus:outline-none focus-visible:ring-4 focus-visible:ring-[#E09114]/45 transition-colors cursor-pointer"
            >
              Keep Spelling!
            </button>
          </div>
        </div>
      )}
    </div>
  );
};

export default function App() {
  return (
    <ErrorBoundary>
      <ThemeProvider>
        <FamilyProvider>
          <FamilyGate>
            <MeadowBeeShell />
          </FamilyGate>
          <BuildBadge variant="corner" />
        </FamilyProvider>
      </ThemeProvider>
    </ErrorBoundary>
  );
}
