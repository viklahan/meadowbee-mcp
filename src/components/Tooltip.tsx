import React, { useCallback, useEffect, useId, useLayoutEffect, useRef, useState } from 'react';
import { HelpCircle } from 'lucide-react';

interface TooltipProps {
  content: string;
  children: React.ReactNode;
  position?: 'top' | 'bottom';
  align?: 'center' | 'left' | 'right';
  className?: string;
}

const EDGE_GAP = 8;
const ARROW_INSET = 14;

/**
 * Horizontal nudge that keeps a popover bubble inside the viewport. Runs on mount/resize
 * too, not just on hover: a hidden (opacity-0 / visibility:hidden) bubble still takes
 * part in layout, so an unclamped one near the edge makes the whole page scroll
 * sideways on phones. Returns the shift in px for the caller to add to its transform.
 */
function useViewportClamp(align: 'center' | 'left' | 'right', deps: React.DependencyList) {
  const bubbleRef = useRef<HTMLSpanElement | null>(null);
  const [shift, setShift] = useState(0);
  const shiftRef = useRef(0);

  const clampToViewport = useCallback(() => {
    const el = bubbleRef.current;
    const anchor = el?.offsetParent;
    if (!el || !(anchor instanceof HTMLElement)) return;
    // Work out where the bubble sits *before* our shift from its anchor (the relative
    // wrapper) and its unscaled width, never from its own on-screen box: that box is
    // distorted mid-transition and by a resting scale-95.
    const a = anchor.getBoundingClientRect();
    const w = el.offsetWidth;
    const naturalLeft = align === 'left' ? a.left : align === 'right' ? a.right - w : a.left + a.width / 2 - w / 2;
    const naturalRight = naturalLeft + w;
    const viewport = document.documentElement.clientWidth;
    let next = 0;
    if (naturalLeft < EDGE_GAP) next = EDGE_GAP - naturalLeft;
    else if (naturalRight > viewport - EDGE_GAP) next = viewport - EDGE_GAP - naturalRight;
    if (next !== shiftRef.current) {
      shiftRef.current = next;
      setShift(next);
    }
  }, [align]);

  useLayoutEffect(() => {
    clampToViewport();
    // Watch the page box, not just window resize: a vertical scrollbar appearing after
    // content loads narrows the page by ~15px without firing a resize event.
    const ro = typeof ResizeObserver !== 'undefined' ? new ResizeObserver(clampToViewport) : null;
    ro?.observe(document.documentElement);
    window.addEventListener('resize', clampToViewport);
    return () => {
      ro?.disconnect();
      window.removeEventListener('resize', clampToViewport);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [clampToViewport, ...deps]);

  return { bubbleRef, shift, clampToViewport };
}

/**
 * Places a bubble with layout offsets (left/right), not a changing transform: Chrome can
 * keep a stale scroll width after a transform-only move, leaving phones scrolling sideways.
 */
function bubbleOffsetStyle(align: 'center' | 'left' | 'right', shift: number): React.CSSProperties {
  if (align === 'left') return { left: `${shift}px` };
  if (align === 'right') return { right: `${-shift}px` };
  return { left: `calc(50% + ${shift}px)`, transform: 'translateX(-50%)' };
}

/**
 * Accessible meadow tooltip: shows on hover and keyboard focus, supports left / center /
 * right alignment, clamps itself inside the viewport so it never clips off a phone edge,
 * and is linked to its trigger with aria-describedby for screen readers.
 */
export const Tooltip: React.FC<TooltipProps> = ({
  content,
  children,
  position = 'top',
  align = 'center',
  className = '',
}) => {
  const id = useId();
  const { bubbleRef, shift, clampToViewport } = useViewportClamp(align, [content]);

  const posClasses =
    position === 'bottom' ? 'top-full mt-2' : 'bottom-full mb-2';
  const bubbleStyle = bubbleOffsetStyle(align, shift);

  // The arrow moves opposite to the bubble's shift so it keeps pointing at the trigger.
  const arrowStyle: React.CSSProperties =
    align === 'right'
      ? { right: `${ARROW_INSET + shift}px` }
      : align === 'left'
      ? { left: `${ARROW_INSET - shift}px` }
      : { left: `calc(50% - ${shift}px)`, transform: 'translateX(-50%) rotate(45deg)' };

  const arrowClasses =
    position === 'bottom' ? '-top-1 border-t border-l' : '-bottom-1 border-b border-r';

  // Attach aria-describedby to the trigger when it's a single element.
  const trigger = React.isValidElement<{ 'aria-describedby'?: string }>(children)
    ? React.cloneElement(children, {
        'aria-describedby': [children.props['aria-describedby'], id].filter(Boolean).join(' '),
      })
    : children;

  return (
    <span
      className={`relative inline-flex group/tip ${className}`}
      onPointerEnter={clampToViewport}
      onFocus={clampToViewport}
    >
      {trigger}
      <span
        ref={bubbleRef}
        id={id}
        role="tooltip"
        style={bubbleStyle}
        className={`pointer-events-none absolute z-50 ${posClasses} w-max max-w-[min(240px,calc(100vw-16px))] rounded-xl bg-[#1C2B1E] dark:bg-[#24382A] text-[#FBFDF7] border border-[#2F4633] dark:border-[#3E5A46] px-3 py-1.5 text-[11px] font-medium leading-snug text-center shadow-lg invisible opacity-0 transition-[opacity,visibility] duration-150 group-hover/tip:visible group-hover/tip:opacity-100 group-has-[:focus-visible]/tip:visible group-has-[:focus-visible]/tip:opacity-100`}
      >
        {content}
        <span
          aria-hidden="true"
          style={arrowStyle}
          className={`absolute w-2 h-2 bg-[#1C2B1E] dark:bg-[#24382A] border-[#2F4633] dark:border-[#3E5A46] rotate-45 ${arrowClasses}`}
        />
      </span>
    </span>
  );
};

interface HelpTipProps {
  text: string;
  label?: string;
  position?: 'top' | 'bottom';
  align?: 'center' | 'left' | 'right';
}

/**
 * Tap- and hover-friendly inline `?` help popover designed for both desktop mice and mobile touchscreens.
 */
export const HelpTip: React.FC<HelpTipProps> = ({
  text,
  label = 'More help',
  position = 'top',
  align = 'center',
}) => {
  const [open, setOpen] = useState(false);
  const rootRef = useRef<HTMLSpanElement | null>(null);

  useEffect(() => {
    if (!open) return;
    const handleOutside = (e: MouseEvent | TouchEvent) => {
      if (rootRef.current && !rootRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    document.addEventListener('mousedown', handleOutside);
    document.addEventListener('touchstart', handleOutside);
    return () => {
      document.removeEventListener('mousedown', handleOutside);
      document.removeEventListener('touchstart', handleOutside);
    };
  }, [open]);

  const { bubbleRef, shift, clampToViewport } = useViewportClamp(align, [text, open]);

  const posClasses =
    position === 'bottom' ? 'top-full mt-2' : 'bottom-full mb-2';
  const bubbleStyle = bubbleOffsetStyle(align, shift);

  return (
    <span
      ref={rootRef}
      className="relative inline-flex items-center group/helptip"
      onPointerEnter={clampToViewport}
      onFocus={clampToViewport}
    >
      <button
        type="button"
        aria-label={label}
        aria-expanded={open}
        onClick={(e) => {
          e.stopPropagation();
          setOpen((v) => !v);
        }}
        className="w-6 h-6 rounded-full inline-flex items-center justify-center text-[#516354] dark:text-[#A9BBA8] hover:text-[#2A7D4F] dark:hover:text-[#4ADE80] hover:bg-[#E8F5EC] dark:hover:bg-[#1C3D2C] transition-colors cursor-pointer"
      >
        <HelpCircle className="w-3.5 h-3.5" />
      </button>
      <span
        ref={bubbleRef}
        role="tooltip"
        style={bubbleStyle}
        className={`absolute z-50 ${posClasses} w-60 max-w-[calc(100vw-16px)] rounded-xl bg-[#1C2B1E] dark:bg-[#24382A] text-[#FBFDF7] border border-[#2F4633] dark:border-[#3E5A46] px-3.5 py-2.5 text-[11px] font-medium leading-relaxed text-left shadow-xl transition-[opacity,scale] duration-150 ${
          open
            ? 'opacity-100 scale-100 pointer-events-auto'
            : 'opacity-0 scale-95 pointer-events-none group-hover/helptip:opacity-100 group-hover/helptip:scale-100 group-focus-within/helptip:opacity-100 group-focus-within/helptip:scale-100'
        }`}
      >
        {text}
      </span>
    </span>
  );
};
