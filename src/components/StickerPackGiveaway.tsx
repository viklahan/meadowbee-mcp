import React, { useEffect, useMemo, useState } from 'react';
import {
  Check,
  CheckCircle2,
  Copy,
  Download,
  FileImage,
  Gift,
  Printer,
  Share2,
  Sparkles,
  Volume2,
  X,
} from 'lucide-react';
import {
  GIVEAWAY_STICKERS,
  STICKER_PACK_COUNTS,
  type GiveawaySticker,
  type StickerCategory,
} from '../data/stickerPack';
import {
  buildGiveawayShareUrl,
  downloadStickerPng,
  downloadStickerSheetPng,
  printStickerSheet,
  shareStickerPng,
} from '../utils/stickerExport';
import { asmrAudio } from '../utils/asmrAudio';
import { speakText } from '../utils/speechEngine';

export interface StickerPackGiveawayProps {
  /** Pre-fills the personalized sheet header (e.g. active child's name). */
  defaultRecipientName?: string;
  /** Compact header adjustment when rendered inside a full-screen modal. */
  variant?: 'embedded' | 'modal';
  onClose?: () => void;
}

const StickerVisual: React.FC<{
  sticker: GiveawaySticker;
  sizeClass?: string;
}> = ({ sticker, sizeClass = 'w-32 h-32 sm:w-36 sm:h-36' }) => {
  const [imgFailed, setImgFailed] = useState(false);

  if (imgFailed) {
    return (
      <div
        className={`${sizeClass} rounded-2xl flex items-center justify-center font-display text-3xl font-extrabold border-4 border-white shadow-sm`}
        style={{ backgroundColor: sticker.softBg, color: sticker.accentColor }}
      >
        {sticker.name.charAt(0)}
      </div>
    );
  }

  if (sticker.frameStyle === 'circle') {
    return (
      <div
        className={`${sizeClass} rounded-full p-1 bg-white shadow-[0_6px_18px_rgba(28,43,30,0.14)] overflow-hidden flex items-center justify-center`}
      >
        <div
          className="w-full h-full rounded-full overflow-hidden flex items-center justify-center"
          style={{ backgroundColor: sticker.softBg }}
        >
          <img
            src={sticker.imagePath}
            alt={sticker.name}
            loading="lazy"
            onError={() => setImgFailed(true)}
            className="w-full h-full object-cover"
          />
        </div>
      </div>
    );
  }

  if (sticker.frameStyle === 'rounded') {
    return (
      <div className="w-36 sm:w-40 aspect-[4/3] rounded-2xl p-1.5 bg-white shadow-[0_6px_18px_rgba(28,43,30,0.14)] overflow-hidden">
        <img
          src={sticker.imagePath}
          alt={sticker.name}
          loading="lazy"
          onError={() => setImgFailed(true)}
          className="w-full h-full object-cover rounded-xl"
        />
      </div>
    );
  }

  return (
    <div className={`${sizeClass} rounded-2xl overflow-hidden shadow-[0_6px_18px_rgba(28,43,30,0.10)]`}>
      <img
        src={sticker.imagePath}
        alt={sticker.name}
        loading="lazy"
        onError={() => setImgFailed(true)}
        className="w-full h-full object-cover"
      />
    </div>
  );
};

