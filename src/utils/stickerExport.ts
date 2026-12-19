import type { GiveawaySticker } from '../data/stickerPack';

export interface StickerPngOptions {
  /** Remove the outer solid pastel backdrop on pre-cut stickers so the PNG is transparent around the white vinyl border. */
  transparentBg?: boolean;
  /** Draw a neat storybook name ribbon along the bottom of the sticker. */
  includeLabel?: boolean;
  /** Output canvas edge size in px (default 1024). */
  size?: number;
}

export interface StickerSheetOptions {
  recipientName?: string;
  showLabels?: boolean;
  showCutGuides?: boolean;
}

export function slugifyStickerName(name: string): string {
  const cleaned = name
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
  return cleaned || 'sticker';
}

export function escapeHtml(str: string): string {
  return str
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

export function buildGiveawayShareUrl(): string {
  if (typeof window === 'undefined') return 'https://meadowbee.amplify.app/?stickers=free';
  const url = new URL(window.location.href);
  url.search = '?stickers=free';
  url.hash = '';
  return url.toString();
}

export function hasStickerGiveawayQueryParam(): boolean {
  if (typeof window === 'undefined') return false;
  try {
    const params = new URLSearchParams(window.location.search);
    const val = params.get('stickers');
    return val !== null && val !== '0' && val !== 'false';
  } catch {
    return false;
  }
}

export function clearStickerGiveawayQueryParam(): void {
  if (typeof window === 'undefined') return;
  try {
    const url = new URL(window.location.href);
    if (!url.searchParams.has('stickers')) return;
    url.searchParams.delete('stickers');
    window.history.replaceState(window.history.state, '', url.toString());
  } catch {
    // Ignore history API restrictions in sandboxed contexts
  }
}

function loadImage(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error(`Could not load sticker artwork: ${src}`));
    img.src = src;
  });
}

function drawRoundedRectPath(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number
) {
  const radius = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + radius, y);
  ctx.arcTo(x + w, y, x + w, y + h, radius);
  ctx.arcTo(x + w, y + h, x, y + h, radius);
  ctx.arcTo(x, y + h, x, y, radius);
  ctx.arcTo(x, y, x + w, y, radius);
  ctx.closePath();
}

/**
 * Flood-fills outward from the four edges of a pre-cut vinyl sticker image to key out
 * the uniform pastel backdrop while stopping cleanly at the thick pure-white die-cut border.
 */
