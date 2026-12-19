import React from 'react';
import { ASSETS } from '../data/badgesAndRanks';
import { getDigitalGiftById } from '../data/stagesAndGifts';
import { asmrAudio } from '../utils/asmrAudio';
import { StorybookImage } from './MeadowArtwork';

/** Clean storybook SVG artwork for each of the 18 digital gifts */
export const GiftIconSvg: React.FC<{ giftId: string; className?: string }> = ({
  giftId,
  className = 'w-12 h-12',
}) => {
  switch (giftId) {
    case 'costume_flower_crown':
      return (
        <svg viewBox="0 0 64 64" className={className} aria-hidden="true">
          <path d="M12 38 Q32 24 52 38" stroke="#2A7D4F" strokeWidth="5" strokeLinecap="round" fill="none" />
          <circle cx="18" cy="34" r="6" fill="#FFFFFF" stroke="#E09114" strokeWidth="2" />
          <circle cx="18" cy="34" r="2.5" fill="#F5B82E" />
          <circle cx="32" cy="27" r="7" fill="#FEF5DF" stroke="#D95B43" strokeWidth="2" />
          <circle cx="32" cy="27" r="3" fill="#E09114" />
          <circle cx="46" cy="34" r="6" fill="#FFFFFF" stroke="#E09114" strokeWidth="2" />
          <circle cx="46" cy="34" r="2.5" fill="#F5B82E" />
        </svg>
      );
    case 'costume_explorer_hat':
      return (
        <svg viewBox="0 0 64 64" className={className} aria-hidden="true">
          <ellipse cx="32" cy="40" rx="24" ry="7" fill="#D4A359" stroke="#8A5A0A" strokeWidth="2" />
          <path d="M16 38 C16 20 48 20 48 38 Z" fill="#E6BE7A" stroke="#8A5A0A" strokeWidth="2" />
          <rect x="17" y="33" width="30" height="5" rx="2" fill="#2A7D4F" />
          <circle cx="42" cy="33" r="4" fill="#34D399" />
        </svg>
      );
    case 'costume_sun_glasses':
      return (
        <svg viewBox="0 0 64 64" className={className} aria-hidden="true">
          <rect x="8" y="24" width="20" height="16" rx="7" fill="#E09114" stroke="#1C2B1E" strokeWidth="2.5" />
          <rect x="36" y="24" width="20" height="16" rx="7" fill="#E09114" stroke="#1C2B1E" strokeWidth="2.5" />
          <path d="M28 31 Q32 28 36 31" stroke="#1C2B1E" strokeWidth="3" fill="none" />
          <path d="M13 29 L19 29" stroke="#FEF5DF" strokeWidth="2.5" strokeLinecap="round" />
          <path d="M41 29 L47 29" stroke="#FEF5DF" strokeWidth="2.5" strokeLinecap="round" />
        </svg>
      );
    case 'costume_rainbow_scarf':
      return (
        <svg viewBox="0 0 64 64" className={className} aria-hidden="true">
          <rect x="12" y="22" width="40" height="12" rx="6" fill="#E09114" stroke="#1C2B1E" strokeWidth="2" />
          <rect x="20" y="22" width="8" height="12" fill="#2A7D4F" />
          <rect x="34" y="22" width="8" height="12" fill="#1F6899" />
          <path d="M36 34 L46 34 L48 52 L38 50 Z" fill="#D95B43" stroke="#1C2B1E" strokeWidth="2" />
        </svg>
      );
    case 'costume_wizard_hat':
      return (
        <svg viewBox="0 0 64 64" className={className} aria-hidden="true">
          <ellipse cx="32" cy="48" rx="24" ry="6" fill="#312E81" stroke="#1E1B4B" strokeWidth="2" />
          <path d="M15 47 L34 10 L49 47 Z" fill="#4338CA" stroke="#1E1B4B" strokeWidth="2" />
          <polygon points="33,24 35,29 40,29 36,32 37,37 33,34 29,37 30,32 26,29 31,29" fill="#FDE047" />
        </svg>
      );
    case 'costume_royal_crown':
      return (
        <svg viewBox="0 0 64 64" className={className} aria-hidden="true">
          <path
            d="M12 46 L14 22 L25 32 L32 16 L39 32 L50 22 L52 46 Z"
            fill="#F5B82E"
            stroke="#8A5A0A"
            strokeWidth="2.5"
            strokeLinejoin="round"
          />
          <circle cx="32" cy="36" r="3.5" fill="#D95B43" />
          <circle cx="21" cy="38" r="2.5" fill="#2A7D4F" />
          <circle cx="43" cy="38" r="2.5" fill="#1F6899" />
        </svg>
      );
    case 'garden_butterfly_bench':
      return (
        <svg viewBox="0 0 64 64" className={className} aria-hidden="true">
          <rect x="10" y="26" width="44" height="10" rx="3" fill="#B97A42" stroke="#6B421F" strokeWidth="2" />
          <rect x="8" y="38" width="48" height="6" rx="2" fill="#D49A62" stroke="#6B421F" strokeWidth="2" />
          <rect x="14" y="44" width="5" height="11" fill="#6B421F" />
          <rect x="45" y="44" width="5" height="11" fill="#6B421F" />
          <circle cx="44" cy="20" r="4" fill="#F5B82E" />
          <circle cx="50" cy="20" r="4" fill="#E09114" />
        </svg>
      );
    case 'garden_honey_lantern':
      return (
        <svg viewBox="0 0 64 64" className={className} aria-hidden="true">
          <path d="M24 16 Q32 8 40 16" stroke="#8A5A0A" strokeWidth="3" fill="none" />
          <polygon points="22,20 42,20 48,34 42,48 22,48 16,34" fill="#FDE68A" stroke="#C27A0A" strokeWidth="2.5" />
          <circle cx="32" cy="34" r="7" fill="#F59E0B" />
          <rect x="20" y="48" width="24" height="5" rx="2" fill="#8A5A0A" />
        </svg>
      );
    case 'garden_windchime':
      return (
        <svg viewBox="0 0 64 64" className={className} aria-hidden="true">
          <rect x="14" y="14" width="36" height="6" rx="3" fill="#8A5A0A" />
          <rect x="18" y="22" width="5" height="22" rx="2" fill="#2A7D4F" />
          <rect x="26" y="22" width="5" height="30" rx="2" fill="#E09114" />
          <rect x="34" y="22" width="5" height="26" rx="2" fill="#1F6899" />
          <rect x="42" y="22" width="5" height="18" rx="2" fill="#D95B43" />
        </svg>
      );
    case 'garden_koi_pond':
      return (
        <svg viewBox="0 0 64 64" className={className} aria-hidden="true">
          <ellipse cx="32" cy="38" rx="25" ry="15" fill="#7DD3FC" stroke="#1F6899" strokeWidth="2.5" />
          <circle cx="23" cy="36" r="7" fill="#2A7D4F" />
          <circle cx="23" cy="35" r="3" fill="#F472B6" />
          <ellipse cx="42" cy="40" rx="7" ry="3.5" fill="#F97316" />
        </svg>
      );
    case 'garden_rainbow_arch':
      return (
        <svg viewBox="0 0 64 64" className={className} aria-hidden="true">
          <path d="M10 48 A22 22 0 0 1 54 48" stroke="#D95B43" strokeWidth="5" fill="none" />
          <path d="M15 48 A17 17 0 0 1 49 48" stroke="#F5B82E" strokeWidth="5" fill="none" />
          <path d="M20 48 A12 12 0 0 1 44 48" stroke="#2A7D4F" strokeWidth="5" fill="none" />
          <path d="M25 48 A7 7 0 0 1 39 48" stroke="#1F6899" strokeWidth="4" fill="none" />
        </svg>
      );
    case 'garden_treehouse':
      return (
        <svg viewBox="0 0 64 64" className={className} aria-hidden="true">
          <rect x="27" y="38" width="10" height="18" fill="#8A5A0A" />
          <circle cx="20" cy="28" r="12" fill="#2A7D4F" />
          <circle cx="44" cy="28" r="12" fill="#2A7D4F" />
          <rect x="20" y="22" width="24" height="18" rx="3" fill="#E6BE7A" stroke="#6B421F" strokeWidth="2" />
          <polygon points="17,23 32,10 47,23" fill="#D95B43" stroke="#6B421F" strokeWidth="2" />
          <rect x="28" y="29" width="8" height="7" rx="1" fill="#FEF5DF" />
        </svg>
      );
    case 'sticker_golden_acorn':
      return (
        <svg viewBox="0 0 64 64" className={className} aria-hidden="true">
          <path d="M18 28 C18 46 32 54 32 54 C32 54 46 46 46 28 Z" fill="#E09114" stroke="#8A5A0A" strokeWidth="2.5" />
          <path d="M14 28 C14 16 50 16 50 28 Z" fill="#8A5A0A" />
          <path d="M32 18 L35 10" stroke="#6B421F" strokeWidth="4" strokeLinecap="round" />
        </svg>
      );
    case 'sticker_honey_jar':
      return (
        <svg viewBox="0 0 64 64" className={className} aria-hidden="true">
          <rect x="16" y="22" width="32" height="30" rx="10" fill="#F5B82E" stroke="#8A5A0A" strokeWidth="2.5" />
          <rect x="20" y="14" width="24" height="8" rx="3" fill="#D95B43" stroke="#7F2D1D" strokeWidth="2" />
          <rect x="22" y="32" width="20" height="10" rx="3" fill="#FEF5DF" />
        </svg>
      );
    case 'sticker_reading_owl':
      return (
        <svg viewBox="0 0 64 64" className={className} aria-hidden="true">
          <ellipse cx="32" cy="34" rx="16" ry="18" fill="#1F6899" />
          <circle cx="26" cy="28" r="6" fill="#FFFFFF" />
          <circle cx="38" cy="28" r="6" fill="#FFFFFF" />
          <circle cx="26" cy="28" r="2.5" fill="#1C2B1E" />
          <circle cx="38" cy="28" r="2.5" fill="#1C2B1E" />
          <polygon points="29,34 35,34 32,39" fill="#F5B82E" />
          <rect x="14" y="45" width="36" height="7" rx="2" fill="#FEF5DF" stroke="#8A5A0A" strokeWidth="2" />
        </svg>
      );
    case 'sticker_sunflower':
      return (
        <svg viewBox="0 0 64 64" className={className} aria-hidden="true">
          {[0, 45, 90, 135, 180, 225, 270, 315].map((deg) => (
            <ellipse
              key={deg}
              cx="32"
              cy="14"
              rx="5"
              ry="10"
              fill="#F5B82E"
              transform={`rotate(${deg} 32 32)`}
            />
          ))}
          <circle cx="32" cy="32" r="11" fill="#6B421F" />
        </svg>
      );
    case 'sticker_paper_kite':
      return (
        <svg viewBox="0 0 64 64" className={className} aria-hidden="true">
          <polygon points="32,8 52,28 32,48 12,28" fill="#D95B43" stroke="#1C2B1E" strokeWidth="2" />
          <polygon points="32,8 52,28 32,28" fill="#F5B82E" />
          <polygon points="12,28 32,28 32,48" fill="#2A7D4F" />
          <path d="M32 48 Q38 54 30 60" stroke="#516354" strokeWidth="2.5" fill="none" />
        </svg>
      );
    case 'slime_honey_butter':
      return (
        <svg viewBox="0 0 64 64" className={className} aria-hidden="true">
          {/* Clear slime jar */}
          <rect x="14" y="24" width="36" height="28" rx="10" fill="#FEF5DF" stroke="#C27A0A" strokeWidth="2.5" />
          {/* Glossy honey butter slime swirl */}
          <path d="M16 32 Q24 24 32 30 Q40 24 48 32 L48 44 Q48 50 40 50 L24 50 Q16 50 16 44 Z" fill="#F5B82E" />
          <path d="M18 24 C18 14 46 14 46 24 C42 28 36 23 32 27 C28 23 22 28 18 24 Z" fill="#FCD34D" stroke="#C27A0A" strokeWidth="2" />
          {/* Gloss highlights & tiny honeycomb charm */}
          <path d="M23 21 Q27 17 31 20" stroke="#FFFFFF" strokeWidth="2.5" strokeLinecap="round" fill="none" />
          <polygon points="36,36 40,34 44,36 44,41 40,43 36,41" fill="#D97706" stroke="#FEF5DF" strokeWidth="1.2" />
        </svg>
      );
    case 'slime_strawberry_cloud':
      return (
        <svg viewBox="0 0 64 64" className={className} aria-hidden="true">
          <rect x="14" y="28" width="36" height="24" rx="9" fill="#FCE7F3" stroke="#DB2777" strokeWidth="2.5" />
          {/* Fluffy cloud slime dome */}
          <path d="M14 31 C12 22 21 15 28 19 C32 12 43 13 45 21 C52 21 53 31 46 34 L18 34 Z" fill="#F472B6" stroke="#BE185D" strokeWidth="2" />
          {/* Berry drizzle & sprinkles */}
          <path d="M22 28 Q26 35 30 28 Q34 36 38 28 Q42 34 45 29" stroke="#DB2777" strokeWidth="2.5" strokeLinecap="round" fill="none" />
          <circle cx="25" cy="22" r="2" fill="#FEF08A" />
          <circle cx="35" cy="19" r="2" fill="#FFFFFF" />
          <circle cx="41" cy="24" r="1.8" fill="#FEF08A" />
          <circle cx="31" cy="41" r="2.2" fill="#F472B6" />
          <circle cx="40" cy="43" r="1.8" fill="#DB2777" />
        </svg>
      );
    case 'slime_galaxy_glitter':
      return (
        <svg viewBox="0 0 64 64" className={className} aria-hidden="true">
          {/* Swirly galaxy puddle/jar */}
          <path d="M12 36 C12 22 22 14 33 16 C45 17 52 25 52 36 C52 47 43 53 32 53 C20 53 12 47 12 36 Z" fill="#6D28D9" stroke="#4C1D95" strokeWidth="2.5" />
          <path d="M18 35 Q28 24 38 33 Q45 39 48 33" stroke="#A78BFA" strokeWidth="4" strokeLinecap="round" fill="none" />
          <path d="M19 43 Q31 37 43 44" stroke="#EC4899" strokeWidth="3" strokeLinecap="round" fill="none" opacity="0.85" />
          {/* Glitter stars */}
          <polygon points="26,24 27.5,27.5 31,28 28.5,30.5 29,34 26,32 23,34 23.5,30.5 21,28 24.5,27.5" fill="#FDE047" />
          <circle cx="40" cy="25" r="2" fill="#FFFFFF" />
          <circle cx="36" cy="40" r="1.8" fill="#FDE047" />
          <circle cx="22" cy="39" r="1.5" fill="#E9D5FF" />
        </svg>
      );
    case 'slime_matcha_boba':
      return (
        <svg viewBox="0 0 64 64" className={className} aria-hidden="true">
          <rect x="15" y="24" width="34" height="28" rx="9" fill="#A7F3D0" stroke="#2A7D4F" strokeWidth="2.5" />
          <path d="M16 26 C18 16 46 16 48 26 C44 30 39 25 32 29 C25 25 20 30 16 26 Z" fill="#34D399" stroke="#2A7D4F" strokeWidth="2" />
          {/* Jelly cubes */}
          <rect x="22" y="31" width="7" height="7" rx="1.5" fill="#ECFDF5" opacity="0.85" />
          <rect x="35" y="30" width="7" height="7" rx="1.5" fill="#ECFDF5" opacity="0.85" />
          {/* Shiny boba pearl beads */}
          <circle cx="24" cy="45" r="3.5" fill="#3B2F2F" />
          <circle cx="33" cy="46" r="3.5" fill="#3B2F2F" />
          <circle cx="42" cy="44" r="3.5" fill="#3B2F2F" />
          <circle cx="23" cy="44" r="1" fill="#FFFFFF" />
          <circle cx="32" cy="45" r="1" fill="#FFFFFF" />
          <circle cx="41" cy="43" r="1" fill="#FFFFFF" />
        </svg>
      );
    case 'slime_rainbow_swirl':
      return (
        <svg viewBox="0 0 64 64" className={className} aria-hidden="true">
          {/* Layered rainbow icee swirl cup */}
          <path d="M15 28 L49 28 L45 50 Q44 53 40 53 L24 53 Q20 53 19 50 Z" fill="#FFFFFF" stroke="#D95B43" strokeWidth="2.5" />
          <path d="M17 31 L47 31 L46 37 L18 37 Z" fill="#FDA4AF" />
          <path d="M18 37 L46 37 L45 43 L19 43 Z" fill="#FDE047" />
          <path d="M19 43 L45 43 L44 50 L20 50 Z" fill="#7DD3FC" />
          {/* Tall swirled top */}
          <path d="M18 28 C18 18 46 18 46 28 Z" fill="#C4B5FD" stroke="#7C3AED" strokeWidth="2" />
          <path d="M24 22 C26 13 38 13 40 22 Z" fill="#6EE7B7" stroke="#2A7D4F" strokeWidth="1.8" />
          <circle cx="32" cy="14" r="2.5" fill="#FDE047" />
        </svg>
      );
    case 'slime_crystal_unicorn':
      return (
        <svg viewBox="0 0 64 64" className={className} aria-hidden="true">
          <path d="M13 38 C13 24 23 18 32 18 C41 18 51 24 51 38 C51 48 43 52 32 52 C21 52 13 48 13 38 Z" fill="#E9D5FF" stroke="#9333EA" strokeWidth="2.5" />
          {/* Iridescent sheen waves */}
          <path d="M18 34 Q26 25 34 32 Q42 38 47 30" stroke="#F9A8D4" strokeWidth="4.5" strokeLinecap="round" fill="none" />
          <path d="M20 43 Q32 37 44 43" stroke="#93C5FD" strokeWidth="4" strokeLinecap="round" fill="none" />
          {/* Golden unicorn horn charm on top */}
          <polygon points="32,8 37,22 27,22" fill="#F5B82E" stroke="#B45309" strokeWidth="1.8" strokeLinejoin="round" />
          <circle cx="21" cy="28" r="2.5" fill="#FFFFFF" />
          <circle cx="43" cy="36" r="2.5" fill="#FFFFFF" />
          <circle cx="32" cy="46" r="2.5" fill="#FEF08A" />
        </svg>
      );
    case 'kpop_holo_photocard':
      return (
        <svg viewBox="0 0 64 64" className={className} aria-hidden="true">
          {/* Tilted holographic collector card */}
          <rect x="16" y="10" width="32" height="44" rx="5" fill="#FDF2F8" stroke="#DB2777" strokeWidth="2.5" />
          {/* Rainbow diagonal foil band */}
          <polygon points="18,32 46,16 46,28 18,44" fill="#FBCFE8" opacity="0.85" />
          <polygon points="18,38 46,22 46,27 18,43" fill="#BAE6FD" opacity="0.8" />
          {/* Mini portrait circle & golden signature */}
          <circle cx="32" cy="25" r="8" fill="#F5B82E" stroke="#C27A0A" strokeWidth="2" />
          <path d="M28 24 L36 24 M28 27 L36 27" stroke="#1C2B1E" strokeWidth="1.8" strokeLinecap="round" />
          <path d="M23 44 Q28 40 32 44 T41 43" stroke="#9333EA" strokeWidth="2.2" strokeLinecap="round" fill="none" />
          {/* Corner sparkle */}
          <polygon points="48,10 50,14 54,15 50,16 48,20 46,16 42,15 46,14" fill="#F5B82E" />
        </svg>
      );
    case 'kpop_bee_lightstick':
      return (
        <svg viewBox="0 0 64 64" className={className} aria-hidden="true">
          {/* Glowing concert crystal orb */}
          <circle cx="32" cy="23" r="14" fill="#F3EEFF" stroke="#7C3AED" strokeWidth="2.5" />
          <circle cx="32" cy="23" r="10" fill="#DDD6FE" />
          {/* Golden bee-star inside orb */}
          <polygon
            points="32,14 35,20 41,21 36.5,25 37.5,31 32,28 26.5,31 27.5,25 23,21 29,20"
            fill="#F5B82E"
            stroke="#C27A0A"
            strokeWidth="1.5"
          />
          {/* Collar & handle */}
          <rect x="26" y="36" width="12" height="4" rx="2" fill="#EC4899" />
          <rect x="28" y="40" width="8" height="16" rx="4" fill="#FFFFFF" stroke="#7C3AED" strokeWidth="2.2" />
          <circle cx="32" cy="46" r="2" fill="#EC4899" />
          {/* Sparkle rays */}
          <path d="M12 18 L15 20 M52 18 L49 20 M32 5 L32 8" stroke="#F5B82E" strokeWidth="2.5" strokeLinecap="round" />
        </svg>
      );
    case 'kpop_heart_headband':
      return (
        <svg viewBox="0 0 64 64" className={className} aria-hidden="true">
          {/* Headband arch */}
          <path d="M14 48 A18 18 0 0 1 50 48" stroke="#DB2777" strokeWidth="5" strokeLinecap="round" fill="none" />
          {/* Left glowing heart ear */}
          <path
            d="M21 31 C16 26 12 20 16 16 C19 13 23 16 23 19 C23 16 27 13 30 16 C34 20 27 27 21 31 Z"
            fill="#F472B6"
            stroke="#BE185D"
            strokeWidth="2"
          />
          {/* Right glowing heart ear */}
          <path
            d="M43 31 C37 27 30 20 34 16 C37 13 41 16 41 19 C41 16 45 13 48 16 C52 20 48 26 43 31 Z"
            fill="#F472B6"
            stroke="#BE185D"
            strokeWidth="2"
          />
          <circle cx="19" cy="20" r="1.6" fill="#FFFFFF" />
          <circle cx="45" cy="20" r="1.6" fill="#FFFFFF" />
        </svg>
      );
    case 'kpop_stage_mic':
      return (
        <svg viewBox="0 0 64 64" className={className} aria-hidden="true">
          {/* Tilted idol wireless mic */}
          <g transform="rotate(-35 32 32)">
            <rect x="28" y="28" width="8" height="26" rx="4" fill="#F472B6" stroke="#9D174D" strokeWidth="2.2" />
            <rect x="27" y="34" width="10" height="4" rx="1" fill="#F5B82E" />
            <circle cx="32" cy="19" r="10" fill="#E9D5FF" stroke="#9333EA" strokeWidth="2.5" />
            <path d="M24 19 L40 19 M26 14 L38 14 M26 24 L38 24" stroke="#9333EA" strokeWidth="1.5" />
          </g>
          {/* Music sparkles */}
          <polygon points="48,14 49.5,17.5 53,19 49.5,20.5 48,24 46.5,20.5 43,19 46.5,17.5" fill="#F5B82E" />
          <circle cx="16" cy="20" r="2.2" fill="#EC4899" />
        </svg>
      );
    case 'kpop_mini_album':
      return (
        <svg viewBox="0 0 64 64" className={className} aria-hidden="true">
          {/* Iridescent CD peeking right */}
          <circle cx="41" cy="34" r="15" fill="#BAE6FD" stroke="#1F6899" strokeWidth="2" />
          <path d="M41 19 A15 15 0 0 1 56 34 L41 34 Z" fill="#FBCFE8" opacity="0.85" />
          <circle cx="41" cy="34" r="4.5" fill="#FFFFFF" stroke="#1F6899" strokeWidth="2" />
          {/* Pastel album sleeve */}
          <rect x="10" y="16" width="32" height="36" rx="4" fill="#F3EEFF" stroke="#6D28D9" strokeWidth="2.5" />
          <rect x="15" y="21" width="22" height="14" rx="2" fill="#F472B6" />
          <polygon points="26,24 27.5,27 31,27.5 28.5,29.5 29,33 26,31 23,33 23.5,29.5 21,27.5 24.5,27" fill="#FDE047" />
          <rect x="16" y="40" width="20" height="3" rx="1.5" fill="#6D28D9" />
          <rect x="16" y="45" width="13" height="2.5" rx="1.2" fill="#A78BFA" />
        </svg>
      );
    case 'kpop_idol_beret':
      return (
        <svg viewBox="0 0 64 64" className={className} aria-hidden="true">
          {/* Chic lavender concert beret */}
          <path d="M10 38 C10 21 26 16 40 20 C51 23 55 31 52 40 C44 45 20 45 10 38 Z" fill="#A78BFA" stroke="#5B21B6" strokeWidth="2.5" />
          <path d="M13 40 Q32 46 50 40" stroke="#5B21B6" strokeWidth="4" strokeLinecap="round" fill="none" />
          <path d="M31 18 L33 13" stroke="#5B21B6" strokeWidth="3.5" strokeLinecap="round" />
          {/* Golden idol star pin */}
          <polygon points="41,28 43,32 47,32.5 44,35 44.8,39 41,37 37.2,39 38,35 35,32.5 39,32" fill="#FDE047" stroke="#B45309" strokeWidth="1.2" />
        </svg>
      );
    default:
      return (
        <svg viewBox="0 0 64 64" className={className} aria-hidden="true">
          <polygon
            points="32,10 38,24 54,26 42,36 45,52 32,44 19,52 22,36 10,26 26,24"
            fill="#F5B82E"
            stroke="#C27A0A"
            strokeWidth="2.5"
          />
        </svg>
      );
  }
};

