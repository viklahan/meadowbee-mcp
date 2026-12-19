import React, { useEffect, useMemo, useState } from 'react';
import { CheckCircle2, Sparkles, Trophy, Turtle, Volume2 } from 'lucide-react';
import { useFamily } from '../context/FamilyContext';
import { useWordBank } from '../hooks/useWordBank';
import { useLiveWordEntry } from '../hooks/useLiveWordEntry';
import { getTodayDateKey, TIER_META } from '../data/badgesAndRanks';
import {
  loadWordOfDayState,
  pickWordOfTheDay,
  saveWordOfDayAttempt,
  WORD_OF_THE_DAY_BONUS,
  type WordOfDayState,
} from '../utils/wordOfTheDay';
import { isAcceptedSpelling, spellingKey } from '../utils/spelling';
import { getExampleSentence, maskSpellingLeak } from '../utils/clueSafety';
import { speakText, speakWord } from '../utils/speechEngine';
import { asmrAudio } from '../utils/asmrAudio';
import { ChildAvatarIcon } from './MeadowArtwork';
import { SpellingDiffStrip } from './SpellingDiffStrip';

export const FamilyWordOfDayCard: React.FC = () => {
  const { user, activeChild, childrenList, recordWordAttempt } = useFamily();
  const { version: wordBankVersion } = useWordBank();
  const todayKey = getTodayDateKey();
  const familyKey = user?.uid || 'local';

  const baseWord = useMemo(() => pickWordOfTheDay(todayKey), [todayKey, wordBankVersion]);
  const { entry: liveWord } = useLiveWordEntry(baseWord);
  const entry = liveWord ?? baseWord;

  const [wotdState, setWotdState] = useState<WordOfDayState>(() =>
    entry
      ? loadWordOfDayState(familyKey, todayKey, entry.id)
      : { dateKey: todayKey, wordId: '', results: {} }
  );
  const [typed, setTyped] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [showSentence, setShowSentence] = useState(false);
  const [feedback, setFeedback] = useState<{
    kind: 'idle' | 'success' | 'retry';
    message: string;
    lastWrong?: string;
  }>({ kind: 'idle', message: '' });

  useEffect(() => {
    if (!entry) return;
    setWotdState(loadWordOfDayState(familyKey, todayKey, entry.id));
    setTyped('');
    setShowSentence(false);
    setFeedback({ kind: 'idle', message: '' });
  }, [entry?.id, familyKey, todayKey, activeChild.id]);

  if (!entry) return null;

  const myResult = wotdState.results[activeChild.id];
  const alreadySolved = Boolean(myResult?.solved);
  const targetLen = spellingKey(entry.word).length;
  const sentenceInfo = getExampleSentence(entry);
  const safeDefinition = maskSpellingLeak(entry.definition, entry.word, entry.alternateSpellings);
  const tierMeta = TIER_META[entry.tier];

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (alreadySolved || submitting) return;
    const cleaned = typed.trim().toLowerCase().replace(/[^a-z]/g, '');
    if (!cleaned) return;
    setSubmitting(true);
    try {
      const correct = isAcceptedSpelling(cleaned, entry);
      const prevAttempts = myResult?.attempts ?? 0;
      const nextAttempts = prevAttempts + 1;

      if (correct) {
        asmrAudio.playBadgeFanfare();
        await recordWordAttempt({
          entry,
          correct: true,
          mode: 'flashcards',
          firstTry: prevAttempts === 0,
          comboCount: 1,
          submittedAnswer: cleaned,
          extraBonusPoints: WORD_OF_THE_DAY_BONUS,
        });
        const updated = saveWordOfDayAttempt(familyKey, todayKey, entry.id, {
          childId: activeChild.id,
          childName: activeChild.name,
          avatarId: activeChild.avatarId,
          solved: true,
          attempts: nextAttempts,
          lastAnswer: cleaned,
          completedAtMs: Date.now(),
        });
        setWotdState(updated);
        setFeedback({
          kind: 'success',
          message: `Woohoo! You nailed today’s Family Word (“${entry.word}”) for +${WORD_OF_THE_DAY_BONUS} bonus pts!`,
        });
      } else {
        asmrAudio.playGentleRetry();
        await recordWordAttempt({
          entry,
          correct: false,
          mode: 'flashcards',
          firstTry: false,
          comboCount: 0,
          submittedAnswer: cleaned,
        });
        const updated = saveWordOfDayAttempt(familyKey, todayKey, entry.id, {
          childId: activeChild.id,
          childName: activeChild.name,
          avatarId: activeChild.avatarId,
          solved: false,
          attempts: nextAttempts,
          lastAnswer: cleaned,
          completedAtMs: Date.now(),
        });
        setWotdState(updated);
        setFeedback({
          kind: 'retry',
          message: 'Not quite yet — listen slowly or check the sentence clue and try again!',
          lastWrong: cleaned,
        });
      }
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <section className="bg-gradient-to-br from-[#FEF5DF]/80 via-white to-[#F2F6EC]/70 dark:from-[#2A2213] dark:via-[#18251C] dark:to-[#15241A] border border-[#EFE0B8] dark:border-[#5A461C] rounded-2xl p-5 sm:p-6 space-y-4">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="space-y-1">
          <div className="inline-flex items-center gap-1.5 text-xs font-bold text-[#9A5B06] dark:text-[#F5B82E]">
            <Trophy className="w-4 h-4" />
            <span>Family Word of the Day · +{WORD_OF_THE_DAY_BONUS} Bonus Pts</span>
          </div>
          <h2 className="font-display text-lg sm:text-xl font-extrabold text-[#1C2B1E] dark:text-[#F2F7F0]">
            {alreadySolved
              ? `Today’s Word Solved: “${entry.word}”`
              : `Can ${activeChild.name} spell today’s shared family word?`}
          </h2>
          <p className="text-xs text-[#516354] dark:text-[#A9BBA8]">
            {tierMeta.label} · {targetLen} letters
            {entry.partOfSpeech ? ` · ${entry.partOfSpeech}` : ''} — every sibling gets to try once today!
          </p>
        </div>

        {/* Sibling Check-in Strip */}
        <div className="flex flex-wrap items-center gap-2">
          {childrenList.map((child) => {
            const res = wotdState.results[child.id];
            const solved = Boolean(res?.solved);
            return (
              <div
                key={child.id}
                className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl border text-xs font-semibold ${
                  solved
                    ? 'bg-[#E8F5EC] dark:bg-[#152E21] border-[#A7D7B8] dark:border-[#2E6246] text-[#2A7D4F] dark:text-[#4ADE80]'
                    : 'bg-white/80 dark:bg-[#18251C]/80 border-[#DCE5D5] dark:border-[#2D4234] text-[#516354] dark:text-[#A9BBA8]'
                }`}
              >
                <ChildAvatarIcon avatarId={child.avatarId} size="sm" />
                <span>{child.name}</span>
                {solved ? (
                  <CheckCircle2 className="w-3.5 h-3.5 text-[#2A7D4F] dark:text-[#4ADE80]" />
                ) : (
                  <span className="text-[10px] opacity-75">Ready</span>
                )}
              </div>
            );
          })}
        </div>
      </div>

      {alreadySolved ? (
        <div className="p-4 rounded-xl bg-white/90 dark:bg-[#18251C] border border-[#C6E5D0] dark:border-[#28543C] flex flex-wrap items-center justify-between gap-3">
          <div className="space-y-1 min-w-0 flex-1">
            <div className="flex items-center gap-2 text-sm font-bold text-[#2A7D4F] dark:text-[#4ADE80]">
              <Sparkles className="w-4 h-4 shrink-0" />
              <span>
                {feedback.message ||
                  `${activeChild.name} earned the +${WORD_OF_THE_DAY_BONUS} pt Family Bonus today!`}
              </span>
            </div>
            {entry.definition && (
              <p className="text-xs text-[#516354] dark:text-[#A9BBA8]">
                <strong className="text-[#1C2B1E] dark:text-[#F2F7F0]">{entry.word}:</strong>{' '}
                {entry.definition}
              </p>
            )}
          </div>
          <button
            type="button"
            onClick={() => {
              asmrAudio.playHoneyPlop();
              speakWord(entry.word);
            }}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#FEF5DF] dark:bg-[#2E2514] text-[#9A5B06] dark:text-[#F5B82E] text-xs font-bold hover:bg-[#FCEBBF] cursor-pointer shrink-0"
          >
            <Volume2 className="w-4 h-4" />
            <span>Hear Word</span>
          </button>
        </div>
      ) : (
        <div className="space-y-3">
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => {
                asmrAudio.playHoneyPlop();
                speakWord(entry.word);
              }}
              className="inline-flex items-center gap-1.5 px-4 py-2.5 min-h-[42px] rounded-xl bg-[#E09114] text-white text-xs font-bold hover:bg-[#C27A0A] cursor-pointer"
            >
              <Volume2 className="w-4 h-4" />
              <span>Hear Today’s Word</span>
            </button>
            <button
              type="button"
              onClick={() => {
                asmrAudio.playHoneyPlop();
                speakWord(entry.word, { slow: true });
              }}
              className="inline-flex items-center gap-1.5 px-3.5 py-2.5 min-h-[42px] rounded-xl bg-white dark:bg-[#18251C] border border-[#DCE5D5] dark:border-[#2D4234] text-xs font-semibold text-[#1C2B1E] dark:text-[#F2F7F0] hover:bg-[#F2F6EC] dark:hover:bg-[#203025] cursor-pointer"
            >
              <Turtle className="w-4 h-4 text-[#2A7D4F] dark:text-[#4ADE80]" />
              <span>Slow</span>
            </button>
            <button
              type="button"
              onClick={() => {
                asmrAudio.playPaperFlip();
                setShowSentence((s) => !s);
                speakText(sentenceInfo.raw);
              }}
              className="inline-flex items-center gap-1.5 px-3.5 py-2.5 min-h-[42px] rounded-xl bg-white dark:bg-[#18251C] border border-[#DCE5D5] dark:border-[#2D4234] text-xs font-semibold text-[#1F6899] dark:text-[#7DD3FC] hover:bg-[#E9F4FB] dark:hover:bg-[#152836] cursor-pointer"
            >
              <span>Use in Sentence</span>
            </button>
          </div>

          {(safeDefinition || showSentence) && (
            <div className="p-3 rounded-xl bg-white/85 dark:bg-[#18251C]/90 border border-[#DCE5D5] dark:border-[#2D4234] text-xs text-[#516354] dark:text-[#A9BBA8] space-y-1">
              {safeDefinition && (
                <div>
                  <strong className="text-[#1C2B1E] dark:text-[#F2F7F0]">Clue:</strong> {safeDefinition}
                </div>
              )}
              {showSentence && (
                <div className="italic text-[#1F6899] dark:text-[#7DD3FC]">
                  “{sentenceInfo.masked}”
                </div>
              )}
            </div>
          )}

          <form onSubmit={(e) => void handleSubmit(e)} className="flex flex-wrap items-center gap-2">
            <input
              type="text"
              autoComplete="off"
              autoCorrect="off"
              autoCapitalize="none"
              spellCheck={false}
              value={typed}
              onChange={(e) => {
                setTyped(e.target.value.replace(/[^a-zA-Z]/g, ''));
                if (feedback.kind === 'retry') {
                  setFeedback({ kind: 'idle', message: '' });
                }
              }}
              placeholder={`Type the ${targetLen}-letter word…`}
              aria-label="Spell today's Family Word of the Day"
              className="flex-1 min-w-[180px] px-3.5 py-2.5 min-h-[44px] rounded-xl bg-white dark:bg-[#131E16] border border-[#DCE5D5] dark:border-[#2D4234] text-base font-display font-bold tracking-wide text-[#1C2B1E] dark:text-[#F2F7F0] placeholder:font-sans placeholder:text-xs placeholder:font-normal focus:outline-none focus:border-[#E09114]"
            />
            <button
              type="submit"
              disabled={!typed.trim() || submitting}
              className="px-5 py-2.5 min-h-[44px] rounded-xl bg-[#2A7D4F] text-white font-display font-bold text-xs hover:bg-[#226640] disabled:opacity-50 cursor-pointer shrink-0"
            >
              {submitting ? 'Checking…' : 'Check Answer'}
            </button>
          </form>

          {feedback.kind === 'retry' && (
            <div className="space-y-2">
              <p className="text-xs font-semibold text-[#A63A24] dark:text-[#FCA5A5]">
                {feedback.message}
              </p>
              {feedback.lastWrong && (
                <SpellingDiffStrip
                  attempt={feedback.lastWrong}
                  targetWord={entry.word}
                  revealCorrect={false}
                  compact
                />
              )}
            </div>
          )}
        </div>
      )}
    </section>
  );
};