function stripUniformBackdrop(ctx: CanvasRenderingContext2D, width: number, height: number): void {
  const imageData = ctx.getImageData(0, 0, width, height);
  const data = imageData.data;

  // Sample 8 edge pixels near the 4 corners to compute the backdrop reference color
  const sampleCoords: Array<[number, number]> = [
    [4, 4],
    [width - 5, 4],
    [4, height - 5],
    [width - 5, height - 5],
    [Math.floor(width / 2), 4],
    [Math.floor(width / 2), height - 5],
    [4, Math.floor(height / 2)],
    [width - 5, Math.floor(height / 2)],
  ];

  let refR = 0;
  let refG = 0;
  let refB = 0;
  for (const [sx, sy] of sampleCoords) {
    const idx = (sy * width + sx) * 4;
    refR += data[idx];
    refG += data[idx + 1];
    refB += data[idx + 2];
  }
  refR /= sampleCoords.length;
  refG /= sampleCoords.length;
  refB /= sampleCoords.length;

  const total = width * height;
  const visited = new Uint8Array(total);
  const queue = new Int32Array(total);
  let head = 0;
  let tail = 0;

  // Strict threshold so we never eat into the bright white vinyl border (255,255,255)
  const hardThreshold = 34;
  const softThreshold = 52;

  const colorDist = (pixelIdx: number): number => {
    const off = pixelIdx * 4;
    const dr = data[off] - refR;
    const dg = data[off + 1] - refG;
    const db = data[off + 2] - refB;
    return Math.sqrt(dr * dr + dg * dg + db * db);
  };

  const isPureWhiteBorder = (pixelIdx: number): boolean => {
    const off = pixelIdx * 4;
    return data[off] > 240 && data[off + 1] > 240 && data[off + 2] > 240;
  };

  const enqueueIfBg = (x: number, y: number) => {
    const p = y * width + x;
    if (visited[p]) return;
    if (isPureWhiteBorder(p)) return;
    if (colorDist(p) <= hardThreshold) {
      visited[p] = 1;
      queue[tail++] = p;
    }
  };

  // Seed along all 4 edges
  for (let x = 0; x < width; x++) {
    enqueueIfBg(x, 0);
    enqueueIfBg(x, height - 1);
  }
  for (let y = 1; y < height - 1; y++) {
    enqueueIfBg(0, y);
    enqueueIfBg(width - 1, y);
  }

  // BFS flood fill
  while (head < tail) {
    const p = queue[head++];
    data[p * 4 + 3] = 0;

    const x = p % width;
    const y = (p - x) / width;

    if (x > 0) enqueueIfBg(x - 1, y);
    if (x + 1 < width) enqueueIfBg(x + 1, y);
    if (y > 0) enqueueIfBg(x, y - 1);
    if (y + 1 < height) enqueueIfBg(x, y + 1);
  }

  // Gentle 1-pixel anti-alias feather on boundary neighbors
  for (let y = 1; y < height - 1; y++) {
    for (let x = 1; x < width - 1; x++) {
      const p = y * width + x;
      if (visited[p] || isPureWhiteBorder(p)) continue;
      if (
        visited[p - 1] ||
        visited[p + 1] ||
        visited[p - width] ||
        visited[p + width]
      ) {
        const d = colorDist(p);
        if (d < softThreshold) {
          const keep = Math.max(0, Math.min(1, (d - hardThreshold * 0.5) / (softThreshold - hardThreshold * 0.5)));
          data[p * 4 + 3] = Math.round(data[p * 4 + 3] * keep);
        }
      }
    }
  }

  ctx.putImageData(imageData, 0, 0);
}

/**
 * Renders a single sticker to a crisp HTMLCanvasElement (ready for PNG download or sheet compositing).
 */
