import React from 'react';
import { RefreshCw } from 'lucide-react';

interface UpdatingSplashProps {
  currentBuild: number;
  targetBuild: number;
}

/**
 * Calm, Day/Night-aware pre-boot splash shown briefly when a newer MeadowBee build
 * is detected at launch, before the main app mounts.
 */
export const UpdatingSplash: React.FC<UpdatingSplashProps> = ({ currentBuild, targetBuild }) => {
  return (
    <div
      role="status"
      aria-live="polite"
      className="min-h-screen flex items-center justify-center bg-[#FBFDF7] dark:bg-[#111A14] text-[#1C2B1E] dark:text-[#F2F7F0] px-6 transition-colors duration-200"
    >
      <div className="w-full max-w-sm rounded-3xl bg-white dark:bg-[#18251C] border border-[#DCE5D5] dark:border-[#2D4234] shadow-sm p-8 text-center space-y-5">
        <div className="relative mx-auto w-20 h-20 flex items-center justify-center">
          <span
            aria-hidden="true"
            className="absolute inset-0 rounded-full border-2 border-[#E09114]/35 dark:border-[#F5B82E]/35 animate-ping"
          />
          <span className="relative w-16 h-16 rounded-full overflow-hidden bg-[#FDF5E2] ring-2 ring-[#D97706] dark:ring-[#F5B82E] shadow-sm">
            <img
              src="/assets/aistudio/MeadowBee_ee884594.png"
              alt="MeadowBee emblem"
              draggable={false}
              className="w-full h-full object-cover scale-[1.16] -translate-x-[0.6%] translate-y-[4%] select-none"
            />
          </span>
        </div>

        <div className="space-y-1.5">
          <h1 className="font-display text-2xl font-extrabold tracking-tight text-[#1C2B1E] dark:text-[#F2F7F0]">
            Updating MeadowBee…
          </h1>
          <p className="text-sm text-[#516354] dark:text-[#A9BBA8]">
            Getting the latest words and fixes ready
          </p>
        </div>

        <div className="inline-flex items-center gap-2 px-3 py-1.5 rounded-xl bg-[#FEF5DF] dark:bg-[#2E2514] border border-[#EFE0B8] dark:border-[#5A461C] text-xs font-mono font-semibold text-[#8A5A0A] dark:text-[#FDE68A] tabular-nums">
          <RefreshCw className="w-3.5 h-3.5 animate-spin" />
          <span>
            Build #{currentBuild} → Build #{targetBuild}
          </span>
        </div>
      </div>
    </div>
  );
};
