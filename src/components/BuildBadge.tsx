import React from 'react';
import { APP_BUILD_NUMBER } from '../buildVersion';

interface BuildBadgeProps {
  /** 'corner' floats subtly in the bottom-right corner on desktop; 'inline' fits cleanly inside a footer. */
  variant?: 'corner' | 'inline';
  className?: string;
}

export const BuildBadge: React.FC<BuildBadgeProps> = ({ variant = 'corner', className = '' }) => {
  const info =
    typeof __MEADOWBEE_BUILD__ !== 'undefined'
      ? __MEADOWBEE_BUILD__
      : { number: APP_BUILD_NUMBER, stamp: '', builtAt: '', shortSha: '' };

  const buildNum = info.number || APP_BUILD_NUMBER;
  const suffix = info.shortSha ? ` · ${info.shortSha}` : info.stamp ? ` · ${info.stamp}` : '';
  const label = `Build #${buildNum}${suffix}`;
  const title = info.builtAt ? `MeadowBee ${label} (built ${info.builtAt})` : `MeadowBee ${label}`;

  if (variant === 'inline') {
    return (
      <span
        title={title}
        className={`font-mono text-[10px] tabular-nums text-[#516354]/75 dark:text-[#A9BBA8]/70 print:hidden ${className}`}
      >
        {label}
      </span>
    );
  }

  return (
    <div
      aria-label={label}
      title={title}
      className={`fixed bottom-1.5 right-3 z-[60] hidden md:block pointer-events-none select-none font-mono text-[10px] tabular-nums text-[#516354]/80 dark:text-[#A9BBA8]/75 bg-[#FBFDF7]/90 dark:bg-[#111A14]/90 backdrop-blur-[2px] px-2 py-0.5 rounded-md border border-[#DCE5D5]/80 dark:border-[#2D4234]/80 print:hidden ${className}`}
    >
      {label}
    </div>
  );
};
