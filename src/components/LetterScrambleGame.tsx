import React, { useCallback, useEffect, useRef, useState } from 'react';
import { ArrowLeft, Crown, Lightbulb, RotateCcw, Sparkles } from 'lucide-react';
import type {
  ActiveRevisionContext,
  StageCompletionSummary,
  StageDefinition,
  WordEntry,
} from '../types';
import { useFamily } from '../context/FamilyContext';
import { TIER_META } from '../data/badgesAndRanks';
import { asmrAudio } from '../utils/asmrAudio';
import { speakWord, stopSpeaking } from '../utils/speechEngine';
import { WordCluePanel } from './WordCluePanel';
import { MemoryTrickCard } from './MemoryTrickCard';
import { SpellingDiffStrip } from './SpellingDiffStrip';
import { CelebrationPetals } from './MeadowArtwork';
import { Tooltip } from './Tooltip';
import { StageResultBanner } from './StageResultBanner';
import { RevisionBanner } from './RevisionBanner';
import { isAcceptedSpelling, spellingKey } from '../utils/spelling';
import { formatWordHistory, getExampleSentence } from '../utils/clueSafety';
import { useLiveWordEntry } from '../hooks/useLiveWordEntry';

interface TileItem {
  id: string;
  char: string;
  used: boolean;
}

function buildScrambledTiles(word: string): TileItem[] {
  const letters = word.toLowerCase().split('');
  const tiles: TileItem[] = letters.map((char, idx) => ({
    id: `${word}_${idx}_${char}`,
    char,
    used: false,
  }));

  // Deterministic-safe Fisher-Yates shuffle ensuring scrambled order differs from target
  for (let i = tiles.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [tiles[i], tiles[j]] = [tiles[j], tiles[i]];
  }
  if (tiles.map((t) => t.char).join('') === word.toLowerCase() && tiles.length > 1) {
    [tiles[0], tiles[tiles.length - 1]] = [tiles[tiles.length - 1], tiles[0]];
  }
  return tiles;
}

interface LetterScrambleGameProps {
  words: WordEntry[];
  activeStage?: StageDefinition | null;
  revisionContext?: ActiveRevisionContext | null;
  onBack: () => void;
  onSwitchMode: (mode: 'voice_bee' | 'flashcards') => void;
  onNextStage?: () => void;
}