export async function renderStickerToCanvas(
  sticker: GiveawaySticker,
  options: StickerPngOptions = {}
): Promise<HTMLCanvasElement> {
  const size = options.size ?? 1024;
  const transparentBg = options.transparentBg ?? true;
  const includeLabel = options.includeLabel ?? false;

  const img = await loadImage(sticker.imagePath);
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Canvas 2D context unavailable');

  const pad = Math.round(size * 0.06);
  const labelReserve = includeLabel ? Math.round(size * 0.11) : 0;

  if (sticker.hasPreCutContour) {
    // Draw artwork into a working canvas so edge flood-fill can cleanly strip the pastel backdrop
    const work = document.createElement('canvas');
    work.width = size;
    work.height = size;
    const wCtx = work.getContext('2d');
    if (!wCtx) throw new Error('Working canvas unavailable');

    const drawSize = size - labelReserve;
    const drawX = Math.round((size - drawSize) / 2);
    const drawY = Math.round(labelReserve * 0.12);

    if (transparentBg) {
      wCtx.drawImage(img, 0, 0, size, size);
      stripUniformBackdrop(wCtx, size, size);
      ctx.drawImage(work, drawX, drawY, drawSize, drawSize);
    } else {
      // Soft rounded vinyl sticker card with white border
      ctx.save();
      drawRoundedRectPath(ctx, pad, pad, size - pad * 2, size - pad * 2, Math.round(size * 0.12));
      ctx.fillStyle = '#FFFFFF';
      ctx.shadowColor = 'rgba(28, 43, 30, 0.16)';
      ctx.shadowBlur = Math.round(size * 0.03);
      ctx.shadowOffsetY = Math.round(size * 0.012);
      ctx.fill();
      ctx.restore();

      const innerPad = pad + Math.round(size * 0.025);
      ctx.save();
      drawRoundedRectPath(
        ctx,
        innerPad,
        innerPad,
        size - innerPad * 2,
        size - innerPad * 2,
        Math.round(size * 0.095)
      );
      ctx.clip();
      ctx.drawImage(img, innerPad, innerPad, size - innerPad * 2, size - innerPad * 2);
      ctx.restore();
    }
  } else if (sticker.frameStyle === 'circle') {
    const cx = size / 2;
    const cy = (size - labelReserve * 0.6) / 2;
    const outerR = Math.round((size - pad * 2 - labelReserve * 0.6) / 2);
    const borderW = Math.round(size * 0.038);
    const innerR = outerR - borderW;

    // White die-cut vinyl rim + soft drop shadow
    ctx.save();
    ctx.beginPath();
    ctx.arc(cx, cy, outerR, 0, Math.PI * 2);
    ctx.fillStyle = '#FFFFFF';
    ctx.shadowColor = 'rgba(28, 43, 30, 0.18)';
    ctx.shadowBlur = Math.round(size * 0.032);
    ctx.shadowOffsetY = Math.round(size * 0.014);
    ctx.fill();
    ctx.restore();

    // Inner artwork cover-fit inside circle
    ctx.save();
    ctx.beginPath();
    ctx.arc(cx, cy, innerR, 0, Math.PI * 2);
    ctx.clip();

    // Soft pastel backing in case PNG emblem has transparent corners
    ctx.fillStyle = sticker.softBg;
    ctx.fillRect(cx - innerR, cy - innerR, innerR * 2, innerR * 2);

    const scale = Math.max((innerR * 2) / img.width, (innerR * 2) / img.height);
    const dw = img.width * scale;
    const dh = img.height * scale;
    ctx.drawImage(img, cx - dw / 2, cy - dh / 2, dw, dh);
    ctx.restore();

    // Delicate inner meadow hairline ring
    ctx.save();
    ctx.beginPath();
    ctx.arc(cx, cy, innerR, 0, Math.PI * 2);
    ctx.strokeStyle = 'rgba(28, 43, 30, 0.09)';
    ctx.lineWidth = Math.max(2, Math.round(size * 0.003));
    ctx.stroke();
    ctx.restore();
  } else {
    // Rounded panorama die-cut vinyl sticker (e.g. Sunny Meadow Vista)
    const boxW = size - pad * 2;
    const boxH = Math.round(boxW * 0.72);
    const bx = pad;
    const by = Math.round((size - labelReserve - boxH) / 2);
    const borderW = Math.round(size * 0.034);
    const outerRadius = Math.round(size * 0.09);

    ctx.save();
    drawRoundedRectPath(ctx, bx, by, boxW, boxH, outerRadius);
    ctx.fillStyle = '#FFFFFF';
    ctx.shadowColor = 'rgba(28, 43, 30, 0.18)';
    ctx.shadowBlur = Math.round(size * 0.032);
    ctx.shadowOffsetY = Math.round(size * 0.014);
    ctx.fill();
    ctx.restore();

    const ix = bx + borderW;
    const iy = by + borderW;
    const iw = boxW - borderW * 2;
    const ih = boxH - borderW * 2;
    ctx.save();
    drawRoundedRectPath(ctx, ix, iy, iw, ih, Math.max(12, outerRadius - borderW));
    ctx.clip();
    const scale = Math.max(iw / img.width, ih / img.height);
    const dw = img.width * scale;
    const dh = img.height * scale;
    ctx.drawImage(img, ix + (iw - dw) / 2, iy + (ih - dh) / 2, dw, dh);
    ctx.restore();
  }

  if (includeLabel) {
    const ribbonH = Math.round(size * 0.092);
    const ribbonY = size - ribbonH - Math.round(size * 0.045);
    const fontSize = Math.round(size * 0.042);

    ctx.save();
    ctx.font = `800 ${fontSize}px "Bricolage Grotesque", ui-sans-serif, system-ui, sans-serif`;
    const labelText = sticker.name;
    const textW = ctx.measureText(labelText).width;
    const ribbonW = Math.min(size - pad * 2, Math.max(Math.round(size * 0.44), Math.round(textW + size * 0.12)));
    const ribbonX = Math.round((size - ribbonW) / 2);

    // Thick white outer sticker edge for the label banner
    drawRoundedRectPath(ctx, ribbonX - 8, ribbonY - 8, ribbonW + 16, ribbonH + 16, ribbonH / 2 + 8);
    ctx.fillStyle = '#FFFFFF';
    ctx.shadowColor = 'rgba(28, 43, 30, 0.16)';
    ctx.shadowBlur = 16;
    ctx.shadowOffsetY = 6;
    ctx.fill();

    // Inner tinted ribbon
    ctx.shadowColor = 'transparent';
    drawRoundedRectPath(ctx, ribbonX, ribbonY, ribbonW, ribbonH, ribbonH / 2);
    ctx.fillStyle = sticker.softBg;
    ctx.fill();
    ctx.strokeStyle = sticker.accentColor;
    ctx.lineWidth = Math.max(2, Math.round(size * 0.004));
    ctx.stroke();

    ctx.fillStyle = '#1C2B1E';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(labelText, size / 2, ribbonY + ribbonH / 2 + 1);
    ctx.restore();
  }

  return canvas;
}

