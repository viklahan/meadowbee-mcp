import React, { useEffect, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  CheckCircle2,
  Cloud,
  Compass,
  Sticker,
  X,
} from 'lucide-react';
import { asmrAudio } from '../utils/asmrAudio';

export interface TourChapterView {
  label: string;
  imagePath: string;
  alt: string;
  isPortrait?: boolean;
}

export interface TourChapter {
  id: string;
  stepLabel: string;
  title: string;
  subtitle: string;
  description: string;
  highlights: readonly string[];
  views: readonly TourChapterView[];
}

export const WEBSITE_TOUR_CHAPTERS: readonly TourChapter[] = [
  {
    id: 'welcome',
    stepLabel: '01 · Welcome',
    title: 'Welcome to MeadowBee',
    subtitle: 'Kid-safe sunny storybook spelling practice from Beuk Studio',
    description:
      'MeadowBee turns daily spelling bee practice into a calm, joyful meadow adventure. Kids spell with Zinnia Bee and five woodland friends while parents keep progress synced across phones, tablets, and laptops.',
    highlights: [
      'Ad-free, distraction-free storybook craft with gentle ASMR audio',
      'Built for One Bee, Two Bee, and Three Bee spelling tiers',
      'Works offline as an installable PWA on iOS, Android, and desktop',
    ],
    views: [
      {
        label: 'Storybook Cast',
        imagePath: '/tour/hero-banner.jpg',
        alt: 'MeadowBee storybook characters gathered around the golden skep hive in a sunlit meadow',
      },
    ],
  },
  {
    id: 'swarm',
    stepLabel: '02 · Bee Swarm',
    title: 'The Living Letter-Bee Swarm',
    subtitle: 'Sunlit Day Meadow & Starlit Night Meadow that shift with local time',
    description:
      'Even before signing in, visitors can type any word on the landing page and watch hundreds of tiny honeybees swoop into formation to spell it—then tap the landed word to hear it pronounced aloud.',
    highlights: [
      'Auto-switches between Morning Dew, Sunny Meadow, Golden Dusk, and Night Meadow',
      'Zero private family data exposed on the public landing screen',
      'Tap Free Stickers or Take a Tour anytime without an account',
    ],
    views: [
      {
        label: 'Sunlit Day',
        imagePath: '/tour/01-landing-day.png',
        alt: 'MeadowBee landing page in sunlit Day Meadow theme with letter bees forming a word',
      },
      {
        label: 'Starlit Night',
        imagePath: '/tour/02-landing-night.png',
        alt: 'MeadowBee landing page in starlit Night Meadow theme with glowing firefly bees',
      },
    ],
  },
  {
    id: 'daily',
    stepLabel: '03 · Daily Meadow',
    title: 'Daily Bouquet & Guided Revision',
    subtitle: 'Bite-sized daily goals, streaks, and Red → Green mastery',
    description:
      'Every speller starts on their personal Daily Meadow with a 10-word bouquet, streak counter, Family Word of the Day, and a smart Revision List that tracks missed words in Red and mastered words in Green.',
    highlights: [
      'Separate Kid Accounts so siblings keep their own points, streaks, and lockers',
      '3-Round Guided Revision drills Red words first with a +15 pt Comeback Bonus',
      'Import custom CSV/TXT school lists (up to 100 words) split into 10-word mini rounds',
    ],
    views: [
      {
        label: 'Desktop View',
        imagePath: '/tour/03-daily-meadow.png',
        alt: 'MeadowBee Daily Meadow dashboard for demo speller Clover showing points, streak, and daily bouquet',
      },
      {
        label: 'Mobile PWA',
        imagePath: '/tour/09-mobile-daily.png',
        alt: 'MeadowBee Daily Meadow on mobile phone with bottom tab bar navigation',
        isPortrait: true,
      },
    ],
  },
  {
    id: 'games',
    stepLabel: '04 · Practice Modes',
    title: 'Voice Spelling Bee & Tactile Mini-Games',
    subtitle: 'Real dictionary pronunciation, native phone keyboard, and zero spoilers',
    description:
      'Practice aloud on Zinnia’s Stage using speech recognition, tap the letter boxes to open your phone’s native keyboard (or toggle the on-screen Letter Pad), unscramble wooden tiles, or study animated Flash Cards.',
    highlights: [
      'Pronunciation, Slow Mode, Sentence, Word History, and Definition clues on demand',
      'Auto-checks on the final letter with gentle letter-by-letter comparison on misses',
      'Real Bee Stage mode simulates live spelling bee timing and flow',
    ],
    views: [
      {
        label: 'Voice Spelling Bee',
        imagePath: '/tour/04-voice-bee.png',
        alt: 'MeadowBee Voice Spelling Bee stage with clue buttons, letter slots, and keyboard input',
      },
      {
        label: 'Letter Scramble',
        imagePath: '/tour/05-letter-scramble.png',
        alt: 'MeadowBee Letter Scramble mini-game with wooden letter tiles',
      },
      {
        label: 'Mobile Bee Stage',
        imagePath: '/tour/10-mobile-voice-bee.png',
        alt: 'MeadowBee Voice Spelling Bee optimized for mobile portrait touch screens',
        isPortrait: true,
      },
    ],
  },
  {
    id: 'map',
    stepLabel: '05 · Meadow Map',
    title: '12-Stage Storybook Adventure Map',
    subtitle: 'Three meadow chapters with Golden Stars and Boss Bee Rounds',
    description:
      'Follow the winding stepping-stone trail across Clover Valley, Honeybrook Ridge, and Sunbeam Summit. Earn at least one Golden Star per stage to unlock the next, and conquer Boss Bee rounds for bonus gifts.',
    highlights: [
      '12 structured stages progressing cleanly from One Bee to Three Bee',
      'Every 4th stage is a Boss Bee Round with 3 Honey Shield hearts',
      'Free Treasure Chest collectibles unlocked on every Boss victory',
    ],
    views: [
      {
        label: 'Meadow Map',
        imagePath: '/tour/06-meadow-map.png',
        alt: 'MeadowBee 12-stage Adventure Map showing Clover Valley and Honeybrook Ridge chapters',
      },
    ],
  },
  {
    id: 'rewards',
    stepLabel: '06 · Rewards Vault',
    title: 'Treasure Chest, Zinnia’s Garden & Family Prizes',
    subtitle: 'Spend points on fun collectibles while Lifetime Meadow Rank stays safe',
    description:
      'Kids spend Spendable Points on Slime Lab jars, K-Pop Studio items, Zinnia costumes, and garden decor—or request parent-customized real-world rewards like Movie Night or Park Picnics inside the PIN-protected Parent Hub.',
    highlights: [
      'Spendable Points vs. Lifetime Points keeps Meadow Ranks permanently protected',
      'Equip costumes on Zinnia Bee and arrange collectibles on her garden shelf',
      'Parent Hub approval tickets make real-world family rewards effortless',
    ],
    views: [
      {
        label: 'Rewards Vault',
        imagePath: '/tour/07-rewards-vault.png',
        alt: 'MeadowBee Rewards Vault displaying Zinnia Garden showcase, Spendable Points, and collectible gifts',
      },
    ],
  },
  {
    id: 'stickers',
    stepLabel: '07 · Sticker Giveaway',
    title: 'Free 12-Sticker Pack Giveaway Studio',
    subtitle: 'Die-cut character & meadow vinyl PNGs plus printable US Letter sheets',
    description:
      'Everyone—even friends and classrooms without an account—can collect all 12 MeadowBee character and meadow stickers, export transparent die-cut PNGs for messages or Cricut, or print a personalized sticker sheet.',
    highlights: [
      'All 6 MeadowBee characters plus the Golden Skep Hive, Meadow Vista, and Bee medallions',
      'One-click transparent cutout PNGs, mobile Web Share, and 200 DPI composite sheet PNG',
      'Personalized US Letter print studio with optional scissor cut guides',
    ],
    views: [
      {
        label: 'Sticker Studio',
        imagePath: '/tour/08-sticker-giveaway.png',
        alt: 'MeadowBee Free 12-Sticker Pack Giveaway studio with character vinyl stickers and print options',
      },
    ],
  },
];

