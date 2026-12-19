import React, { useState } from 'react';
import type { BadgeDefinition } from '../types';
import { ASSETS } from '../data/badgesAndRanks';

/** Resilient storybook image with graceful CSS fallback (Zero-Broken-Image Policy) */
export const StorybookImage: React.FC<{
  src: string;
  alt: string;
  className?: string;
  fallbackLabel?: string;
}> = ({ src, alt, className = '', fallbackLabel }) => {
  const [failed, setFailed] = useState(false);

  if (failed) {
    return (
      <div
        className={`flex items-center justify-center bg-[#FEF5DF] text-[#8A5A0A] font-display font-semibold text-sm ${className}`}
        role="img"
        aria-label={alt}
      >
        <span>{fallbackLabel || alt}</span>
      </div>
    );
  }

  return (
    <img
      src={src}
      alt={alt}
      referrerPolicy="no-referrer"
      onError={() => setFailed(true)}
      className={className}
    />
  );
};

/** Cute storybook animal avatar SVGs for child profiles */
export const ChildAvatarIcon: React.FC<{
  avatarId: string;
  size?: 'sm' | 'md' | 'lg';
}> = ({ avatarId, size = 'md' }) => {
  const dim = size === 'sm' ? 'w-9 h-9' : size === 'lg' ? 'w-14 h-14' : 'w-11 h-11';

  if (avatarId === 'zinnia' || avatarId === 'barnaby') {
    return (
      <div className={`${dim} rounded-full overflow-hidden border border-[#E5CFA0] bg-[#FEF5DF] shrink-0`}>
        <StorybookImage
          src={ASSETS.mascotZinnia}
          alt="Zinnia Bee avatar"
          className="w-full h-full object-cover"
          fallbackLabel="Z"
        />
      </div>
    );
  }

  const palette: Record<string, { bg: string; fill: string; ear: string; cheek: string }> = {
    clover: { bg: '#E8F5EC', fill: '#FFFFFF', ear: '#F7C6C7', cheek: '#F59E8B' },
    sunny: { bg: '#FFF4CC', fill: '#FACC15', ear: '#E09114', cheek: '#F97316' },
    pippin: { bg: '#FCECE8', fill: '#EA7A45', ear: '#9A3412', cheek: '#FDBA74' },
    bluebell: { bg: '#E9F4FB', fill: '#60A5FA', ear: '#1F6899', cheek: '#F9A8D4' },
    daisy: { bg: '#F2F6EC', fill: '#FAF7F0', ear: '#A3B899', cheek: '#FDA4AF' },
  };
  const colors = palette[avatarId] || palette.clover;

  return (
    <div
      className={`${dim} rounded-full flex items-center justify-center border border-[#DCE5D5] shrink-0`}
      style={{ backgroundColor: colors.bg }}
      aria-hidden="true"
    >
      <svg viewBox="0 0 48 48" className="w-full h-full p-1">
        {avatarId === 'clover' && (
          <>
            <ellipse cx="17" cy="12" rx="4" ry="9" fill={colors.fill} stroke="#2A7D4F" strokeWidth="1.6" />
            <ellipse cx="31" cy="12" rx="4" ry="9" fill={colors.fill} stroke="#2A7D4F" strokeWidth="1.6" />
            <ellipse cx="17" cy="12" rx="2" ry="6" fill={colors.ear} />
            <ellipse cx="31" cy="12" rx="2" ry="6" fill={colors.ear} />
          </>
        )}
        {avatarId === 'pippin' && (
          <>
            <polygon points="10,22 15,8 22,18" fill={colors.fill} stroke="#7C2D12" strokeWidth="1.6" />
            <polygon points="38,22 33,8 26,18" fill={colors.fill} stroke="#7C2D12" strokeWidth="1.6" />
          </>
        )}
        {avatarId === 'bluebell' && (
          <>
            <polygon points="12,18 14,10 20,15" fill={colors.ear} />
            <polygon points="36,18 34,10 28,15" fill={colors.ear} />
          </>
        )}
        {avatarId === 'daisy' && (
          <>
            <circle cx="14" cy="16" r="5" fill={colors.fill} stroke="#516354" strokeWidth="1.4" />
            <circle cx="24" cy="13" r="6" fill={colors.fill} stroke="#516354" strokeWidth="1.4" />
            <circle cx="34" cy="16" r="5" fill={colors.fill} stroke="#516354" strokeWidth="1.4" />
          </>
        )}
        <circle cx="24" cy="27" r="13" fill={colors.fill} stroke="#1C2B1E" strokeWidth="1.6" />
        <circle cx="19" cy="25" r="2" fill="#1C2B1E" />
        <circle cx="29" cy="25" r="2" fill="#1C2B1E" />
        <circle cx="15" cy="29" r="2.2" fill={colors.cheek} opacity="0.7" />
        <circle cx="33" cy="29" r="2.2" fill={colors.cheek} opacity="0.7" />
        {avatarId === 'sunny' || avatarId === 'bluebell' ? (
          <polygon points="21,28 27,28 24,33" fill="#E09114" />
        ) : (
          <path d="M 21 30 Q 24 33 27 30" fill="none" stroke="#1C2B1E" strokeWidth="1.8" strokeLinecap="round" />
        )}
      </svg>
    </div>
  );
};

