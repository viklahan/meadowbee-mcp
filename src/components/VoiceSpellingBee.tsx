import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  ArrowLeft,
  Check,
  Crown,
  Delete,
  Heart,
  Keyboard,
  Mic,
  MicOff,
  RotateCcw,
  Sparkles,
  Timer,
  Trophy,
} from 'lucide-react';
import type {
  ActiveRevisionContext,
  StageCompletionSummary,
  StageDefinition,
  WordEntry,
} from '../types';
import { useFamily } from '../context/FamilyContext';
import { ASSETS, TIER_META } from '../data/badgesAndRanks';
import { asmrAudio } from '../utils/asmrAudio';
import {
  createSpeechRecognizer,
  isSpeechRecognitionSupported,
  parseSpokenSpelling,
  speakWord,
  stopSpeaking,
} from '../utils/speechEngine';
import { WordCluePanel } from './WordCluePanel';
import { MemoryTrickCard } from './MemoryTrickCard';
import { SpellingDiffStrip } from './SpellingDiffStrip';
import { CelebrationPetals, StorybookImage } from './MeadowArtwork';
import { Tooltip } from './Tooltip';
import { StageResultBanner } from './StageResultBanner';
import { RevisionBanner } from './RevisionBanner';
import { isAcceptedSpelling, spellingKey } from '../utils/spelling';
import { formatWordHistory, getExampleSentence } from '../utils/clueSafety';
import { useLiveWordEntry } from '../hooks/useLiveWordEntry';

const STAGE_TIMER_SECONDS = 120;
const STAGE_MODE_BONUS = 10;
const MAX_STAGE_LETTERS = 32;

function formatClock(totalSeconds: number): string {
  const safe = Math.max(0, totalSeconds);
  const m = Math.floor(safe / 60);
  const s = safe % 60;
  return `${m}:${String(s).padStart(2, '0')}`;
}

const LETTER_ROWS = [
  ['q', 'w', 'e', 'r', 't', 'y', 'u', 'i', 'o', 'p'],
  ['a', 's', 'd', 'f', 'g', 'h', 'j', 'k', 'l'],
  ['z', 'x', 'c', 'v', 'b', 'n', 'm'],
];

interface VoiceSpellingBeeProps {
  words: WordEntry[];
  activeStage?: StageDefinition | null;
  revisionContext?: ActiveRevisionContext | null;
  onBack: () => void;
  onSwitchMode: (mode: 'flashcards' | 'scramble') => void;
  onNextStage?: () => void;
}