export const LetterScrambleGame: React.FC<LetterScrambleGameProps> = ({
  words,
  activeStage = null,
  revisionContext = null,
  onBack,
  onSwitchMode,
  onNextStage,
}) => {
  const { recordWordAttempt, recordPracticeSession, recordStageCompletion, recentBadgeUnlock } = useFamily();
  const [index, setIndex] = useState(0);
  const [tiles, setTiles] = useState<TileItem[]>(() =>
    words[0] ? buildScrambledTiles(words[0].word) : []
  );
  const [placed, setPlaced] = useState<TileItem[]>([]);
  const [attemptsOnWord, setAttemptsOnWord] = useState(0);
  const [lastWrongAttempt, setLastWrongAttempt] = useState('');
  const [combo, setCombo] = useState(0);
  const [sessionPoints, setSessionPoints] = useState(0);
  const [correctWordsCount, setCorrectWordsCount] = useState(0);
  const [stageSummary, setStageSummary] = useState<StageCompletionSummary | null>(null);
  const [feedback, setFeedback] = useState<{
    kind: 'idle' | 'success' | 'retry';
    message: string;
    pointsText?: string;
  }>({ kind: 'idle', message: '' });
  const [completed, setCompleted] = useState(false);

  const startedAtRef = useRef(Date.now());
  // Synchronous re-entry lock for check/advance (state guards lag one render).
  const busyRef = useRef(false);
  const cleanFirstTryIdsRef = useRef<Set<string>>(new Set());
  const nextWordBtnRef = useRef<HTMLButtonElement | null>(null);
  const current = words[index];
  const { entry: liveCurrent } = useLiveWordEntry(current ?? null);

  useEffect(() => {
    if (!current || completed) return;
    setTiles(buildScrambledTiles(spellingKey(current.word)));
    setPlaced([]);
    setAttemptsOnWord(0);
    setLastWrongAttempt('');
    setFeedback({ kind: 'idle', message: '' });
    speakWord(current.word);
    return () => stopSpeaking();
  }, [current, completed]);

  const handlePickTile = useCallback(
    (tile: TileItem) => {
      if (tile.used || feedback.kind === 'success') return;
      asmrAudio.playWoodTap(placed.length);
      setTiles((prev) => prev.map((t) => (t.id === tile.id ? { ...t, used: true } : t)));
      setPlaced((prev) => [...prev, tile]);
      if (feedback.kind === 'retry') {
        setFeedback({ kind: 'idle', message: '' });
      }
    },
    [feedback.kind, placed.length]
  );

  const handleRemovePlaced = useCallback(
    (placedIdx: number) => {
      if (feedback.kind === 'success') return;
      const targetTile = placed[placedIdx];
      if (!targetTile) return;
      asmrAudio.playWoodTap(0);
      if (feedback.kind === 'retry') setFeedback({ kind: 'idle', message: '' });
      setPlaced((prev) => prev.filter((_, i) => i !== placedIdx));
      setTiles((prev) => prev.map((t) => (t.id === targetTile.id ? { ...t, used: false } : t)));
    },
    [feedback.kind, placed]
  );

  const handleResetTiles = useCallback(() => {
    if (feedback.kind === 'success') return;
    asmrAudio.playPaperFlip();
    setPlaced([]);
    setTiles((prev) => prev.map((t) => ({ ...t, used: false })));
    setFeedback({ kind: 'idle', message: '' });
  }, [feedback.kind]);

  const handleRevealHint = () => {
    if (!current || feedback.kind === 'success') return;
    const targetLetters = spellingKey(current.word).split('');
    // Find first mismatch or next empty position
    let mismatchIdx = placed.findIndex((t, i) => t.char !== targetLetters[i]);
    let workingPlaced = [...placed];
    let workingTiles = [...tiles];

    if (mismatchIdx !== -1) {
      // Return wrong letters from mismatchIdx onwards back to tray
      const returnedIds = new Set(workingPlaced.slice(mismatchIdx).map((t) => t.id));
      workingPlaced = workingPlaced.slice(0, mismatchIdx);
      workingTiles = workingTiles.map((t) => (returnedIds.has(t.id) ? { ...t, used: false } : t));
    }

    const nextIdx = workingPlaced.length;
    if (nextIdx >= targetLetters.length) return;
    const neededChar = targetLetters[nextIdx];
    const matchTile = workingTiles.find((t) => !t.used && t.char === neededChar);
    if (!matchTile) return;

    asmrAudio.playHoneyPlop();
    if (feedback.kind === 'retry') setFeedback({ kind: 'idle', message: '' });
    setTiles(workingTiles.map((t) => (t.id === matchTile.id ? { ...t, used: true } : t)));
    setPlaced([...workingPlaced, matchTile]);
    setAttemptsOnWord((a) => a + 1);
  };

  const handleCheck = useCallback(async () => {
    if (!current || feedback.kind === 'success') return;
    const attempt = placed.map((t) => t.char).join('');
    if (attempt.length < spellingKey(current.word).length) return;
    if (busyRef.current) return;
    busyRef.current = true;
    try {

    const isCorrect = isAcceptedSpelling(attempt, current);
    if (isCorrect) {
      const nextCombo = combo + 1;
      const firstTry = attemptsOnWord === 0;
      asmrAudio.playSuccessChime(nextCombo);

      if (firstTry) {
        cleanFirstTryIdsRef.current.add(current.id);
      }

      const res = await recordWordAttempt({
        entry: current,
        correct: true,
        mode: 'scramble',
        firstTry,
        comboCount: nextCombo,
        submittedAnswer: attempt,
      });

      const earned = res.award.totalPoints + res.dailyBonusAwarded;
      const nextTotalPts = sessionPoints + earned;
      const nextCorrectCount = correctWordsCount + 1;

      setCombo(nextCombo);
      setSessionPoints(nextTotalPts);
      setCorrectWordsCount(nextCorrectCount);
      const comebackTag =
        res.award.comebackBonus > 0 ? ` · +${res.award.comebackBonus} Comeback!` : '';
      setFeedback({
        kind: 'success',
        message: firstTry ? 'Spot on on your very first try!' : 'Wonderful job building that word!',
        pointsText:
          res.award.multiplier > 1
            ? `+${earned} pts · ${res.award.multiplier}x Combo!${comebackTag}`
            : `+${earned} pts${comebackTag}`,
      });
    } else {
      asmrAudio.playGentleRetry();
      setCombo(0);
      setAttemptsOnWord((a) => a + 1);
      setLastWrongAttempt(attempt);
      await recordWordAttempt({
        entry: current,
        correct: false,
        mode: 'scramble',
        firstTry: false,
        comboCount: 0,
        submittedAnswer: attempt,
      });
      setFeedback({
        kind: 'retry',
        message: 'Almost! Tap any tile to move it back, listen closely, or use Reveal Letter.',
      });
    }
    } finally {
      busyRef.current = false;
    }
  }, [
    attemptsOnWord,
    combo,
    correctWordsCount,
    current,
    feedback.kind,
    placed,
    recordWordAttempt,
    sessionPoints,
  ]);

  // Auto-check as soon as all slots are filled
  useEffect(() => {
    if (current && placed.length === spellingKey(current.word).length && feedback.kind === 'idle') {
      void handleCheck();
    }
  }, [current, placed.length, feedback.kind, handleCheck]);

  // Focus Next Word button only when no foreground badge/modal dialog is covering the game
  useEffect(() => {
    if (completed || recentBadgeUnlock) return;
    if (feedback.kind === 'success') {
      const raf = window.requestAnimationFrame(() => {
        if (!document.querySelector('[aria-modal="true"]')) {
          nextWordBtnRef.current?.focus();
        }
      });
      return () => window.cancelAnimationFrame(raf);
    }
  }, [completed, feedback.kind, recentBadgeUnlock]);

  // Physical keyboard support for desktop spellers
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (completed || !current || recentBadgeUnlock) return;
      if (document.querySelector('[aria-modal="true"]')) return;
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) return;
      if (e.ctrlKey || e.metaKey || e.altKey || e.repeat) return;

      if (e.key === 'Enter' && feedback.kind === 'success') {
        if (e.target instanceof HTMLElement && e.target.closest('button, a, select, [role="button"]')) return;
        e.preventDefault();
        void handleNextWord();
        return;
      }
      if (e.key === 'Backspace' && placed.length > 0 && feedback.kind !== 'success') {
        e.preventDefault();
        handleRemovePlaced(placed.length - 1);
        return;
      }
      if (/^[a-zA-Z]$/.test(e.key) && feedback.kind !== 'success') {
        const lower = e.key.toLowerCase();
        const available = tiles.find((t) => !t.used && t.char === lower);
        if (available) {
          e.preventDefault();
          handlePickTile(available);
        }
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  });

  const handleNextWord = async () => {
    if (busyRef.current) return;
    busyRef.current = true;
    try {
      await advanceWord();
    } finally {
      busyRef.current = false;
    }
  };

  const advanceWord = async () => {
    if (index + 1 >= words.length) {
      const durationSec = Math.max(1, Math.round((Date.now() - startedAtRef.current) / 1000));
      await recordPracticeSession({
        mode: 'scramble',
        wordsPracticed: words.length,
        correctCount: correctWordsCount,
        pointsEarned: sessionPoints,
        durationSec,
      });
      if (activeStage) {
        const summary = await recordStageCompletion({
          stage: activeStage,
          correctCount: correctWordsCount,
          totalCount: words.length,
        });
        setStageSummary(summary);
      }
      if (revisionContext) {
        revisionContext.onRoundComplete({
          wordsPracticed: words.length,
          correctCount: correctWordsCount,
          pointsEarned: sessionPoints,
          cleanFirstTryWordIds: Array.from(cleanFirstTryIdsRef.current),
        });
        return;
      }
      setCompleted(true);
    } else {
      asmrAudio.playPaperFlip();
      setIndex((i) => i + 1);
    }
  };

  const handleRestart = () => {
    asmrAudio.playHoneyPlop();
    startedAtRef.current = Date.now();
    setIndex(0);
    setCombo(0);
    setSessionPoints(0);
    setCorrectWordsCount(0);
    setStageSummary(null);
    setCompleted(false);
  };

  if (!words.length) return null;

  if (completed) {
    return (
      <div className="max-w-xl mx-auto bg-white dark:bg-[#18251C] border border-[#DCE5D5] dark:border-[#2D4234] rounded-2xl p-8 text-center">
        <div className="w-16 h-16 mx-auto mb-4 rounded-full bg-[#FEF5DF] dark:bg-[#2E2514] text-[#C27A0A] dark:text-[#F5B82E] flex items-center justify-center">
          <Sparkles className="w-8 h-8" />
        </div>
        <h2 className="font-display text-2xl font-bold text-[#1C2B1E] dark:text-[#F2F7F0] mb-2">
          Letter Scramble Complete!
        </h2>
        <p className="text-sm text-[#516354] dark:text-[#A9BBA8] mb-6">
          Every wooden tile clicked right into place across {words.length} words.
        </p>

        {stageSummary && (
          <StageResultBanner
            summary={stageSummary}
            hasNextStage={Boolean(onNextStage)}
            onNextStage={onNextStage}
            onBackToMap={onBack}
          />
        )}

        <div className="grid grid-cols-2 gap-4 mb-6 text-left">
          <div className="p-4 rounded-xl bg-[#FEF5DF] dark:bg-[#2E2514] border border-[#EFE0B8] dark:border-[#5A461C]">
            <div className="text-xs font-medium text-[#8A5A0A] dark:text-[#FDE68A]">Spelling Points Earned</div>
            <div className="font-mono text-2xl font-bold text-[#1C2B1E] dark:text-[#F2F7F0] tabular-nums mt-1">
              +{sessionPoints} pts
            </div>
          </div>
          <div className="p-4 rounded-xl bg-[#E8F5EC] dark:bg-[#152E21] border border-[#C6E5D0] dark:border-[#28543C]">
            <div className="text-xs font-medium text-[#2A7D4F] dark:text-[#4ADE80]">Words Solved</div>
            <div className="font-mono text-2xl font-bold text-[#1C2B1E] dark:text-[#F2F7F0] tabular-nums mt-1">
              {correctWordsCount} / {words.length}
            </div>
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-center gap-3">
          <button
            type="button"
            onClick={() => onSwitchMode('voice_bee')}
            className="px-5 py-3 rounded-xl bg-[#E09114] text-white font-semibold text-sm hover:bg-[#C27A0A] transition-colors cursor-pointer"
          >
            Try Voice Spelling Bee
          </button>
          <button
            type="button"
            onClick={handleRestart}
            className="px-5 py-3 rounded-xl bg-[#F2F6EC] dark:bg-[#203025] text-[#1C2B1E] dark:text-[#F2F7F0] border border-[#DCE5D5] dark:border-[#2D4234] font-semibold text-sm hover:bg-[#E7EFE0] dark:hover:bg-[#293D2F] transition-colors cursor-pointer"
          >
            Play Again
          </button>
        </div>
      </div>
    );
  }

  const tierInfo = TIER_META[current.tier];

  return (
    <div className="max-w-3xl mx-auto">
      <CelebrationPetals active={feedback.kind === 'success'} />

      {revisionContext && (
        <RevisionBanner
          revisionContext={revisionContext}
          currentWord={current}
          currentIndex={index}
          totalWords={words.length}
        />
      )}

      {/* Header HUD */}
      <div className="flex flex-wrap items-center justify-between gap-4 mb-5">
        <button
          type="button"
          onClick={onBack}
          className="inline-flex items-center gap-2 text-sm font-semibold text-[#516354] dark:text-[#A9BBA8] hover:text-[#1C2B1E] dark:hover:text-[#F2F7F0] cursor-pointer"
        >
          <ArrowLeft className="w-4 h-4" />
          <span>{revisionContext ? 'Exit Revision' : activeStage ? 'Back to Map' : 'Back to Meadow'}</span>
        </button>

        <div className="flex flex-wrap items-center gap-3 text-sm text-[#516354] dark:text-[#A9BBA8]">
          <span className="font-medium text-[#1C2B1E] dark:text-[#F2F7F0] inline-flex items-center gap-1.5">
            {activeStage?.isBoss && <Crown className="w-4 h-4 text-[#E09114]" />}
            <span>
              {activeStage ? `Stage ${activeStage.number}: ${activeStage.title}` : 'Letter Scramble'}
            </span>
          </span>
          <span aria-hidden="true">·</span>
          <span className="font-mono tabular-nums">
            Word {index + 1} / {words.length}
          </span>
          <span aria-hidden="true">·</span>
          <span className="font-mono font-semibold text-[#C27A0A] dark:text-[#F5B82E] tabular-nums">
            +{sessionPoints} pts
          </span>
          {combo >= 2 && (
            <>
              <span aria-hidden="true">·</span>
              <span className="font-mono font-semibold text-[#2A7D4F] dark:text-[#4ADE80] tabular-nums">
                {combo}x Streak
              </span>
            </>
          )}
        </div>
      </div>

      {/* Progress Bar */}
      <div className="w-full h-2.5 bg-[#E9F0E2] rounded-full overflow-hidden mb-6">
        <div
          className="h-full bg-[#E09114] rounded-full transition-transform duration-300 origin-left"
          style={{ transform: `scaleX(${(index + 1) / words.length})` }}
        />
      </div>

      {/* Main Arena Surface */}
      <div className="bg-white dark:bg-[#18251C] border border-[#DCE5D5] dark:border-[#2D4234] rounded-2xl p-6 sm:p-8 shadow-[0_8px_24px_rgba(28,43,30,0.04)]">
        <div className="text-center mb-6">
          <div className="text-xs font-medium text-[#516354] dark:text-[#A9BBA8] mb-3">
            {tierInfo.label} · Base reward +{tierInfo.basePoints} pts (+{tierInfo.firstTryBonus} first-try bonus)
          </div>
          <WordCluePanel key={current.id} entry={current} quizMode={true} defaultOpenClue="sentence" />
        </div>

        {/* Answer Honeycomb Slots */}
        <div className="flex flex-wrap items-center justify-center gap-2.5 my-8 min-h-[68px]">
          {Array.from({ length: spellingKey(current.word).length }).map((_, slotIdx) => {
            const tile = placed[slotIdx];
            const isSuccess = feedback.kind === 'success';
            return (
              <button
                key={slotIdx}
                type="button"
                disabled={!tile || isSuccess}
                onClick={() => tile && handleRemovePlaced(slotIdx)}
                aria-label={tile ? `Remove letter ${tile.char}` : `Empty slot ${slotIdx + 1}`}
                className={`w-12 h-14 sm:w-14 sm:h-16 rounded-xl font-display text-2xl sm:text-3xl font-bold uppercase flex items-center justify-center transition-all duration-150 ${
                  tile
                    ? isSuccess
                      ? 'bg-[#E8F5EC] dark:bg-[#152E21] border-2 border-[#2A7D4F] text-[#1C2B1E] dark:text-[#F2F7F0] scale-105'
                      : 'bg-[#FEF5DF] dark:bg-[#2E2514] border-2 border-[#E09114] text-[#1C2B1E] dark:text-[#F2F7F0] hover:-translate-y-0.5 cursor-pointer shadow-[0_3px_0_#D4A853]'
                    : 'bg-[#F2F6EC] dark:bg-[#203025] border-2 border-dashed border-[#C7D4BF] dark:border-[#3A5442] text-transparent'
                }`}
              >
                {tile ? tile.char : '_'}
              </button>
            );
          })}
        </div>

        {/* Feedback Banner */}
        {feedback.kind !== 'idle' && (
          <div className="max-w-xl mx-auto mb-6 space-y-3">
            <div
              className={`p-4 rounded-xl border text-center ${
                feedback.kind === 'success'
                  ? 'bg-[#E8F5EC] dark:bg-[#152E21] border-[#A7D7B8] dark:border-[#2E6246] text-[#1C2B1E] dark:text-[#F2F7F0]'
                  : 'bg-[#FCECE8] dark:bg-[#331B18] border-[#F2C3B7] dark:border-[#66332B] text-[#7F2D1D] dark:text-[#FCA5A5]'
              }`}
              role="status"
              aria-live="polite"
            >
              <div className="flex flex-wrap items-center justify-center gap-2 font-semibold text-sm">
                <span>{feedback.message}</span>
                {feedback.pointsText && (
                  <span className="font-mono font-bold text-[#2A7D4F] dark:text-[#4ADE80] bg-white dark:bg-[#18251C] px-2.5 py-0.5 rounded-lg border border-[#A7D7B8] dark:border-[#2E6246]">
                    {feedback.pointsText}
                  </span>
                )}
              </div>
              {feedback.kind === 'success' && (() => {
                const enriched = liveCurrent ?? current;
                const h = formatWordHistory(enriched, { quizMode: false });
                const s = getExampleSentence(enriched);
                return (
                  <div className="mt-4 pt-3 border-t border-[#C6E5D0] dark:border-[#28543C] text-left text-xs text-[#2B4230] dark:text-[#C6E5D0] space-y-1">
                    {h.hasHistory && (
                      <div>
                        <strong>{h.heading}:</strong> {h.text}
                      </div>
                    )}
                    <div>
                      <strong>Sentence:</strong> “{s.raw}”
                    </div>
                  </div>
                );
              })()}
            </div>

            {feedback.kind === 'retry' && lastWrongAttempt && (
              <SpellingDiffStrip
                attempt={lastWrongAttempt}
                targetWord={current.word}
                revealCorrect={false}
                compact
              />
            )}
            {feedback.kind === 'success' && attemptsOnWord > 0 && lastWrongAttempt && (
              <SpellingDiffStrip
                attempt={lastWrongAttempt}
                targetWord={current.word}
                revealCorrect={true}
                compact
              />
            )}
            {feedback.kind === 'retry' && <MemoryTrickCard entry={current} quizSafe={true} />}
            {feedback.kind === 'success' && attemptsOnWord > 0 && (
              <MemoryTrickCard entry={current} compact />
            )}
          </div>
        )}

        {/* Wooden Letter Tile Tray */}
        {feedback.kind !== 'success' ? (
          <>
            <p className="text-center text-xs text-[#516354] dark:text-[#A9BBA8] mb-2">
              Tap the tiles in order (or type on a keyboard). The word checks itself when every box is full. Tap a placed letter to send it back.
            </p>
            <div className="flex flex-wrap items-center justify-center gap-2.5 p-5 rounded-2xl bg-[#F2F6EC] dark:bg-[#203025] border border-[#DCE5D5] dark:border-[#2D4234] mb-6">
              {tiles.map((tile) => (
                <button
                  key={tile.id}
                  type="button"
                  disabled={tile.used}
                  onClick={() => handlePickTile(tile)}
                  className={`w-12 h-14 sm:w-14 sm:h-16 rounded-xl font-display text-2xl sm:text-3xl font-bold uppercase flex items-center justify-center transition-all duration-150 ${
                    tile.used
                      ? 'bg-[#E3EADD] text-[#9FB099] border border-[#D4DFCD] opacity-40 scale-95 cursor-default'
                      : 'bg-white dark:bg-[#18251C] text-[#1C2B1E] dark:text-[#F2F7F0] border border-[#D5C39C] shadow-[0_4px_0_#D8C8A6] hover:-translate-y-0.5 active:translate-y-0.5 cursor-pointer'
                  }`}
                >
                  {tile.char}
                </button>
              ))}
            </div>

            <div className="flex flex-wrap items-center justify-center gap-3">
              <Tooltip content="Places the next correct letter into your word">
                <button
                  type="button"
                  onClick={handleRevealHint}
                  className="inline-flex items-center gap-2 px-4 py-2.5 min-h-[44px] rounded-xl bg-[#FEF5DF] dark:bg-[#2E2514] text-[#8A5A0A] dark:text-[#FDE68A] border border-[#EFE0B8] dark:border-[#5A461C] font-semibold text-sm hover:bg-[#FCEBBF] dark:hover:bg-[#46371B] transition-colors cursor-pointer"
                >
                  <Lightbulb className="w-4 h-4" />
                  <span>Reveal Next Letter</span>
                </button>
              </Tooltip>
              <Tooltip content="Return all placed letters back to the wooden tray">
                <button
                  type="button"
                  onClick={handleResetTiles}
                  className="inline-flex items-center gap-2 px-4 py-2.5 min-h-[44px] rounded-xl bg-white dark:bg-[#18251C] text-[#516354] dark:text-[#A9BBA8] border border-[#DCE5D5] dark:border-[#2D4234] font-semibold text-sm hover:bg-[#F2F6EC] dark:hover:bg-[#273B2D] transition-colors cursor-pointer"
                >
                  <RotateCcw className="w-4 h-4" />
                  <span>Clear Tiles</span>
                </button>
              </Tooltip>
            </div>
          </>
        ) : (
          <div className="flex justify-center">
            <button
              ref={nextWordBtnRef}
              type="button"
              onClick={() => void handleNextWord()}
              className="px-7 py-3.5 rounded-xl bg-[#2A7D4F] text-white font-semibold text-base hover:bg-[#226640] focus:outline-none focus-visible:ring-4 focus-visible:ring-[#2A7D4F]/40 transition-colors cursor-pointer"
            >
              {index + 1 >= words.length ? 'See Round Summary' : 'Next Word'}
            </button>
          </div>
        )}
      </div>
    </div>
  );
};