export const StickerPackGiveaway: React.FC<StickerPackGiveawayProps> = ({
  defaultRecipientName = '',
  variant = 'embedded',
  onClose,
}) => {
  const [category, setCategory] = useState<'all' | StickerCategory>('all');
  const [selectedIds, setSelectedIds] = useState<string[]>(() =>
    GIVEAWAY_STICKERS.map((s) => s.id)
  );
  const [recipientName, setRecipientName] = useState(defaultRecipientName);
  const [transparentPng, setTransparentPng] = useState(true);
  const [showLabelsOnSheet, setShowLabelsOnSheet] = useState(true);
  const [showCutGuides, setShowCutGuides] = useState(true);
  const [includeLabelOnSinglePng, setIncludeLabelOnSinglePng] = useState(false);

  const [inspected, setInspected] = useState<GiveawaySticker | null>(null);
  const [busyKey, setBusyKey] = useState<string | null>(null);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);
  const [linkCopied, setLinkCopied] = useState(false);

  useEffect(() => {
    if (!statusMessage) return;
    const id = window.setTimeout(() => setStatusMessage(null), 3400);
    return () => window.clearTimeout(id);
  }, [statusMessage]);

  useEffect(() => {
    if (!inspected) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.stopPropagation();
        setInspected(null);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [inspected]);

  const visibleStickers = useMemo(() => {
    if (category === 'all') return GIVEAWAY_STICKERS;
    return GIVEAWAY_STICKERS.filter((s) => s.category === category);
  }, [category]);

  const selectedStickers = useMemo(() => {
    const idSet = new Set(selectedIds);
    return GIVEAWAY_STICKERS.filter((s) => idSet.has(s.id));
  }, [selectedIds]);

  const toggleSelected = (id: string) => {
    asmrAudio.playWoodTap(1);
    setSelectedIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
    );
  };

  const handleSelectAllVisible = () => {
    asmrAudio.playWoodTap(2);
    const allVisibleSelected = visibleStickers.every((s) => selectedIds.includes(s.id));
    if (allVisibleSelected) {
      const visibleSet = new Set(visibleStickers.map((s) => s.id));
      setSelectedIds((prev) => prev.filter((id) => !visibleSet.has(id)));
    } else {
      setSelectedIds((prev) => Array.from(new Set([...prev, ...visibleStickers.map((s) => s.id)])));
    }
  };

  const handleDownloadSingle = async (sticker: GiveawaySticker) => {
    setBusyKey(`dl-${sticker.id}`);
    try {
      asmrAudio.playHoneyPlop();
      const filename = await downloadStickerPng(sticker, {
        transparentBg: transparentPng,
        includeLabel: includeLabelOnSinglePng,
      });
      setStatusMessage(`Saved ${filename}`);
    } catch {
      setStatusMessage(`Could not export ${sticker.name}. Please try again.`);
    } finally {
      setBusyKey(null);
    }
  };

  const handleShareSingle = async (sticker: GiveawaySticker) => {
    setBusyKey(`share-${sticker.id}`);
    try {
      asmrAudio.playWoodTap(2);
      const result = await shareStickerPng(sticker, {
        transparentBg: transparentPng,
        includeLabel: includeLabelOnSinglePng,
      });
      setStatusMessage(
        result === 'shared'
          ? `Shared ${sticker.name} sticker!`
          : `Downloaded ${sticker.name} PNG ready to share.`
      );
    } catch {
      setStatusMessage(`Could not share ${sticker.name}. Try downloading PNG instead.`);
    } finally {
      setBusyKey(null);
    }
  };

  const handlePrintSheet = async () => {
    const target = selectedStickers.length > 0 ? selectedStickers : GIVEAWAY_STICKERS;
    setBusyKey('print-sheet');
    try {
      asmrAudio.playSuccessChime(2);
      const ok = await printStickerSheet(target, {
        recipientName,
        showLabels: showLabelsOnSheet,
        showCutGuides,
      });
      setStatusMessage(
        ok
          ? `Opened print preview for ${target.length} MeadowBee stickers.`
          : 'Print preview was blocked — try Download Sheet PNG instead.'
      );
    } finally {
      setBusyKey(null);
    }
  };

  const handleDownloadSheetPng = async () => {
    const target = selectedStickers.length > 0 ? selectedStickers : GIVEAWAY_STICKERS;
    setBusyKey('sheet-png');
    try {
      asmrAudio.playSuccessChime(3);
      const filename = await downloadStickerSheetPng(target, {
        recipientName,
        showLabels: showLabelsOnSheet,
        showCutGuides,
      });
      setStatusMessage(`Saved full printable sheet (${filename}).`);
    } catch {
      setStatusMessage('Could not build the composite PNG sheet. Please try Print Sheet.');
    } finally {
      setBusyKey(null);
    }
  };

  const handleCopyGiveawayLink = async () => {
    const shareUrl = buildGiveawayShareUrl();
    asmrAudio.playWoodTap(2);
    try {
      if (navigator.clipboard && typeof navigator.clipboard.writeText === 'function') {
        await navigator.clipboard.writeText(shareUrl);
        setLinkCopied(true);
        setStatusMessage('Free Sticker Giveaway link copied to clipboard!');
        window.setTimeout(() => setLinkCopied(false), 2600);
        return;
      }
    } catch {
      // Fallback to Web Share API if clipboard is blocked
    }
    if (typeof navigator !== 'undefined' && typeof navigator.share === 'function') {
      try {
        await navigator.share({
          title: 'MeadowBee Free Sticker Pack Giveaway',
          text: 'Download or print 12 free MeadowBee character & meadow vinyl stickers from Beuk Studio!',
          url: shareUrl,
        });
        setStatusMessage('Shared the Free Sticker Pack Giveaway link!');
        return;
      } catch {
        // User dismissed
      }
    }
    setStatusMessage(`Share link: ${shareUrl}`);
  };

  const sheetCount = selectedStickers.length > 0 ? selectedStickers.length : GIVEAWAY_STICKERS.length;
  const allVisibleSelected =
    visibleStickers.length > 0 && visibleStickers.every((s) => selectedIds.includes(s.id));

  return (
    <div className="space-y-6">
      {/* Editorial Giveaway Studio Header */}
      <section className="bg-white dark:bg-[#18251C] border border-[#DCE5D5] dark:border-[#2D4234] rounded-3xl p-5 sm:p-7 space-y-5">
        <div className="flex flex-col lg:flex-row lg:items-start justify-between gap-5">
          <div className="space-y-1.5 min-w-0">
            <div className="flex items-center justify-between gap-3">
              <div className="text-xs font-semibold text-[#2A7D4F] dark:text-[#4ADE80]">
                Free Collector&apos;s Giveaway · Beuk Studio · {STICKER_PACK_COUNTS.total} Vinyl-Style Stickers ({STICKER_PACK_COUNTS.characters} Characters · {STICKER_PACK_COUNTS.meadow} Meadow &amp; Badges)
              </div>
              {variant === 'modal' && onClose && (
                <button
                  type="button"
                  onClick={onClose}
                  aria-label="Close Sticker Pack Giveaway"
                  className="w-9 h-9 rounded-xl bg-[#F2F6EC] dark:bg-[#203025] border border-[#DCE5D5] dark:border-[#2D4234] text-[#516354] dark:text-[#A9BBA8] hover:text-[#1C2B1E] dark:hover:text-[#F2F7F0] flex items-center justify-center shrink-0 cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              )}
            </div>
            <h2 className="font-display text-2xl sm:text-3xl font-extrabold text-[#1C2B1E] dark:text-[#F2F7F0]">
              MeadowBee Sticker Pack Giveaway
            </h2>
            <p className="text-sm text-[#516354] dark:text-[#A9BBA8] max-w-2xl leading-relaxed">
              Save transparent die-cut PNGs for messages, notebooks, and Cricut cutters—or print a full US Letter sticker sheet for family, classmates, and spelling bee celebrations.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5 shrink-0">
            <button
              type="button"
              disabled={busyKey !== null}
              onClick={() => void handlePrintSheet()}
              className="inline-flex items-center gap-2 px-4 py-2.5 min-h-[44px] rounded-xl bg-[#E09114] text-white font-display font-bold text-xs sm:text-sm hover:bg-[#C27A0A] disabled:opacity-55 transition-colors cursor-pointer whitespace-nowrap"
            >
              <Printer className="w-4 h-4 shrink-0" />
              <span>
                {busyKey === 'print-sheet'
                  ? 'Preparing Print…'
                  : `Print Sheet (${sheetCount})`}
              </span>
            </button>

            <button
              type="button"
              disabled={busyKey !== null}
              onClick={() => void handleDownloadSheetPng()}
              className="inline-flex items-center gap-2 px-4 py-2.5 min-h-[44px] rounded-xl bg-[#2A7D4F] text-white font-semibold text-xs sm:text-sm hover:bg-[#226640] disabled:opacity-55 transition-colors cursor-pointer whitespace-nowrap"
            >
              <FileImage className="w-4 h-4 shrink-0" />
              <span>
                {busyKey === 'sheet-png' ? 'Building PNG…' : 'Download Full Sheet PNG'}
              </span>
            </button>

            <button
              type="button"
              onClick={() => void handleCopyGiveawayLink()}
              className="inline-flex items-center gap-1.5 px-3.5 py-2.5 min-h-[44px] rounded-xl bg-[#F2F6EC] dark:bg-[#203025] border border-[#DCE5D5] dark:border-[#2D4234] text-[#1C2B1E] dark:text-[#F2F7F0] hover:bg-[#E7EFE0] dark:hover:bg-[#293D2F] text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap"
            >
              {linkCopied ? (
                <>
                  <CheckCircle2 className="w-4 h-4 text-[#2A7D4F] dark:text-[#4ADE80] shrink-0" />
                  <span>Link Copied!</span>
                </>
              ) : (
                <>
                  <Copy className="w-4 h-4 text-[#C27A0A] dark:text-[#F5B82E] shrink-0" />
                  <span>Copy Giveaway Link</span>
                </>
              )}
            </button>
          </div>
        </div>

        {/* Personalization & Craft Options Strip */}
        <div className="pt-4 border-t border-[#EDF3E7] dark:border-[#24362A] flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div className="flex flex-wrap items-center gap-3">
            <label className="flex items-center gap-2 text-xs font-semibold text-[#516354] dark:text-[#A9BBA8]">
              <Gift className="w-3.5 h-3.5 text-[#C27A0A] dark:text-[#F5B82E] shrink-0" />
              <span>Made for:</span>
              <input
                type="text"
                maxLength={32}
                value={recipientName}
                onChange={(e) => setRecipientName(e.target.value)}
                placeholder="Name, class, or party…"
                className="w-44 sm:w-52 px-3 py-1.5 rounded-lg bg-[#FBFDF7] dark:bg-[#131E16] border border-[#DCE5D5] dark:border-[#2D4234] text-xs font-medium text-[#1C2B1E] dark:text-[#F2F7F0] placeholder:text-[#7B8B7D] dark:placeholder:text-[#8CA38D] focus:outline-none focus:border-[#2A7D4F] dark:focus:border-[#F5B82E]"
              />
            </label>

            <label className="inline-flex items-center gap-1.5 text-xs font-medium text-[#516354] dark:text-[#A9BBA8] cursor-pointer select-none">
              <input
                type="checkbox"
                checked={transparentPng}
                onChange={(e) => setTransparentPng(e.target.checked)}
                className="accent-[#2A7D4F] w-3.5 h-3.5 rounded cursor-pointer"
              />
              <span>Transparent Cutout PNG</span>
            </label>

            <label className="inline-flex items-center gap-1.5 text-xs font-medium text-[#516354] dark:text-[#A9BBA8] cursor-pointer select-none">
              <input
                type="checkbox"
                checked={showLabelsOnSheet}
                onChange={(e) => setShowLabelsOnSheet(e.target.checked)}
                className="accent-[#2A7D4F] w-3.5 h-3.5 rounded cursor-pointer"
              />
              <span>Names on Sheet</span>
            </label>

            <label className="inline-flex items-center gap-1.5 text-xs font-medium text-[#516354] dark:text-[#A9BBA8] cursor-pointer select-none">
              <input
                type="checkbox"
                checked={showCutGuides}
                onChange={(e) => setShowCutGuides(e.target.checked)}
                className="accent-[#2A7D4F] w-3.5 h-3.5 rounded cursor-pointer"
              />
              <span>Cut Guides</span>
            </label>
          </div>

          {statusMessage && (
            <div
              role="status"
              className="text-xs font-semibold text-[#2A7D4F] dark:text-[#4ADE80] bg-[#E8F5EC] dark:bg-[#152E21] border border-[#A7D7B8] dark:border-[#2E6246] px-3.5 py-2 rounded-xl"
            >
              {statusMessage}
            </div>
          )}
        </div>
      </section>

      {/* Filter & Sheet Selection Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="inline-flex flex-wrap items-center gap-1 p-1 bg-[#F2F6EC] dark:bg-[#203025] border border-[#DCE5D5] dark:border-[#2D4234] rounded-xl">
          {(
            [
              { id: 'all', label: `All Stickers (${STICKER_PACK_COUNTS.total})` },
              { id: 'characters', label: `Meadow Characters (${STICKER_PACK_COUNTS.characters})` },
              { id: 'meadow', label: `Meadow & Badges (${STICKER_PACK_COUNTS.meadow})` },
            ] as const
          ).map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => {
                asmrAudio.playWoodTap(1);
                setCategory(tab.id);
              }}
              className={`px-3.5 py-1.5 rounded-lg text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                category === tab.id
                  ? 'bg-white dark:bg-[#18251C] text-[#1C2B1E] dark:text-[#F2F7F0] shadow-xs'
                  : 'text-[#516354] dark:text-[#A9BBA8] hover:text-[#1C2B1E] dark:hover:text-[#F2F7F0]'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        <div className="flex items-center gap-3 text-xs text-[#516354] dark:text-[#A9BBA8]">
          <span className="font-mono font-semibold tabular-nums">
            {selectedIds.length} / {GIVEAWAY_STICKERS.length} selected for sheet
          </span>
          <button
            type="button"
            onClick={handleSelectAllVisible}
            className="font-semibold text-[#2A7D4F] dark:text-[#4ADE80] hover:underline cursor-pointer"
          >
            {allVisibleSelected ? 'Deselect shown' : 'Select all shown'}
          </button>
        </div>
      </div>

      {/* Die-Cut Vinyl Sticker Grid */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
        {visibleStickers.map((sticker) => {
          const isSelected = selectedIds.includes(sticker.id);
          const isDownloading = busyKey === `dl-${sticker.id}`;
          const isSharing = busyKey === `share-${sticker.id}`;

          return (
            <article
              key={sticker.id}
              className={`group bg-white dark:bg-[#18251C] rounded-2xl border transition-all flex flex-col overflow-hidden ${
                isSelected
                  ? 'border-[#C5D8C1] dark:border-[#365742]'
                  : 'border-[#DCE5D5] dark:border-[#2D4234] opacity-85'
              }`}
            >
              {/* Tactile Sticker Craft Mat */}
              <div className="relative p-5 bg-[#FBFDF7] dark:bg-[#131E16] border-b border-[#EDF3E7] dark:border-[#24362A] flex items-center justify-center min-h-[192px]">
                {/* Sheet Selection Toggle */}
                <button
                  type="button"
                  onClick={() => toggleSelected(sticker.id)}
                  aria-pressed={isSelected}
                  aria-label={`${isSelected ? 'Remove' : 'Include'} ${sticker.name} on printable sheet`}
                  title={isSelected ? 'Included on printable sheet' : 'Click to include on printable sheet'}
                  className={`absolute top-3 right-3 w-7 h-7 rounded-lg border flex items-center justify-center transition-colors cursor-pointer ${
                    isSelected
                      ? 'bg-[#2A7D4F] border-[#2A7D4F] text-white'
                      : 'bg-white/90 dark:bg-[#18251C] border-[#DCE5D5] dark:border-[#2D4234] text-transparent hover:border-[#2A7D4F]'
                  }`}
                >
                  <Check className="w-4 h-4" />
                </button>

                {/* Click artwork to inspect & hear spelling word */}
                <button
                  type="button"
                  onClick={() => {
                    asmrAudio.playHoneyPlop();
                    setInspected(sticker);
                  }}
                  aria-label={`Inspect ${sticker.name} sticker`}
                  className="cursor-pointer transition-transform duration-200 group-hover:-translate-y-1 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#2A7D4F] rounded-2xl"
                >
                  <StickerVisual sticker={sticker} />
                </button>
              </div>

              {/* Unboxed Typography + Clean Action Row */}
              <div className="p-4 flex-1 flex flex-col justify-between gap-3">
                <div>
                  <div className="flex items-center justify-between gap-2">
                    <h3 className="font-display text-base font-bold text-[#1C2B1E] dark:text-[#F2F7F0] truncate">
                      {sticker.name}
                    </h3>
                    <span className="text-[11px] font-medium text-[#516354] dark:text-[#A9BBA8] shrink-0">
                      {sticker.category === 'characters' ? 'Character' : 'Meadow'}
                    </span>
                  </div>
                  <div
                    className="font-mono text-[11px] font-bold tracking-wider mt-0.5"
                    style={{ color: sticker.accentColor }}
                  >
                    {sticker.spelledOut}
                  </div>
                  <p className="text-xs text-[#516354] dark:text-[#A9BBA8] mt-1.5 leading-relaxed">
                    {sticker.tagline}
                  </p>
                </div>

                <div className="flex items-center gap-2 pt-2.5 border-t border-[#EDF3E7] dark:border-[#24362A]">
                  <button
                    type="button"
                    disabled={busyKey !== null}
                    onClick={() => void handleDownloadSingle(sticker)}
                    className="flex-1 inline-flex items-center justify-center gap-1.5 px-3 py-2 min-h-[38px] rounded-xl bg-[#FEF5DF] dark:bg-[#2E2514] border border-[#EFE0B8] dark:border-[#5A461C] text-[#8A5A0A] dark:text-[#FDE68A] hover:bg-[#FCEBBF] dark:hover:bg-[#46371B] text-xs font-semibold transition-colors cursor-pointer disabled:opacity-50"
                  >
                    <Download className="w-3.5 h-3.5 shrink-0" />
                    <span>{isDownloading ? 'Saving…' : 'PNG'}</span>
                  </button>

                  <button
                    type="button"
                    disabled={busyKey !== null}
                    onClick={() => void handleShareSingle(sticker)}
                    aria-label={`Share ${sticker.name} sticker`}
                    className="inline-flex items-center justify-center gap-1.5 px-3 py-2 min-h-[38px] rounded-xl bg-[#F2F6EC] dark:bg-[#203025] border border-[#DCE5D5] dark:border-[#2D4234] text-[#1C2B1E] dark:text-[#F2F7F0] hover:bg-[#E7EFE0] dark:hover:bg-[#293D2F] text-xs font-semibold transition-colors cursor-pointer disabled:opacity-50"
                  >
                    <Share2 className="w-3.5 h-3.5 shrink-0" />
                    <span>{isSharing ? '…' : 'Share'}</span>
                  </button>
                </div>
              </div>
            </article>
          );
        })}
      </div>

      {/* Helpful Printing & Sticker Paper Tip Footer */}
      <div className="bg-[#F2F6EC]/70 dark:bg-[#18251C] border border-[#DCE5D5] dark:border-[#2D4234] rounded-2xl px-5 py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs text-[#516354] dark:text-[#A9BBA8]">
        <div className="flex items-start sm:items-center gap-2.5">
          <Sparkles className="w-4 h-4 text-[#C27A0A] dark:text-[#F5B82E] shrink-0 mt-0.5 sm:mt-0" />
          <span>
            <strong className="text-[#1C2B1E] dark:text-[#F2F7F0]">Craft tip:</strong> Print on 8.5×11&quot; matte vinyl sticker paper (100% scale, no margins clipped) for water bottles and notebooks—or download Transparent Cutout PNGs for iMessage, WhatsApp, and Cricut.
          </span>
        </div>
      </div>

      {/* Large Sticker Inspector Lightbox */}
      {inspected && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="sticker-inspect-title"
          onClick={() => setInspected(null)}
          className="fixed inset-0 z-[70] bg-[#1C2B1E]/55 dark:bg-black/75 backdrop-blur-[2px] flex items-center justify-center p-4"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="bg-white dark:bg-[#18251C] border border-[#DCE5D5] dark:border-[#2D4234] rounded-3xl max-w-md w-full p-6 sm:p-7 shadow-2xl relative space-y-5"
          >
            <button
              type="button"
              onClick={() => setInspected(null)}
              aria-label="Close sticker preview"
              className="absolute top-4 right-4 w-9 h-9 rounded-xl bg-[#F2F6EC] dark:bg-[#203025] text-[#516354] dark:text-[#A9BBA8] hover:text-[#1C2B1E] dark:hover:text-[#F2F7F0] flex items-center justify-center cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>

            <div className="rounded-2xl bg-[#FBFDF7] dark:bg-[#131E16] border border-[#EDF3E7] dark:border-[#24362A] p-6 flex items-center justify-center">
              <StickerVisual sticker={inspected} sizeClass="w-52 h-52 sm:w-56 sm:h-56" />
            </div>

            <div className="space-y-1.5 text-center">
              <div className="text-xs font-semibold text-[#516354] dark:text-[#A9BBA8]">
                {inspected.tagline} · Free MeadowBee Giveaway
              </div>
              <h3
                id="sticker-inspect-title"
                className="font-display text-2xl font-extrabold text-[#1C2B1E] dark:text-[#F2F7F0]"
              >
                {inspected.name}
              </h3>
              <button
                type="button"
                onClick={() => {
                  asmrAudio.playWoodTap(2);
                  void speakText(inspected.spellingWord);
                }}
                className="inline-flex items-center gap-1.5 text-xs font-mono font-bold tracking-wider hover:underline cursor-pointer"
                style={{ color: inspected.accentColor }}
              >
                <Volume2 className="w-3.5 h-3.5" />
                <span>{inspected.spelledOut}</span>
              </button>
              <p className="text-sm text-[#516354] dark:text-[#A9BBA8] pt-1 leading-relaxed">
                {inspected.blurb}
              </p>
            </div>

            <label className="flex items-center justify-center gap-2 text-xs font-medium text-[#516354] dark:text-[#A9BBA8] cursor-pointer select-none">
              <input
                type="checkbox"
                checked={includeLabelOnSinglePng}
                onChange={(e) => setIncludeLabelOnSinglePng(e.target.checked)}
                className="accent-[#2A7D4F] w-3.5 h-3.5 rounded cursor-pointer"
              />
              <span>Add name ribbon banner to downloaded PNG</span>
            </label>

            <div className="flex items-center gap-2.5">
              <button
                type="button"
                disabled={busyKey !== null}
                onClick={() => void handleDownloadSingle(inspected)}
                className="flex-1 inline-flex items-center justify-center gap-2 px-4 py-3 min-h-[44px] rounded-xl bg-[#E09114] text-white font-display font-bold text-sm hover:bg-[#C27A0A] transition-colors cursor-pointer disabled:opacity-50"
              >
                <Download className="w-4 h-4" />
                <span>Download Die-Cut PNG</span>
              </button>
              <button
                type="button"
                disabled={busyKey !== null}
                onClick={() => void handleShareSingle(inspected)}
                className="inline-flex items-center justify-center gap-1.5 px-4 py-3 min-h-[44px] rounded-xl bg-[#2A7D4F] text-white font-semibold text-sm hover:bg-[#226640] transition-colors cursor-pointer disabled:opacity-50"
              >
                <Share2 className="w-4 h-4" />
                <span>Share</span>
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export const StickerGiveawayModal: React.FC<{
  defaultRecipientName?: string;
  onClose: () => void;
}> = ({ defaultRecipientName = '', onClose }) => {
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [onClose]);

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="MeadowBee Free Sticker Pack Giveaway"
      onClick={onClose}
      className="fixed inset-0 z-50 bg-[#1C2B1E]/55 dark:bg-black/75 backdrop-blur-[2px] overflow-y-auto p-3 sm:p-6 flex items-start justify-center"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-5xl my-2 sm:my-6 bg-[#FBFDF7] dark:bg-[#111A14] border border-[#DCE5D5] dark:border-[#2D4234] rounded-3xl p-4 sm:p-6 shadow-2xl"
      >
        <StickerPackGiveaway
          defaultRecipientName={defaultRecipientName}
          variant="modal"
          onClose={onClose}
        />
      </div>
    </div>
  );
};
