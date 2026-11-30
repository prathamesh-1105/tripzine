/**
 * Browser Canvas Image Processing for PDF Export & Studio Cutout Stickers
 * - Resizes & center-crops images cleanly (including 2-page continuous panoramic halves)
 * - Generates blurred full-bleed background images from a page's photo
 * - Isolates central subjects into crisp die-cut sticker PNGs with white outlines
 * Safely falls back to raw bytes when executed in non-DOM (Node test) environments.
 */

import { EdgeFeatherStyle } from '../../types';

const STICKER_URL_CACHE = new Map<string, string>();

async function loadBitmapFromInput(input: Uint8Array | string): Promise<{
  source: HTMLImageElement;
  width: number;
  height: number;
  cleanup: () => void;
} | null> {
  if (typeof document === 'undefined') {
    return null;
  }

  let url: string;
  let shouldRevoke = false;

  if (typeof input === 'string') {
    url = input;
  } else {
    if (typeof Blob === 'undefined') return null;
    const blob = new Blob([input as unknown as BlobPart]);
    url = URL.createObjectURL(blob);
    shouldRevoke = true;
  }

  return new Promise((resolve) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';

    img.onload = () => {
      resolve({
        source: img,
        width: img.naturalWidth || img.width || 1,
        height: img.naturalHeight || img.height || 1,
        cleanup: () => {
          if (shouldRevoke) URL.revokeObjectURL(url);
        },
      });
    };

    img.onerror = () => {
      if (shouldRevoke) URL.revokeObjectURL(url);
      resolve(null);
    };

    img.src = url;
  });
}

function canvasToEncodedBytes(
  canvas: HTMLCanvasElement,
  mimeType: 'image/jpeg' | 'image/png' = 'image/jpeg',
  quality = 0.9
): Promise<Uint8Array | null> {
  return new Promise((resolve) => {
    canvas.toBlob(
      async (blob) => {
        if (!blob) {
          resolve(null);
          return;
        }
        const buf = await blob.arrayBuffer();
        resolve(new Uint8Array(buf));
      },
      mimeType,
      quality
    );
  });
}

/**
 * Resizes and crops an image to cover target dimensions cleanly without stretching.
 * Supports panoramicHalf ('left' | 'right') to span one continuous wide photo across 2 pages.
 */
export async function renderCoverCroppedJpeg(
  rawBytes: Uint8Array,
  targetWidthPt: number,
  targetHeightPt: number,
  options: {
    targetDpi?: number;
    focalX?: number;
    focalY?: number;
    zoom?: number;
    darkScrimAlpha?: number;
    edgeFeather?: EdgeFeatherStyle;
    panoramicHalf?: 'left' | 'right';
  } = {}
): Promise<Uint8Array> {
  if (typeof document === 'undefined') return rawBytes;

  const loaded = await loadBitmapFromInput(rawBytes);
  if (!loaded) return rawBytes;

  try {
    const dpi = options.targetDpi || 200;
    const scaleFactor = dpi / 72;
    const maxDimPx = 2200;

    let outW = Math.max(64, Math.round(targetWidthPt * scaleFactor));
    let outH = Math.max(64, Math.round(targetHeightPt * scaleFactor));

    if (outW > maxDimPx || outH > maxDimPx) {
      const ratio = maxDimPx / Math.max(outW, outH);
      outW = Math.max(64, Math.round(outW * ratio));
      outH = Math.max(64, Math.round(outH * ratio));
    }

    const canvas = document.createElement('canvas');
    canvas.width = outW;
    canvas.height = outH;
    const ctx = canvas.getContext('2d');
    if (!ctx) return rawBytes;

    const srcW = loaded.width;
    const srcH = loaded.height;
    const srcRatio = srcW / srcH;

    // For a 2-page panoramic spread, compute the crop for a double-wide target (dstRatio * 2),
    // then slice either the left 50% or right 50%.
    const singleRatio = outW / outH;
    const targetRatio = options.panoramicHalf ? singleRatio * 2 : singleRatio;

    const zoom = Math.max(1, options.zoom || 1);
    const focalX = Math.max(0, Math.min(1, options.focalX ?? 0.5));
    const focalY = Math.max(0, Math.min(1, options.focalY ?? 0.5));

    let cropW = srcW;
    let cropH = srcH;

    if (srcRatio > targetRatio) {
      cropW = srcH * targetRatio;
    } else {
      cropH = srcW / targetRatio;
    }

    cropW = cropW / zoom;
    cropH = cropH / zoom;

    let sx = Math.max(0, Math.min(srcW - cropW, (srcW - cropW) * focalX));
    const sy = Math.max(0, Math.min(srcH - cropH, (srcH - cropH) * focalY));

    if (options.panoramicHalf === 'left') {
      cropW = cropW / 2;
    } else if (options.panoramicHalf === 'right') {
      cropW = cropW / 2;
      sx = sx + cropW;
    }

    ctx.drawImage(loaded.source, sx, sy, cropW, cropH, 0, 0, outW, outH);

    if (options.darkScrimAlpha && options.darkScrimAlpha > 0) {
      ctx.fillStyle = `rgba(18, 17, 15, ${options.darkScrimAlpha})`;
      ctx.fillRect(0, 0, outW, outH);
    }

    const jpegBytes = await canvasToEncodedBytes(canvas, 'image/jpeg', 0.9);
    return jpegBytes || rawBytes;
  } finally {
    loaded.cleanup();
  }
}

