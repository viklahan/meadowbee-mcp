import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Cloud, Compass, Flower2, Keyboard, Moon, Sticker, Sun, Sunrise, Volume2, X } from 'lucide-react';
import { type ThemePreference, useTheme } from '../context/ThemeContext';
import { speakText, stopSpeaking } from '../utils/speechEngine';
import {
  clearStickerGiveawayQueryParam,
  hasStickerGiveawayQueryParam,
} from '../utils/stickerExport';
import { MeadowBeeLogo } from './MeadowBeeLogo';
import { BuildBadge } from './BuildBadge';
import { StickerGiveawayModal } from './StickerPackGiveaway';
import {
  clearWebsiteTourQueryParam,
  hasWebsiteTourQueryParam,
  WebsiteTourModal,
} from './WebsiteTourModal';

export interface LandingPageProps {
  onSignIn?: () => void;
  authError?: string | null;
  children?: React.ReactNode;
}

/** Curated 84-word nature, meadow, and storybook bank — never uses child names or private lists. */
const SWARM_WORDS: readonly string[] = [
  'meadow',
  'clover',
  'pebble',
  'honey',
  'garden',
  'lantern',
  'bramble',
  'thistle',
  'willow',
  'acorn',
  'blossom',
  'nectar',
  'cricket',
  'firefly',
  'sunbeam',
  'dewdrop',
  'breeze',
  'orchard',
  'brook',
  'fern',
  'sparrow',
  'robin',
  'buttercup',
  'daisy',
  'lavender',
  'marigold',
  'primrose',
  'bluebell',
  'daffodil',
  'sunflower',
  'dandelion',
  'chamomile',
  'honeysuckle',
  'wildflower',
  'chrysanthemum',
  'hummingbird',
  'dragonfly',
  'bumblebee',
  'ladybug',
  'butterfly',
  'caterpillar',
  'hedgehog',
  'squirrel',
  'chipmunk',
  'foxglove',
  'moss',
  'lichen',
  'cedar',
  'maple',
  'birch',
  'sycamore',
  'chestnut',
  'hazelnut',
  'berry',
  'mulberry',
  'blackberry',
  'raspberry',
  'strawberry',
  'apricot',
  'peach',
  'plum',
  'cinnamon',
  'ginger',
  'vanilla',
  'caramel',
  'biscuit',
  'teacup',
  'storybook',
  'compass',
  'satchel',
  'ribbon',
  'quilt',
  'hammock',
  'treehouse',
  'windmill',
  'cobblestone',
  'footpath',
  'steppingstone',
  'rainbow',
  'cloudburst',
  'twilight',
  'starlight',
  'moonbeam',
  'constellation',
];

const AMBIENT_LETTERS = 'meadowclvrpbhnygtisfku'.split('');
const NEIGHBOUR_COUNT = 7;
const CELL_SIZE = 72;
const POINTER_AVOID_RADIUS = 80;
const AUTO_LAND_INTERVAL_SEC = 8.0;
const INITIAL_LAND_DELAY_SEC = 3.0;
const HOLD_DURATION_SEC = 2.6;
const MAX_TYPED_LENGTH = 24;

interface RectBox {
  left: number;
  top: number;
  right: number;
  bottom: number;
  width: number;
  height: number;
}

interface Bee {
  x: number;
  y: number;
  vx: number;
  vy: number;
  angle: number;
  scale: number;
  wingPhase: number;
  wingSpeed: number;
  letter: string | null;
  isAmbientCarrier: boolean;
  slotIndex: number;
  targetX: number;
  targetY: number;
  landProgress: number;
  bobPhase: number;
}

type SwarmMode = 'swarm' | 'landing' | 'landed' | 'typed';

function buildShuffledIndices(length: number, avoidFirst?: number): number[] {
  const arr = Array.from({ length }, (_, i) => i);
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    const tmp = arr[i];
    arr[i] = arr[j];
    arr[j] = tmp;
  }
  if (avoidFirst !== undefined && arr.length > 1 && arr[0] === avoidFirst) {
    const swapIdx = 1 + Math.floor(Math.random() * (arr.length - 1));
    const tmp = arr[0];
    arr[0] = arr[swapIdx];
    arr[swapIdx] = tmp;
  }
  return arr;
}

function computeTargetBeeCount(width: number, height: number): number {
  const area = width * height;
  const phoneArea = 375 * 780;
  const desktopArea = 1440 * 900;
  const t = Math.max(0, Math.min(1, (area - phoneArea) / (desktopArea - phoneArea)));
  return Math.round(120 + t * 180);
}

function createBee(width: number, height: number, index: number, carryLetter: boolean): Bee {
  const angle = Math.random() * Math.PI * 2;
  const speed = 70 + Math.random() * 65;
  const cx = width * 0.5;
  const cy = height * 0.44;
  const spreadX = width * 0.36;
  const spreadY = height * 0.34;
  return {
    x: cx + (Math.random() - 0.5) * 2 * spreadX,
    y: cy + (Math.random() - 0.5) * 2 * spreadY,
    vx: Math.cos(angle) * speed,
    vy: Math.sin(angle) * speed,
    angle,
    scale: 0.86 + Math.random() * 0.3,
    wingPhase: Math.random() * Math.PI * 2,
    wingSpeed: 24 + Math.random() * 10,
    letter: carryLetter ? AMBIENT_LETTERS[index % AMBIENT_LETTERS.length] : null,
    isAmbientCarrier: carryLetter,
    slotIndex: -1,
    targetX: cx,
    targetY: cy,
    landProgress: 0,
    bobPhase: Math.random() * Math.PI * 2,
  };
}

function computeRectAttenuation(
  x: number,
  y: number,
  rect: RectBox | null,
  minAlpha: number,
  feather = 28
): number {
  if (!rect || rect.width <= 0 || rect.height <= 0) return 1;
  const dx = Math.max(rect.left - x, 0, x - rect.right);
  const dy = Math.max(rect.top - y, 0, y - rect.bottom);
  const dist = Math.hypot(dx, dy);
  if (dist >= feather) return 1;
  const t = dist / feather;
  return minAlpha + (1 - minAlpha) * (t * t * (3 - 2 * t));
}

function measureWordSlots(
  ctx: CanvasRenderingContext2D,
  word: string,
  perch: RectBox,
  viewportWidth: number
): { fontSize: number; slots: Array<{ x: number; y: number; ch: string }>; totalWidth: number } {
  const maxWidth = Math.min(Math.max(viewportWidth - 40, 250), 700);
  const baseSize = viewportWidth < 480 ? 40 : viewportWidth < 768 ? 48 : 56;
  const tracking = 0.075;

  const measureRow = (rowStr: string, size: number) => {
    ctx.font = `800 ${size}px "Bricolage Grotesque", ui-sans-serif, system-ui, sans-serif`;
    const widths: number[] = [];
    let sum = 0;
    for (let i = 0; i < rowStr.length; i++) {
      const w = Math.max(ctx.measureText(rowStr[i]).width, size * 0.32);
      widths.push(w);
      sum += w;
      if (i < rowStr.length - 1) sum += size * tracking;
    }
    return { widths, sum };
  };

  // Try single-row layout first
  let singleSize = baseSize;
  let singleMeasured = measureRow(word, singleSize);
  while (singleMeasured.sum > maxWidth && singleSize > 20) {
    singleSize -= 2;
    singleMeasured = measureRow(word, singleSize);
  }

  const centerX = perch.left + perch.width * 0.5;
  const centerY = perch.top + perch.height * 0.52;

  // Use clean 2-row balanced wrap for very long words (13+ chars) if single-row gets too cramped
  const shouldWrap = word.length >= 13 && (singleSize < 26 || singleMeasured.sum > maxWidth);
  if (shouldWrap) {
    const splitAt = Math.ceil(word.length / 2);
    const row1 = word.slice(0, splitAt);
    const row2 = word.slice(splitAt);
    let twoRowSize = Math.min(baseSize - 8, viewportWidth < 480 ? 30 : 38);
    let m1 = measureRow(row1, twoRowSize);
    let m2 = measureRow(row2, twoRowSize);
    while (Math.max(m1.sum, m2.sum) > maxWidth && twoRowSize > 18) {
      twoRowSize -= 2;
      m1 = measureRow(row1, twoRowSize);
      m2 = measureRow(row2, twoRowSize);
    }

    const rowGap = twoRowSize * 1.18;
    const y1 = centerY - rowGap * 0.45;
    const y2 = centerY + rowGap * 0.55;
    const slots: Array<{ x: number; y: number; ch: string }> = [];

    let c1 = centerX - m1.sum * 0.5;
    for (let i = 0; i < row1.length; i++) {
      slots.push({ x: c1 + m1.widths[i] * 0.5, y: y1, ch: row1[i] });
      c1 += m1.widths[i] + twoRowSize * tracking;
    }

    let c2 = centerX - m2.sum * 0.5;
    for (let i = 0; i < row2.length; i++) {
      slots.push({ x: c2 + m2.widths[i] * 0.5, y: y2, ch: row2[i] });
      c2 += m2.widths[i] + twoRowSize * tracking;
    }

    return { fontSize: twoRowSize, slots, totalWidth: Math.max(m1.sum, m2.sum) };
  }

  let cursor = centerX - singleMeasured.sum * 0.5;
  const slots: Array<{ x: number; y: number; ch: string }> = [];
  for (let i = 0; i < word.length; i++) {
    const w = singleMeasured.widths[i];
    slots.push({ x: cursor + w * 0.5, y: centerY, ch: word[i] });
    cursor += w + singleSize * tracking;
  }

  return { fontSize: singleSize, slots, totalWidth: singleMeasured.sum };
}

