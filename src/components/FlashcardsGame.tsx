import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  ArrowLeft,
  History,
  MessageSquareQuote,
  RotateCw,
  SkipForward,
  Sparkles,
  Turtle,
  Volume2,
} from 'lucide-react';
import type {
  ActiveRevisionContext,
  StageCompletionSummary,
  StageDefinition,
  WordEntry,
} from '../types';
import { useFamily } from '../context/FamilyContext';
import { TIER_META } from '../data/badgesAndRanks';
import { asmrAudio } from '../utils/asmrAudio';
import { speakText, speakWord, stopSpeaking } from '../utils/speechEngine';
import { CelebrationPetals } from './MeadowArtwork';
import { MemoryTrickCard } from './MemoryTrickCard';
import { SpellingDiffStrip } from './SpellingDiffStrip';
import { Tooltip } from './Tooltip';
import { StageResultBanner } from './StageResultBanner';
import { RevisionBanner } from './RevisionBanner';
import { isAcceptedSpelling, spellingKey } from '../utils/spelling';
import { formatWordHistory, getExampleSentence, maskSpellingLeak } from '../utils/clueSafety';
import { useLiveWordEntry } from '../hooks/useLiveWordEntry';

interface FlashcardsGameProps {
  words: WordEntry[];
  activeStage?: StageDefinition | null;
  revisionContext?: ActiveRevisionContext | null;
  onBack: () => void;
  onSwitchMode: (mode: 'scramble' | 'voice_bee') => void;
  onNextStage?: () => void;
}