/**
 * Generates a full-bleed blurred background JPEG matching the PDF page aspect ratio.
 */
export async function renderBlurredBackgroundJpeg(
  rawBytes: Uint8Array,
  pageWidthPt: number,
  pageHeightPt: number
): Promise<Uint8Array> {
  if (typeof document === 'undefined') return rawBytes;

  const loaded = await loadBitmapFromInput(rawBytes);
  if (!loaded) return rawBytes;

  try {
    const ratio = pageWidthPt / Math.max(1, pageHeightPt);
    const maxDim = 640;
    const outW = ratio >= 1 ? maxDim : Math.round(maxDim * ratio);
    const outH = ratio >= 1 ? Math.round(maxDim / ratio) : maxDim;

    const canvas = document.createElement('canvas');
    canvas.width = outW;
    canvas.height = outH;
    const ctx = canvas.getContext('2d');
    if (!ctx) return rawBytes;

    const srcW = loaded.width;
    const srcH = loaded.height;
    const srcRatio = srcW / srcH;

    let cropW = srcW;
    let cropH = srcH;
    if (srcRatio > ratio) {
      cropW = srcH * ratio;
    } else {
      cropH = srcW / ratio;
    }

    const sx = (srcW - cropW) / 2;
    const sy = (srcH - cropH) / 2;

    ctx.save();
    ctx.filter = 'blur(26px) saturate(1.15) brightness(0.86)';
    const padX = outW * 0.14;
    const padY = outH * 0.14;
    ctx.drawImage(
      loaded.source,
      sx,
      sy,
      cropW,
      cropH,
      -padX,
      -padY,
      outW + padX * 2,
      outH + padY * 2
    );
    ctx.restore();

    ctx.fillStyle = 'rgba(18, 17, 15, 0.25)';
    ctx.fillRect(0, 0, outW, outH);

    const jpegBytes = await canvasToEncodedBytes(canvas, 'image/jpeg', 0.85);
    return jpegBytes || rawBytes;
  } finally {
    loaded.cleanup();
  }
}

/**
 * Isolates the central subject via border-seeded background segmentation and renders
 * an authentic die-cut sticker PNG with a crisp white outline and soft shadow.
 * Falls back gracefully to a rounded die-cut badge if the background is too busy.
 */