function canvasToPngBlob(canvas: HTMLCanvasElement): Promise<Blob> {
  return new Promise((resolve, reject) => {
    canvas.toBlob((blob) => {
      if (blob) resolve(blob);
      else reject(new Error('Could not encode PNG blob'));
    }, 'image/png');
  });
}

function triggerBlobDownload(blob: Blob, filename: string): void {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  a.style.display = 'none';
  document.body.appendChild(a);
  a.click();
  window.setTimeout(() => {
    a.remove();
    URL.revokeObjectURL(url);
  }, 1500);
}

export async function downloadStickerPng(
  sticker: GiveawaySticker,
  options: StickerPngOptions = {}
): Promise<string> {
  const canvas = await renderStickerToCanvas(sticker, options);
  const blob = await canvasToPngBlob(canvas);
  const filename = `meadowbee-${slugifyStickerName(sticker.id)}-sticker.png`;
  triggerBlobDownload(blob, filename);
  return filename;
}

export async function shareStickerPng(
  sticker: GiveawaySticker,
  options: StickerPngOptions = {}
): Promise<'shared' | 'downloaded'> {
  const canvas = await renderStickerToCanvas(sticker, options);
  const blob = await canvasToPngBlob(canvas);
  const filename = `meadowbee-${slugifyStickerName(sticker.id)}-sticker.png`;

  if (typeof navigator !== 'undefined' && typeof navigator.share === 'function') {
    try {
      const file = new File([blob], filename, { type: 'image/png' });
      const canShareFiles =
        typeof navigator.canShare !== 'function' || navigator.canShare({ files: [file] });
      if (canShareFiles) {
        await navigator.share({
          title: `${sticker.name} — MeadowBee Sticker`,
          text: `Free MeadowBee sticker from Beuk Studio (${sticker.spelledOut})`,
          files: [file],
        });
        return 'shared';
      }
    } catch (err) {
      // If user dismissed share sheet, do not force download; otherwise fall back to download
      if (err instanceof DOMException && err.name === 'AbortError') {
        return 'shared';
      }
    }
  }

  triggerBlobDownload(blob, filename);
  return 'downloaded';
}

/**
 * Generates a high-resolution US Letter (8.5" x 11" at 200 DPI = 1700 x 2200) printable
 * PNG sticker sheet ready for home sticker paper, print shops, or Cricut Print-Then-Cut.
 */