function drawBeeBody(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  angle: number,
  scale: number,
  wingFlap: number,
  alpha: number,
  isNight: boolean
) {
  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.translate(x, y);
  ctx.rotate(angle);
  ctx.scale(scale, scale);

  // Warm firefly lantern halo in Night Meadow mode
  if (isNight) {
    ctx.fillStyle = 'rgba(245, 184, 46, 0.22)';
    ctx.beginPath();
    ctx.arc(0, 0, 9.2, 0, Math.PI * 2);
    ctx.fill();
  }

  // Faint translucent wings
  const wingOffset = wingFlap * 1.6;
  ctx.fillStyle = isNight ? 'rgba(242, 247, 240, 0.68)' : 'rgba(255, 255, 255, 0.78)';
  ctx.strokeStyle = isNight ? 'rgba(242, 247, 240, 0.22)' : 'rgba(28, 43, 30, 0.16)';
  ctx.lineWidth = 0.7;

  ctx.beginPath();
  ctx.ellipse(-0.5, -4.4 - wingOffset * 0.35, 3.3, 2.0, -0.35 - wingFlap * 0.15, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  ctx.beginPath();
  ctx.ellipse(-0.5, 4.4 + wingOffset * 0.35, 3.3, 2.0, 0.35 + wingFlap * 0.15, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // Honey-gold body (#F5B82E)
  ctx.fillStyle = '#F5B82E';
  ctx.beginPath();
  ctx.ellipse(0, 0, 5.4, 3.4, 0, 0, Math.PI * 2);
  ctx.fill();

  // Dark stripes (#1C2B1E) clipped to body contour
  ctx.save();
  ctx.beginPath();
  ctx.ellipse(0, 0, 5.3, 3.3, 0, 0, Math.PI * 2);
  ctx.clip();

  ctx.fillStyle = '#1C2B1E';
  ctx.fillRect(-1.0, -4, 1.45, 8);
  ctx.fillRect(-3.6, -4, 1.35, 8);
  ctx.beginPath();
  ctx.arc(4.8, 0, 2.1, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  // Subtle contour
  ctx.strokeStyle = isNight ? 'rgba(253, 230, 138, 0.45)' : 'rgba(28, 43, 30, 0.24)';
  ctx.lineWidth = 0.7;
  ctx.beginPath();
  ctx.ellipse(0, 0, 5.4, 3.4, 0, 0, Math.PI * 2);
  ctx.stroke();

  ctx.restore();
}

/**
 * Hand-sketched corner honeycomb clusters and fine meadow botanical sprigs.
 * Rendered as lightweight inline SVGs behind the canvas (zero external assets, zero RAF cost).
 */
const HoneycombBotanicalVignettes: React.FC<{ isNight: boolean }> = ({ isNight }) => {
  const lineColor = isNight ? '#76967E' : '#8AA384';
  const accentLine = isNight ? '#A4C2AB' : '#6F8D6A';
  const honeyFill = isNight ? 'rgba(245, 184, 46, 0.18)' : 'rgba(245, 184, 46, 0.14)';
  const honeyFillSoft = isNight ? 'rgba(245, 184, 46, 0.10)' : 'rgba(245, 184, 46, 0.08)';
  const blossomFill = isNight ? 'rgba(242, 247, 240, 0.22)' : 'rgba(255, 255, 255, 0.7)';

  // Helper to build a softly organic hand-drawn hexagon path around (cx, cy) with radius r
  const hexPath = (cx: number, cy: number, r: number, wobble = 0.8) => {
    const pts: Array<[number, number]> = [];
    for (let i = 0; i < 6; i++) {
      const a = (Math.PI / 3) * i - Math.PI / 6;
      const jitter = ((i % 2 === 0 ? 1 : -1) * wobble) + Math.sin(cx + i * 2.1) * wobble * 0.45;
      pts.push([cx + Math.cos(a) * (r + jitter), cy + Math.sin(a) * (r - jitter * 0.5)]);
    }
    return `M ${pts[0][0].toFixed(1)} ${pts[0][1].toFixed(1)} ` +
      pts.slice(1).map(([px, py]) => `L ${px.toFixed(1)} ${py.toFixed(1)}`).join(' ') +
      ' Z';
  };

  return (
    <div
      aria-hidden="true"
      className="fixed inset-0 z-0 pointer-events-none overflow-hidden select-none"
    >
      {/* Top-Left Cluster: Sketched Honeycomb + Clover Sprig */}
      <svg
        viewBox="0 0 320 300"
        fill="none"
        className="absolute -top-4 -left-4 w-48 h-44 sm:w-64 sm:h-60 lg:w-80 lg:h-72 opacity-70 dark:opacity-55 transition-opacity duration-300"
      >
        <g stroke={lineColor} strokeWidth="1.25" strokeLinecap="round" strokeLinejoin="round">
          <path d={hexPath(42, 42, 28)} fill={honeyFill} />
          <path d={hexPath(91, 42, 28)} fill={honeyFillSoft} />
          <path d={hexPath(140, 42, 27)} />
          <path d={hexPath(66, 85, 28)} fill={honeyFillSoft} />
          <path d={hexPath(115, 85, 28)} fill={honeyFill} />
          <path d={hexPath(164, 85, 26)} strokeDasharray="4 3" opacity="0.65" />
          <path d={hexPath(42, 128, 27)} />
          <path d={hexPath(91, 128, 27)} strokeDasharray="5 3" opacity="0.7" />
        </g>
        {/* Second delicate pencil pass for hand-sketched character */}
        <g stroke={lineColor} strokeWidth="0.65" opacity="0.45" strokeLinecap="round">
          <path d={hexPath(43, 43, 28.6, 1.3)} />
          <path d={hexPath(116, 86, 28.5, 1.2)} />
          <path d={hexPath(67, 86, 28.4, 1.1)} />
        </g>
        {/* Curving clover & grass sprig */}
        <g stroke={accentLine} strokeWidth="1.2" strokeLinecap="round" strokeLinejoin="round" opacity="0.8">
          <path d="M 18 228 Q 48 188 92 162" />
          <path d="M 32 246 Q 74 218 118 206" strokeWidth="1" opacity="0.65" />
          {/* Three-leaf clover */}
          <path d="M 92 162 C 84 148, 98 140, 102 154 C 106 142, 120 150, 108 162 C 118 172, 102 180, 96 168 C 86 176, 78 164, 92 162 Z" fill={honeyFillSoft} />
          {/* Tiny meadow bud */}
          <circle cx="122" cy="204" r="3.5" fill={honeyFill} />
          <circle cx="52" cy="194" r="2.2" fill={honeyFill} />
        </g>
      </svg>

      {/* Top-Right Cluster: Sketched Comb + Wild Chamomile */}
      <svg
        viewBox="0 0 320 300"
        fill="none"
        className="absolute -top-4 -right-4 w-48 h-44 sm:w-64 sm:h-60 lg:w-80 lg:h-72 opacity-70 dark:opacity-55 transition-opacity duration-300"
      >
        <g stroke={lineColor} strokeWidth="1.25" strokeLinecap="round" strokeLinejoin="round">
          <path d={hexPath(278, 46, 28)} fill={honeyFill} />
          <path d={hexPath(229, 46, 28)} />
          <path d={hexPath(180, 46, 26)} strokeDasharray="4 3" opacity="0.65" />
          <path d={hexPath(254, 89, 28)} fill={honeyFillSoft} />
          <path d={hexPath(205, 89, 27)} fill={honeyFill} />
          <path d={hexPath(278, 132, 27)} />
          <path d={hexPath(229, 132, 26)} strokeDasharray="5 3" opacity="0.65" />
        </g>
        <g stroke={lineColor} strokeWidth="0.65" opacity="0.45" strokeLinecap="round">
          <path d={hexPath(277, 47, 28.5, 1.2)} />
          <path d={hexPath(206, 90, 27.6, 1.2)} />
        </g>
        {/* Delicate chamomile stem */}
        <g stroke={accentLine} strokeWidth="1.15" strokeLinecap="round" strokeLinejoin="round" opacity="0.8">
          <path d="M 304 232 Q 264 196 226 176" />
          <path d="M 282 212 Q 252 210 236 220" strokeWidth="1" opacity="0.65" />
          {/* Little sketched daisy petals */}
          <g transform="translate(222 173)">
            <ellipse cx="0" cy="-7" rx="2.6" ry="5" fill={blossomFill} />
            <ellipse cx="6.5" cy="-2" rx="5" ry="2.6" transform="rotate(-18 6.5 -2)" fill={blossomFill} />
            <ellipse cx="4.5" cy="5.5" rx="2.6" ry="5" transform="rotate(-35 4.5 5.5)" fill={blossomFill} />
            <ellipse cx="-4.5" cy="5.5" rx="2.6" ry="5" transform="rotate(35 -4.5 5.5)" fill={blossomFill} />
            <ellipse cx="-6.5" cy="-2" rx="5" ry="2.6" transform="rotate(18 -6.5 -2)" fill={blossomFill} />
            <circle cx="0" cy="0" r="3.4" fill="#F5B82E" fillOpacity="0.65" />
          </g>
        </g>
      </svg>

      {/* Bottom-Left Cluster: Low Honeycomb + Meadow Grass Blades */}
      <svg
        viewBox="0 0 320 260"
        fill="none"
        className="absolute -bottom-4 -left-4 w-44 h-36 sm:w-64 sm:h-52 lg:w-80 lg:h-64 opacity-70 dark:opacity-55 transition-opacity duration-300"
      >
        <g stroke={lineColor} strokeWidth="1.25" strokeLinecap="round" strokeLinejoin="round">
          <path d={hexPath(40, 218, 28)} fill={honeyFill} />
          <path d={hexPath(89, 218, 28)} fill={honeyFillSoft} />
          <path d={hexPath(138, 218, 26)} strokeDasharray="4 3" opacity="0.65" />
          <path d={hexPath(64, 175, 27)} />
          <path d={hexPath(113, 175, 26)} fill={honeyFillSoft} />
          <path d={hexPath(40, 132, 26)} strokeDasharray="5 3" opacity="0.6" />
        </g>
        <g stroke={accentLine} strokeWidth="1.15" strokeLinecap="round" opacity="0.78">
          <path d="M 150 252 Q 168 202 198 176" />
          <path d="M 164 254 Q 186 220 218 206" strokeWidth="1" opacity="0.65" />
          <circle cx="199" cy="174" r="3.2" fill={honeyFill} />
          <circle cx="220" cy="205" r="2.4" fill={honeyFill} />
        </g>
      </svg>

      {/* Bottom-Right Cluster: Honeycomb + Clover & Wild Sprigs */}
      <svg
        viewBox="0 0 320 260"
        fill="none"
        className="absolute -bottom-4 -right-4 w-44 h-36 sm:w-64 sm:h-52 lg:w-80 lg:h-64 opacity-70 dark:opacity-55 transition-opacity duration-300"
      >
        <g stroke={lineColor} strokeWidth="1.25" strokeLinecap="round" strokeLinejoin="round">
          <path d={hexPath(280, 216, 28)} fill={honeyFill} />
          <path d={hexPath(231, 216, 28)} />
          <path d={hexPath(182, 216, 26)} strokeDasharray="4 3" opacity="0.6" />
          <path d={hexPath(256, 173, 28)} fill={honeyFillSoft} />
          <path d={hexPath(207, 173, 27)} fill={honeyFill} />
          <path d={hexPath(280, 130, 26)} strokeDasharray="5 3" opacity="0.6" />
        </g>
        <g stroke={lineColor} strokeWidth="0.65" opacity="0.45" strokeLinecap="round">
          <path d={hexPath(279, 217, 28.6, 1.2)} />
          <path d={hexPath(208, 174, 27.6, 1.1)} />
        </g>
        <g stroke={accentLine} strokeWidth="1.15" strokeLinecap="round" strokeLinejoin="round" opacity="0.78">
          <path d="M 166 252 Q 146 206 116 184" />
          <path d="M 148 254 Q 134 226 102 214" strokeWidth="1" opacity="0.6" />
          <path d="M 116 184 C 106 174, 118 164, 124 176 C 130 166, 142 176, 130 186 C 138 196, 122 200, 118 190 C 108 196, 102 184, 116 184 Z" fill={honeyFillSoft} />
        </g>
      </svg>
    </div>
  );
};

export function LandingPage({ onSignIn, authError, children }: LandingPageProps) {
  const { preference, isNight, dayPeriod, periodLabel, setPreference } = useTheme();
  const isNightRef = useRef(isNight);
  isNightRef.current = isNight;

  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const headerRef = useRef<HTMLElement | null>(null);
  const wordPerchRef = useRef<HTMLDivElement | null>(null);
  const cardRef = useRef<HTMLDivElement | null>(null);
  const spellInputRef = useRef<HTMLInputElement | null>(null);

  const [typedWord, setTypedWord] = useState('');
  const typedWordRef = useRef('');
  const [spellInputOpen, setSpellInputOpen] = useState(false);
  const [reducedMotion, setReducedMotion] = useState(false);
  const [activeSpelledWord, setActiveSpelledWord] = useState<string>('');
  const [isSpeaking, setIsSpeaking] = useState(false);
  const isSpeakingRef = useRef(false);
  const [srAnnouncement, setSrAnnouncement] = useState('');
  const [stickerModalOpen, setStickerModalOpen] = useState(() => hasStickerGiveawayQueryParam());
  const [tourModalOpen, setTourModalOpen] = useState(
    () => !hasStickerGiveawayQueryParam() && hasWebsiteTourQueryParam()
  );
  const modalOpenRef = useRef(stickerModalOpen || tourModalOpen);
  modalOpenRef.current = stickerModalOpen || tourModalOpen;

  const simActionsRef = useRef<{
    triggerDemoLand: () => void;
    setCustomWord: (word: string) => void;
    redrawStatic: () => void;
  }>({
    triggerDemoLand: () => {},
    setCustomWord: () => {},
    redrawStatic: () => {},
  });

  // Cancel speech cleanly on unmount
  useEffect(() => {
    return () => {
      stopSpeaking();
    };
  }, []);

  // Redraw static honeycomb immediately when Day/Night flips in reduced-motion mode
  useEffect(() => {
    if (reducedMotion) {
      simActionsRef.current.redrawStatic();
    }
  }, [isNight, reducedMotion]);

  // Track prefers-reduced-motion live
  useEffect(() => {
    if (typeof window === 'undefined' || !window.matchMedia) return;
    const mq = window.matchMedia('(prefers-reduced-motion: reduce)');
    const update = () => setReducedMotion(mq.matches);
    update();
    if (mq.addEventListener) {
      mq.addEventListener('change', update);
      return () => mq.removeEventListener('change', update);
    }
    mq.addListener(update);
    return () => mq.removeListener(update);
  }, []);

  // Main Canvas Simulation (topological boids + spatial grid + 84-word shuffle bag + reduced-motion static honeycomb)
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let width = window.innerWidth;
    let height = window.innerHeight;
    let dpr = Math.min(window.devicePixelRatio || 1, 2);

    let headerRect: RectBox | null = null;
    let perchRect: RectBox = {
      left: width * 0.1,
      top: height * 0.28,
      right: width * 0.9,
      bottom: height * 0.28 + 104,
      width: width * 0.8,
      height: 104,
    };
    let cardRect: RectBox | null = null;

    const toRectBox = (el: HTMLElement | null): RectBox | null => {
      if (!el) return null;
      const r = el.getBoundingClientRect();
      return {
        left: r.left,
        top: r.top,
        right: r.right,
        bottom: r.bottom,
        width: r.width,
        height: r.height,
      };
    };

    const syncLayoutRects = () => {
      headerRect = toRectBox(headerRef.current);
      cardRect = toRectBox(cardRef.current);
      const measuredPerch = toRectBox(wordPerchRef.current);
      if (measuredPerch && measuredPerch.height > 0) {
        perchRect = measuredPerch;
      } else {
        perchRect = {
          left: width * 0.1,
          top: height * 0.26,
          right: width * 0.9,
          bottom: height * 0.26 + 104,
          width: width * 0.8,
          height: 104,
        };
      }
    };

    // Non-repeating shuffled 84-word bag
    let wordBag = buildShuffledIndices(SWARM_WORDS.length);
    let lastWordIdx = -1;
    const pullNextSwarmWord = (): string => {
      if (wordBag.length === 0) {
        wordBag = buildShuffledIndices(SWARM_WORDS.length, lastWordIdx);
      }
      const idx = wordBag.shift() ?? 0;
      lastWordIdx = idx;
      return SWARM_WORDS[idx];
    };

    let bees: Bee[] = [];
    let mode: SwarmMode = 'swarm';
    let currentWord = '';
    let currentFontSize = 48;
    let currentWordWidth = 220;
    let swarmTimer = INITIAL_LAND_DELAY_SEC;
    let holdTimer = 0;
    let landElapsed = 0;
    let simTime = 0;
    let speakPulse = 0;

    // Spatial grid (reused every frame)
    let gridCols = 1;
    let gridRows = 1;
    let grid: number[][] = [];

    const rebuildGridBuckets = () => {
      gridCols = Math.max(1, Math.ceil(width / CELL_SIZE));
      gridRows = Math.max(1, Math.ceil(height / CELL_SIZE));
      const total = gridCols * gridRows;
      if (grid.length !== total) {
        grid = Array.from({ length: total }, () => []);
      }
    };

    const ensureBeeCount = () => {
      const target = computeTargetBeeCount(width, height);
      const carrierTarget = Math.max(20, Math.round(target * 0.14));
      while (bees.length < target) {
        const idx = bees.length;
        bees.push(createBee(width, height, idx, idx < carrierTarget));
      }
      if (bees.length > target) {
        for (let i = bees.length - 1; i >= 0 && bees.length > target; i--) {
          if (bees[i].slotIndex === -1 && !bees[i].isAmbientCarrier) {
            bees.splice(i, 1);
          }
        }
        if (bees.length > target) {
          bees.length = target;
        }
      }
    };

    const releaseLandedBees = (gentleImpulse = true) => {
      for (let i = 0; i < bees.length; i++) {
        const b = bees[i];
        if (b.slotIndex !== -1) {
          b.slotIndex = -1;
          if (!b.isAmbientCarrier) {
            b.letter = null;
          }
          if (gentleImpulse) {
            const liftAngle = -Math.PI * 0.5 + (Math.random() - 0.5) * 1.8;
            const speed = 95 + Math.random() * 55;
            b.vx = Math.cos(liftAngle) * speed;
            b.vy = Math.sin(liftAngle) * speed;
          }
        }
      }
      currentWord = '';
      setActiveSpelledWord('');
    };

    const assignWordToBees = (word: string, nextMode: 'landing' | 'typed') => {
      const clean = word.toLowerCase().replace(/[^a-z]/g, '').slice(0, MAX_TYPED_LENGTH);
      if (!clean) {
        releaseLandedBees(true);
        mode = 'swarm';
        swarmTimer = AUTO_LAND_INTERVAL_SEC;
        return;
      }

      syncLayoutRects();
      const layout = measureWordSlots(ctx, clean, perchRect, width);
      currentFontSize = layout.fontSize;
      currentWordWidth = layout.totalWidth;

      const slotOwners: Array<number | null> = new Array(clean.length).fill(null);
      const usedBeeIndices = new Set<number>();

      for (let i = 0; i < bees.length; i++) {
        const b = bees[i];
        if (
          b.slotIndex >= 0 &&
          b.slotIndex < clean.length &&
          b.letter === clean[b.slotIndex] &&
          slotOwners[b.slotIndex] === null
        ) {
          slotOwners[b.slotIndex] = i;
          usedBeeIndices.add(i);
          b.targetX = layout.slots[b.slotIndex].x;
          b.targetY = layout.slots[b.slotIndex].y;
        }
      }

      for (let i = 0; i < bees.length; i++) {
        if (!usedBeeIndices.has(i) && bees[i].slotIndex !== -1) {
          const b = bees[i];
          b.slotIndex = -1;
          if (!b.isAmbientCarrier) b.letter = null;
          const liftAngle = -Math.PI * 0.5 + (Math.random() - 0.5) * 1.4;
          b.vx = Math.cos(liftAngle) * 105;
          b.vy = Math.sin(liftAngle) * 105;
        }
      }

      for (let s = 0; s < clean.length; s++) {
        if (slotOwners[s] !== null) continue;
        const slot = layout.slots[s];
        let bestIdx = -1;
        let bestScore = Infinity;

        for (let i = 0; i < bees.length; i++) {
          if (usedBeeIndices.has(i)) continue;
          const b = bees[i];
          const dist = Math.hypot(b.x - slot.x, b.y - slot.y);
          const letterBonus = b.letter === slot.ch ? 0.55 : b.isAmbientCarrier ? 0.85 : 1.0;
          const score = dist * letterBonus;
          if (score < bestScore) {
            bestScore = score;
            bestIdx = i;
          }
        }

        if (bestIdx !== -1) {
          const chosen = bees[bestIdx];
          usedBeeIndices.add(bestIdx);
          slotOwners[s] = bestIdx;
          chosen.slotIndex = s;
          chosen.letter = slot.ch;
          chosen.targetX = slot.x;
          chosen.targetY = slot.y;
        }
      }

      currentWord = clean;
      mode = nextMode;
      landElapsed = 0;
      holdTimer = HOLD_DURATION_SEC;
      setActiveSpelledWord(clean);
    };

    const repositionAssignedSlots = () => {
      if (!currentWord) return;
      const layout = measureWordSlots(ctx, currentWord, perchRect, width);
      currentFontSize = layout.fontSize;
      currentWordWidth = layout.totalWidth;
      for (let i = 0; i < bees.length; i++) {
        const b = bees[i];
        if (b.slotIndex >= 0 && b.slotIndex < layout.slots.length) {
          b.targetX = layout.slots[b.slotIndex].x;
          b.targetY = layout.slots[b.slotIndex].y;
        }
      }
    };

    const drawStaticHoneycomb = () => {
      syncLayoutRects();
      ctx.clearRect(0, 0, width, height);
      const night = isNightRef.current;

      const wordToShow = currentWord || SWARM_WORDS[0];
      const layout = measureWordSlots(ctx, wordToShow, perchRect, width);

      const hexStepX = width < 520 ? 54 : 64;
      const hexStepY = Math.round(hexStepX * 0.866);
      const wordCenterX = perchRect.left + perchRect.width * 0.5;
      const wordCenterY = perchRect.top + perchRect.height * 0.52;
      const wordRx = Math.max(layout.totalWidth * 0.56 + 34, 120);
      const wordRy = 52;

      let rowIdx = 0;
      for (let y = 34; y < height - 24; y += hexStepY) {
        const offsetX = rowIdx % 2 === 0 ? 0 : hexStepX * 0.5;
        for (let x = 28 + offsetX; x < width - 20; x += hexStepX) {
          const nx = (x - wordCenterX) / wordRx;
          const ny = (y - wordCenterY) / wordRy;
          if (nx * nx + ny * ny < 1) continue;

          const cardAtt = computeRectAttenuation(x, y, cardRect, 0.14, 24);
          const headAtt = computeRectAttenuation(x, y, headerRect, 0.22, 24);
          const alpha = (night ? 0.62 : 0.52) * Math.min(cardAtt, headAtt);
          const restingAngle = (rowIdx + Math.round(x / hexStepX)) % 2 === 0 ? -0.18 : 0.18;
          drawBeeBody(ctx, x, y, restingAngle, 0.9, 0, alpha, night);
        }
        rowIdx++;
      }

      ctx.save();
      ctx.font = `800 ${layout.fontSize}px "Bricolage Grotesque", ui-sans-serif, system-ui, sans-serif`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';

      for (let i = 0; i < layout.slots.length; i++) {
        const slot = layout.slots[i];
        ctx.fillStyle = night ? 'rgba(245, 184, 46, 0.8)' : 'rgba(245, 184, 46, 0.55)';
        ctx.beginPath();
        ctx.arc(slot.x, slot.y + layout.fontSize * 0.44, 3.2, 0, Math.PI * 2);
        ctx.fill();

        ctx.fillStyle = night ? '#F2F7F0' : '#1C2B1E';
        ctx.fillText(slot.ch, slot.x, slot.y);

        drawBeeBody(
          ctx,
          slot.x + layout.fontSize * 0.16,
          slot.y - layout.fontSize * 0.52,
          -0.22,
          0.95,
          0,
          0.95,
          night
        );
      }
      ctx.restore();
    };

    const resizeCanvas = () => {
      width = window.innerWidth;
      height = window.innerHeight;
      dpr = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = Math.max(1, Math.floor(width * dpr));
      canvas.height = Math.max(1, Math.floor(height * dpr));
      canvas.style.width = `${width}px`;
      canvas.style.height = `${height}px`;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

      syncLayoutRects();
      rebuildGridBuckets();
      ensureBeeCount();
      repositionAssignedSlots();

      if (reducedMotion) {
        drawStaticHoneycomb();
      }
    };

    resizeCanvas();

    const handleLayoutShift = () => {
      syncLayoutRects();
      repositionAssignedSlots();
      if (reducedMotion) drawStaticHoneycomb();
    };
    const resizeObserver =
      typeof ResizeObserver !== 'undefined' ? new ResizeObserver(handleLayoutShift) : null;
    if (resizeObserver) {
      if (cardRef.current) resizeObserver.observe(cardRef.current);
      if (wordPerchRef.current) resizeObserver.observe(wordPerchRef.current);
      if (headerRef.current) resizeObserver.observe(headerRef.current);
    }
    let fontsCancelled = false;
    if (document.fonts && document.fonts.ready) {
      void document.fonts.ready.then(() => {
        if (!fontsCancelled) handleLayoutShift();
      });
    }

    simActionsRef.current = {
      triggerDemoLand: () => {
        const nextWord = pullNextSwarmWord();
        if (reducedMotion) {
          currentWord = nextWord;
          setActiveSpelledWord(nextWord);
          drawStaticHoneycomb();
        } else {
          releaseLandedBees(true);
          assignWordToBees(nextWord, 'landing');
        }
        setSrAnnouncement(`Bees spelled ${nextWord}`);
      },
      setCustomWord: (word: string) => {
        if (reducedMotion) {
          currentWord = word;
          setActiveSpelledWord(word || SWARM_WORDS[0]);
          drawStaticHoneycomb();
        } else if (!word) {
          releaseLandedBees(true);
          mode = 'swarm';
          swarmTimer = AUTO_LAND_INTERVAL_SEC;
        } else {
          assignWordToBees(word, 'typed');
        }
      },
      redrawStatic: () => {
        drawStaticHoneycomb();
      },
    };

    const vv = window.visualViewport;

    if (reducedMotion) {
      currentWord = SWARM_WORDS[0];
      setActiveSpelledWord(SWARM_WORDS[0]);
      drawStaticHoneycomb();
      window.addEventListener('resize', resizeCanvas);
      window.addEventListener('scroll', handleLayoutShift, { passive: true });
      vv?.addEventListener('resize', handleLayoutShift);
      vv?.addEventListener('scroll', handleLayoutShift);
      return () => {
        fontsCancelled = true;
        resizeObserver?.disconnect();
        window.removeEventListener('resize', resizeCanvas);
        window.removeEventListener('scroll', handleLayoutShift);
        vv?.removeEventListener('resize', handleLayoutShift);
        vv?.removeEventListener('scroll', handleLayoutShift);
      };
    }

    const pointer = { x: -9999, y: -9999, active: false };

    const handlePointerMove = (e: PointerEvent) => {
      pointer.x = e.clientX;
      pointer.y = e.clientY;
      pointer.active = true;
    };

    const handlePointerLeave = () => {
      pointer.active = false;
    };

    const handleTouchMove = (e: TouchEvent) => {
      if (e.touches.length > 0) {
        pointer.x = e.touches[0].clientX;
        pointer.y = e.touches[0].clientY;
        pointer.active = true;
      }
    };

    const handleTouchEnd = () => {
      pointer.active = false;
    };

    window.addEventListener('pointermove', handlePointerMove, { passive: true });
    window.addEventListener('pointerleave', handlePointerLeave, { passive: true });
    window.addEventListener('blur', handlePointerLeave);
    window.addEventListener('touchmove', handleTouchMove, { passive: true });
    window.addEventListener('touchend', handleTouchEnd, { passive: true });
    window.addEventListener('touchcancel', handleTouchEnd, { passive: true });
    window.addEventListener('resize', resizeCanvas);
    window.addEventListener('scroll', handleLayoutShift, { passive: true });
    vv?.addEventListener('resize', handleLayoutShift);
    vv?.addEventListener('scroll', handleLayoutShift);

    const topIdx = new Int32Array(NEIGHBOUR_COUNT);
    const topDistSq = new Float64Array(NEIGHBOUR_COUNT);

    const findTopologicalNeighbours = (beeIndex: number): number => {
      const self = bees[beeIndex];
      const cx = Math.max(0, Math.min(gridCols - 1, Math.floor(self.x / CELL_SIZE)));
      const cy = Math.max(0, Math.min(gridRows - 1, Math.floor(self.y / CELL_SIZE)));

      let count = 0;
      let worstPos = 0;
      let worstDistSq = -1;
      const maxRing = Math.max(gridCols, gridRows);

      for (let ring = 0; ring <= maxRing; ring++) {
        if (count === NEIGHBOUR_COUNT && ring >= 2) {
          const minRingDist = (ring - 1) * CELL_SIZE;
          if (minRingDist * minRingDist >= worstDistSq) break;
        }

        const minY = Math.max(0, cy - ring);
        const maxY = Math.min(gridRows - 1, cy + ring);
        const minX = Math.max(0, cx - ring);
        const maxX = Math.min(gridCols - 1, cx + ring);

        for (let gy = minY; gy <= maxY; gy++) {
          for (let gx = minX; gx <= maxX; gx++) {
            if (ring > 0 && gx > minX && gx < maxX && gy > minY && gy < maxY) continue;
            const bucket = grid[gy * gridCols + gx];
            for (let k = 0; k < bucket.length; k++) {
              const otherIdx = bucket[k];
              if (otherIdx === beeIndex) continue;
              const other = bees[otherIdx];
              if (other.slotIndex !== -1) continue;
              const dx = other.x - self.x;
              const dy = other.y - self.y;
              const dSq = dx * dx + dy * dy;

              if (count < NEIGHBOUR_COUNT) {
                topIdx[count] = otherIdx;
                topDistSq[count] = dSq;
                if (dSq > worstDistSq) {
                  worstDistSq = dSq;
                  worstPos = count;
                }
                count++;
              } else if (dSq < worstDistSq) {
                topIdx[worstPos] = otherIdx;
                topDistSq[worstPos] = dSq;
                worstDistSq = topDistSq[0];
                worstPos = 0;
                for (let m = 1; m < NEIGHBOUR_COUNT; m++) {
                  if (topDistSq[m] > worstDistSq) {
                    worstDistSq = topDistSq[m];
                    worstPos = m;
                  }
                }
              }
            }
          }
        }
      }
      return count;
    };

    let rafId = 0;
    let lastTimestamp = performance.now();
    let isPaused = document.hidden;

    const stepAndRender = (now: number) => {
      if (isPaused) return;
      rafId = window.requestAnimationFrame(stepAndRender);

      const dt = Math.min(0.05, Math.max(0.001, (now - lastTimestamp) / 1000));
      lastTimestamp = now;
      simTime += dt;

      const night = isNightRef.current;

      if (isSpeakingRef.current) {
        speakPulse = Math.min(1, speakPulse + dt * 4.5);
      } else {
        speakPulse = Math.max(0, speakPulse - dt * 3.2);
      }

      // Update Landing / Hold / Liftoff State Machine (pauses liftoff while speaking!)
      if (mode === 'swarm') {
        swarmTimer -= dt;
        if (swarmTimer <= 0) {
          assignWordToBees(pullNextSwarmWord(), 'landing');
        }
      } else if (mode === 'landing') {
        landElapsed += dt;
        let allSettled = true;
        for (let i = 0; i < bees.length; i++) {
          const b = bees[i];
          if (b.slotIndex !== -1 && Math.hypot(b.targetX - b.x, b.targetY - b.y) > 10) {
            allSettled = false;
            break;
          }
        }
        if (allSettled || landElapsed > 1.15) {
          mode = 'landed';
          holdTimer = HOLD_DURATION_SEC;
        }
      } else if (mode === 'landed') {
        if (!isSpeakingRef.current) {
          holdTimer -= dt;
        }
        if (holdTimer <= 0) {
          releaseLandedBees(true);
          mode = 'swarm';
          swarmTimer = AUTO_LAND_INTERVAL_SEC;
        }
      }

      for (let i = 0; i < grid.length; i++) {
        grid[i].length = 0;
      }
      for (let i = 0; i < bees.length; i++) {
        const b = bees[i];
        const gx = Math.max(0, Math.min(gridCols - 1, Math.floor(b.x / CELL_SIZE)));
        const gy = Math.max(0, Math.min(gridRows - 1, Math.floor(b.y / CELL_SIZE)));
        grid[gy * gridCols + gx].push(i);
      }

      const isWordActive = mode !== 'swarm' && currentWord.length > 0;
      const wordCenterX = perchRect.left + perchRect.width * 0.5;
      const wordCenterY = perchRect.top + perchRect.height * 0.52;
      const orbitRx = Math.max(currentWordWidth * 0.5 + 84, 150);
      const orbitRy = 80;

      const flockAttractorX = width * 0.5 + Math.sin(simTime * 0.27) * width * 0.16;
      const flockAttractorY = height * 0.44 + Math.cos(simTime * 0.21) * height * 0.12;

      const sepRadius = 28;
      const minSpeed = 58;
      const maxSpeed = 162;
      const maxAccel = 340;
      const margin = 46;

      for (let i = 0; i < bees.length; i++) {
        const b = bees[i];
        b.wingPhase += dt * b.wingSpeed;

        if (b.slotIndex !== -1) {
          const speakHop =
            speakPulse > 0.01 ? Math.sin(simTime * 9 - b.slotIndex * 0.55) * 3.2 * speakPulse : 0;
          const bobY = Math.sin(simTime * 3.1 + b.bobPhase) * 2.2 * b.landProgress + speakHop;
          const dx = b.targetX - b.x;
          const dy = b.targetY + bobY - b.y;
          const dist = Math.hypot(dx, dy);

          const springK = 14.5;
          const damping = 0.82;
          b.vx = (b.vx + dx * springK * dt) * Math.pow(damping, dt * 60);
          b.vy = (b.vy + dy * springK * dt) * Math.pow(damping, dt * 60);

          if (pointer.active) {
            const pdx = b.x - pointer.x;
            const pdy = b.y - pointer.y;
            const pDist = Math.hypot(pdx, pdy);
            if (pDist > 1 && pDist < POINTER_AVOID_RADIUS * 0.85) {
              const push = (1 - pDist / (POINTER_AVOID_RADIUS * 0.85)) * 28;
              b.vx += (pdx / pDist) * push * dt * 10;
              b.vy += (pdy / pDist) * push * dt * 10;
            }
          }

          b.x += b.vx * dt;
          b.y += b.vy * dt;

          const nearTarget = dist < 56 ? 1 - dist / 56 : 0;
          const targetProgress = Math.max(0.12, Math.min(1, nearTarget * 1.15));
          b.landProgress += (targetProgress - b.landProgress) * Math.min(1, dt * 7.5);

          const flightAngle = Math.atan2(b.vy, b.vx);
          const restAngle = -0.22 + Math.sin(simTime * 2.4 + b.bobPhase) * 0.08;
          const desiredAngle = b.landProgress > 0.65 ? restAngle : flightAngle;
          const angleDiff = Math.atan2(
            Math.sin(desiredAngle - b.angle),
            Math.cos(desiredAngle - b.angle)
          );
          b.angle += angleDiff * Math.min(1, dt * 9);
          continue;
        }

        if (b.landProgress > 0.005) {
          b.landProgress *= Math.pow(0.84, dt * 60);
        } else {
          b.landProgress = 0;
        }

        const nCount = findTopologicalNeighbours(i);
        let sepX = 0;
        let sepY = 0;
        let aliX = 0;
        let aliY = 0;
        let cohX = 0;
        let cohY = 0;

        for (let k = 0; k < nCount; k++) {
          const other = bees[topIdx[k]];
          const dSq = topDistSq[k];
          const dist = Math.sqrt(dSq) || 0.001;

          aliX += other.vx;
          aliY += other.vy;
          cohX += other.x;
          cohY += other.y;

          if (dist < sepRadius) {
            const strength = (sepRadius - dist) / sepRadius;
            sepX += ((b.x - other.x) / dist) * strength;
            sepY += ((b.y - other.y) / dist) * strength;
          }
        }

        let ax = 0;
        let ay = 0;

        if (nCount > 0) {
          aliX /= nCount;
          aliY /= nCount;
          ax += (aliX - b.vx) * 1.45;
          ay += (aliY - b.vy) * 1.45;

          cohX = cohX / nCount - b.x;
          cohY = cohY / nCount - b.y;
          ax += cohX * 0.72;
          ay += cohY * 0.72;

          ax += sepX * 265;
          ay += sepY * 265;
        }

        if (isWordActive) {
          const rx = b.x - wordCenterX;
          const ry = b.y - wordCenterY;
          const normDist = Math.hypot(rx / orbitRx, ry / orbitRy) || 0.001;

          const radialDelta = 1.15 - normDist;
          ax += (rx / orbitRx) * radialDelta * 130;
          ay += (ry / orbitRy) * radialDelta * 130;

          const tangentX = -(ry / orbitRy);
          const tangentY = rx / orbitRx;
          ax += tangentX * 88;
          ay += tangentY * 88;
        } else {
          const toCx = flockAttractorX - b.x;
          const toCy = flockAttractorY - b.y;
          ax += toCx * 0.34;
          ay += toCy * 0.34;

          const wave =
            Math.sin(b.x * 0.0055 + simTime * 0.9) + Math.cos(b.y * 0.006 - simTime * 0.7);
          ax += Math.cos(wave) * 28;
          ay += Math.sin(wave) * 28;
        }

        if (b.x < margin) ax += (margin - b.x) * 6.5;
        else if (b.x > width - margin) ax -= (b.x - (width - margin)) * 6.5;
        if (b.y < margin) ay += (margin - b.y) * 6.5;
        else if (b.y > height - margin) ay -= (b.y - (height - margin)) * 6.5;

        if (pointer.active) {
          const pdx = b.x - pointer.x;
          const pdy = b.y - pointer.y;
          const pDist = Math.hypot(pdx, pdy);
          if (pDist > 0.5 && pDist < POINTER_AVOID_RADIUS) {
            const factor = 1 - pDist / POINTER_AVOID_RADIUS;
            const force = factor * factor * 560;
            ax += (pdx / pDist) * force;
            ay += (pdy / pDist) * force;
          }
        }

        const aMag = Math.hypot(ax, ay);
        if (aMag > maxAccel) {
          ax = (ax / aMag) * maxAccel;
          ay = (ay / aMag) * maxAccel;
        }

        b.vx += ax * dt;
        b.vy += ay * dt;

        const speed = Math.hypot(b.vx, b.vy) || 1;
        if (speed < minSpeed) {
          b.vx = (b.vx / speed) * minSpeed;
          b.vy = (b.vy / speed) * minSpeed;
        } else if (speed > maxSpeed) {
          b.vx = (b.vx / speed) * maxSpeed;
          b.vy = (b.vy / speed) * maxSpeed;
        }

        b.x += b.vx * dt;
        b.y += b.vy * dt;

        const targetAngle = Math.atan2(b.vy, b.vx);
        const diff = Math.atan2(Math.sin(targetAngle - b.angle), Math.cos(targetAngle - b.angle));
        b.angle += diff * Math.min(1, dt * 10);
      }

      // Render frame
      ctx.clearRect(0, 0, width, height);

      // Soft acoustic honey ripple when speaking the landed word aloud
      if (isWordActive && speakPulse > 0.02) {
        const ringPhase = (simTime * 1.45) % 1;
        const ringRx = Math.max(currentWordWidth * 0.45, 72) + ringPhase * 52;
        const ringRy = 34 + ringPhase * 24;
        ctx.save();
        ctx.strokeStyle = '#F5B82E';
        ctx.globalAlpha = (1 - ringPhase) * 0.42 * speakPulse;
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        ctx.ellipse(wordCenterX, wordCenterY, ringRx, ringRy, 0, 0, Math.PI * 2);
        ctx.stroke();
        ctx.restore();
      }

      // Pass 1: Free-flying bees
      for (let i = 0; i < bees.length; i++) {
        const b = bees[i];
        if (b.slotIndex !== -1) continue;

        const cardAtt = computeRectAttenuation(b.x, b.y, cardRect, 0.16, 28);
        const headAtt = computeRectAttenuation(b.x, b.y, headerRect, 0.28, 24);
        const alpha = (night ? 0.92 : 0.88) * Math.min(cardAtt, headAtt);
        const wingFlap = Math.sin(b.wingPhase);

        drawBeeBody(ctx, b.x, b.y, b.angle, b.scale, wingFlap, alpha, night);

        if (b.letter) {
          ctx.save();
          ctx.globalAlpha = alpha * 0.84;
          ctx.font = '700 10px "Plus Jakarta Sans", ui-sans-serif, system-ui, sans-serif';
          ctx.textAlign = 'center';
          ctx.textBaseline = 'middle';
          ctx.fillStyle = night ? 'rgba(32, 48, 37, 0.92)' : 'rgba(254, 245, 223, 0.9)';
          ctx.beginPath();
          ctx.arc(b.x, b.y + 10.5, 6.2, 0, Math.PI * 2);
          ctx.fill();
          ctx.fillStyle = night ? '#FDE68A' : '#1C2B1E';
          ctx.fillText(b.letter, b.x, b.y + 10.8);
          ctx.restore();
        }
      }

      // Pass 2: Landed / landing letter-bees
      for (let i = 0; i < bees.length; i++) {
        const b = bees[i];
        if (b.slotIndex === -1 || !b.letter) continue;

        const p = b.landProgress;
        const eased = p * p * (3 - 2 * p);
        const letterSize = 11 + (currentFontSize - 11) * eased;
        const wingFlap = Math.sin(b.wingPhase);

        if (eased > 0.2) {
          ctx.save();
          ctx.globalAlpha = eased * (night ? 0.82 : 0.65);
          ctx.fillStyle = '#F5B82E';
          ctx.beginPath();
          ctx.arc(b.x, b.y + letterSize * 0.46, 3.1 * eased, 0, Math.PI * 2);
          ctx.fill();
          ctx.restore();
        }

        ctx.save();
        ctx.globalAlpha = 0.72 + 0.28 * eased;
        ctx.font = `800 ${letterSize.toFixed(1)}px "Bricolage Grotesque", ui-sans-serif, system-ui, sans-serif`;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillStyle = night ? '#F2F7F0' : '#1C2B1E';
        ctx.fillText(b.letter, b.x, b.y);
        ctx.restore();

        const beeOffsetX = eased * (letterSize * 0.16);
        const beeOffsetY = -eased * (letterSize * 0.54) + (1 - eased) * -10;
        drawBeeBody(
          ctx,
          b.x + beeOffsetX,
          b.y + beeOffsetY,
          b.angle,
          b.scale * (0.95 + 0.08 * eased),
          wingFlap,
          0.96,
          night
        );
      }
    };

    const handleVisibilityChange = () => {
      if (document.hidden) {
        isPaused = true;
        window.cancelAnimationFrame(rafId);
      } else {
        isPaused = false;
        lastTimestamp = performance.now();
        rafId = window.requestAnimationFrame(stepAndRender);
      }
    };

    document.addEventListener('visibilitychange', handleVisibilityChange);
    if (!isPaused) {
      lastTimestamp = performance.now();
      rafId = window.requestAnimationFrame(stepAndRender);
    }

    return () => {
      fontsCancelled = true;
      resizeObserver?.disconnect();
      window.cancelAnimationFrame(rafId);
      document.removeEventListener('visibilitychange', handleVisibilityChange);
      window.removeEventListener('pointermove', handlePointerMove);
      window.removeEventListener('pointerleave', handlePointerLeave);
      window.removeEventListener('blur', handlePointerLeave);
      window.removeEventListener('touchmove', handleTouchMove);
      window.removeEventListener('touchend', handleTouchEnd);
      window.removeEventListener('touchcancel', handleTouchEnd);
      window.removeEventListener('resize', resizeCanvas);
      window.removeEventListener('scroll', handleLayoutShift);
      vv?.removeEventListener('resize', handleLayoutShift);
      vv?.removeEventListener('scroll', handleLayoutShift);
    };
  }, [reducedMotion]);

  // Keyboard listener: type a-z (up to 24 chars); Backspace removes; Escape releases
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (modalOpenRef.current) return;
      if (e.metaKey || e.ctrlKey || e.altKey) return;

      const active = document.activeElement as HTMLElement | null;
      if (
        active &&
        (active.tagName === 'INPUT' ||
          active.tagName === 'TEXTAREA' ||
          active.tagName === 'SELECT' ||
          active.isContentEditable)
      ) {
        return;
      }

      if (e.key === 'Escape') {
        stopSpeaking();
        isSpeakingRef.current = false;
        setIsSpeaking(false);
        const hadWord = typedWordRef.current.length > 0;
        typedWordRef.current = '';
        setTypedWord('');
        simActionsRef.current.setCustomWord('');
        if (hadWord) {
          setSrAnnouncement('Bees released back to the swarm');
        }
        return;
      }

      if (e.key === 'Backspace') {
        if (!typedWordRef.current) return;
        e.preventDefault();
        stopSpeaking();
        isSpeakingRef.current = false;
        setIsSpeaking(false);
        const next = typedWordRef.current.slice(0, -1);
        typedWordRef.current = next;
        setTypedWord(next);
        simActionsRef.current.setCustomWord(next);
        setSrAnnouncement(next ? `Spelling ${next}` : 'Bees released back to the swarm');
        return;
      }

      if (/^[a-zA-Z]$/.test(e.key)) {
        if (typedWordRef.current.length >= MAX_TYPED_LENGTH) return;
        stopSpeaking();
        isSpeakingRef.current = false;
        setIsSpeaking(false);
        const next = typedWordRef.current + e.key.toLowerCase();
        typedWordRef.current = next;
        setTypedWord(next);
        simActionsRef.current.setCustomWord(next);
        setSrAnnouncement(`Spelling ${next}`);
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, []);

  const applyTypedWord = useCallback((raw: string) => {
    const clean = raw.toLowerCase().replace(/[^a-z]/g, '').slice(0, MAX_TYPED_LENGTH);
    stopSpeaking();
    isSpeakingRef.current = false;
    setIsSpeaking(false);
    typedWordRef.current = clean;
    setTypedWord(clean);
    simActionsRef.current.setCustomWord(clean);
    setSrAnnouncement(clean ? `Spelling ${clean}` : 'Bees released back to the swarm');
  }, []);

  const handleLandClick = useCallback(() => {
    stopSpeaking();
    isSpeakingRef.current = false;
    setIsSpeaking(false);
    typedWordRef.current = '';
    setTypedWord('');
    setSpellInputOpen(false);
    spellInputRef.current?.blur();
    simActionsRef.current.triggerDemoLand();
  }, []);

  const handleReleaseTyped = useCallback(() => {
    stopSpeaking();
    isSpeakingRef.current = false;
    setIsSpeaking(false);
    typedWordRef.current = '';
    setTypedWord('');
    setSpellInputOpen(false);
    spellInputRef.current?.blur();
    simActionsRef.current.setCustomWord('');
    setSrAnnouncement('Bees released back to the swarm');
  }, []);

  const handleOpenSpellInput = useCallback(() => {
    setSpellInputOpen(true);
    // Focus synchronously inside the tap handler so iOS Safari & Android Chrome open the soft keyboard
    const input = spellInputRef.current;
    if (input) {
      input.focus();
      const len = input.value.length;
      try {
        input.setSelectionRange(len, len);
      } catch {
        // Ignore selection errors on unsupported input states
      }
    }
  }, []);

  const handleSpellInputChange = useCallback(
    (e: React.ChangeEvent<HTMLInputElement>) => {
      applyTypedWord(e.target.value);
    },
    [applyTypedWord]
  );

  const handleSpellInputKeyDown = useCallback(
    (e: React.KeyboardEvent<HTMLInputElement>) => {
      if (e.key === 'Enter') {
        e.preventDefault();
        setSpellInputOpen(false);
        spellInputRef.current?.blur();
        return;
      }
      if (e.key === 'Escape') {
        e.preventDefault();
        handleReleaseTyped();
      }
    },
    [handleReleaseTyped]
  );

  const handleSpeakLandedWord = useCallback(() => {
    if (!activeSpelledWord) return;
    isSpeakingRef.current = true;
    setIsSpeaking(true);
    setSrAnnouncement(`Pronouncing ${activeSpelledWord}`);
    speakText(activeSpelledWord, {
      onStart: () => {
        isSpeakingRef.current = true;
        setIsSpeaking(true);
      },
      onEnd: () => {
        isSpeakingRef.current = false;
        setIsSpeaking(false);
      },
    });
  }, [activeSpelledWord]);

  const handleSignInClick = useCallback(() => {
    stopSpeaking();
    isSpeakingRef.current = false;
    setIsSpeaking(false);
    onSignIn?.();
  }, [onSignIn]);

  // Subtle time-of-day atmospheric radial wash (Morning Dew / Sunny Meadow / Golden Dusk / Night Meadow)
  const atmosphereStyle: React.CSSProperties = isNight
    ? {
        backgroundImage:
          'radial-gradient(ellipse 72% 48% at 50% 0%, rgba(42, 125, 79, 0.16), transparent 72%), radial-gradient(ellipse 65% 42% at 85% 96%, rgba(245, 184, 46, 0.09), transparent 70%)',
      }
    : dayPeriod === 'morning'
      ? {
          backgroundImage:
            'radial-gradient(ellipse 75% 50% at 15% 0%, rgba(186, 224, 210, 0.34), transparent 70%), radial-gradient(ellipse 60% 45% at 88% 12%, rgba(254, 245, 223, 0.55), transparent 70%)',
        }
      : dayPeriod === 'sunny'
        ? {
            backgroundImage:
              'radial-gradient(ellipse 70% 52% at 82% 4%, rgba(245, 184, 46, 0.16), transparent 70%), radial-gradient(ellipse 65% 45% at 14% 96%, rgba(42, 125, 79, 0.08), transparent 70%)',
          }
        : {
            backgroundImage:
              'radial-gradient(ellipse 76% 52% at 50% 0%, rgba(245, 184, 46, 0.19), transparent 70%), radial-gradient(ellipse 68% 44% at 50% 100%, rgba(217, 91, 67, 0.09), transparent 72%)',
          };

  return (
    <div
      style={atmosphereStyle}
      className="relative min-h-dvh w-full overflow-x-hidden bg-[#FBFDF7] dark:bg-[#111A14] text-[#1C2B1E] dark:text-[#F2F7F0] flex flex-col justify-between transition-colors duration-300 selection:bg-[#F5B82E]/30"
    >
      {/* Layer 1: Hand-sketched corner honeycomb clusters & meadow botanicals */}
      <HoneycombBotanicalVignettes isNight={isNight} />

      {/* Layer 2: Full-viewport murmuration canvas behind content */}
      <canvas
        ref={canvasRef}
        aria-hidden="true"
        className="fixed inset-0 z-0 w-full h-full pointer-events-none"
      />

      {/* Screen-reader announcement for interactive spelling / Land / pronunciation */}
      <div className="sr-only" aria-live="polite" aria-atomic="true">
        {srAnnouncement}
      </div>

      {/* Top Header: MeadowBee Emblem + Wordmark + One-Line Subtitle */}
      <header
        ref={headerRef}
        className="relative z-10 w-full max-w-xl mx-auto px-5 pt-8 sm:pt-12 text-center"
      >
        <div className="flex justify-center">
          <MeadowBeeLogo variant="hero" as="h1" subtitle="From Beuk Studio" />
        </div>
        <p className="mt-3 text-sm sm:text-base text-[#516354] dark:text-[#A9BBA8] leading-relaxed text-balance">
          Spelling practice for our family, one honeyed word at a time.
        </p>
      </header>

      {/* Main Stage: Interactive Word Perch + Centered Sign-in Card */}
      <main className="relative z-10 flex-1 flex flex-col items-center justify-center px-4 sm:px-6 py-4">
        {/* Reserved airspace directly above the sign-in card where letter-bees land — tap to hear aloud */}
        <div
          ref={wordPerchRef}
          className="relative w-full max-w-2xl h-28 sm:h-32 mb-3 sm:mb-4 flex items-end justify-center"
        >
          {activeSpelledWord && (
            <button
              type="button"
              onClick={handleSpeakLandedWord}
              aria-label={`Hear ${activeSpelledWord} pronounced aloud`}
              className="group absolute inset-0 flex flex-col items-center justify-end pb-0.5 rounded-2xl cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#2A7D4F] dark:focus-visible:outline-[#F5B82E]"
            >
              <span
                className={`inline-flex items-center gap-1 text-[11px] font-medium transition-opacity duration-200 ${
                  isSpeaking
                    ? 'text-[#C27A0A] dark:text-[#F5B82E] opacity-100'
                    : 'text-[#516354] dark:text-[#A9BBA8] opacity-75 group-hover:opacity-100'
                }`}
              >
                <Volume2 className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                <span>{isSpeaking ? 'Listening…' : 'Tap word to hear'}</span>
              </span>
            </button>
          )}
        </div>

        {/* Mounted-in-place phone & desktop word input right under the perch so soft keyboards stay below the bees */}
        <div
          className={
            spellInputOpen
              ? 'w-full max-w-sm mb-3.5 flex items-center gap-2 px-3.5 py-2 rounded-2xl bg-white/95 dark:bg-[#18251C]/95 border-2 border-[#E09114] dark:border-[#F5B82E] shadow-[0_6px_20px_rgba(224,145,20,0.14)] transition-all'
              : 'w-px h-px overflow-hidden opacity-0 mb-1'
          }
        >
          <Keyboard
            className="w-4 h-4 text-[#C27A0A] dark:text-[#F5B82E] shrink-0"
            aria-hidden="true"
          />
          <input
            ref={spellInputRef}
            type="text"
            inputMode="text"
            enterKeyHint="done"
            autoComplete="off"
            autoCorrect="off"
            autoCapitalize="none"
            spellCheck={false}
            maxLength={MAX_TYPED_LENGTH}
            value={typedWord}
            onChange={handleSpellInputChange}
            onKeyDown={handleSpellInputKeyDown}
            onFocus={() => setSpellInputOpen(true)}
            onBlur={() => setSpellInputOpen(false)}
            tabIndex={spellInputOpen ? 0 : -1}
            aria-label="Type any word for the bees to spell"
            placeholder="Type any word for the bees…"
            className="flex-1 min-w-0 bg-transparent text-base font-medium text-[#1C2B1E] dark:text-[#F2F7F0] placeholder:text-[#7B8B7D] dark:placeholder:text-[#8CA38D] focus:outline-none"
          />
          {typedWord && (
            <button
              type="button"
              onPointerDown={(e) => e.preventDefault()}
              onClick={handleReleaseTyped}
              aria-label="Clear word and release bees"
              className="w-8 h-8 rounded-lg text-[#516354] dark:text-[#A9BBA8] hover:text-[#1C2B1E] dark:hover:text-[#F2F7F0] hover:bg-[#F2F6EC] dark:hover:bg-[#203025] flex items-center justify-center shrink-0 cursor-pointer"
            >
              <X className="w-4 h-4" aria-hidden="true" />
            </button>
          )}
          <button
            type="button"
            onPointerDown={(e) => e.preventDefault()}
            onClick={() => {
              setSpellInputOpen(false);
              spellInputRef.current?.blur();
            }}
            className="px-2.5 py-1.5 rounded-lg bg-[#FEF5DF] dark:bg-[#2E2514] text-[#9A5B06] dark:text-[#F5B82E] text-xs font-semibold hover:bg-[#FCEBBF] dark:hover:bg-[#3A2E18] shrink-0 cursor-pointer"
          >
            Done
          </button>
        </div>

        {/* Centered Sign-in Card */}
        <div
          ref={cardRef}
          className="w-full max-w-sm bg-white/95 dark:bg-[#18251C]/95 backdrop-blur-[2px] border border-[#DCE5D5] dark:border-[#2D4234] rounded-3xl p-6 sm:p-7 shadow-[0_8px_30px_rgba(28,43,30,0.06)] dark:shadow-[0_12px_36px_rgba(0,0,0,0.35)] text-center transition-colors duration-300"
        >
          {children ? (
            children
          ) : (
            <>
              <button
                type="button"
                onClick={handleSignInClick}
                className="w-full min-h-[48px] inline-flex items-center justify-center gap-2.5 px-5 py-3 rounded-xl bg-[#1C2B1E] text-white hover:bg-[#2E4632] dark:bg-[#F5B82E] dark:text-[#1C2B1E] dark:hover:bg-[#FBBF24] text-sm font-semibold active:scale-[0.99] transition-all cursor-pointer whitespace-nowrap focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#2A7D4F] dark:focus-visible:outline-[#F5B82E]"
              >
                <Cloud
                  className="w-4 h-4 text-[#F5B82E] dark:text-[#1C2B1E] shrink-0"
                  aria-hidden="true"
                />
                <span>Sign in with Google</span>
              </button>

              <p className="mt-3.5 text-xs text-[#516354] dark:text-[#A9BBA8] leading-relaxed">
                Invite-only. Ask the family admin if you can&apos;t get in.
              </p>

              {authError && (
                <p
                  role="alert"
                  className="mt-3 text-xs font-medium text-[#B4432E] dark:text-[#FCA5A5] leading-relaxed"
                >
                  {authError}
                </p>
              )}
            </>
          )}
        </div>

        {/* Quiet Swarm & Day/Night Controls below card (touch-friendly >= 44px) */}
        <div className="mt-4 flex flex-wrap items-center justify-center gap-2.5">
          <button
            type="button"
            onClick={handleLandClick}
            aria-label={
              activeSpelledWord
                ? `Land another word with the bees (currently ${activeSpelledWord})`
                : 'Land a word with the bees'
            }
            className="inline-flex items-center gap-1.5 min-h-[44px] px-4 py-2 rounded-xl bg-white/85 dark:bg-[#18251C]/90 border border-[#DCE5D5] dark:border-[#2D4234] text-xs font-semibold text-[#1C2B1E] dark:text-[#F2F7F0] hover:bg-[#FEF5DF] hover:border-[#F5B82E] dark:hover:bg-[#203025] dark:hover:border-[#F5B82E]/70 active:scale-[0.98] transition-all cursor-pointer whitespace-nowrap focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#2A7D4F] dark:focus-visible:outline-[#F5B82E]"
          >
            <Flower2
              className="w-3.5 h-3.5 text-[#2A7D4F] dark:text-[#4ADE80] shrink-0"
              aria-hidden="true"
            />
            <span>Land</span>
          </button>

          <button
            type="button"
            onClick={handleOpenSpellInput}
            aria-expanded={spellInputOpen}
            aria-label="Type a word for the bees to spell"
            className={`inline-flex items-center gap-1.5 min-h-[44px] px-4 py-2 rounded-xl border text-xs font-semibold active:scale-[0.98] transition-all cursor-pointer whitespace-nowrap focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#2A7D4F] dark:focus-visible:outline-[#F5B82E] ${
              spellInputOpen
                ? 'bg-[#FEF5DF] dark:bg-[#2E2514] border-[#E09114] dark:border-[#F5B82E] text-[#9A5B06] dark:text-[#F5B82E]'
                : 'bg-white/85 dark:bg-[#18251C]/90 border-[#DCE5D5] dark:border-[#2D4234] text-[#1C2B1E] dark:text-[#F2F7F0] hover:bg-[#FEF5DF] hover:border-[#F5B82E] dark:hover:bg-[#203025] dark:hover:border-[#F5B82E]/70'
            }`}
          >
            <Keyboard
              className="w-3.5 h-3.5 text-[#C27A0A] dark:text-[#F5B82E] shrink-0"
              aria-hidden="true"
            />
            <span>Spell</span>
          </button>

          {typedWord && (
            <button
              type="button"
              onClick={handleReleaseTyped}
              className="inline-flex items-center gap-1 min-h-[44px] px-3.5 py-2 rounded-xl bg-white/85 dark:bg-[#18251C]/90 border border-[#DCE5D5] dark:border-[#2D4234] text-xs font-medium text-[#516354] dark:text-[#A9BBA8] hover:text-[#1C2B1E] dark:hover:text-[#F2F7F0] hover:bg-[#F2F6EC] dark:hover:bg-[#203025] transition-colors cursor-pointer whitespace-nowrap focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#2A7D4F] dark:focus-visible:outline-[#F5B82E]"
            >
              <X className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
              <span>Release</span>
            </button>
          )}

          <button
            type="button"
            onClick={() => setTourModalOpen(true)}
            aria-label="Take a guided visual tour of MeadowBee"
            className="inline-flex items-center gap-1.5 min-h-[44px] px-4 py-2 rounded-xl bg-[#E8F5EC]/95 dark:bg-[#152E21]/95 border border-[#C6E5D0] dark:border-[#28543C] text-xs font-semibold text-[#2A7D4F] dark:text-[#4ADE80] hover:bg-[#D8EEDF] hover:border-[#2A7D4F] dark:hover:bg-[#1E3F2D] active:scale-[0.98] transition-all cursor-pointer whitespace-nowrap focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#2A7D4F] dark:focus-visible:outline-[#F5B82E]"
          >
            <Compass className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
            <span>Tour</span>
          </button>

          <button
            type="button"
            onClick={() => setStickerModalOpen(true)}
            aria-label="Open free MeadowBee character and meadow sticker pack giveaway"
            className="inline-flex items-center gap-1.5 min-h-[44px] px-4 py-2 rounded-xl bg-[#FEF5DF]/95 dark:bg-[#2E2514]/95 border border-[#EFE0B8] dark:border-[#5A461C] text-xs font-semibold text-[#8A5A0A] dark:text-[#FDE68A] hover:bg-[#FCEBBF] hover:border-[#E09114] dark:hover:bg-[#3A2E18] active:scale-[0.98] transition-all cursor-pointer whitespace-nowrap focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#2A7D4F] dark:focus-visible:outline-[#F5B82E]"
          >
            <Sticker className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
            <span>Free Stickers</span>
          </button>

          <div
            role="group"
            aria-label="Meadow theme mode"
            title={
              preference === 'auto'
                ? `Auto local-time theme (${periodLabel} · Day 6am–7pm, Night 7pm–6am)`
                : `Manual ${preference === 'night' ? 'Night' : 'Day'} theme`
            }
            className="inline-flex items-center p-1 rounded-xl bg-white/85 dark:bg-[#18251C]/90 border border-[#DCE5D5] dark:border-[#2D4234]"
          >
            {(
              [
                {
                  id: 'auto',
                  label: 'Auto',
                  icon: <Sunrise className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />,
                  aria: `Automatic theme by local time (currently ${periodLabel})`,
                },
                {
                  id: 'day',
                  label: 'Day',
                  icon: <Sun className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />,
                  aria: 'Switch to sunlit Day Meadow theme',
                },
                {
                  id: 'night',
                  label: 'Night',
                  icon: <Moon className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />,
                  aria: 'Switch to starlit Night Meadow theme',
                },
              ] as Array<{ id: ThemePreference; label: string; icon: React.ReactNode; aria: string }>
            ).map((opt) => {
              const active = preference === opt.id;
              return (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => setPreference(opt.id)}
                  aria-pressed={active}
                  aria-label={opt.aria}
                  className={`inline-flex items-center gap-1 min-h-[36px] px-2.5 py-1.5 rounded-lg text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#2A7D4F] dark:focus-visible:outline-[#F5B82E] ${
                    active
                      ? 'bg-[#FEF5DF] dark:bg-[#2E2514] text-[#9A5B06] dark:text-[#F5B82E]'
                      : 'text-[#516354] dark:text-[#A9BBA8] hover:text-[#1C2B1E] dark:hover:text-[#F2F7F0]'
                  }`}
                >
                  {opt.icon}
                  <span>{opt.label}</span>
                </button>
              );
            })}
          </div>
        </div>

        <p className="hidden sm:block mt-2 text-[11px] text-[#516354] dark:text-[#A9BBA8]">
          {typedWord
            ? 'Backspace to edit · Esc to release · Tap word to hear'
            : 'Type any word to spell with the swarm'}
        </p>
      </main>

      {/* Tiny Footer */}
      <footer className="relative z-10 w-full px-4 py-4 pb-safe text-center space-y-1">
        <p className="text-[11px] text-[#516354] dark:text-[#A9BBA8]">
          Word clues from Merriam-Webster&apos;s dictionaries.
        </p>
        <div className="md:hidden">
          <BuildBadge variant="inline" />
        </div>
      </footer>

      {stickerModalOpen && (
        <StickerGiveawayModal
          onClose={() => {
            setStickerModalOpen(false);
            clearStickerGiveawayQueryParam();
          }}
        />
      )}

      {tourModalOpen && (
        <WebsiteTourModal
          onClose={() => {
            setTourModalOpen(false);
            clearWebsiteTourQueryParam();
          }}
          onOpenStickers={() => setStickerModalOpen(true)}
          onSignIn={onSignIn}
        />
      )}
    </div>
  );
}

export default LandingPage;