/** Cohesive storybook medallion badge artwork (uses generated gouache art for tiers + bespoke SVG medallions for others) */
export const BadgeMedallion: React.FC<{
  badge: BadgeDefinition;
  unlocked: boolean;
  size?: 'sm' | 'md' | 'lg';
}> = ({ badge, unlocked, size = 'md' }) => {
  const dim = size === 'sm' ? 'w-14 h-14' : size === 'lg' ? 'w-24 h-24' : 'w-20 h-20';
  const lockedFilter = unlocked ? '' : 'grayscale opacity-45';

  if (badge.imagePath) {
    return (
      <div
        className={`${dim} rounded-full overflow-hidden border-2 ${
          unlocked ? 'border-[#E09114]' : 'border-[#DCE5D5]'
        } bg-[#FEF5DF] shrink-0 transition-transform duration-200 ${lockedFilter}`}
      >
        <StorybookImage
          src={badge.imagePath}
          alt={badge.title}
          className="w-full h-full object-cover scale-105"
          fallbackLabel={badge.title.slice(0, 2)}
        />
      </div>
    );
  }

  const themeMap: Record<
    NonNullable<BadgeDefinition['svgKind']>,
    { ring: string; bg: string; icon: React.ReactNode }
  > = {
    sprout: {
      ring: '#2A7D4F',
      bg: '#E8F5EC',
      icon: (
        <g>
          <path d="M32 46 V26" stroke="#2A7D4F" strokeWidth="3.5" strokeLinecap="round" />
          <path d="M32 32 C22 30 18 22 22 18 C28 18 32 24 32 32 Z" fill="#4CAF7A" stroke="#1C2B1E" strokeWidth="1.8" />
          <path d="M32 28 C42 26 46 18 42 14 C36 14 32 20 32 28 Z" fill="#2A7D4F" stroke="#1C2B1E" strokeWidth="1.8" />
          <ellipse cx="32" cy="47" rx="12" ry="3.5" fill="#B5835A" />
        </g>
      ),
    },
    voice: {
      ring: '#1F6899',
      bg: '#E9F4FB',
      icon: (
        <g>
          <rect x="25" y="15" width="14" height="22" rx="7" fill="#E09114" stroke="#1C2B1E" strokeWidth="2" />
          <path d="M19 30 A13 13 0 0 0 45 30" fill="none" stroke="#1F6899" strokeWidth="3" strokeLinecap="round" />
          <path d="M32 43 V49 M25 49 H39" stroke="#1C2B1E" strokeWidth="2.5" strokeLinecap="round" />
          <path d="M13 24 Q10 27 13 30 M51 24 Q54 27 51 30" fill="none" stroke="#2D7FB8" strokeWidth="2.2" strokeLinecap="round" />
        </g>
      ),
    },
    scramble: {
      ring: '#C27A0A',
      bg: '#FEF5DF',
      icon: (
        <g>
          <rect x="13" y="23" width="17" height="17" rx="4" fill="#FFFDF6" stroke="#C27A0A" strokeWidth="2" />
          <text x="21.5" y="35.5" textAnchor="middle" fontSize="12" fontWeight="700" fill="#1C2B1E">A</text>
          <rect x="33" y="18" width="17" height="17" rx="4" fill="#FDE68A" stroke="#C27A0A" strokeWidth="2" />
          <text x="41.5" y="30.5" textAnchor="middle" fontSize="12" fontWeight="700" fill="#1C2B1E">B</text>
          <rect x="24" y="34" width="17" height="17" rx="4" fill="#E8F5EC" stroke="#2A7D4F" strokeWidth="2" />
          <text x="32.5" y="46.5" textAnchor="middle" fontSize="12" fontWeight="700" fill="#1C2B1E">C</text>
        </g>
      ),
    },
    flashcard: {
      ring: '#2A7D4F',
      bg: '#F2F6EC',
      icon: (
        <g>
          <rect x="14" y="21" width="28" height="22" rx="4" fill="#DCE5D5" stroke="#516354" strokeWidth="1.8" transform="rotate(-7 28 32)" />
          <rect x="20" y="19" width="28" height="22" rx="4" fill="#FFFFFF" stroke="#2A7D4F" strokeWidth="2" />
          <circle cx="34" cy="30" r="5" fill="#FACC15" stroke="#C27A0A" strokeWidth="1.6" />
        </g>
      ),
    },
    points_250: {
      ring: '#E09114',
      bg: '#FEF5DF',
      icon: (
        <g>
          <polygon points="32,13 37,25 50,26 40,35 43,48 32,41 21,48 24,35 14,26 27,25" fill="#F5B82E" stroke="#9A5B06" strokeWidth="2" strokeLinejoin="round" />
          <circle cx="32" cy="32" r="5" fill="#FFFDF6" />
        </g>
      ),
    },
    points_1000: {
      ring: '#B45309',
      bg: '#FFF4CC',
      icon: (
        <g>
          <path d="M16 42 L20 20 L32 29 L44 20 L48 42 Z" fill="#F5B82E" stroke="#78350F" strokeWidth="2" strokeLinejoin="round" />
          <circle cx="20" cy="18" r="3" fill="#2A7D4F" />
          <circle cx="32" cy="15" r="3.5" fill="#D95B43" />
          <circle cx="44" cy="18" r="3" fill="#1F6899" />
          <rect x="16" y="42" width="32" height="5" rx="2" fill="#E09114" stroke="#78350F" strokeWidth="1.6" />
        </g>
      ),
    },
    streak_3: {
      ring: '#D95B43',
      bg: '#FCECE8',
      icon: (
        <g>
          <circle cx="32" cy="32" r="11" fill="#FACC15" stroke="#C27A0A" strokeWidth="2" />
          {[0, 45, 90, 135, 180, 225, 270, 315].map((deg) => (
            <line
              key={deg}
              x1="32"
              y1="14"
              x2="32"
              y2="18"
              stroke="#D95B43"
              strokeWidth="2.6"
              strokeLinecap="round"
              transform={`rotate(${deg} 32 32)`}
            />
          ))}
        </g>
      ),
    },
    streak_7: {
      ring: '#C27A0A',
      bg: '#FEF5DF',
      icon: (
        <g>
          <polygon points="32,14 46,22 46,38 32,46 18,38 18,22" fill="#F5B82E" stroke="#9A5B06" strokeWidth="2.2" />
          <polygon points="32,21 40,26 40,35 32,40 24,35 24,26" fill="#FEF5DF" stroke="#C27A0A" strokeWidth="1.5" />
          <text x="32" y="34" textAnchor="middle" fontSize="11" fontWeight="700" fill="#78350F">7</text>
        </g>
      ),
    },
    daily_perfect: {
      ring: '#2A7D4F',
      bg: '#E8F5EC',
      icon: (
        <g>
          <circle cx="32" cy="24" r="6" fill="#FFFFFF" stroke="#2A7D4F" strokeWidth="1.6" />
          <circle cx="23" cy="30" r="6" fill="#FFFFFF" stroke="#2A7D4F" strokeWidth="1.6" />
          <circle cx="41" cy="30" r="6" fill="#FFFFFF" stroke="#2A7D4F" strokeWidth="1.6" />
          <circle cx="27" cy="39" r="6" fill="#FFFFFF" stroke="#2A7D4F" strokeWidth="1.6" />
          <circle cx="37" cy="39" r="6" fill="#FFFFFF" stroke="#2A7D4F" strokeWidth="1.6" />
          <circle cx="32" cy="32" r="7" fill="#F5B82E" stroke="#9A5B06" strokeWidth="1.8" />
        </g>
      ),
    },
  };

  const chosen = themeMap[badge.svgKind || 'sprout'];

  return (
    <div
      className={`${dim} rounded-full flex items-center justify-center border-2 shrink-0 transition-transform duration-200 ${lockedFilter}`}
      style={{
        backgroundColor: chosen.bg,
        borderColor: unlocked ? chosen.ring : '#DCE5D5',
      }}
      role="img"
      aria-label={badge.title}
    >
      <svg viewBox="0 0 64 64" className="w-full h-full">
        {chosen.icon}
      </svg>
    </div>
  );
};

/** Gentle floating petal celebration burst on correct answers */
export const CelebrationPetals: React.FC<{ active: boolean }> = ({ active }) => {
  if (!active) return null;
  const petals = [
    { left: '12%', delay: '0ms', color: '#F5B82E' },
    { left: '24%', delay: '80ms', color: '#4CAF7A' },
    { left: '38%', delay: '40ms', color: '#F59E8B' },
    { left: '52%', delay: '120ms', color: '#FACC15' },
    { left: '66%', delay: '60ms', color: '#60A5FA' },
    { left: '78%', delay: '100ms', color: '#4CAF7A' },
    { left: '88%', delay: '30ms', color: '#F5B82E' },
  ];

  return (
    <div className="pointer-events-none fixed inset-x-0 top-16 z-40 h-40 overflow-hidden" aria-hidden="true">
      {petals.map((p, idx) => (
        <span
          key={idx}
          className="animate-petal-fall absolute top-0 w-3.5 h-3.5 rounded-full"
          style={{
            left: p.left,
            animationDelay: p.delay,
            backgroundColor: p.color,
            borderRadius: '60% 40% 60% 40%',
          }}
        />
      ))}
    </div>
  );
};
