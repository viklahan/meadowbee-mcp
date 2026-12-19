import React, { useState } from 'react';
import { RefreshCw } from 'lucide-react';
import { OFFICIAL_LIST_YEAR } from '../data/officialList';
import { retryOfficialListLoad } from '../data/officialListRemote';
import { useWordBank } from '../hooks/useWordBank';

/**
 * Explains why the official list isn't showing and offers a one-tap retry when offline.
 * Renders nothing when the official 4,075-word list is already loaded.
 */
export const OfficialListNotice: React.FC<{ className?: string }> = ({ className = '' }) => {
  const { status } = useWordBank();
  const [retrying, setRetrying] = useState(false);

  const handleRetry = async () => {
    if (retrying) return;
    setRetrying(true);
    try {
      await retryOfficialListLoad(true);
    } finally {
      setRetrying(false);
    }
  };

  if (status === 'not-listed') {
    return (
      <p className={`text-xs text-[#516354] dark:text-[#A9BBA8] leading-relaxed ${className}`}>
        The official {OFFICIAL_LIST_YEAR} <em>Words of the Champions</em> list is available to anyone signed in with a
        verified Google account. Sign out and sign back in with Google to download it once to this device.
      </p>
    );
  }
  if (status === 'offline') {
    return (
      <div className={`flex flex-wrap items-center gap-2 text-xs text-[#516354] dark:text-[#A9BBA8] leading-relaxed ${className}`}>
        <span>
          Couldn&apos;t download the official {OFFICIAL_LIST_YEAR} list right now, and this device has no saved copy yet.
          Practising with the 90 hand-written words until you&apos;re online.
        </span>
        <button
          type="button"
          disabled={retrying}
          onClick={() => void handleRetry()}
          className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-[#FEF5DF] dark:bg-[#2E2514] border border-[#EFE0B8] dark:border-[#5A461C] text-[11px] font-semibold text-[#8A5A0A] dark:text-[#FDE68A] hover:bg-[#FCEBBF] dark:hover:bg-[#46371B] disabled:opacity-55 cursor-pointer"
        >
          <RefreshCw className={`w-3 h-3 ${retrying ? 'animate-spin' : ''}`} />
          <span>{retrying ? 'Downloading…' : 'Retry 4,075-Word Download'}</span>
        </button>
      </div>
    );
  }
  return null;
};