export async function renderStickerCutoutPng(
  input: Uint8Array | string
): Promise<Uint8Array | null> {
  if (typeof document === 'undefined') {
    return typeof input === 'string' ? null : input;
  }

  const loaded = await loadBitmapFromInput(input);
  if (!loaded) return typeof input === 'string' ? null : input;

  try {
    const maxDim = 420;
    const scale = Math.min(1, maxDim / Math.max(loaded.width, loaded.height));
    const w = Math.max(48, Math.round(loaded.width * scale));
    const h = Math.max(48, Math.round(loaded.height * scale));

    const work = document.createElement('canvas');
    work.width = w;
    work.height = h;
    const wCtx = work.getContext('2d', { willReadFrequently: true });
    if (!wCtx) return null;

    wCtx.drawImage(loaded.source, 0, 0, w, h);
    const imgData = wCtx.getImageData(0, 0, w, h);
    const data = imgData.data;

    // Sample perimeter colors (corners + edge strips)
    const samples: Array<[number, number, number]> = [];
    const step = Math.max(1, Math.floor(Math.min(w, h) / 24));
    for (let x = 0; x < w; x += step) {
      const topIdx = x * 4;
      const btmIdx = ((h - 1) * w + x) * 4;
      samples.push([data[topIdx], data[topIdx + 1], data[topIdx + 2]]);
      samples.push([data[btmIdx], data[btmIdx + 1], data[btmIdx + 2]]);
    }
    for (let y = 0; y < h; y += step) {
      const leftIdx = y * w * 4;
      const rightIdx = (y * w + (w - 1)) * 4;
      samples.push([data[leftIdx], data[leftIdx + 1], data[leftIdx + 2]]);
      samples.push([data[rightIdx], data[rightIdx + 1], data[rightIdx + 2]]);
    }

    const isBgColor = (r: number, g: number, b: number, threshold: number): boolean => {
      for (let i = 0; i < samples.length; i++) {
        const s = samples[i];
        const distSq = (r - s[0]) ** 2 + (g - s[1]) ** 2 + (b - s[2]) ** 2;
        if (distSq <= threshold * threshold) return true;
      }
      return false;
    };

    // Border-connected BFS flood fill
    const visited = new Uint8Array(w * h);
    const isBg = new Uint8Array(w * h);
    const queue = new Int32Array(w * h);
    let qHead = 0;
    let qTail = 0;

    const pushPixel = (idx: number) => {
      if (visited[idx]) return;
      visited[idx] = 1;
      queue[qTail++] = idx;
    };

    for (let x = 0; x < w; x++) {
      pushPixel(x);
      pushPixel((h - 1) * w + x);
    }
    for (let y = 1; y < h - 1; y++) {
      pushPixel(y * w);
      pushPixel(y * w + (w - 1));
    }

    const threshold = 48;
    let bgCount = 0;

    while (qHead < qTail) {
      const idx = queue[qHead++];
      const p = idx * 4;
      const r = data[p];
      const g = data[p + 1];
      const b = data[p + 2];

      if (!isBgColor(r, g, b, threshold)) continue;

      isBg[idx] = 1;
      bgCount++;

      const x = idx % w;
      const y = (idx - x) / w;

      if (x > 0) pushPixel(idx - 1);
      if (x < w - 1) pushPixel(idx + 1);
      if (y > 0) pushPixel(idx - w);
      if (y < h - 1) pushPixel(idx + w);
    }

    const fgRatio = 1 - bgCount / (w * h);

    // Build foreground layer
    const fgCanvas = document.createElement('canvas');
    fgCanvas.width = w;
    fgCanvas.height = h;
    const fgCtx = fgCanvas.getContext('2d');
    if (!fgCtx) return null;

    if (fgRatio >= 0.18 && fgRatio <= 0.88) {
      // Clean subject cutout achieved! Apply transparent mask with slight edge softening
      for (let i = 0; i < w * h; i++) {
        if (isBg[i]) {
          data[i * 4 + 3] = 0;
        }
      }
      wCtx.putImageData(imgData, 0, 0);
      fgCtx.drawImage(work, 0, 0);
    } else {
      // Complex background fallback: aesthetic rounded arch die-cut sticker
      const radius = Math.round(Math.min(w, h) * 0.16);
      fgCtx.beginPath();
      fgCtx.roundRect(8, 8, w - 16, h - 16, [w * 0.42, w * 0.42, radius, radius]);
      fgCtx.closePath();
      fgCtx.clip();
      fgCtx.drawImage(work, 0, 0);
    }

    // Compose final die-cut sticker with crisp white border + soft drop shadow
    const pad = 16;
    const outCanvas = document.createElement('canvas');
    outCanvas.width = w + pad * 2;
    outCanvas.height = h + pad * 2;
    const outCtx = outCanvas.getContext('2d');
    if (!outCtx) return null;

    // 1. White outline silhouette via multi-angle stamp
    const outlineCanvas = document.createElement('canvas');
    outlineCanvas.width = outCanvas.width;
    outlineCanvas.height = outCanvas.height;
    const oCtx = outlineCanvas.getContext('2d');
    if (oCtx) {
      const strokePx = 6;
      for (let angle = 0; angle < Math.PI * 2; angle += Math.PI / 6) {
        const dx = Math.cos(angle) * strokePx;
        const dy = Math.sin(angle) * strokePx;
        oCtx.drawImage(fgCanvas, pad + dx, pad + dy);
      }
      oCtx.globalCompositeOperation = 'source-in';
      oCtx.fillStyle = '#FFFFFF';
      oCtx.fillRect(0, 0, outlineCanvas.width, outlineCanvas.height);

      // Draw white sticker rim with subtle drop shadow
      outCtx.save();
      outCtx.shadowColor = 'rgba(0, 0, 0, 0.35)';
      outCtx.shadowBlur = 10;
      outCtx.shadowOffsetY = 4;
      outCtx.drawImage(outlineCanvas, 0, 0);
      outCtx.restore();
    }

    // 2. Draw crisp cutout subject on top
    outCtx.drawImage(fgCanvas, pad, pad);

    return await canvasToEncodedBytes(outCanvas, 'image/png', 0.95);
  } catch {
    return typeof input === 'string' ? null : input;
  } finally {
    loaded.cleanup();
  }
}

/**
 * Generates and caches an object URL for a Studio sticker cutout preview.
 */
export async function getStickerPreviewUrl(imageUrl: string): Promise<string> {
  if (!imageUrl || typeof document === 'undefined') return imageUrl;
  const cached = STICKER_URL_CACHE.get(imageUrl);
  if (cached) return cached;

  const pngBytes = await renderStickerCutoutPng(imageUrl);
  if (!pngBytes) return imageUrl;

  const blob = new Blob([pngBytes as unknown as BlobPart], { type: 'image/png' });
  const objUrl = URL.createObjectURL(blob);
  STICKER_URL_CACHE.set(imageUrl, objUrl);
  return objUrl;
}
