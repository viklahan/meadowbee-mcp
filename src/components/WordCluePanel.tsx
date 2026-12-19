import React, { useState } from 'react';
import { BookOpen, History, MessageSquareQuote, Turtle, Volume2 } from 'lucide-react';
import type { WordEntry } from '../types';
import { speakText, speakWord } from '../utils/speechEngine';
import { asmrAudio } from '../utils/asmrAudio';
import { Tooltip } from './Tooltip';
import { spellingKey } from '../utils/spelling';
import { formatWordHistory, getExampleSentence, maskSpellingLeak } from '../utils/clueSafety';
import { useLiveWordEntry } from '../hooks/useLiveWordEntry';

interface WordCluePanelProps {
  entry: WordEntry;
  /** When true (Voice Bee / Scramble), masks the target word inside clues & hides phonetic spelling */
  quizMode?: boolean;
  /** When true (Real Bee Stage competition mode), hides letter-count hint */
  hideLetterCount?: boolean;
  /** Which panels start expanded in quiz mode */
  defaultOpenClue?: 'none' | 'definition' | 'sentence' | 'history';
}

export const WordCluePanel: React.FC<WordCluePanelProps> = ({
  entry: rawEntry,
  quizMode = false,
  hideLetterCount = false,
  defaultOpenClue = 'none',
}) => {
  const { entry: liveEntry, loading: lookingUp } = useLiveWordEntry(rawEntry);
  const entry = liveEntry ?? rawEntry;
  const sentenceInfo = getExampleSentence(entry);
  const historyInfo = formatWordHistory(entry, { quizMode });
  const hasDefinition = entry.definition.trim() !== '';

  const defaultHasContent =
    defaultOpenClue === 'sentence'
      ? true
      : defaultOpenClue === 'history'
      ? historyInfo.hasHistory
      : defaultOpenClue === 'definition'
      ? hasDefinition
      : false;

  const [openClue, setOpenClue] = useState<'none' | 'definition' | 'sentence' | 'history'>(
    defaultHasContent ? defaultOpenClue : 'none'
  );
  const [speakingKind, setSpeakingKind] = useState<string | null>(null);

  const handleSpeak = (kind: string, text: string, slow = false) => {
    if (!text.trim()) return;
    asmrAudio.playHoneyPlop();
    setSpeakingKind(kind);
    if (kind === 'word' || kind === 'slow') {
      speakWord(text, {
        slow,
        onEnd: () => setSpeakingKind(null),
      });
      return;
    }
    speakText(text, {
      slow,
      onEnd: () => setSpeakingKind(null),
    });
  };

  const displaySentence = quizMode ? sentenceInfo.masked : sentenceInfo.raw;
  const displayDefinition = quizMode
    ? maskSpellingLeak(entry.definition, entry.word, entry.alternateSpellings)
    : entry.definition;

  const src = entry.clueSource;
  const NOT_YET = lookingUp
    ? 'Looking up dictionary & word history…'
    : src?.status === 'blocked'
    ? `Not in ${src.dictionary} or Wiktionary yet.`
    : src?.status === 'filled'
    ? `${src.dictionary} doesn't list this detail for the word.`
    : 'Not found in online dictionaries right now.';

  const withPos = (label: string) => (entry.partOfSpeech ? `${label} · ${entry.partOfSpeech}` : label);
  // In quiz mode, NEVER show phonetic pronunciation text (it reveals letters/spelling).
  const quizMetaParts = [
    entry.partOfSpeech,
    hideLetterCount ? 'Real Bee Stage · Letter count hidden' : `${spellingKey(entry.word).length} letters`,
  ].filter(Boolean);
  const missing = <span className="italic text-[#7B8B7D] dark:text-[#8CA38D]">{NOT_YET}</span>;
  const sourceHref =
    src?.dictionary === 'Merriam-Webster'
      ? `https://www.merriam-webster.com/dictionary/${encodeURIComponent(entry.word)}`
      : src?.dictionary === 'Wikipedia'
      ? `https://en.wikipedia.org/wiki/${encodeURIComponent(entry.word)}`
      : `https://en.wiktionary.org/wiki/${encodeURIComponent(entry.word)}`;

  if (!quizMode) {
    // Full study view (Word Bank details / revealed feedback)
    return (
      <div className="space-y-4">
        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            onClick={() => handleSpeak('word', entry.word, false)}
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-[#E09114] text-white font-semibold text-sm hover:bg-[#C27A0A] transition-colors cursor-pointer whitespace-nowrap shrink-0"
          >
            <Volume2 className="w-4 h-4" />
            <span>{speakingKind === 'word' ? 'Speaking...' : 'Hear Pronunciation'}</span>
          </button>
          <button
            type="button"
            onClick={() => handleSpeak('slow', entry.word, true)}
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-[#F2F6EC] dark:bg-[#203025] text-[#1C2B1E] dark:text-[#F2F7F0] border border-[#DCE5D5] dark:border-[#2D4234] font-medium text-sm hover:bg-[#E8F0DF] dark:hover:bg-[#293D2F] transition-colors cursor-pointer whitespace-nowrap shrink-0"
          >
            <Turtle className="w-4 h-4 text-[#2A7D4F] dark:text-[#4ADE80]" />
            <span>Slow & Clear</span>
          </button>
          {(entry.pronunciation || entry.syllables) && (
            <span className="font-mono text-sm text-[#516354] dark:text-[#A9BBA8] ml-1">
              {[entry.pronunciation && `/${entry.pronunciation}/`, entry.syllables].filter(Boolean).join(' · ')}
            </span>
          )}
        </div>

        <div className="grid gap-3 sm:grid-cols-2">
          <div className="p-4 rounded-xl bg-[#FBFDF7] dark:bg-[#131E16] border border-[#DCE5D5] dark:border-[#2D4234]">
            <div className="flex items-center justify-between mb-1.5">
              <span className="text-xs font-semibold text-[#516354] dark:text-[#A9BBA8] flex items-center gap-1.5">
                <BookOpen className="w-3.5 h-3.5 text-[#2A7D4F] dark:text-[#4ADE80]" />
                {withPos('Meaning')}
              </span>
            </div>
            <p className="text-sm text-[#1C2B1E] dark:text-[#F2F7F0] leading-relaxed">
              {hasDefinition ? entry.definition : missing}
            </p>
          </div>

          <div className="p-4 rounded-xl bg-[#FBFDF7] dark:bg-[#131E16] border border-[#DCE5D5] dark:border-[#2D4234]">
            <div className="flex items-center justify-between mb-1.5">
              <span className="text-xs font-semibold text-[#516354] dark:text-[#A9BBA8] flex items-center gap-1.5">
                <MessageSquareQuote className="w-3.5 h-3.5 text-[#1F6899] dark:text-[#7DD3FC]" />
                Word in a Sentence
              </span>
              <button
                type="button"
                onClick={() => handleSpeak('sentence', sentenceInfo.raw)}
                className="text-xs font-semibold text-[#1F6899] dark:text-[#7DD3FC] hover:underline cursor-pointer"
              >
                Listen
              </button>
            </div>
            <p className="text-sm text-[#1C2B1E] dark:text-[#F2F7F0] leading-relaxed italic">
              {lookingUp && sentenceInfo.isFallback ? (
                <span className="text-[#7B8B7D] dark:text-[#8CA38D]">Looking up a dictionary example sentence…</span>
              ) : (
                <>“{displaySentence}”</>
              )}
            </p>
          </div>
        </div>

        <div className="p-4 rounded-xl bg-[#FEF5DF]/65 dark:bg-[#2E2514]/85 border border-[#EFE0B8] dark:border-[#5A461C]">
          <div className="flex items-center justify-between mb-1.5">
            <span className="text-xs font-semibold text-[#8A5A0A] dark:text-[#FDE68A] flex items-center gap-1.5">
              <History className="w-3.5 h-3.5" />
              {historyInfo.heading}
            </span>
            {historyInfo.hasHistory && (
              <button
                type="button"
                onClick={() => handleSpeak('history', historyInfo.spokenText)}
                className="text-xs font-semibold text-[#8A5A0A] dark:text-[#FDE68A] hover:underline cursor-pointer"
              >
                Listen
              </button>
            )}
          </div>
          <p className="text-sm text-[#3E2C0A] dark:text-[#FDE68A] leading-relaxed">
            {historyInfo.hasHistory ? historyInfo.text : missing}
          </p>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-[#7B8B7D] dark:text-[#8CA38D]">
          <span>
            {src?.status === 'filled' ? (
              <>
                Clues from{' '}
                <a href={sourceHref} target="_blank" rel="noreferrer" className="underline">
                  {src.dictionary}
                </a>
                {src.headword && src.headword.toLowerCase() !== entry.word.toLowerCase()
                  ? ` (entry for “${src.headword}”)`
                  : ''}
              </>
            ) : lookingUp ? (
              'Fetching live dictionary & etymology…'
            ) : (
              'Explore more:'
            )}
          </span>
          <span className="flex items-center gap-3">
            <a
              href={`https://www.dictionary.com/browse/${encodeURIComponent(entry.word)}`}
              target="_blank"
              rel="noreferrer"
              className="underline hover:text-[#1C2B1E] dark:hover:text-[#F2F7F0]"
            >
              Dictionary.com
            </a>
            <a
              href={`https://en.wiktionary.org/wiki/${encodeURIComponent(entry.word)}`}
              target="_blank"
              rel="noreferrer"
              className="underline hover:text-[#1C2B1E] dark:hover:text-[#F2F7F0]"
            >
              Wiktionary
            </a>
          </span>
        </div>
      </div>
    );
  }

  // Official Spelling Bee Pronouncer Clue Bar for active testing
  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center justify-center gap-2">
        <Tooltip content="Hear the word spoken at normal speed">
          <button
            type="button"
            onClick={() => handleSpeak('word', entry.word, false)}
            className="inline-flex items-center gap-2 px-4 py-2.5 min-h-[44px] rounded-xl bg-[#E09114] text-white font-semibold text-sm hover:bg-[#C27A0A] transition-colors cursor-pointer whitespace-nowrap shrink-0"
          >
            <Volume2 className="w-4 h-4" />
            <span>{speakingKind === 'word' ? 'Speaking...' : 'Pronunciation'}</span>
          </button>
        </Tooltip>

        <Tooltip content="Hear the word spoken slowly and clearly">
          <button
            type="button"
            onClick={() => handleSpeak('slow', entry.word, true)}
            className="inline-flex items-center gap-2 px-3.5 py-2.5 min-h-[44px] rounded-xl bg-white dark:bg-[#18251C] text-[#1C2B1E] dark:text-[#F2F7F0] border border-[#DCE5D5] dark:border-[#2D4234] font-medium text-sm hover:bg-[#F2F6EC] dark:hover:bg-[#273B2D] transition-colors cursor-pointer whitespace-nowrap shrink-0"
          >
            <Turtle className="w-4 h-4 text-[#2A7D4F] dark:text-[#4ADE80]" />
            <span>Slow</span>
          </button>
        </Tooltip>

        <Tooltip content="Hear & read an example sentence (target word stays hidden)">
          <button
            type="button"
            onClick={() => {
              setOpenClue('sentence');
              handleSpeak('sentence', sentenceInfo.raw);
            }}
            className={`inline-flex items-center gap-2 px-3.5 py-2.5 min-h-[44px] rounded-xl border text-sm font-medium transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
              openClue === 'sentence'
                ? 'bg-[#E9F4FB] dark:bg-[#152836] border-[#9ECAE6] dark:border-[#326A91] text-[#1F6899] dark:text-[#7DD3FC]'
                : 'bg-white dark:bg-[#18251C] border-[#DCE5D5] dark:border-[#2D4234] text-[#1C2B1E] dark:text-[#F2F7F0] hover:bg-[#F2F6EC] dark:hover:bg-[#273B2D]'
            }`}
          >
            <MessageSquareQuote className="w-4 h-4" />
            <span>{speakingKind === 'sentence' ? 'Speaking...' : 'Use in Sentence'}</span>
          </button>
        </Tooltip>

        <Tooltip content={historyInfo.hasHistory ? 'Discover where this word came from in history' : NOT_YET}>
          <button
            type="button"
            disabled={!historyInfo.hasHistory}
            onClick={() => {
              const next = openClue === 'history' ? 'none' : 'history';
              setOpenClue(next);
              if (next === 'history') handleSpeak('history', historyInfo.spokenText);
            }}
            className={`inline-flex items-center gap-2 px-3.5 py-2.5 min-h-[44px] rounded-xl border text-sm font-medium transition-colors cursor-pointer whitespace-nowrap shrink-0 disabled:opacity-45 disabled:cursor-not-allowed ${
              openClue === 'history'
                ? 'bg-[#FEF5DF] dark:bg-[#2E2514] border-[#E5C97B] dark:border-[#7A5D24] text-[#8A5A0A] dark:text-[#FDE68A]'
                : 'bg-white dark:bg-[#18251C] border-[#DCE5D5] dark:border-[#2D4234] text-[#1C2B1E] dark:text-[#F2F7F0] hover:bg-[#F2F6EC] dark:hover:bg-[#273B2D]'
            }`}
          >
            <History className="w-4 h-4" />
            <span>Word History</span>
          </button>
        </Tooltip>

        <Tooltip content={hasDefinition ? 'Hear & read what the word means' : NOT_YET}>
          <button
            type="button"
            disabled={!hasDefinition}
            onClick={() => {
              const next = openClue === 'definition' ? 'none' : 'definition';
              setOpenClue(next);
              if (next === 'definition') {
                handleSpeak('definition', [entry.partOfSpeech, entry.definition].filter(Boolean).join('. '));
              }
            }}
            className={`inline-flex items-center gap-2 px-3.5 py-2.5 min-h-[44px] rounded-xl border text-sm font-medium transition-colors cursor-pointer whitespace-nowrap shrink-0 disabled:opacity-45 disabled:cursor-not-allowed ${
              openClue === 'definition'
                ? 'bg-[#E8F5EC] dark:bg-[#152E21] border-[#A7D7B8] dark:border-[#2E6246] text-[#2A7D4F] dark:text-[#4ADE80]'
                : 'bg-white dark:bg-[#18251C] border-[#DCE5D5] dark:border-[#2D4234] text-[#1C2B1E] dark:text-[#F2F7F0] hover:bg-[#F2F6EC] dark:hover:bg-[#273B2D]'
            }`}
          >
            <BookOpen className="w-4 h-4" />
            <span>Definition</span>
          </button>
        </Tooltip>
      </div>

      {/* Safe metadata line — hides phonetic spelling text so the word is never revealed */}
      <p className="text-center text-xs text-[#516354] dark:text-[#A9BBA8] font-mono">
        {quizMetaParts.join(' · ')}
      </p>

      {openClue !== 'none' && (
        <div className="max-w-xl mx-auto p-4 rounded-xl bg-[#FBFDF7] dark:bg-[#131E16] border border-[#DCE5D5] dark:border-[#2D4234] text-left">
          {openClue === 'sentence' && (
            <div>
              <div className="flex items-center justify-between mb-1">
                <span className="text-xs font-semibold text-[#1F6899] dark:text-[#7DD3FC]">
                  Word in a Sentence
                </span>
                <button
                  type="button"
                  onClick={() => handleSpeak('sentence', sentenceInfo.raw)}
                  className="text-xs font-semibold text-[#1F6899] dark:text-[#7DD3FC] hover:underline cursor-pointer"
                >
                  Listen again
                </button>
              </div>
              <p className="text-sm text-[#1C2B1E] dark:text-[#F2F7F0] leading-relaxed">
                {lookingUp && sentenceInfo.isFallback ? (
                  <span className="italic text-[#7B8B7D] dark:text-[#8CA38D]">
                    Looking up a dictionary example sentence…
                  </span>
                ) : (
                  <>“{displaySentence}”</>
                )}
              </p>
            </div>
          )}
          {openClue === 'history' && (
            <div>
              <div className="flex items-center justify-between mb-1">
                <span className="text-xs font-semibold text-[#8A5A0A] dark:text-[#FDE68A]">
                  {historyInfo.heading}
                </span>
                <button
                  type="button"
                  onClick={() => handleSpeak('history', historyInfo.spokenText)}
                  className="text-xs font-semibold text-[#8A5A0A] dark:text-[#FDE68A] hover:underline cursor-pointer"
                >
                  Listen again
                </button>
              </div>
              <p className="text-sm text-[#1C2B1E] dark:text-[#F2F7F0] leading-relaxed">{historyInfo.text}</p>
            </div>
          )}
          {openClue === 'definition' && (
            <div>
              <div className="flex items-center justify-between mb-1">
                <span className="text-xs font-semibold text-[#2A7D4F] dark:text-[#4ADE80]">
                  {withPos('Definition')}
                </span>
                <button
                  type="button"
                  onClick={() =>
                    handleSpeak('definition', [entry.partOfSpeech, entry.definition].filter(Boolean).join('. '))
                  }
                  className="text-xs font-semibold text-[#2A7D4F] dark:text-[#4ADE80] hover:underline cursor-pointer"
                >
                  Listen again
                </button>
              </div>
              <p className="text-sm text-[#1C2B1E] dark:text-[#F2F7F0] leading-relaxed">{displayDefinition}</p>
            </div>
          )}
        </div>
      )}
    </div>
  );
};