export function hasWebsiteTourQueryParam(): boolean {
  if (typeof window === 'undefined') return false;
  try {
    const val = new URLSearchParams(window.location.search).get('tour');
    return val !== null && val !== '0' && val !== 'false';
  } catch {
    return false;
  }
}

export function clearWebsiteTourQueryParam(): void {
  if (typeof window === 'undefined') return;
  try {
    const url = new URL(window.location.href);
    if (!url.searchParams.has('tour')) return;
    url.searchParams.delete('tour');
    window.history.replaceState(window.history.state, '', url.toString());
  } catch {
    // Ignore history API restrictions
  }
}

export interface WebsiteTourModalProps {
  onClose: () => void;
  onOpenStickers?: () => void;
  onSignIn?: () => void;
}

export const WebsiteTourModal: React.FC<WebsiteTourModalProps> = ({
  onClose,
  onOpenStickers,
  onSignIn,
}) => {
  const [chapterIndex, setChapterIndex] = useState(0);
  const [viewIndex, setViewIndex] = useState(0);
  const [imgFailed, setImgFailed] = useState(false);

  const chapter = WEBSITE_TOUR_CHAPTERS[chapterIndex];
  const activeView = chapter.views[Math.min(viewIndex, chapter.views.length - 1)];
  const isFirst = chapterIndex === 0;
  const isLast = chapterIndex === WEBSITE_TOUR_CHAPTERS.length - 1;

  const goToChapter = (nextIdx: number) => {
    const clamped = Math.max(0, Math.min(WEBSITE_TOUR_CHAPTERS.length - 1, nextIdx));
    asmrAudio.playWoodTap(2);
    setChapterIndex(clamped);
    setViewIndex(0);
    setImgFailed(false);
  };

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        onClose();
      } else if (e.key === 'ArrowRight') {
        e.preventDefault();
        setChapterIndex((prev) => {
          const next = Math.min(WEBSITE_TOUR_CHAPTERS.length - 1, prev + 1);
          if (next !== prev) {
            setViewIndex(0);
            setImgFailed(false);
          }
          return next;
        });
      } else if (e.key === 'ArrowLeft') {
        e.preventDefault();
        setChapterIndex((prev) => {
          const next = Math.max(0, prev - 1);
          if (next !== prev) {
            setViewIndex(0);
            setImgFailed(false);
          }
          return next;
        });
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [onClose]);

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="website-tour-title"
      onClick={onClose}
      className="fixed inset-0 z-50 bg-[#1C2B1E]/60 dark:bg-black/75 backdrop-blur-[2px] overflow-y-auto p-3 sm:p-6 flex items-start sm:items-center justify-center"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-5xl my-2 sm:my-4 bg-[#FBFDF7] dark:bg-[#111A14] border border-[#DCE5D5] dark:border-[#2D4234] rounded-3xl overflow-hidden shadow-2xl"
      >
        {/* Top Tour Header + Chapter Navigation Rail */}
        <div className="bg-white dark:bg-[#18251C] border-b border-[#DCE5D5] dark:border-[#2D4234] px-5 sm:px-7 py-4 space-y-3.5">
          <div className="flex items-center justify-between gap-4">
            <div className="flex items-center gap-2.5 min-w-0">
              <div className="w-9 h-9 rounded-xl bg-[#E8F5EC] dark:bg-[#152E21] border border-[#C6E5D0] dark:border-[#28543C] text-[#2A7D4F] dark:text-[#4ADE80] flex items-center justify-center shrink-0">
                <Compass className="w-4 h-4" />
              </div>
              <div className="min-w-0">
                <div className="text-[11px] font-semibold text-[#2A7D4F] dark:text-[#4ADE80]">
                  MeadowBee Interactive Tour · Chapter {chapterIndex + 1} of {WEBSITE_TOUR_CHAPTERS.length}
                </div>
                <h2
                  id="website-tour-title"
                  className="font-display text-lg sm:text-xl font-extrabold text-[#1C2B1E] dark:text-[#F2F7F0] truncate"
                >
                  {chapter.title}
                </h2>
              </div>
            </div>

            <button
              type="button"
              onClick={onClose}
              aria-label="Close MeadowBee tour"
              className="w-9 h-9 rounded-xl bg-[#F2F6EC] dark:bg-[#203025] border border-[#DCE5D5] dark:border-[#2D4234] text-[#516354] dark:text-[#A9BBA8] hover:text-[#1C2B1E] dark:hover:text-[#F2F7F0] flex items-center justify-center shrink-0 cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          {/* Clickable 7-Chapter Progress Rail */}
          <div className="flex items-center gap-1.5 overflow-x-auto pb-0.5">
            {WEBSITE_TOUR_CHAPTERS.map((item, idx) => {
              const active = idx === chapterIndex;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => goToChapter(idx)}
                  className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    active
                      ? 'bg-[#1C2B1E] text-white dark:bg-[#F5B82E] dark:text-[#1C2B1E]'
                      : 'bg-[#F2F6EC] dark:bg-[#203025] text-[#516354] dark:text-[#A9BBA8] hover:text-[#1C2B1E] dark:hover:text-[#F2F7F0]'
                  }`}
                >
                  {item.stepLabel}
                </button>
              );
            })}
          </div>
        </div>

        {/* Main Split Stage: Live Screenshot Preview + Storybook Narrative */}
        <div className="p-5 sm:p-7 grid grid-cols-1 lg:grid-cols-12 gap-6 items-center">
          {/* Visual Preview Stage (7 columns) */}
          <div className="lg:col-span-7 space-y-3">
            <div className="rounded-2xl bg-white dark:bg-[#18251C] border border-[#DCE5D5] dark:border-[#2D4234] p-2.5 sm:p-3 shadow-xs">
              <div
                className={`rounded-xl overflow-hidden bg-[#F2F6EC] dark:bg-[#131E16] flex items-center justify-center ${
                  activeView.isPortrait ? 'py-3' : 'aspect-[16/10]'
                }`}
              >
                {imgFailed ? (
                  <div className="p-10 text-center text-xs text-[#516354] dark:text-[#A9BBA8]">
                    Preview image loading — explore live in MeadowBee!
                  </div>
                ) : (
                  <img
                    key={activeView.imagePath}
                    src={activeView.imagePath}
                    alt={activeView.alt}
                    onError={() => setImgFailed(true)}
                    className={
                      activeView.isPortrait
                        ? 'max-h-[370px] w-auto rounded-2xl border border-[#DCE5D5] dark:border-[#2D4234] shadow-md object-contain'
                        : 'w-full h-full object-cover object-top'
                    }
                  />
                )}
              </div>
            </div>

            {chapter.views.length > 1 && (
              <div className="flex items-center justify-center">
                <div className="inline-flex items-center gap-1 p-1 bg-white dark:bg-[#18251C] border border-[#DCE5D5] dark:border-[#2D4234] rounded-xl">
                  {chapter.views.map((view, idx) => (
                    <button
                      key={view.label}
                      type="button"
                      onClick={() => {
                        asmrAudio.playWoodTap(1);
                        setViewIndex(idx);
                        setImgFailed(false);
                      }}
                      className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                        idx === viewIndex
                          ? 'bg-[#FEF5DF] dark:bg-[#2E2514] text-[#8A5A0A] dark:text-[#FDE68A]'
                          : 'text-[#516354] dark:text-[#A9BBA8] hover:text-[#1C2B1E] dark:hover:text-[#F2F7F0]'
                      }`}
                    >
                      {view.label}
                    </button>
                  ))}
                </div>
              </div>
            )}
          </div>

          {/* Narrative & Key Highlights (5 columns) */}
          <div className="lg:col-span-5 space-y-4">
            <div className="space-y-1.5">
              <div className="text-xs font-semibold text-[#C27A0A] dark:text-[#F5B82E]">
                {chapter.subtitle}
              </div>
              <p className="text-sm text-[#1C2B1E] dark:text-[#E7EFE6] leading-relaxed">
                {chapter.description}
              </p>
            </div>

            <ul className="space-y-2.5 pt-1">
              {chapter.highlights.map((point) => (
                <li
                  key={point}
                  className="flex items-start gap-2.5 text-xs sm:text-sm text-[#516354] dark:text-[#A9BBA8] leading-snug"
                >
                  <CheckCircle2 className="w-4 h-4 text-[#2A7D4F] dark:text-[#4ADE80] shrink-0 mt-0.5" />
                  <span>{point}</span>
                </li>
              ))}
            </ul>

            {isLast && (onOpenStickers || onSignIn) && (
              <div className="pt-2 flex flex-wrap items-center gap-2.5">
                {onOpenStickers && (
                  <button
                    type="button"
                    onClick={() => {
                      onClose();
                      onOpenStickers();
                    }}
                    className="inline-flex items-center gap-2 px-4 py-2.5 min-h-[44px] rounded-xl bg-[#E09114] text-white font-display font-bold text-xs sm:text-sm hover:bg-[#C27A0A] transition-colors cursor-pointer"
                  >
                    <Sticker className="w-4 h-4 shrink-0" />
                    <span>Claim Free Sticker Pack</span>
                  </button>
                )}
                {onSignIn && (
                  <button
                    type="button"
                    onClick={() => {
                      onClose();
                      onSignIn();
                    }}
                    className="inline-flex items-center gap-2 px-4 py-2.5 min-h-[44px] rounded-xl bg-[#1C2B1E] text-white dark:bg-[#2A7D4F] font-semibold text-xs sm:text-sm hover:bg-[#2E4632] transition-colors cursor-pointer"
                  >
                    <Cloud className="w-4 h-4 shrink-0" />
                    <span>Sign in with Google</span>
                  </button>
                )}
              </div>
            )}
          </div>
        </div>

        {/* Bottom Tour Footer Controls */}
        <div className="bg-white dark:bg-[#18251C] border-t border-[#DCE5D5] dark:border-[#2D4234] px-5 sm:px-7 py-4 flex items-center justify-between gap-3">
          <button
            type="button"
            disabled={isFirst}
            onClick={() => goToChapter(chapterIndex - 1)}
            className="inline-flex items-center gap-1.5 px-4 py-2.5 min-h-[42px] rounded-xl bg-[#F2F6EC] dark:bg-[#203025] border border-[#DCE5D5] dark:border-[#2D4234] text-xs font-semibold text-[#1C2B1E] dark:text-[#F2F7F0] hover:bg-[#E7EFE0] dark:hover:bg-[#293D2F] disabled:opacity-40 disabled:cursor-not-allowed transition-colors cursor-pointer"
          >
            <ArrowLeft className="w-4 h-4" />
            <span>Previous</span>
          </button>

          <span className="hidden sm:inline text-[11px] font-mono text-[#516354] dark:text-[#A9BBA8]">
            Use ← / → keys to step through · Esc to close
          </span>

          {isLast ? (
            <button
              type="button"
              onClick={onClose}
              className="inline-flex items-center gap-1.5 px-5 py-2.5 min-h-[42px] rounded-xl bg-[#2A7D4F] text-white font-display font-bold text-xs sm:text-sm hover:bg-[#226640] transition-colors cursor-pointer"
            >
              <span>Finish Tour</span>
            </button>
          ) : (
            <button
              type="button"
              onClick={() => goToChapter(chapterIndex + 1)}
              className="inline-flex items-center gap-1.5 px-5 py-2.5 min-h-[42px] rounded-xl bg-[#E09114] text-white font-display font-bold text-xs sm:text-sm hover:bg-[#C27A0A] transition-colors cursor-pointer"
            >
              <span>Next Chapter</span>
              <ArrowRight className="w-4 h-4" />
            </button>
          )}
        </div>
      </div>
    </div>
  );
};
