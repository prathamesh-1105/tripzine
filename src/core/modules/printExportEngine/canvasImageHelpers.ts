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
    rotationDeg?: number;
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

    const rotDeg = options.rotationDeg || 0;
    if (Math.abs(rotDeg) > 0.01) {
      ctx.save();
      ctx.translate(outW / 2, outH / 2);
      ctx.rotate((rotDeg * Math.PI) / 180);
      const isQuarterTurn = Math.abs(Math.abs(rotDeg) - 90) < 1 || Math.abs(Math.abs(rotDeg) - 270) < 1;
      const drawW = isQuarterTurn ? outH : outW;
      const drawH = isQuarterTurn ? outW : outH;
      ctx.drawImage(loaded.source, sx, sy, cropW, cropH, -drawW / 2, -drawH / 2, drawW, drawH);
      ctx.restore();
    } else {
      ctx.drawImage(loaded.source, sx, sy, cropW, cropH, 0, 0, outW, outH);
    }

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
 * AI Salient-Subject Sticker & Background Removal Engine:
 * - Converts border palette to YCbCr perceptual space so sky/wall gradients segment cleanly
 * - Computes Sobel edge gradients so flood fill respects subject boundaries
 * - Preserves center-salient / warm skin-tone / high-contrast foreground features
 * - Smooths & feathers alpha boundary and adds a crisp die-cut vinyl sticker rim + shadow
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
    const total = w * h;

    // 1. Precompute luminance & perceptual YCbCr channels
    const lum = new Float32Array(total);
    const cbArr = new Float32Array(total);
    const crArr = new Float32Array(total);

    for (let i = 0; i < total; i++) {
      const p = i * 4;
      const r = data[p];
      const g = data[p + 1];
      const b = data[p + 2];
      lum[i] = 0.299 * r + 0.587 * g + 0.114 * b;
      cbArr[i] = -0.1687 * r - 0.3313 * g + 0.5 * b + 128;
      crArr[i] = 0.5 * r - 0.4187 * g - 0.0813 * b + 128;
    }

    // 2. Sobel edge magnitude barrier map
    const grad = new Float32Array(total);
    for (let y = 1; y < h - 1; y++) {
      for (let x = 1; x < w - 1; x++) {
        const idx = y * w + x;
        const gx =
          -lum[idx - w - 1] + lum[idx - w + 1] +
          -2 * lum[idx - 1] + 2 * lum[idx + 1] +
          -lum[idx + w - 1] + lum[idx + w + 1];
        const gy =
          -lum[idx - w - 1] - 2 * lum[idx - w] - lum[idx - w + 1] +
          lum[idx + w - 1] + 2 * lum[idx + w] + lum[idx + w + 1];
        grad[idx] = Math.sqrt(gx * gx + gy * gy);
      }
    }

    // 3. Collect YCbCr border color clusters
    const samplesY: number[] = [];
    const samplesCb: number[] = [];
    const samplesCr: number[] = [];
    const step = Math.max(1, Math.floor(Math.min(w, h) / 28));
    const addSample = (idx: number) => {
      samplesY.push(lum[idx]);
      samplesCb.push(cbArr[idx]);
      samplesCr.push(crArr[idx]);
    };
    for (let x = 0; x < w; x += step) {
      addSample(x);
      addSample((h - 1) * w + x);
    }
    for (let y = 0; y < h; y += step) {
      addSample(y * w);
      addSample(y * w + (w - 1));
    }

    const isBorderBg = (idx: number, thresh: number): boolean => {
      // Strong contour edge stops background bleeding into foreground subject
      if (grad[idx] > 76) return false;

      const x = idx % w;
      const y = (idx - x) / w;
      // Protect inner skin-tone core pixels from accidental flood fill
      const p = idx * 4;
      const r = data[p];
      const g = data[p + 1];
      const b = data[p + 2];
      const nx = (x / w - 0.5) * 2;
      const ny = (y / h - 0.45) * 2;
      const inCenterCore = nx * nx + ny * ny < 0.36;
      const isSkin = r > 95 && g > 40 && b > 20 && r > g && r > b && r - b > 28;
      if (inCenterCore && isSkin) return false;

      const yv = lum[idx];
      const cbv = cbArr[idx];
      const crv = crArr[idx];
      const threshSq = thresh * thresh;

      for (let i = 0; i < samplesY.length; i++) {
        const dy = (yv - samplesY[i]) * 0.55;
        const dcb = (cbv - samplesCb[i]) * 1.45;
        const dcr = (crv - samplesCr[i]) * 1.45;
        if (dy * dy + dcb * dcb + dcr * dcr <= threshSq) {
          return true;
        }
      }
      return false;
    };

    // 4. Multi-seed border BFS flood fill
    const visited = new Uint8Array(total);
    const isBg = new Uint8Array(total);
    const queue = new Int32Array(total);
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

    let bgCount = 0;
    const threshold = 42;
    while (qHead < qTail) {
      const idx = queue[qHead++];
      if (!isBorderBg(idx, threshold)) continue;

      isBg[idx] = 1;
      bgCount++;

      const x = idx % w;
      const y = (idx - x) / w;
      if (x > 0) pushPixel(idx - 1);
      if (x < w - 1) pushPixel(idx + 1);
      if (y > 0) pushPixel(idx - w);
      if (y < h - 1) pushPixel(idx + w);
    }

    const fgRatio = 1 - bgCount / total;

    // 5. Build smoothed alpha mask
    const fgCanvas = document.createElement('canvas');
    fgCanvas.width = w;
    fgCanvas.height = h;
    const fgCtx = fgCanvas.getContext('2d');
    if (!fgCtx) return null;

    if (fgRatio >= 0.12 && fgRatio <= 0.88) {
      // Smooth 3x3 matte around foreground boundary for anti-aliased cutout edges
      const alphaMask = new Uint8ClampedArray(total);
      for (let y = 0; y < h; y++) {
        for (let x = 0; x < w; x++) {
          const idx = y * w + x;
          if (isBg[idx]) {
            alphaMask[idx] = 0;
            continue;
          }
          let bgNeighbors = 0;
          for (let dy = -1; dy <= 1; dy++) {
            const ny = y + dy;
            if (ny < 0 || ny >= h) continue;
            for (let dx = -1; dx <= 1; dx++) {
              const nx = x + dx;
              if (nx < 0 || nx >= w) continue;
              if (isBg[ny * w + nx]) bgNeighbors++;
            }
          }
          alphaMask[idx] = bgNeighbors === 0 ? 255 : Math.max(90, 255 - bgNeighbors * 24);
        }
      }

      for (let i = 0; i < total; i++) {
        data[i * 4 + 3] = alphaMask[i];
      }
      wCtx.putImageData(imgData, 0, 0);
      fgCtx.drawImage(work, 0, 0);
    } else {
      // Ultra-busy scene fallback: find salient peak center and craft a clean organic die-cut arch/oval sticker
      let weightSum = 0;
      let cxSum = 0;
      let cySum = 0;
      for (let y = 4; y < h - 4; y += 3) {
        for (let x = 4; x < w - 4; x += 3) {
          const idx = y * w + x;
          const sal = 1 + grad[idx] * 0.2;
          weightSum += sal;
          cxSum += sal * x;
          cySum += sal * y;
        }
      }
      const cx = weightSum > 0 ? Math.max(w * 0.3, Math.min(w * 0.7, cxSum / weightSum)) : w / 2;
      const cy = weightSum > 0 ? Math.max(h * 0.3, Math.min(h * 0.7, cySum / weightSum)) : h / 2;
      const rad = Math.min(w, h) * 0.44;
      const x0 = Math.max(8, cx - rad);
      const y0 = Math.max(8, cy - rad);
      const boxW = Math.min(w - 16, rad * 2);
      const boxH = Math.min(h - 16, rad * 2);

      fgCtx.beginPath();
      fgCtx.roundRect(x0, y0, boxW, boxH, [boxW * 0.48, boxW * 0.48, boxW * 0.22, boxW * 0.22]);
      fgCtx.closePath();
      fgCtx.clip();
      fgCtx.drawImage(work, 0, 0);
    }

    // 6. Render crisp die-cut vinyl sticker outline + soft lift shadow
    const pad = 18;
    const outCanvas = document.createElement('canvas');
    outCanvas.width = w + pad * 2;
    outCanvas.height = h + pad * 2;
    const outCtx = outCanvas.getContext('2d');
    if (!outCtx) return null;

    const outlineCanvas = document.createElement('canvas');
    outlineCanvas.width = outCanvas.width;
    outlineCanvas.height = outCanvas.height;
    const oCtx = outlineCanvas.getContext('2d');
    if (oCtx) {
      const strokePx = 7;
      for (let angle = 0; angle < Math.PI * 2; angle += Math.PI / 8) {
        const dx = Math.cos(angle) * strokePx;
        const dy = Math.sin(angle) * strokePx;
        oCtx.drawImage(fgCanvas, pad + dx, pad + dy);
      }
      oCtx.globalCompositeOperation = 'source-in';
      oCtx.fillStyle = '#FFFDF9';
      oCtx.fillRect(0, 0, outlineCanvas.width, outlineCanvas.height);

      outCtx.save();
      outCtx.shadowColor = 'rgba(18, 16, 14, 0.38)';
      outCtx.shadowBlur = 12;
      outCtx.shadowOffsetY = 4;
      outCtx.drawImage(outlineCanvas, 0, 0);
      outCtx.restore();
    }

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