export async function downloadStickerSheetPng(
  stickers: readonly GiveawaySticker[],
  options: StickerSheetOptions = {}
): Promise<string> {
  const list = stickers.slice(0, 12);
  if (list.length === 0) throw new Error('Select at least one sticker for the sheet.');

  const width = 1700;
  const height = 2200;
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Canvas 2D context unavailable');

  // Warm meadow parchment sheet backdrop
  ctx.fillStyle = '#FBFDF7';
  ctx.fillRect(0, 0, width, height);

  // Subtle decorative outer sheet border
  ctx.strokeStyle = '#DCE5D5';
  ctx.lineWidth = 4;
  drawRoundedRectPath(ctx, 44, 44, width - 88, height - 88, 36);
  ctx.stroke();

  // Header band
  const recipient = (options.recipientName || '').trim();
  const titleText = recipient
    ? `${recipient}’s MeadowBee Sticker Pack`
    : 'MeadowBee Sticker Pack Giveaway';

  ctx.fillStyle = '#2A7D4F';
  ctx.font = '700 22px "Plus Jakarta Sans", ui-sans-serif, system-ui, sans-serif';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'top';
  ctx.fillText('FREE COLLECTOR’S GIVEAWAY · FROM BEUK STUDIO', 96, 86);

  ctx.fillStyle = '#1C2B1E';
  ctx.font = '800 50px "Bricolage Grotesque", ui-sans-serif, system-ui, sans-serif';
  ctx.fillText(titleText, 96, 122);

  ctx.fillStyle = '#516354';
  ctx.font = '500 22px "Plus Jakarta Sans", ui-sans-serif, system-ui, sans-serif';
  ctx.fillText(
    `${list.length} die-cut character & meadow stickers · Print on matte sticker paper or cut along the guides`,
    96,
    186
  );

  // Divider line
  ctx.strokeStyle = '#E09114';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(96, 232);
  ctx.lineTo(width - 96, 232);
  ctx.stroke();

  // Grid layout: 3 columns x up to 4 rows
  const cols = list.length <= 2 ? list.length : list.length <= 4 ? 2 : 3;
  const rows = Math.ceil(list.length / cols);
  const gridLeft = 96;
  const gridTop = 266;
  const gridWidth = width - 192;
  const gridHeight = height - 380;
  const cellW = gridWidth / cols;
  const cellH = gridHeight / Math.max(rows, 1);

  const showLabels = options.showLabels ?? true;
  const showCutGuides = options.showCutGuides ?? true;

  for (let i = 0; i < list.length; i++) {
    const sticker = list[i];
    const col = i % cols;
    const row = Math.floor(i / cols);
    const cx = gridLeft + col * cellW;
    const cy = gridTop + row * cellH;

    if (showCutGuides) {
      ctx.save();
      ctx.strokeStyle = '#C5D3BE';
      ctx.lineWidth = 2;
      ctx.setLineDash([10, 10]);
      drawRoundedRectPath(ctx, cx + 14, cy + 12, cellW - 28, cellH - 24, 28);
      ctx.stroke();
      ctx.restore();
    }

    const labelH = showLabels ? 62 : 12;
    const artMax = Math.min(cellW - 56, cellH - labelH - 36);
    const stickerCanvas = await renderStickerToCanvas(sticker, {
      size: 640,
      transparentBg: true,
      includeLabel: false,
    });

    const artX = cx + (cellW - artMax) / 2;
    const artY = cy + (cellH - labelH - artMax) / 2 + 6;
    ctx.drawImage(stickerCanvas, artX, artY, artMax, artMax);

    if (showLabels) {
      ctx.save();
      ctx.textAlign = 'center';
      ctx.textBaseline = 'top';
      ctx.fillStyle = '#1C2B1E';
      ctx.font = '700 24px "Bricolage Grotesque", ui-sans-serif, system-ui, sans-serif';
      ctx.fillText(sticker.name, cx + cellW / 2, cy + cellH - 64);

      ctx.fillStyle = sticker.accentColor;
      ctx.font = '600 17px "JetBrains Mono", ui-monospace, monospace';
      ctx.fillText(sticker.spelledOut, cx + cellW / 2, cy + cellH - 34);
      ctx.restore();
    }
  }

  // Footer
  ctx.fillStyle = '#516354';
  ctx.font = '600 19px "Plus Jakarta Sans", ui-sans-serif, system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'bottom';
  ctx.fillText(
    'MeadowBee Spelling · Free Family & Classroom Giveaway · meadowbee.amplify.app/?stickers=free',
    width / 2,
    height - 64
  );

  const blob = await canvasToPngBlob(canvas);
  const suffix = recipient ? `-${slugifyStickerName(recipient)}` : '';
  const filename = `meadowbee-sticker-pack-sheet${suffix}.png`;
  triggerBlobDownload(blob, filename);
  return filename;
}