export const VoiceSpellingBee: React.FC<VoiceSpellingBeeProps> = ({
  words,
  activeStage = null,
  revisionContext = null,
  onBack,
  onSwitchMode,
  onNextStage,
}) => {
  const { recordWordAttempt, recordPracticeSession, recordStageCompletion, recentBadgeUnlock } = useFamily();
  const [index, setIndex] = useState(0);
  const [spelled, setSpelled] = useState('');
  const [rawTranscript, setRawTranscript] = useState('');
  const [isListening, setIsListening] = useState(false);
  const [micError, setMicError] = useState<string | null>(null);
  const [attemptsOnWord, setAttemptsOnWord] = useState(0);
  const [lastWrongAttempt, setLastWrongAttempt] = useState('');
  const [stageMode, setStageMode] = useState(false);
  const [showLetterPad, setShowLetterPad] = useState(false);
  const [timerEnabled, setTimerEnabled] = useState(true);
  const [secondsLeft, setSecondsLeft] = useState(STAGE_TIMER_SECONDS);
  const [combo, setCombo] = useState(0);
  const [sessionPoints, setSessionPoints] = useState(0);
  const [correctCount, setCorrectCount] = useState(0);
  const [bossHearts, setBossHearts] = useState(3);
  const [stageSummary, setStageSummary] = useState<StageCompletionSummary | null>(null);
  const [completed, setCompleted] = useState(false);
  const [feedback, setFeedback] = useState<{
    kind: 'idle' | 'success' | 'retry' | 'revealed';
    message: string;
    pointsText?: string;
  }>({ kind: 'idle', message: '' });

  const recognizerRef = useRef<ReturnType<typeof createSpeechRecognizer>>(null);
  const startedAtRef = useRef(Date.now());
  // Synchronous re-entry lock: state-based guards only update after the next render,
  // so a double-click / held Enter could otherwise score or advance twice.
  const busyRef = useRef(false);
  const inputSourceRef = useRef<'manual' | 'voice'>('manual');
  const cleanFirstTryIdsRef = useRef<Set<string>>(new Set());
  const nextWordBtnRef = useRef<HTMLButtonElement | null>(null);
  const spellingInputRef = useRef<HTMLInputElement | null>(null);
  const micSupported = isSpeechRecognitionSupported();
  const current = words[index];
  const { entry: liveCurrent } = useLiveWordEntry(current ?? null);

  const focusSpellingInput = useCallback(() => {
    if (completed || recentBadgeUnlock) return;
    if (feedback.kind === 'success' || feedback.kind === 'revealed') return;
    if (document.querySelector('[aria-modal="true"]')) return;
    spellingInputRef.current?.focus();
  }, [completed, feedback.kind, recentBadgeUnlock]);

  const stopListening = useCallback(() => {
    if (recognizerRef.current) {
      const rec = recognizerRef.current;
      // Detach first so a late result from this recognizer can't write into the next word.
      rec.onresult = null;
      rec.onerror = null;
      rec.onend = null;
      try {
        rec.abort();
      } catch {
        // Ignore already-stopped error
      }
      recognizerRef.current = null;
    }
    setIsListening(false);
  }, []);

  useEffect(() => {
    if (!current || completed) return;
    stopListening();
    setSpelled('');
    setRawTranscript('');
    setMicError(null);
    setAttemptsOnWord(0);
    setLastWrongAttempt('');
    setSecondsLeft(STAGE_TIMER_SECONDS);
    setFeedback({ kind: 'idle', message: '' });
    speakWord(current.word);
    return () => {
      stopListening();
      stopSpeaking();
    };
  }, [current, completed, stopListening]);

  const handleToggleStageMode = () => {
    if (feedback.kind === 'success' || feedback.kind === 'revealed') {
      setStageMode((prev) => !prev);
      return;
    }
    stopListening();
    asmrAudio.playWoodTap(4);
    setSpelled('');
    setRawTranscript('');
    setLastWrongAttempt('');
    setAttemptsOnWord(0);
    setSecondsLeft(STAGE_TIMER_SECONDS);
    setFeedback({ kind: 'idle', message: '' });
    setStageMode((prev) => !prev);
  };

  const handleToggleMic = () => {
    if (!current || feedback.kind === 'success') return;

    if (isListening) {
      stopListening();
      return;
    }

    stopSpeaking();
    setMicError(null);
    setRawTranscript('');

    const rec = createSpeechRecognizer({
      onStart: () => {
        asmrAudio.playMicReady();
        setIsListening(true);
      },
      onResult: (transcript, isFinal) => {
        setRawTranscript(transcript);
        const parsed = parseSpokenSpelling(transcript, current.word);
        if (parsed) {
          const maxLen = stageMode ? MAX_STAGE_LETTERS : spellingKey(current.word).length;
          const trimmed = parsed.slice(0, maxLen);
          inputSourceRef.current = 'voice';
          setSpelled(trimmed);
          asmrAudio.playWoodTap(trimmed.length);
          if (feedback.kind === 'retry') {
            setFeedback({ kind: 'idle', message: '' });
          }
          if (stageMode) {
            if (isFinal) stopListening();
          } else if (trimmed.length >= maxLen && (isFinal || isAcceptedSpelling(trimmed, current))) {
            stopListening();
          }
        }
      },
      onError: (code, friendlyMessage) => {
        if (code !== 'aborted' && friendlyMessage) {
          setMicError(friendlyMessage);
        }
        setIsListening(false);
      },
      onEnd: () => {
        setIsListening(false);
      },
    });

    if (!rec) {
      setMicError('This browser does not support voice recognition—use your keyboard in the box below!');
      return;
    }

    recognizerRef.current = rec;
    try {
      rec.start();
    } catch {
      setMicError('Could not start the microphone. Tap the box below to spell with your keyboard!');
      setIsListening(false);
    }
  };

  const handleNativeInputChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (!current || feedback.kind === 'success' || feedback.kind === 'revealed') return;
    const maxLen = stageMode ? MAX_STAGE_LETTERS : spellingKey(current.word).length;
    if (recognizerRef.current) stopListening();
    inputSourceRef.current = 'manual';

    const rawLetters = e.target.value.toLowerCase().replace(/[^a-z]/g, '');

    // If all boxes were full from a previous wrong try and the child starts typing a new letter,
    // start a fresh attempt cleanly with that letter instead of forcing them to clear first.
    if (feedback.kind === 'retry' && spelled.length >= maxLen && rawLetters.length > spelled.length) {
      const freshChar = rawLetters.slice(-1);
      asmrAudio.playWoodTap(0);
      setSpelled(freshChar);
      setFeedback({ kind: 'idle', message: '' });
      return;
    }

    const next = rawLetters.slice(0, maxLen);
    if (next !== spelled) {
      asmrAudio.playWoodTap(next.length > spelled.length ? next.length : 0);
      setSpelled(next);
    }
    if (feedback.kind === 'retry') {
      setFeedback({ kind: 'idle', message: '' });
    }
  };

  const handleAddLetter = useCallback(
    (char: string) => {
      if (!current || feedback.kind === 'success' || feedback.kind === 'revealed') return;
      const maxLen = stageMode ? MAX_STAGE_LETTERS : spellingKey(current.word).length;
      if (recognizerRef.current) stopListening();
      inputSourceRef.current = 'manual';

      // If all boxes were full from a wrong try, typing/tapping a new letter starts a fresh try smoothly
      if (feedback.kind === 'retry' && spelled.length >= maxLen) {
        asmrAudio.playWoodTap(0);
        setSpelled(char.toLowerCase());
        setFeedback({ kind: 'idle', message: '' });
        return;
      }

      if (spelled.length >= maxLen) return;
      asmrAudio.playWoodTap(spelled.length);
      setSpelled((prev) => prev + char.toLowerCase());
      if (feedback.kind === 'retry') {
        setFeedback({ kind: 'idle', message: '' });
      }
    },
    [current, feedback.kind, spelled.length, stageMode, stopListening]
  );

  const handleBackspace = useCallback(() => {
    if (feedback.kind === 'success' || feedback.kind === 'revealed') return;
    if (recognizerRef.current) stopListening();
    asmrAudio.playWoodTap(0);
    setSpelled((prev) => prev.slice(0, -1));
    if (feedback.kind === 'retry') {
      setFeedback({ kind: 'idle', message: '' });
    }
  }, [feedback.kind, stopListening]);

  const handleSubmitSpelling = useCallback(async () => {
    if (!current || !spelled.trim() || feedback.kind === 'success' || feedback.kind === 'revealed') return;
    if (busyRef.current) return;
    busyRef.current = true;
    stopListening();
    try {

    const cleaned = spelled.toLowerCase().replace(/[^a-z]/g, '');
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
        mode: 'voice_bee',
        firstTry,
        comboCount: nextCombo,
        submittedAnswer: cleaned,
        extraBonusPoints: stageMode ? STAGE_MODE_BONUS : 0,
      });

      const earned = res.award.totalPoints + res.dailyBonusAwarded;
      setCombo(nextCombo);
      setSessionPoints((p) => p + earned);
      setCorrectCount((c) => c + 1);
      const comebackTag = res.award.comebackBonus > 0 ? ` · +${res.award.comebackBonus} Comeback!` : '';
      const stageTag = stageMode ? ` · +${STAGE_MODE_BONUS} Stage Mode!` : '';
      setFeedback({
        kind: 'success',
        message: firstTry
          ? `Bravo! You spelled "${current.word}" right on the first try!`
          : `Awesome persistence! "${current.word}" is locked into your hive!`,
        pointsText:
          res.award.multiplier > 1
            ? `+${earned} pts · ${res.award.multiplier}x Combo!${stageTag}${comebackTag}`
            : `+${earned} pts${stageTag || comebackTag || ' (includes +5 Voice Bee bonus)'}`,
      });
    } else {
      asmrAudio.playGentleRetry();
      setCombo(0);
      setAttemptsOnWord((a) => a + 1);
      setLastWrongAttempt(cleaned);
      if (activeStage?.isBoss) {
        setBossHearts((h) => Math.max(0, h - 1));
      }
      await recordWordAttempt({
        entry: current,
        correct: false,
        mode: 'voice_bee',
        firstTry: false,
        comboCount: 0,
        submittedAnswer: cleaned,
      });

      if (stageMode) {
        // Real Bee Stage Mode gives 1 official attempt per word, then shows the full comparison
        setFeedback({
          kind: 'revealed',
          message: `Stage Mode (1 try): The official spelling is ${spellingKey(current.word).toUpperCase().split('').join(' - ')}${spellingKey(current.word) !== current.word.toLowerCase() ? ` ("${current.word}")` : ''}. It's saved in your Revision List!`,
        });
      } else {
        // Encouraging letter-count / starting hint without harsh red buzzer
        const startMatch = cleaned.startsWith(spellingKey(current.word)[0]);
        const hintMsg = !startMatch
          ? `Good try! Listen to the first sound again—this word starts with "${spellingKey(current.word)[0].toUpperCase()}".`
          : cleaned.length !== spellingKey(current.word).length
          ? `So close! "${cleaned}" has ${cleaned.length} letters, while our word has ${spellingKey(current.word).length} letters.`
          : `Almost there! Tap "Slow" to listen carefully to each syllable and try again.`;

        setFeedback({
          kind: 'retry',
          message: hintMsg,
        });
      }
    }
    } finally {
      busyRef.current = false;
    }
  }, [activeStage?.isBoss, attemptsOnWord, combo, current, feedback.kind, recordWordAttempt, spelled, stageMode, stopListening]);

  const handleStageTimeUp = useCallback(async () => {
    if (!current || feedback.kind !== 'idle' || busyRef.current) return;
    busyRef.current = true;
    stopListening();
    try {
      asmrAudio.playGentleRetry();
      const cleaned = spelled.toLowerCase().replace(/[^a-z]/g, '');
      setCombo(0);
      setAttemptsOnWord((a) => a + 1);
      setLastWrongAttempt(cleaned);
      if (activeStage?.isBoss) {
        setBossHearts((h) => Math.max(0, h - 1));
      }
      await recordWordAttempt({
        entry: current,
        correct: false,
        mode: 'voice_bee',
        firstTry: false,
        comboCount: 0,
        submittedAnswer: cleaned || '(time up)',
      });
      setFeedback({
        kind: 'revealed',
        message: `Time's up on the 2-minute stage clock! The official spelling is ${spellingKey(current.word).toUpperCase().split('').join(' - ')}.`,
      });
    } finally {
      busyRef.current = false;
    }
  }, [activeStage?.isBoss, current, feedback.kind, recordWordAttempt, spelled, stopListening]);

  // Real Bee Stage 2-minute countdown timer
  useEffect(() => {
    if (!stageMode || !timerEnabled || completed || !current || feedback.kind !== 'idle' || recentBadgeUnlock) {
      return;
    }
    const id = window.setInterval(() => {
      if (document.querySelector('[aria-modal="true"]')) return;
      setSecondsLeft((prev) => {
        if (prev <= 1) {
          void handleStageTimeUp();
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
    return () => window.clearInterval(id);
  }, [completed, current, feedback.kind, handleStageTimeUp, recentBadgeUnlock, stageMode, timerEnabled]);

  // Auto-lock & check in Practice Mode only (Stage Mode hides letter count, so child locks in manually)
  useEffect(() => {
    if (stageMode || !current || completed || feedback.kind !== 'idle') return;
    const targetLen = spellingKey(current.word).length;
    if (targetLen > 0 && spelled.length === targetLen && (!isListening || inputSourceRef.current === 'manual')) {
      void handleSubmitSpelling();
    }
  }, [completed, current, feedback.kind, handleSubmitSpelling, isListening, spelled.length, stageMode]);

  // Focus Next Word button when word completes, or focus native keyboard input on new words
  useEffect(() => {
    if (completed || recentBadgeUnlock) return;
    const raf = window.requestAnimationFrame(() => {
      if (document.querySelector('[aria-modal="true"]')) return;
      if (feedback.kind === 'success' || feedback.kind === 'revealed') {
        nextWordBtnRef.current?.focus();
      } else if (feedback.kind === 'idle' && !isListening) {
        spellingInputRef.current?.focus({ preventScroll: true });
      }
    });
    return () => window.cancelAnimationFrame(raf);
  }, [completed, current?.id, feedback.kind, isListening, recentBadgeUnlock]);

  // Physical keyboard support
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (completed || !current || recentBadgeUnlock) return;
      if (document.querySelector('[aria-modal="true"]')) return;
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) return;
      if (e.ctrlKey || e.metaKey || e.altKey) return;
      if (e.key === 'Enter') {
        if (e.target instanceof HTMLElement && e.target.closest('button, a, select, [role="button"]')) return;
        e.preventDefault();
        if (e.repeat) return;
        if (feedback.kind === 'success' || feedback.kind === 'revealed') {
          void handleNextWord();
        } else {
          void handleSubmitSpelling();
        }
        return;
      }
      if (e.key === 'Backspace') {
        e.preventDefault();
        handleBackspace();
        return;
      }
      if (/^[a-zA-Z]$/.test(e.key)) {
        e.preventDefault();
        if (e.repeat) return;
        handleAddLetter(e.key);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  });

  const handleRevealWord = () => {
    if (!current || busyRef.current) return;
    stopListening();
    asmrAudio.playPaperFlip();
    setCombo(0);
    setSpelled(spellingKey(current.word));
    setFeedback({
      kind: 'revealed',
      message: `This one was tricky! It's spelled ${spellingKey(current.word).toUpperCase().split('').join(' - ')}${spellingKey(current.word) !== current.word.toLowerCase() ? ` (written "${current.word}")` : ''}. It'll come back for practice soon.`,
    });
  };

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
        mode: 'voice_bee',
        wordsPracticed: words.length,
        correctCount,
        pointsEarned: sessionPoints,
        durationSec,
      });
      if (activeStage) {
        const summary = await recordStageCompletion({
          stage: activeStage,
          correctCount,
          totalCount: words.length,
        });
        setStageSummary(summary);
      }
      if (revisionContext) {
        revisionContext.onRoundComplete({
          wordsPracticed: words.length,
          correctCount,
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
    setCorrectCount(0);
    setBossHearts(3);
    setStageSummary(null);
    setCompleted(false);
  };

  if (!words.length) return null;

  if (completed) {
    return (
      <div className="max-w-xl mx-auto bg-white dark:bg-[#18251C] border border-[#DCE5D5] dark:border-[#2D4234] rounded-2xl p-8 text-center">
        <div className="w-20 h-20 mx-auto mb-4 rounded-full overflow-hidden border-2 border-[#E09114] bg-[#FEF5DF] dark:bg-[#2E2514]">
          <StorybookImage
            src={ASSETS.mascotZinnia}
            alt="Zinnia Bee cheering"
            className="w-full h-full object-cover"
          />
        </div>
        <h2 className="font-display text-2xl font-bold text-[#1C2B1E] dark:text-[#F2F7F0] mb-2">
          Voice Spelling Bee Round Complete!
        </h2>
        <p className="text-sm text-[#516354] dark:text-[#A9BBA8] mb-6">
          Zinnia Bee is buzzing with pride! You completed all {words.length} stage words.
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
            onClick={handleRestart}
            className="px-5 py-3 rounded-xl bg-[#E09114] text-white font-semibold text-sm hover:bg-[#C27A0A] transition-colors cursor-pointer"
          >
            Spell Another Round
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
            onClick={onBack}
            className="px-4 py-3 rounded-xl bg-[#F2F6EC] dark:bg-[#203025] text-[#1C2B1E] dark:text-[#F2F7F0] border border-[#DCE5D5] dark:border-[#2D4234] font-semibold text-sm hover:bg-[#E7EFE0] dark:hover:bg-[#293D2F] transition-colors cursor-pointer"
          >
            Back to Meadow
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

      {/* Top HUD */}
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
              {activeStage ? `Stage ${activeStage.number}: ${activeStage.title}` : 'Voice Spelling Bee'}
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
          {activeStage?.isBoss && (
            <>
              <span aria-hidden="true">·</span>
              <span className="inline-flex items-center gap-0.5" role="img" title="Honey Shield: each wrong try on a Boss stage costs a heart" aria-label={`Honey Shield: ${bossHearts} of 3 hearts`}>
                {[1, 2, 3].map((n) => (
                  <Heart
                    key={n}
                    className={`w-3.5 h-3.5 ${n <= bossHearts ? 'text-[#D95B43] dark:text-[#F27E66]' : 'text-[#DCE5D5]'}`}
                    fill={n <= bossHearts ? 'currentColor' : 'none'}
                  />
                ))}
              </span>
            </>
          )}
          {combo >= 2 && (
            <>
              <span aria-hidden="true">·</span>
              <span className="font-mono font-semibold text-[#2A7D4F] dark:text-[#4ADE80] tabular-nums" title="Words right in a row. 3 in a row = 1.5x points, 5 in a row = 2x!">
                {combo}x Combo
              </span>
            </>
          )}
        </div>
      </div>

      {/* Progress Bar */}
      <div className="w-full h-2.5 bg-[#E9F0E2] rounded-full overflow-hidden mb-6">
        <div
          className="h-full bg-[#2A7D4F] rounded-full transition-transform duration-300 origin-left"
          style={{ transform: `scaleX(${(index + 1) / words.length})` }}
        />
      </div>

      {/* Stage Card */}
      <div className="bg-white dark:bg-[#18251C] border border-[#DCE5D5] dark:border-[#2D4234] rounded-2xl p-6 sm:p-8 shadow-[0_8px_24px_rgba(28,43,30,0.04)]">
        {/* Pronouncer Header */}
        <div className="flex flex-col sm:flex-row items-center justify-between gap-4 mb-5">
          <div className="flex flex-col sm:flex-row items-center gap-4">
            <div
              className={`w-16 h-16 rounded-full overflow-hidden border-2 border-[#E5C97B] dark:border-[#7A5D24] bg-[#FEF5DF] dark:bg-[#2E2514] shrink-0 ${
                feedback.kind === 'success' ? 'scale-110' : 'animate-float-gentle'
              } transition-transform`}
            >
              <StorybookImage
                src={ASSETS.mascotZinnia}
                alt="Zinnia Bee pronouncer"
                className="w-full h-full object-cover"
              />
            </div>
            <div className="text-center sm:text-left">
              <h2 className="font-display text-xl font-bold text-[#1C2B1E] dark:text-[#F2F7F0]">
                {stageMode ? 'Real Bee Competition Stage' : 'Zinnia’s Meadow Stage'}
              </h2>
              <p className="text-xs text-[#516354] dark:text-[#A9BBA8]">
                {stageMode
                  ? `${tierInfo.label} · 1 official try · letter count hidden · +${STAGE_MODE_BONUS} pt Stage bonus`
                  : `${tierInfo.label} · +${tierInfo.basePoints + 5} pts (+${tierInfo.firstTryBonus} first-try bonus) · Say each letter clearly!`}
              </p>
            </div>
          </div>

          {/* Real Bee Stage Mode Toggle & Optional 2-Minute Clock */}
          <div className="flex flex-wrap items-center justify-center gap-2 shrink-0">
            <Tooltip content="Competition rules: hides letter-count boxes, 1 try per word, optional 2-minute Scripps timer, and +10 bonus pts">
              <button
                type="button"
                role="switch"
                aria-checked={stageMode}
                onClick={handleToggleStageMode}
                className={`inline-flex items-center gap-1.5 px-3 py-2 min-h-[38px] rounded-xl border text-xs font-semibold transition-colors cursor-pointer ${
                  stageMode
                    ? 'bg-[#FEF5DF] dark:bg-[#2E2514] border-[#E09114] text-[#8A5A0A] dark:text-[#FDE68A]'
                    : 'bg-[#F2F6EC] dark:bg-[#203025] border-[#DCE5D5] dark:border-[#2D4234] text-[#516354] dark:text-[#A9BBA8] hover:text-[#1C2B1E] dark:hover:text-[#F2F7F0]'
                }`}
              >
                <Trophy className="w-3.5 h-3.5 text-[#E09114]" />
                <span>Real Bee Stage</span>
                <span className="font-mono text-[10px] uppercase opacity-80">
                  {stageMode ? 'ON' : 'OFF'}
                </span>
              </button>
            </Tooltip>

            {stageMode && (
              <Tooltip content={timerEnabled ? 'Turn off the 2-minute stage clock' : 'Turn on the 2-minute stage clock'}>
                <button
                  type="button"
                  onClick={() => {
                    asmrAudio.playWoodTap(2);
                    setTimerEnabled((prev) => !prev);
                    setSecondsLeft(STAGE_TIMER_SECONDS);
                  }}
                  className={`inline-flex items-center gap-1.5 px-3 py-2 min-h-[38px] rounded-xl border font-mono text-xs font-bold tabular-nums cursor-pointer transition-colors ${
                    !timerEnabled
                      ? 'bg-[#F2F6EC] dark:bg-[#203025] border-[#DCE5D5] dark:border-[#2D4234] text-[#516354] dark:text-[#A9BBA8]'
                      : secondsLeft <= 15
                      ? 'bg-[#FCECE8] dark:bg-[#331B18] border-[#D95B43] text-[#A63A24] dark:text-[#FCA5A5]'
                      : secondsLeft <= 30
                      ? 'bg-[#FEF5DF] dark:bg-[#2E2514] border-[#E09114] text-[#8A5A0A] dark:text-[#FDE68A]'
                      : 'bg-white dark:bg-[#131E16] border-[#DCE5D5] dark:border-[#2D4234] text-[#1C2B1E] dark:text-[#F2F7F0]'
                  }`}
                >
                  <Timer className="w-3.5 h-3.5" />
                  <span>{timerEnabled ? formatClock(secondsLeft) : 'No Timer'}</span>
                </button>
              </Tooltip>
            )}
          </div>
        </div>

        {/* Official Pronouncer Clues (Pronunciation, Sentence, Word History, Definition) */}
        <WordCluePanel
          key={current.id}
          entry={current}
          quizMode={true}
          defaultOpenClue="none"
          hideLetterCount={stageMode}
        />

        {/* Live Spelled Letters Display (tap anywhere here to open the default device keyboard) */}
        <div
          className="my-7 cursor-text"
          onClick={focusSpellingInput}
        >
          {stageMode && feedback.kind !== 'revealed' ? (
            <div className="flex flex-wrap items-center justify-center gap-2 min-h-[64px]">
              {spelled.length === 0 ? (
                <div className="px-5 py-3.5 rounded-2xl bg-[#F2F6EC] dark:bg-[#203025] border-2 border-dashed border-[#C7D4BF] dark:border-[#3A5442] text-xs font-medium text-[#516354] dark:text-[#A9BBA8]">
                  Tap here to type — letter count is hidden in Real Bee Stage Mode
                </div>
              ) : (
                spelled.split('').map((ch, i) => {
                  const isSuccess = feedback.kind === 'success';
                  return (
                    <div
                      key={i}
                      className={`w-11 h-13 sm:w-12 sm:h-14 rounded-xl font-display text-2xl font-bold uppercase flex items-center justify-center transition-all duration-150 ${
                        isSuccess
                          ? 'bg-[#E8F5EC] dark:bg-[#152E21] border-2 border-[#2A7D4F] text-[#1C2B1E] dark:text-[#F2F7F0]'
                          : 'bg-[#FEF5DF] dark:bg-[#2E2514] border-2 border-[#E09114] text-[#1C2B1E] dark:text-[#F2F7F0]'
                      }`}
                    >
                      {ch}
                    </div>
                  );
                })
              )}
            </div>
          ) : (
            <div className="flex flex-wrap items-center justify-center gap-2 min-h-[64px]">
              {Array.from({ length: Math.max(spellingKey(current.word).length, spelled.length) }).map((_, i) => {
                const ch = spelled[i] || '';
                const isSuccess = feedback.kind === 'success';
                return (
                  <div
                    key={i}
                    className={`w-11 h-13 sm:w-12 sm:h-14 rounded-xl font-display text-2xl font-bold uppercase flex items-center justify-center transition-all duration-150 ${
                      ch
                        ? isSuccess
                          ? 'bg-[#E8F5EC] dark:bg-[#152E21] border-2 border-[#2A7D4F] text-[#1C2B1E] dark:text-[#F2F7F0]'
                          : 'bg-[#FEF5DF] dark:bg-[#2E2514] border-2 border-[#E09114] text-[#1C2B1E] dark:text-[#F2F7F0]'
                        : 'bg-[#F2F6EC] dark:bg-[#203025] border-2 border-dashed border-[#C7D4BF] dark:border-[#3A5442] text-transparent'
                    }`}
                  >
                    {ch || '_'}
                  </div>
                );
              })}
            </div>
          )}
          {rawTranscript && (
            <p className="text-center text-xs text-[#516354] dark:text-[#A9BBA8] mt-2" title="What the microphone heard. If it's wrong, edit it in the typing box below.">
              Heard: “{rawTranscript}”
            </p>
          )}
        </div>

        {/* Feedback Area */}
        {feedback.kind !== 'idle' && (
          <div className="max-w-xl mx-auto mb-6 space-y-3">
            <div
              className={`p-4 rounded-xl border text-center ${
                feedback.kind === 'success'
                  ? 'bg-[#E8F5EC] dark:bg-[#152E21] border-[#A7D7B8] dark:border-[#2E6246] text-[#1C2B1E] dark:text-[#F2F7F0]'
                  : feedback.kind === 'revealed'
                  ? 'bg-[#FEF5DF] dark:bg-[#2E2514] border-[#EFE0B8] dark:border-[#5A461C] text-[#5C3D05] dark:text-[#FDE68A]'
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
                  <div className="mt-3 pt-3 border-t border-[#C6E5D0] dark:border-[#28543C] text-left text-xs text-[#2B4230] dark:text-[#C6E5D0] space-y-1">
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
              />
            )}
            {(feedback.kind === 'revealed' || (feedback.kind === 'success' && attemptsOnWord > 0)) &&
              lastWrongAttempt && (
                <SpellingDiffStrip
                  attempt={lastWrongAttempt}
                  targetWord={current.word}
                  revealCorrect={true}
                />
              )}

            {feedback.kind === 'retry' && <MemoryTrickCard entry={current} quizSafe={true} />}
            {feedback.kind === 'revealed' && <MemoryTrickCard entry={current} compact />}
            {feedback.kind === 'success' && attemptsOnWord > 0 && (
              <MemoryTrickCard entry={current} compact />
            )}
          </div>
        )}

        {/* Voice Mic Button + Submit Controls */}
        {feedback.kind !== 'success' && feedback.kind !== 'revealed' ? (
          <div className="space-y-5">
            <div className="flex flex-wrap items-center justify-center gap-3">
              <Tooltip
                content={
                  isListening
                    ? 'Stop listening to the microphone'
                    : 'Speak each letter clearly (e.g., C - L - O - V - E - R)'
                }
              >
                <button
                  type="button"
                  onClick={handleToggleMic}
                  className={`inline-flex items-center gap-2.5 px-6 py-3.5 min-h-[52px] rounded-2xl font-display font-bold text-base transition-all cursor-pointer ${
                    isListening
                      ? 'bg-[#D95B43] text-white shadow-[0_0_0_6px_rgba(217,91,67,0.18)]'
                      : 'bg-[#2A7D4F] text-white hover:bg-[#226640]'
                  }`}
                >
                  {isListening ? <MicOff className="w-5 h-5" /> : <Mic className="w-5 h-5" />}
                  <span>
                    {isListening
                      ? 'Listening... Tap to Stop'
                      : micSupported
                      ? 'Tap & Spell Aloud'
                      : 'Voice Unavailable (Use Keyboard)'}
                  </span>
                </button>
              </Tooltip>

              {stageMode && (
                <button
                  type="button"
                  disabled={!spelled.trim()}
                  onClick={() => void handleSubmitSpelling()}
                  className="inline-flex items-center gap-2 px-6 py-3.5 min-h-[52px] rounded-2xl bg-[#E09114] text-white font-display font-bold text-base hover:bg-[#C27A0A] disabled:opacity-45 transition-colors cursor-pointer"
                >
                  <Check className="w-5 h-5" />
                  <span>Lock In Spelling</span>
                </button>
              )}

              {!stageMode && attemptsOnWord >= 3 && (
                <Tooltip content="Stuck? See the spelling and move on. This word will come back for practice.">
                  <button
                    type="button"
                    onClick={handleRevealWord}
                    className="inline-flex items-center gap-2 px-5 py-3.5 min-h-[52px] rounded-2xl bg-white dark:bg-[#18251C] border border-[#DCE5D5] dark:border-[#2D4234] text-[#1C2B1E] dark:text-[#F2F7F0] font-display font-bold text-base hover:bg-[#FEF5DF] dark:hover:bg-[#3A2E18] transition-colors cursor-pointer"
                  >
                    <Sparkles className="w-5 h-5 text-[#C27A0A] dark:text-[#F5B82E]" />
                    <span>Show Me the Word</span>
                  </button>
                </Tooltip>
              )}
            </div>

            {micError && (
              <p className="text-center text-xs text-[#8A5A0A] dark:text-[#FDE68A] bg-[#FEF5DF] dark:bg-[#2E2514] border border-[#EFE0B8] dark:border-[#5A461C] rounded-xl px-4 py-2.5 max-w-lg mx-auto">
                {micError}
              </p>
            )}

            {/* Native Device Keyboard Input (opens iOS / Android / desktop default keyboard directly) */}
            <form
              onSubmit={(e) => {
                e.preventDefault();
                void handleSubmitSpelling();
              }}
              className="p-4 rounded-2xl bg-[#F2F6EC] dark:bg-[#203025] border border-[#DCE5D5] dark:border-[#2D4234] space-y-3"
            >
              <div className="flex flex-wrap items-center justify-between gap-2 px-0.5">
                <label
                  htmlFor="voice-bee-spelling-input"
                  className="inline-flex items-center gap-1.5 text-xs font-medium text-[#516354] dark:text-[#A9BBA8]"
                >
                  <Keyboard className="w-3.5 h-3.5 text-[#2A7D4F] dark:text-[#4ADE80]" />
                  <span>
                    {stageMode
                      ? 'Type your spelling below, then press Enter or tap Lock In Spelling'
                      : 'Tap the box to open your keyboard — checks automatically on the last letter'}
                  </span>
                </label>
                <div className="flex items-center gap-2 shrink-0">
                  <Tooltip content={showLetterPad ? 'Hide the on-screen letter pad' : 'Show an optional on-screen letter pad'}>
                    <button
                      type="button"
                      aria-pressed={showLetterPad}
                      onClick={() => {
                        asmrAudio.playWoodTap(2);
                        setShowLetterPad((prev) => !prev);
                      }}
                      className={`inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border text-xs font-semibold cursor-pointer transition-colors ${
                        showLetterPad
                          ? 'bg-[#FEF5DF] dark:bg-[#2E2514] border-[#E09114] text-[#8A5A0A] dark:text-[#FDE68A]'
                          : 'bg-white dark:bg-[#18251C] border-[#DCE5D5] dark:border-[#2D4234] text-[#1C2B1E] dark:text-[#F2F7F0] hover:bg-[#FBFDF7] dark:hover:bg-[#1E2E23]'
                      }`}
                    >
                      <Keyboard className="w-3.5 h-3.5" />
                      <span>{showLetterPad ? 'Hide Pad' : 'Letter Pad'}</span>
                    </button>
                  </Tooltip>
                  <Tooltip content="Remove the last letter">
                    <button
                      type="button"
                      onClick={() => {
                        handleBackspace();
                        if (!showLetterPad) focusSpellingInput();
                      }}
                      className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-white dark:bg-[#18251C] border border-[#DCE5D5] dark:border-[#2D4234] text-xs font-semibold text-[#1C2B1E] dark:text-[#F2F7F0] hover:bg-[#FBFDF7] dark:hover:bg-[#1E2E23] cursor-pointer"
                    >
                      <Delete className="w-3.5 h-3.5" />
                      <span>Undo</span>
                    </button>
                  </Tooltip>
                  <Tooltip content="Clear all entered letters">
                    <button
                      type="button"
                      onClick={() => {
                        stopListening();
                        asmrAudio.playPaperFlip();
                        setSpelled('');
                        setRawTranscript('');
                        setFeedback({ kind: 'idle', message: '' });
                        if (!showLetterPad) focusSpellingInput();
                      }}
                      className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-white dark:bg-[#18251C] border border-[#DCE5D5] dark:border-[#2D4234] text-xs font-semibold text-[#1C2B1E] dark:text-[#F2F7F0] hover:bg-[#FBFDF7] dark:hover:bg-[#1E2E23] cursor-pointer"
                    >
                      <RotateCcw className="w-3.5 h-3.5" />
                      <span>Clear</span>
                    </button>
                  </Tooltip>
                </div>
              </div>

              <input
                ref={spellingInputRef}
                id="voice-bee-spelling-input"
                name="meadowbee-spelling-attempt"
                type="text"
                inputMode="text"
                enterKeyHint={stageMode ? 'done' : 'go'}
                autoComplete="off"
                autoCorrect="off"
                autoCapitalize="none"
                spellCheck={false}
                value={spelled}
                onChange={handleNativeInputChange}
                placeholder={
                  stageMode
                    ? 'Tap here and type the word…'
                    : `Tap here to type (${spellingKey(current.word).length} letters)…`
                }
                aria-label="Type your spelling"
                className="w-full px-4 py-3.5 min-h-[52px] rounded-xl bg-white dark:bg-[#18251C] border-2 border-[#C7D4BF] dark:border-[#3A5442] focus:border-[#E09114] dark:focus:border-[#F5B82E] focus:outline-none font-display text-lg sm:text-xl font-bold tracking-[0.2em] uppercase text-center text-[#1C2B1E] dark:text-[#F2F7F0] placeholder:tracking-normal placeholder:normal-case placeholder:font-sans placeholder:text-sm placeholder:font-medium placeholder:text-[#7A8C7D] dark:placeholder:text-[#8CA08E] transition-colors"
              />

              {showLetterPad && (
                <div className="space-y-2 pt-1">
                  {LETTER_ROWS.map((row, rIdx) => (
                    <div key={rIdx} className="flex items-center justify-center gap-1.5">
                      {row.map((letter) => (
                        <button
                          key={letter}
                          type="button"
                          onClick={() => handleAddLetter(letter)}
                          className="w-8 h-11 sm:w-11 sm:h-12 rounded-xl bg-white dark:bg-[#18251C] border border-[#D4DFCD] dark:border-[#2D4234] shadow-[0_2px_0_#CBD7C4] dark:shadow-[0_2px_0_#1D2E23] font-display text-base sm:text-lg font-bold uppercase text-[#1C2B1E] dark:text-[#F2F7F0] hover:bg-[#FEF5DF] dark:hover:bg-[#3A2E18] active:translate-y-0.5 transition-all cursor-pointer"
                        >
                          {letter}
                        </button>
                      ))}
                    </div>
                  ))}
                </div>
              )}
            </form>
          </div>
        ) : (
          <div className="flex justify-center">
            <button
              ref={nextWordBtnRef}
              type="button"
              onClick={() => void handleNextWord()}
              className="inline-flex items-center gap-2 px-7 py-3.5 rounded-xl bg-[#2A7D4F] text-white font-semibold text-base hover:bg-[#226640] focus:outline-none focus-visible:ring-4 focus-visible:ring-[#2A7D4F]/40 transition-colors cursor-pointer"
            >
              <Sparkles className="w-4 h-4" />
              <span>{index + 1 >= words.length ? 'See Round Summary' : 'Next Word'}</span>
            </button>
          </div>
        )}
      </div>
    </div>
  );
};