export const FlashcardsGame: React.FC<FlashcardsGameProps> = ({
  words,
  activeStage = null,
  revisionContext = null,
  onBack,
  onSwitchMode,
  onNextStage,
}) => {
  const { recordWordAttempt, recordPracticeSession, recordStageCompletion, recentBadgeUnlock } = useFamily();
  const [index, setIndex] = useState(0);
  const [flipped, setFlipped] = useState(false);
  const [typed, setTyped] = useState('');
  const [attemptsOnWord, setAttemptsOnWord] = useState(0);
  const [lastWrongAttempt, setLastWrongAttempt] = useState('');
  const [combo, setCombo] = useState(0);
  const [sessionPoints, setSessionPoints] = useState(0);
  const [correctCount, setCorrectCount] = useState(0);
  const [status, setStatus] = useState<'idle' | 'correct' | 'retry'>('idle');
  const [feedbackMsg, setFeedbackMsg] = useState('');
  const [pointToast, setPointToast] = useState<string | null>(null);
  const [stageSummary, setStageSummary] = useState<StageCompletionSummary | null>(null);
  const [completed, setCompleted] = useState(false);

  const startedAtRef = useRef(Date.now());
  const inputRef = useRef<HTMLInputElement | null>(null);
  const advanceTimerRef = useRef<number | null>(null);
  // Synchronous re-entry lock (state guards lag one render) + unmount flag so a
  // late timer can't record a session for a round the child already left.
  const busyRef = useRef(false);
  const mountedRef = useRef(true);
  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
    };
  }, []);
  const cleanFirstTryIdsRef = useRef<Set<string>>(new Set());

  const current = words[index];
  const { entry: liveCurrent, loading: liveLoading } = useLiveWordEntry(current ?? null);

  useEffect(() => {
    if (advanceTimerRef.current) {
      window.clearTimeout(advanceTimerRef.current);
      advanceTimerRef.current = null;
    }
    if (current && !completed) {
      setFlipped(false);
      setTyped('');
      setAttemptsOnWord(0);
      setLastWrongAttempt('');
      setStatus('idle');
      setFeedbackMsg('');
      speakWord(current.word);
      window.setTimeout(() => {
        if (!document.querySelector('[aria-modal="true"]')) {
          inputRef.current?.focus();
        }
      }, 60);
    }
    return () => {
      stopSpeaking();
      if (advanceTimerRef.current) {
        window.clearTimeout(advanceTimerRef.current);
      }
    };
  }, [current, completed]);

  useEffect(() => {
    if (!recentBadgeUnlock && !completed && !flipped && status !== 'correct') {
      const raf = window.requestAnimationFrame(() => {
        if (!document.querySelector('[aria-modal="true"]')) {
          inputRef.current?.focus();
        }
      });
      return () => window.cancelAnimationFrame(raf);
    }
  }, [recentBadgeUnlock, completed, flipped, status]);

  const handleFlip = () => {
    if (status === 'correct') return;
    asmrAudio.playPaperFlip();
    setFlipped((f) => {
      const next = !f;
      if (!next) {
        window.setTimeout(() => inputRef.current?.focus(), 120);
      }
      return next;
    });
  };

  const advanceToNext = async (nextCorrect: number, nextPoints: number) => {
    if (!mountedRef.current) return;
    if (index + 1 >= words.length) {
      const durationSec = Math.max(1, Math.round((Date.now() - startedAtRef.current) / 1000));
      await recordPracticeSession({
        mode: 'flashcards',
        wordsPracticed: words.length,
        correctCount: nextCorrect,
        pointsEarned: nextPoints,
        durationSec,
      });
      if (activeStage) {
        const summary = await recordStageCompletion({
          stage: activeStage,
          correctCount: nextCorrect,
          totalCount: words.length,
        });
        setStageSummary(summary);
      }
      if (revisionContext) {
        revisionContext.onRoundComplete({
          wordsPracticed: words.length,
          correctCount: nextCorrect,
          pointsEarned: nextPoints,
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

  const submitSpelling = useCallback(async (rawInput: string) => {
    if (!current || status === 'correct') return;
    const cleaned = rawInput.trim().toLowerCase().replace(/[^a-z]/g, '');
    if (!cleaned) return;
    if (busyRef.current) return;
    busyRef.current = true;
    try {

    const isCorrect = isAcceptedSpelling(cleaned, current);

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
        mode: 'flashcards',
        firstTry,
        comboCount: nextCombo,
        submittedAnswer: cleaned,
      });

      const earned = res.award.totalPoints + res.dailyBonusAwarded;
      const nextPoints = sessionPoints + earned;
      const nextCorrect = correctCount + 1;

      setCombo(nextCombo);
      setSessionPoints(nextPoints);
      setCorrectCount(nextCorrect);
      setStatus('correct');
      setFeedbackMsg(`Spot on! "${current.word}"`);
      const comebackTag =
        res.award.comebackBonus > 0 ? ` · +${res.award.comebackBonus} Comeback Bonus!` : '';
      setPointToast(
        res.dailyBonusAwarded > 0
          ? `+${earned} pts (includes +${res.dailyBonusAwarded} Daily Bonus!)${comebackTag}`
          : res.award.multiplier > 1
          ? `+${earned} pts · ${res.award.multiplier}x Combo!${comebackTag}`
          : `+${earned} pts${comebackTag}`
      );

      if (advanceTimerRef.current) window.clearTimeout(advanceTimerRef.current);
      if (!mountedRef.current) return;
      // Keep the lock held until the timer advances, so Enter/Skip can't double-advance.
      busyRef.current = true;
      advanceTimerRef.current = window.setTimeout(() => {
        advanceTimerRef.current = null;
        setPointToast(null);
        void advanceToNext(nextCorrect, nextPoints).finally(() => {
          busyRef.current = false;
        });
      }, 950);
      return;
    } else {
      asmrAudio.playGentleRetry();
      const nextAttempts = attemptsOnWord + 1;
      setAttemptsOnWord(nextAttempts);
      setLastWrongAttempt(cleaned);
      setCombo(0);
      setStatus('retry');

      await recordWordAttempt({
        entry: current,
        correct: false,
        mode: 'flashcards',
        firstTry: false,
        comboCount: 0,
        submittedAnswer: cleaned,
      });

      const startsRight = cleaned.startsWith(spellingKey(current.word)[0]);
      if (!startsRight) {
        setFeedbackMsg(
          `Good try! Listen closely—this word starts with "${spellingKey(current.word)[0].toUpperCase()}".`
        );
      } else if (cleaned.length !== spellingKey(current.word).length) {
        setFeedbackMsg(
          `So close! Your answer has ${cleaned.length} letters, and this word has ${spellingKey(current.word).length} letters.`
        );
      } else {
        setFeedbackMsg('Almost there! Tap "Slow & Clear" or flip the card for a clue, then try again.');
      }
      inputRef.current?.focus();
    }
    busyRef.current = false;
    } catch (err) {
      busyRef.current = false;
      throw err;
    }
  }, [attemptsOnWord, combo, correctCount, current, recordWordAttempt, sessionPoints, status]);

  // Auto-lock & check as soon as the final letter is entered (no manual Check click needed)
  useEffect(() => {
    if (!current || completed || status !== 'idle') return;
    const targetLen = spellingKey(current.word).length;
    if (targetLen > 0 && typed.length === targetLen) {
      void submitSpelling(typed);
    }
  }, [completed, current, status, submitSpelling, typed]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    await submitSpelling(typed);
  };

  const handleSkipWord = async () => {
    if (!current || status === 'correct' || busyRef.current) return;
    busyRef.current = true;
    asmrAudio.playWoodTap(1);
    setCombo(0);
    try {
      await advanceToNext(correctCount, sessionPoints);
    } finally {
      busyRef.current = false;
    }
  };

  const handleRestart = () => {
    asmrAudio.playHoneyPlop();
    startedAtRef.current = Date.now();
    setIndex(0);
    setCombo(0);
    setSessionPoints(0);
    setCorrectCount(0);
    setStageSummary(null);
    setCompleted(false);
  };

  if (!words.length) {
    return (
      <div className="max-w-xl mx-auto text-center py-12 bg-white dark:bg-[#18251C] border border-[#DCE5D5] dark:border-[#2D4234] rounded-2xl p-8">
        <p className="text-[#516354] dark:text-[#A9BBA8] mb-4">No words are queued in your deck yet.</p>
        <button
          type="button"
          onClick={onBack}
          className="px-5 py-2.5 rounded-xl bg-[#E09114] text-white font-semibold text-sm cursor-pointer"
        >
          Back to Daily List
        </button>
      </div>
    );
  }

  if (completed) {
    return (
      <div className="max-w-xl mx-auto bg-white dark:bg-[#18251C] border border-[#DCE5D5] dark:border-[#2D4234] rounded-2xl p-8 text-center">
        <div className="w-16 h-16 mx-auto mb-4 rounded-full bg-[#E8F5EC] dark:bg-[#152E21] text-[#2A7D4F] dark:text-[#4ADE80] flex items-center justify-center">
          <Sparkles className="w-8 h-8" />
        </div>
        <h2 className="font-display text-2xl font-bold text-[#1C2B1E] dark:text-[#F2F7F0] mb-2">
          Flash Card Deck Complete!
        </h2>
        <p className="text-sm text-[#516354] dark:text-[#A9BBA8] mb-6">
          You listened and spelled your way through {words.length} meadow flashcards.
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
            <div className="text-xs font-medium text-[#2A7D4F] dark:text-[#4ADE80]">Words Spelled Right</div>
            <div className="font-mono text-2xl font-bold text-[#1C2B1E] dark:text-[#F2F7F0] tabular-nums mt-1">
              {correctCount} / {words.length}
            </div>
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-center gap-3">
          <button
            type="button"
            onClick={() => onSwitchMode('voice_bee')}
            className="px-5 py-3 rounded-xl bg-[#E09114] text-white font-semibold text-sm hover:bg-[#C27A0A] transition-colors cursor-pointer"
          >
            Test Aloud in Voice Bee
          </button>
          <button
            type="button"
            onClick={() => onSwitchMode('scramble')}
            className="px-5 py-3 rounded-xl bg-[#2A7D4F] text-white font-semibold text-sm hover:bg-[#226640] transition-colors cursor-pointer"
          >
            Play Letter Scramble
          </button>
          <button
            type="button"
            onClick={handleRestart}
            className="px-4 py-3 rounded-xl bg-[#F2F6EC] dark:bg-[#203025] text-[#1C2B1E] dark:text-[#F2F7F0] border border-[#DCE5D5] dark:border-[#2D4234] font-semibold text-sm hover:bg-[#E7EFE0] dark:hover:bg-[#293D2F] transition-colors cursor-pointer"
          >
            Play Again
          </button>
        </div>
      </div>
    );
  }

  const clueEntry = liveCurrent ?? current;
  const tierInfo = TIER_META[current.tier];
  const targetLen = spellingKey(current.word).length;
  const sentenceInfo = getExampleSentence(clueEntry);
  const historyInfo = formatWordHistory(clueEntry, { quizMode: true });
  const safeDefinition = maskSpellingLeak(clueEntry.definition, clueEntry.word, clueEntry.alternateSpellings);

  return (
    <div className="max-w-3xl mx-auto">
      <CelebrationPetals active={status === 'correct'} />

      {revisionContext && (
        <RevisionBanner
          revisionContext={revisionContext}
          currentWord={current}
          currentIndex={index}
          totalWords={words.length}
        />
      )}

      {/* Top HUD */}
      <div className="flex flex-wrap items-center justify-between gap-4 mb-5">
        <button
          type="button"
          onClick={onBack}
          className="inline-flex items-center gap-2 text-sm font-semibold text-[#516354] dark:text-[#A9BBA8] hover:text-[#1C2B1E] dark:hover:text-[#F2F7F0] cursor-pointer"
        >
          <ArrowLeft className="w-4 h-4" />
          <span>{revisionContext ? 'Exit Revision' : 'Back to Meadow'}</span>
        </button>

        <div className="flex items-center gap-3 text-sm text-[#516354] dark:text-[#A9BBA8]">
          <span className="font-medium text-[#1C2B1E] dark:text-[#F2F7F0]">Listen & Spell Flash Cards</span>
          <span aria-hidden="true">·</span>
          <span className="font-mono tabular-nums">
            Card {index + 1} / {words.length}
          </span>
          <span aria-hidden="true">·</span>
          <span className="font-mono font-semibold text-[#C27A0A] dark:text-[#F5B82E] tabular-nums">
            +{sessionPoints} pts
          </span>
          {combo >= 2 && (
            <>
              <span aria-hidden="true">·</span>
              <span className="font-mono font-semibold text-[#2A7D4F] dark:text-[#4ADE80] tabular-nums">
                {combo}x Combo
              </span>
            </>
          )}
        </div>
      </div>

      {/* Progress Bar */}
      <div className="w-full h-2.5 bg-[#E9F0E2] rounded-full overflow-hidden mb-5">
        <div
          className="h-full bg-[#2A7D4F] rounded-full transition-transform duration-300 origin-left"
          style={{ transform: `scaleX(${(index + 1) / words.length})` }}
        />
      </div>

      {/* Floating point celebration */}
      <div className="h-7 mb-2 flex items-center justify-center">
        {pointToast && (
          <span className="font-mono text-sm font-bold text-[#2A7D4F] dark:text-[#4ADE80] bg-[#E8F5EC] dark:bg-[#152E21] border border-[#A7D7B8] dark:border-[#2E6246] px-3 py-1 rounded-lg">
            {pointToast}
          </span>
        )}
      </div>

      {/* Tactile 3D Flip Card — Spelling stays hidden until solved */}
      <div className="perspective-1000 mb-6">
        <div
          className={`relative w-full min-h-[470px] transition-transform duration-500 transform-style-3d ${
            flipped ? 'rotate-y-180' : ''
          }`}
        >
          {/* FRONT FACE: Audio Pronunciation + Spell Entry */}
          <div className="absolute inset-0 backface-hidden overflow-y-auto bg-white dark:bg-[#18251C] border border-[#DCE5D5] dark:border-[#2D4234] rounded-2xl p-6 sm:p-8 flex flex-col justify-between shadow-[0_8px_24px_rgba(28,43,30,0.05)]">
            <div className="flex items-center justify-between text-xs text-[#516354] dark:text-[#A9BBA8]">
              <span>
                {[tierInfo.label, current.partOfSpeech, `${spellingKey(current.word).length} letters`, `+${tierInfo.basePoints} pts`].filter(Boolean).join(' · ')}
              </span>
              <Tooltip content="Flip card for definition, sentence & word history without showing the spelling">
                <button
                  type="button"
                  onClick={handleFlip}
                  className="inline-flex items-center gap-1.5 font-semibold text-[#1F6899] dark:text-[#7DD3FC] hover:underline cursor-pointer"
                >
                  <RotateCw className="w-3.5 h-3.5" />
                  <span>Flip for Clues</span>
                </button>
              </Tooltip>
            </div>

            <div className="my-auto py-4 text-center space-y-6">
              {/* Audio Pronouncer Buttons */}
              <div className="space-y-2">
                <p className="text-sm font-medium text-[#516354] dark:text-[#A9BBA8]">
                  Listen to the pronunciation and type how to spell the word
                </p>
                <div className="flex flex-wrap items-center justify-center gap-3 pt-1">
                  <Tooltip content="Play the spoken word at normal speed">
                    <button
                      type="button"
                      onClick={() => {
                        asmrAudio.playHoneyPlop();
                        speakWord(current.word);
                        inputRef.current?.focus();
                      }}
                      className="inline-flex items-center gap-2.5 px-6 py-3.5 min-h-[48px] rounded-2xl bg-[#E09114] text-white font-display font-bold text-base hover:bg-[#C27A0A] transition-colors cursor-pointer"
                    >
                      <Volume2 className="w-5 h-5" />
                      <span>Hear Pronunciation</span>
                    </button>
                  </Tooltip>

                  <Tooltip content="Hear every sound spoken slowly and clearly">
                    <button
                      type="button"
                      onClick={() => {
                        asmrAudio.playHoneyPlop();
                        speakWord(current.word, { slow: true });
                        inputRef.current?.focus();
                      }}
                      className="inline-flex items-center gap-2 px-4 py-3.5 min-h-[48px] rounded-2xl bg-[#F2F6EC] dark:bg-[#203025] text-[#1C2B1E] dark:text-[#F2F7F0] border border-[#DCE5D5] dark:border-[#2D4234] font-semibold text-sm hover:bg-[#E7EFE0] dark:hover:bg-[#293D2F] transition-colors cursor-pointer"
                    >
                      <Turtle className="w-4 h-4 text-[#2A7D4F] dark:text-[#4ADE80]" />
                      <span>Slow & Clear</span>
                    </button>
                  </Tooltip>
                </div>
              </div>

              {/* Letter Length Dots / Live Preview */}
              <div className="flex flex-wrap items-center justify-center gap-1.5" aria-hidden="true">
                {Array.from({ length: spellingKey(current.word).length }).map((_, i) => {
                  const ch = typed.trim()[i] || '';
                  return (
                    <span
                      key={i}
                      className={`w-9 h-10 sm:w-10 sm:h-11 rounded-lg font-display text-lg font-bold uppercase flex items-center justify-center transition-colors ${
                        status === 'correct'
                          ? 'bg-[#E8F5EC] dark:bg-[#152E21] border-2 border-[#2A7D4F] text-[#1C2B1E] dark:text-[#F2F7F0]'
                          : ch
                          ? 'bg-[#FEF5DF] dark:bg-[#2E2514] border border-[#E09114] text-[#1C2B1E] dark:text-[#F2F7F0]'
                          : 'bg-[#F2F6EC] dark:bg-[#203025] border border-dashed border-[#C7D4BF] dark:border-[#3A5442] text-transparent'
                      }`}
                    >
                      {ch || '_'}
                    </span>
                  );
                })}
              </div>

              {/* Spelling Input Form — locks in automatically on the final letter */}
              <form onSubmit={(e) => void handleSubmit(e)} className="max-w-md mx-auto space-y-3">
                <div>
                  <input
                    ref={inputRef}
                    type="text"
                    autoComplete="off"
                    autoCorrect="off"
                    autoCapitalize="none"
                    spellCheck={false}
                    disabled={status === 'correct'}
                    value={typed}
                    onChange={(e) => {
                      const clean = e.target.value.replace(/[^a-zA-Z]/g, '');
                      // If the previous attempt was full & wrong and the child types a new letter, start fresh
                      if (status === 'retry' && typed.length >= targetLen && clean.length > typed.length) {
                        const fresh = clean.slice(-1);
                        setTyped(fresh);
                        asmrAudio.playWoodTap(1);
                        setStatus('idle');
                        setFeedbackMsg('');
                        return;
                      }
                      const capped = clean.slice(0, targetLen);
                      setTyped(capped);
                      if (capped.length > typed.length) {
                        asmrAudio.playWoodTap(capped.length);
                      }
                      if (status === 'retry') {
                        setStatus('idle');
                        setFeedbackMsg('');
                      }
                    }}
                    placeholder="Type the spelling — locks in on the last letter..."
                    aria-label="Type the spelling of the spoken word"
                    className="w-full px-4 py-3.5 rounded-xl bg-[#FBFDF7] dark:bg-[#131E16] border-2 border-[#DCE5D5] dark:border-[#2D4234] font-display text-xl font-bold tracking-wide text-center text-[#1C2B1E] dark:text-[#F2F7F0] placeholder:text-[#8A998C] placeholder:font-sans placeholder:text-sm placeholder:font-normal focus:outline-none focus:border-[#2A7D4F]"
                  />
                </div>

                {feedbackMsg && (
                  <div className="space-y-2.5">
                    <div
                      className={`px-4 py-2.5 rounded-xl text-xs font-semibold border ${
                        status === 'correct'
                          ? 'bg-[#E8F5EC] dark:bg-[#152E21] border-[#A7D7B8] dark:border-[#2E6246] text-[#2A7D4F] dark:text-[#4ADE80]'
                          : 'bg-[#FCECE8] dark:bg-[#331B18] border-[#F2C3B7] dark:border-[#66332B] text-[#7F2D1D] dark:text-[#FCA5A5]'
                      }`}
                    >
                      {feedbackMsg}
                    </div>
                    {status === 'retry' && lastWrongAttempt && (
                      <SpellingDiffStrip
                        attempt={lastWrongAttempt}
                        targetWord={current.word}
                        revealCorrect={false}
                        compact
                      />
                    )}
                    {status === 'retry' && <MemoryTrickCard entry={current} quizSafe={true} />}
                  </div>
                )}
              </form>
            </div>

            <div className="flex items-center justify-between text-xs text-[#516354] dark:text-[#A9BBA8] pt-2 border-t border-[#EDF3E7] dark:border-[#24362A]">
              <span>Need a hint? Flip card for Definition, Sentence & Word History.</span>
              {attemptsOnWord >= 2 && status !== 'correct' && (
                <Tooltip content="Skip this word. No points for it, and your combo resets. It will come back for practice.">
                  <button
                    type="button"
                    onClick={() => void handleSkipWord()}
                    className="inline-flex items-center gap-1 font-semibold text-[#516354] dark:text-[#A9BBA8] hover:text-[#1C2B1E] dark:hover:text-[#F2F7F0] cursor-pointer whitespace-nowrap shrink-0 ml-2"
                  >
                    <SkipForward className="w-3.5 h-3.5" />
                    <span>Skip Word</span>
                  </button>
                </Tooltip>
              )}
            </div>
          </div>

          {/* BACK FACE: Clues Only (Definition, Masked Sentence, Masked Word History) */}
          <div className="absolute inset-0 backface-hidden rotate-y-180 bg-[#FBFDF7] dark:bg-[#131E16] border-2 border-[#C8DEC0] rounded-2xl p-6 sm:p-8 flex flex-col justify-between text-left shadow-[0_8px_24px_rgba(28,43,30,0.06)]">
            <div className="flex items-center justify-between border-b border-[#DCE5D5] dark:border-[#2D4234] pb-3">
              <div>
                <span className="font-display text-lg font-bold text-[#1C2B1E] dark:text-[#F2F7F0] mr-2">
                  Official Bee Clues
                </span>
                <span className="font-mono text-xs text-[#516354] dark:text-[#A9BBA8]">
                  {[clueEntry.partOfSpeech, `${spellingKey(current.word).length} letters`].filter(Boolean).join(' · ')}
                </span>
              </div>
              <button
                type="button"
                onClick={handleFlip}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#2A7D4F] text-white text-xs font-semibold hover:bg-[#226640] cursor-pointer"
              >
                <RotateCw className="w-3.5 h-3.5" />
                <span>Back to Spell</span>
              </button>
            </div>

            <div className="space-y-3 my-4">
              <div className="p-3.5 rounded-xl bg-white dark:bg-[#18251C] border border-[#DCE5D5] dark:border-[#2D4234]">
                <div className="flex items-center justify-between mb-1">
                  <span className="text-xs font-semibold text-[#2A7D4F] dark:text-[#4ADE80]">Definition</span>
                  <button
                    type="button"
                    disabled={!clueEntry.definition}
                    onClick={() => {
                      asmrAudio.playHoneyPlop();
                      speakText(clueEntry.definition);
                    }}
                    className="text-xs font-semibold text-[#2A7D4F] dark:text-[#4ADE80] hover:underline cursor-pointer disabled:hidden"
                  >
                    Listen
                  </button>
                </div>
                <p className="text-sm text-[#1C2B1E] dark:text-[#F2F7F0] leading-relaxed">
                  {safeDefinition || (
                    <span className="italic text-[#7B8B7D] dark:text-[#8CA38D]">
                      {liveLoading ? 'Looking up definition…' : 'Not found in online dictionaries right now.'}
                    </span>
                  )}
                </p>
              </div>

              <div className="p-3.5 rounded-xl bg-white dark:bg-[#18251C] border border-[#DCE5D5] dark:border-[#2D4234]">
                <div className="flex items-center justify-between mb-1">
                  <span className="text-xs font-semibold text-[#1F6899] dark:text-[#7DD3FC] flex items-center gap-1.5">
                    <MessageSquareQuote className="w-3.5 h-3.5" />
                    Word in a Sentence
                  </span>
                  <button
                    type="button"
                    onClick={() => {
                      asmrAudio.playHoneyPlop();
                      speakText(sentenceInfo.raw);
                    }}
                    className="text-xs font-semibold text-[#1F6899] dark:text-[#7DD3FC] hover:underline cursor-pointer"
                  >
                    Listen
                  </button>
                </div>
                <p className="text-sm text-[#1C2B1E] dark:text-[#F2F7F0] italic leading-relaxed">
                  {liveLoading && sentenceInfo.isFallback ? (
                    <span className="text-[#7B8B7D] dark:text-[#8CA38D]">Looking up a dictionary example sentence…</span>
                  ) : (
                    <>“{sentenceInfo.masked}”</>
                  )}
                </p>
              </div>

              <div className="p-3.5 rounded-xl bg-[#FEF5DF]/80 dark:bg-[#2E2514]/85 border border-[#EFE0B8] dark:border-[#5A461C]">
                <div className="flex items-center justify-between mb-1">
                  <span className="text-xs font-semibold text-[#8A5A0A] dark:text-[#FDE68A] flex items-center gap-1.5">
                    <History className="w-3.5 h-3.5" />
                    {historyInfo.heading}
                  </span>
                  <button
                    type="button"
                    disabled={!historyInfo.hasHistory}
                    onClick={() => {
                      asmrAudio.playHoneyPlop();
                      speakText(historyInfo.spokenText);
                    }}
                    className="text-xs font-semibold text-[#8A5A0A] dark:text-[#FDE68A] hover:underline cursor-pointer disabled:hidden"
                  >
                    Listen
                  </button>
                </div>
                <p className="text-sm text-[#3E2C0A] dark:text-[#FDE68A] leading-relaxed">
                  {historyInfo.hasHistory ? (
                    historyInfo.text
                  ) : (
                    <span className="italic text-[#7B8B7D] dark:text-[#8CA38D]">
                      {liveLoading ? 'Looking up word history…' : 'Not found in online dictionaries right now.'}
                    </span>
                  )}
                </p>
              </div>
            </div>

            <div className="flex items-center justify-between pt-2 border-t border-[#DCE5D5] dark:border-[#2D4234]">
              <button
                type="button"
                onClick={() => {
                  asmrAudio.playHoneyPlop();
                  speakWord(current.word);
                }}
                className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#C27A0A] dark:text-[#F5B82E] hover:underline cursor-pointer"
              >
                <Volume2 className="w-4 h-4" />
                <span>Hear Pronunciation Again</span>
              </button>
              <button
                type="button"
                onClick={handleFlip}
                className="text-xs font-semibold text-[#2A7D4F] dark:text-[#4ADE80] hover:underline cursor-pointer"
              >
                Flip back to enter spelling
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