/** Interactive Showcase showing Zinnia Bee wearing equipped costume + Child's Shelf Treasures */
export const ZinniaGardenShowcase: React.FC<{
  childName: string;
  equippedCostumeId: string;
  equippedGardenIds: string[];
}> = ({ childName, equippedCostumeId, equippedGardenIds }) => {
  const activeCostume = equippedCostumeId ? getDigitalGiftById(equippedCostumeId) : null;

  return (
    <div className="relative overflow-hidden rounded-3xl border border-[#DCE5D5] bg-gradient-to-b from-[#E9F4FB] via-[#FBFDF7] to-[#E8F5EC] p-6">
      <div className="flex flex-col sm:flex-row items-center justify-between gap-6">
        {/* Zinnia Bee Portrait with Equipped Costume / K-Pop Headwear Overlay */}
        <div className="flex items-center gap-4">
          <button
            type="button"
            onClick={() => asmrAudio.playSuccessChime(2)}
            aria-label="Tap Zinnia Bee for a cheerful chime"
            className="relative w-24 h-24 rounded-full border-2 border-[#E09114] bg-[#FEF5DF] p-1 shrink-0 cursor-pointer hover:scale-105 transition-transform"
          >
            <div className="w-full h-full rounded-full overflow-hidden">
              <StorybookImage
                src={ASSETS.mascotZinnia}
                alt="Zinnia Bee"
                className="w-full h-full object-cover"
              />
            </div>
            {activeCostume && (
              <div
                className="absolute -top-4 left-1/2 -translate-x-1/2 w-12 h-12 drop-shadow-sm pointer-events-none"
                title={activeCostume.name}
              >
                <GiftIconSvg giftId={activeCostume.id} className="w-12 h-12" />
              </div>
            )}
          </button>

          <div>
            <div className="text-xs font-semibold text-[#2A7D4F]">
              {childName}’s Interactive Meadow &amp; Collector Shelf
            </div>
            <h2 className="font-display text-xl font-extrabold text-[#1C2B1E]">
              {activeCostume ? `Zinnia wearing ${activeCostume.name}` : 'Zinnia Bee’s Cozy Meadow'}
            </h2>
            <p className="text-xs text-[#516354] mt-1">
              {equippedGardenIds.length > 0
                ? `${equippedGardenIds.length} shelf treasure${equippedGardenIds.length === 1 ? '' : 's'} placed below · tap any slime, K-Pop, or garden item for a sound!`
                : 'Unlock costumes, Slime jars, K-Pop collectibles, and garden treasures below to customize Zinnia’s shelf.'}
            </p>
          </div>
        </div>

        {/* Equipped Collector Shelf Strip (Garden + Slime + K-Pop) */}
        <div className="flex flex-wrap items-center justify-center sm:justify-end gap-2.5">
          {equippedGardenIds.length === 0 ? (
            <div className="px-4 py-3 rounded-2xl bg-white/80 border border-dashed border-[#C7D4BF] text-xs text-[#516354]">
              Your collector shelf is ready for its first treasure
            </div>
          ) : (
            equippedGardenIds.map((gid) => {
              const item = getDigitalGiftById(gid);
              if (!item) return null;
              return (
                <button
                  key={gid}
                  type="button"
                  onClick={() => {
                    if (item.category === 'kpop') {
                      asmrAudio.playSuccessChime(3);
                    } else if (item.category === 'slime') {
                      asmrAudio.playHoneyPlop();
                    } else {
                      asmrAudio.playWoodTap(3);
                    }
                  }}
                  title={item.name}
                  className="w-14 h-14 rounded-2xl bg-white/95 border border-[#DCE5D5] flex items-center justify-center hover:-translate-y-1 transition-transform cursor-pointer shadow-xs"
                >
                  <GiftIconSvg giftId={gid} className="w-10 h-10" />
                </button>
              );
            })
          )}
        </div>
      </div>
    </div>
  );
};
