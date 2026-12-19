import React from 'react';

export type MeadowBeeLogoVariant = 'hero' | 'title' | 'header' | 'footer';

export interface MeadowBeeLogoProps {
  variant?: MeadowBeeLogoVariant;
  as?: 'h1' | 'span';
  subtitle?: string;
  className?: string;
}

const LOGO_SRC = '/assets/aistudio/MeadowBee_ee884594.png';

const EMBLEM_SIZES: Record<MeadowBeeLogoVariant, string> = {
  hero: 'w-14 h-14 sm:w-18 sm:h-18 ring-2',
  title: 'w-14 h-14 sm:w-16 sm:h-16 ring-2',
  header: 'w-8 h-8 sm:w-9 sm:h-9 ring-[1.5px]',
  footer: 'w-6 h-6 ring-[1.5px]',
};

const WORDMARK_SIZES: Record<MeadowBeeLogoVariant, string> = {
  hero: 'text-4xl sm:text-5xl',
  title: 'text-3xl sm:text-4xl',
  header: 'text-lg sm:text-xl',
  footer: 'text-sm',
};

const GAP_SIZES: Record<MeadowBeeLogoVariant, string> = {
  hero: 'gap-3 sm:gap-4',
  title: 'gap-3.5',
  header: 'gap-2',
  footer: 'gap-2',
};

/**
 * MeadowBee brand logo lockup pairing the storybook honeybee medallion
 * with the MeadowBee display wordmark.
 */
export const MeadowBeeLogo: React.FC<MeadowBeeLogoProps> = ({
  variant = 'header',
  as = 'span',
  subtitle,
  className = '',
}) => {
  const WordmarkTag = as;

  const wordmark = (
    <WordmarkTag
      className={`font-display font-extrabold tracking-tight leading-none text-[#1C2B1E] dark:text-[#F2F7F0] ${WORDMARK_SIZES[variant]}`}
    >
      Meadow
      <span className="text-[#9A5B06] dark:text-[#F5B82E] group-hover:text-[#B46908] dark:group-hover:text-[#FBBF24] transition-colors">
        Bee
      </span>
    </WordmarkTag>
  );

  return (
    <span className={`inline-flex items-center ${GAP_SIZES[variant]} ${className}`}>
      {/* Circular cropped medallion — centered on the golden ring to cleanly trim outer margins */}
      <span
        className={`relative rounded-full overflow-hidden shrink-0 bg-[#FDF5E2] ring-[#D97706] dark:ring-[#F5B82E] shadow-[0_3px_12px_rgba(217,119,6,0.18)] dark:shadow-[0_3px_14px_rgba(245,184,46,0.22)] transition-transform duration-200 group-hover:scale-[1.04] ${EMBLEM_SIZES[variant]}`}
      >
        <img
          src={LOGO_SRC}
          alt={variant === 'footer' ? '' : 'MeadowBee bee mascot emblem'}
          aria-hidden={variant === 'footer' ? true : undefined}
          draggable={false}
          className="w-full h-full object-cover scale-[1.16] -translate-x-[0.6%] translate-y-[4%] select-none pointer-events-none"
        />
      </span>

      {subtitle ? (
        <span className="flex flex-col text-left">
          {wordmark}
          <span className="text-xs sm:text-sm font-medium text-[#516354] dark:text-[#A9BBA8] mt-1">
            {subtitle}
          </span>
        </span>
      ) : (
        wordmark
      )}
    </span>
  );
};

export default MeadowBeeLogo;
