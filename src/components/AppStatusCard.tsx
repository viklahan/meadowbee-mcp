import React, { useState } from 'react';
import { BookOpen, CheckCircle2, CloudDownload, RefreshCw, Smartphone } from 'lucide-react';
import { APP_BUILD_NUMBER } from '../buildVersion';
import { useFamily } from '../context/FamilyContext';
import { retryOfficialListLoad } from '../data/officialListRemote';
import { TOTAL_WORD_COUNT } from '../data/wordBank';
import { useWordBank } from '../hooks/useWordBank';
import { forceCheckAndApplyUpdate, forceHardRefreshApp, getRunningBuildNumber } from '../utils/appUpdater';
import { asmrAudio } from '../utils/asmrAudio';

/**
 * Compact mobile- & desktop-friendly Build Version + Word List status card.
 * Shows exact Build #, local 4,075-word offline cache status, and one-tap buttons
 * to check for app updates or reload the official word list without losing progress.
 */
export const AppStatusCard: React.FC<{ className?: string }> = ({ className = '' }) => {
  const { user, emailVerified } = useFamily();
  const wordBank = useWordBank();

  const [updateBusy, setUpdateBusy] = useState(false);
  const [updateNote, setUpdateNote] = useState('');
  const [showHardRefresh, setShowHardRefresh] = useState(false);
  const [wordsBusy, setWordsBusy] = useState(false);
  const [wordsNote, setWordsNote] = useState('');

  const buildInfo =
    typeof __MEADOWBEE_BUILD__ !== 'undefined'
      ? __MEADOWBEE_BUILD__
      : { number: APP_BUILD_NUMBER, stamp: '', builtAt: '', shortSha: '' };
  const runningBuild = getRunningBuildNumber();
  const buildSuffix = buildInfo.shortSha ? ` · ${buildInfo.shortSha}` : buildInfo.stamp ? ` · ${buildInfo.stamp}` : '';

  const wordCountLabel =
    wordBank.status === 'loaded' && wordBank.info
      ? `${TOTAL_WORD_COUNT.toLocaleString()} words saved on this device`
      : wordBank.status === 'loading'
        ? 'Checking word list…'
        : wordBank.status === 'not-listed'
          ? `${TOTAL_WORD_COUNT.toLocaleString()} hand-written words (sign in with Google for 4,075)`
          : `${TOTAL_WORD_COUNT.toLocaleString()} hand-written words (official list not synced yet)`;

  const handleCheckUpdate = async () => {
    if (updateBusy) return;
    asmrAudio.playWoodTap(2);
    setUpdateBusy(true);
    setUpdateNote('');
    try {
      const result = await forceCheckAndApplyUpdate();
      if (result.status === 'updating') {
        setUpdateNote(`Updating to Build #${result.liveBuild}…`);
      } else if (result.status === 'up-to-date') {
        setUpdateNote(`Up to date — Build #${result.runningBuild} is the latest live build.`);
        setShowHardRefresh(true);
      } else {
        setUpdateNote('Offline right now — reconnect to check for updates.');
      }
    } finally {
      setUpdateBusy(false);
    }
  };

  const handleHardRefresh = async () => {
    if (updateBusy) return;
    asmrAudio.playWoodTap(2);
    setUpdateBusy(true);
    setUpdateNote('Refreshing app cache (your saved word list stays intact)…');
    await forceHardRefreshApp();
  };

  const handleReloadWords = async () => {
    if (wordsBusy || !user || !emailVerified) return;
    asmrAudio.playWoodTap(2);
    setWordsBusy(true);
    setWordsNote('');
    try {
      await retryOfficialListLoad(true);
      setWordsNote('Word list check complete.');
    } finally {
      setWordsBusy(false);
    }
  };

  return (
    <div
      className={`p-4 rounded-2xl bg-[#FBFDF7] dark:bg-[#131E16] border border-[#DCE5D5] dark:border-[#2D4234] space-y-3 ${className}`}
    >
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div className="space-y-1 min-w-0">
          <div className="flex items-center gap-2 text-xs font-display font-bold text-[#1C2B1E] dark:text-[#F2F7F0]">
            <Smartphone className="w-4 h-4 text-[#2A7D4F] dark:text-[#4ADE80] shrink-0" />
            <span>App Version &amp; Offline Word Bank</span>
          </div>
          <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 text-[11px] text-[#516354] dark:text-[#A9BBA8]">
            <span className="font-mono font-semibold tabular-nums text-[#1C2B1E] dark:text-[#F2F7F0]">
              Build #{runningBuild}
              {buildSuffix}
            </span>
            <span aria-hidden="true">·</span>
            <span className="inline-flex items-center gap-1">
              {wordBank.status === 'loaded' ? (
                <CheckCircle2 className="w-3.5 h-3.5 text-[#2A7D4F] dark:text-[#4ADE80] shrink-0" />
              ) : (
                <BookOpen className="w-3.5 h-3.5 text-[#C27A0A] dark:text-[#F5B82E] shrink-0" />
              )}
              <span>{wordCountLabel}</span>
            </span>
          </div>
        </div>
      </div>

      <div className="flex flex-wrap items-center gap-2">
        <button
          type="button"
          disabled={updateBusy}
          onClick={() => void handleCheckUpdate()}
          className="inline-flex items-center gap-1.5 px-3 py-2 min-h-[40px] rounded-xl bg-white dark:bg-[#18251C] border border-[#DCE5D5] dark:border-[#2D4234] text-xs font-semibold text-[#1C2B1E] dark:text-[#F2F7F0] hover:bg-[#FEF5DF] dark:hover:bg-[#2E2514] hover:border-[#EFE0B8] dark:hover:border-[#5A461C] disabled:opacity-55 cursor-pointer transition-colors"
        >
          <RefreshCw className={`w-3.5 h-3.5 text-[#C27A0A] dark:text-[#F5B82E] ${updateBusy ? 'animate-spin' : ''}`} />
          <span>{updateBusy ? 'Checking…' : 'Check for App Update'}</span>
        </button>

        {user && emailVerified && (
          <button
            type="button"
            disabled={wordsBusy}
            onClick={() => void handleReloadWords()}
            className="inline-flex items-center gap-1.5 px-3 py-2 min-h-[40px] rounded-xl bg-[#E8F5EC] dark:bg-[#152E21] border border-[#C6E5D0] dark:border-[#28543C] text-xs font-semibold text-[#2A7D4F] dark:text-[#4ADE80] hover:bg-[#D8EEDF] dark:hover:bg-[#1E3F2D] disabled:opacity-55 cursor-pointer transition-colors"
          >
            <CloudDownload className={`w-3.5 h-3.5 ${wordsBusy ? 'animate-bounce' : ''}`} />
            <span>{wordsBusy ? 'Syncing…' : 'Reload Word List'}</span>
          </button>
        )}

        {showHardRefresh && !updateBusy && (
          <button
            type="button"
            onClick={() => void handleHardRefresh()}
            className="text-[11px] font-medium text-[#516354] dark:text-[#A9BBA8] underline hover:text-[#1C2B1E] dark:hover:text-[#F2F7F0] cursor-pointer px-1"
          >
            Force refresh app cache
          </button>
        )}
      </div>

      {(updateNote || wordsNote) && (
        <p className="text-[11px] text-[#516354] dark:text-[#A9BBA8] leading-relaxed">
          {updateNote || wordsNote}
        </p>
      )}
    </div>
  );
};