/**
 * Builds a clean, self-contained HTML print document for US Letter / A4 sticker paper.
 */
export function buildPrintableStickerSheetHtml(
  stickers: readonly GiveawaySticker[],
  options: StickerSheetOptions = {},
  origin = ''
): string {
  const recipient = (options.recipientName || '').trim();
  const showLabels = options.showLabels ?? true;
  const showCutGuides = options.showCutGuides ?? true;
  const title = recipient
    ? `${recipient}’s MeadowBee Sticker Pack`
    : 'MeadowBee Sticker Pack Giveaway';

  const resolveSrc = (path: string) => {
    if (/^https?:\/\//i.test(path) || path.startsWith('data:')) return path;
    return origin ? `${origin.replace(/\/$/, '')}${path}` : path;
  };

  const cardsHtml = stickers
    .map((s) => {
      const frameClass =
        s.frameStyle === 'circle'
          ? 'art art-circle'
          : s.frameStyle === 'rounded'
          ? 'art art-rounded'
          : 'art art-diecut';
      return `
        <div class="cell ${showCutGuides ? 'cut-guide' : ''}">
          <div class="sticker-wrap" style="--soft-bg: ${escapeHtml(s.softBg)};">
            <img class="${frameClass}" src="${escapeHtml(resolveSrc(s.imagePath))}" alt="${escapeHtml(s.name)}" />
          </div>
          ${
            showLabels
              ? `<div class="caption">
                  <div class="name">${escapeHtml(s.name)}</div>
                  <div class="spell" style="color: ${escapeHtml(s.accentColor)};">${escapeHtml(s.spelledOut)}</div>
                </div>`
              : ''
          }
        </div>`;
    })
    .join('');

  return `<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8" />
  <title>${escapeHtml(title)} — MeadowBee</title>
  <style>
    @page { size: letter portrait; margin: 0.45in; }
    * { box-sizing: border-box; }
    body {
      margin: 0;
      font-family: system-ui, -apple-system, "Segoe UI", sans-serif;
      color: #1C2B1E;
      background: #FFFFFF;
      -webkit-print-color-adjust: exact;
      print-color-adjust: exact;
    }
    .sheet {
      max-width: 7.6in;
      margin: 0 auto;
    }
    header {
      display: flex;
      justify-content: space-between;
      align-items: flex-end;
      border-bottom: 2px solid #E09114;
      padding-bottom: 10px;
      margin-bottom: 14px;
    }
    .eyebrow {
      font-size: 10px;
      font-weight: 700;
      letter-spacing: 0.08em;
      text-transform: uppercase;
      color: #2A7D4F;
      margin-bottom: 3px;
    }
    h1 {
      font-size: 20px;
      line-height: 1.15;
      margin: 0;
      color: #1C2B1E;
    }
    .sub {
      font-size: 11px;
      color: #516354;
      margin-top: 3px;
    }
    .brand {
      text-align: right;
      font-size: 11px;
      color: #516354;
    }
    .brand strong {
      color: #C27A0A;
      font-size: 13px;
    }
    .grid {
      display: grid;
      grid-template-columns: repeat(3, 1fr);
      gap: 12px;
    }
    .cell {
      padding: 10px 8px;
      border-radius: 16px;
      display: flex;
      flex-direction: column;
      align-items: center;
      justify-content: center;
      break-inside: avoid;
      page-break-inside: avoid;
    }
    .cell.cut-guide {
      border: 1.5px dashed #B9C8B2;
      background: #FBFDF7;
    }
    .sticker-wrap {
      width: 148px;
      height: 148px;
      display: flex;
      align-items: center;
      justify-content: center;
    }
    .art {
      max-width: 100%;
      max-height: 100%;
      display: block;
      object-fit: cover;
    }
    .art-diecut {
      width: 144px;
      height: 144px;
      border-radius: 18px;
      border: 4px solid #FFFFFF;
      box-shadow: 0 2px 8px rgba(28, 43, 30, 0.12);
    }
    .art-circle {
      width: 136px;
      height: 136px;
      border-radius: 999px;
      border: 6px solid #FFFFFF;
      background: var(--soft-bg);
      box-shadow: 0 2px 8px rgba(28, 43, 30, 0.14);
    }
    .art-rounded {
      width: 146px;
      height: 112px;
      border-radius: 18px;
      border: 6px solid #FFFFFF;
      box-shadow: 0 2px 8px rgba(28, 43, 30, 0.14);
    }
    .caption {
      text-align: center;
      margin-top: 7px;
    }
    .name {
      font-size: 13px;
      font-weight: 700;
      color: #1C2B1E;
      line-height: 1.2;
    }
    .spell {
      font-family: ui-monospace, SFMono-Regular, Menlo, monospace;
      font-size: 10px;
      font-weight: 700;
      letter-spacing: 0.04em;
      margin-top: 2px;
    }
    footer {
      margin-top: 14px;
      text-align: center;
      font-size: 10px;
      color: #516354;
    }
  </style>
</head>
<body>
  <div class="sheet">
    <header>
      <div>
        <div class="eyebrow">Free Collector’s Giveaway · From Beuk Studio</div>
        <h1>${escapeHtml(title)}</h1>
        <div class="sub">${stickers.length} die-cut character &amp; meadow stickers · Print on sticker paper or cardstock</div>
      </div>
      <div class="brand"><strong>MeadowBee</strong><br/>meadowbee.amplify.app</div>
    </header>
    <main class="grid">${cardsHtml}</main>
    <footer>Free family &amp; classroom giveaway · Cut along dashed lines or download transparent PNGs at meadowbee.amplify.app/?stickers=free</footer>
  </div>
</body>
</html>`;
}

/**
 * Prints the sticker sheet via a hidden iframe (never uses window.open or window.alert).
 * Waits for every sticker image inside the iframe to finish loading before invoking print().
 */
export async function printStickerSheet(
  stickers: readonly GiveawaySticker[],
  options: StickerSheetOptions = {}
): Promise<boolean> {
  if (typeof document === 'undefined' || stickers.length === 0) return false;

  const html = buildPrintableStickerSheetHtml(stickers, options, window.location.origin);
  const iframe = document.createElement('iframe');
  iframe.setAttribute('aria-hidden', 'true');
  iframe.style.position = 'fixed';
  iframe.style.right = '0';
  iframe.style.bottom = '0';
  iframe.style.width = '0';
  iframe.style.height = '0';
  iframe.style.border = '0';
  iframe.style.opacity = '0';
  iframe.style.pointerEvents = 'none';
  document.body.appendChild(iframe);

  const cleanup = () => {
    window.setTimeout(() => {
      iframe.remove();
    }, 1500);
  };

  try {
    const doc = iframe.contentDocument || iframe.contentWindow?.document;
    if (!doc || !iframe.contentWindow) {
      cleanup();
      return false;
    }
    doc.open();
    doc.write(html);
    doc.close();

    // Wait for every sticker image in the hidden print frame to settle (max 3.5s safety cap)
    const imgs = Array.from(doc.querySelectorAll('img'));
    await Promise.race([
      Promise.all(
        imgs.map(
          (img) =>
            new Promise<void>((resolve) => {
              if (img.complete) {
                resolve();
                return;
              }
              img.addEventListener('load', () => resolve(), { once: true });
              img.addEventListener('error', () => resolve(), { once: true });
            })
        )
      ),
      new Promise<void>((resolve) => window.setTimeout(resolve, 3500)),
    ]);

    iframe.contentWindow.focus();
    iframe.contentWindow.print();
    cleanup();
    return true;
  } catch {
    cleanup();
    return false;
  }
}
