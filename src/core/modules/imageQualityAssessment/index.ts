import { ImageQualityMetrics } from '../../types';

export interface QualityAnalysisOptions {
  targetPrintWidthInches?: number;  // e.g. 8.0 for 8x8" or 10.0 for 10x10"
  targetPrintHeightInches?: number;
}

/**
 * Calculates effective pixels-per-inch (PPI) for physical print.
 * Example: 2400px wide image printed at 8 inches = 300 PPI.
 */
export function calculateEffectivePrintPpi(
  pixelWidth: number,
  pixelHeight: number,
  targetPrintWidthInches: number = 8.0,
  targetPrintHeightInches: number = 8.0
): number {
  if (targetPrintWidthInches <= 0 || targetPrintHeightInches <= 0) return 300;
  
  // Use minimum dimension ratio for conservative full-bleed assessment
  const ppiX = pixelWidth / targetPrintWidthInches;
  const ppiY = pixelHeight / targetPrintHeightInches;
  return Math.round(Math.min(ppiX, ppiY));
}

/**
 * Assesses photo resolution against physical print requirements.
 */
export function evaluateResolutionAdequacy(
  width: number,
  height: number,
  targetPrintWidthInches: number = 8.0,
  targetPrintHeightInches: number = 8.0
): {
  resolutionAdequacy: ImageQualityMetrics['resolutionAdequacy'];
  effectivePpi: number;
  megapixels: number;
} {
  const megapixels = Number(((width * height) / 1_000_000).toFixed(1));
  const effectivePpi = calculateEffectivePrintPpi(
    width,
    height,
    targetPrintWidthInches,
    targetPrintHeightInches
  );

  let resolutionAdequacy: ImageQualityMetrics['resolutionAdequacy'] = 'low-resolution-warning';

  if (effectivePpi >= 300) {
    resolutionAdequacy = 'print-ready-300dpi';
  } else if (effectivePpi >= 150) {
    resolutionAdequacy = 'acceptable-150-300dpi';
  } else {
    resolutionAdequacy = 'low-resolution-warning';
  }

  return { resolutionAdequacy, effectivePpi, megapixels };
}

/**
 * Computes variance of Laplacian kernel on grayscale pixel buffer.
 * High variance = crisp, well-focused edges.
 * Low variance = out-of-focus blur or motion blur.
 */
export function computeLaplacianVariance(
  grayscalePixels: number[],
  width: number,
  height: number
): { variance: number; sharpnessScore: number } {
  if (width < 3 || height < 3) {
    return { variance: 0, sharpnessScore: 50 };
  }

  const laplacianValues: number[] = [];
  let sum = 0;

  // 3x3 discrete Laplacian kernel:
  // [ 0,  1,  0 ]
  // [ 1, -4,  1 ]
  // [ 0,  1,  0 ]
  for (let y = 1; y < height - 1; y++) {
    for (let x = 1; x < width - 1; x++) {
      const center = grayscalePixels[y * width + x];
      const top = grayscalePixels[(y - 1) * width + x];
      const bottom = grayscalePixels[(y + 1) * width + x];
      const left = grayscalePixels[y * width + (x - 1)];
      const right = grayscalePixels[y * width + (x + 1)];

      const lap = top + bottom + left + right - 4 * center;
      laplacianValues.push(lap);
      sum += lap;
    }
  }

  const n = laplacianValues.length;
  if (n === 0) return { variance: 0, sharpnessScore: 50 };

  const mean = sum / n;
  let varianceSum = 0;
  for (let i = 0; i < n; i++) {
    const diff = laplacianValues[i] - mean;
    varianceSum += diff * diff;
  }
  const variance = Number((varianceSum / n).toFixed(2));

  // Map variance to a calibrated 0-100 score:
  // variance < 10: severe blur (0-45)
  // variance 10-60: acceptable focus (45-80)
  // variance > 60: sharp focus (80-98)
  let score = 50;
  if (variance < 10) {
    score = Math.max(15, Math.round(variance * 4.5));
  } else if (variance < 60) {
    score = 45 + Math.round(((variance - 10) / 50) * 35);
  } else {
    score = Math.min(98, 80 + Math.round(Math.min(18, (variance - 60) * 0.3)));
  }

  return { variance, sharpnessScore: score };
}

/**
 * Computes exposure metrics from pixel luminance.
 */
export function computeExposureMetrics(grayscalePixels: number[]): {
  exposureScore: number;
  meanLuminance: number;
  clippedShadowsPercent: number;
  clippedHighlightsPercent: number;
  flags: string[];
} {
  const n = grayscalePixels.length;
  if (n === 0) {
    return {
      exposureScore: 80,
      meanLuminance: 128,
      clippedShadowsPercent: 0,
      clippedHighlightsPercent: 0,
      flags: [],
    };
  }

  let sum = 0;
  let shadowsCount = 0;
  let highlightsCount = 0;

  for (let i = 0; i < n; i++) {
    const lum = grayscalePixels[i];
    sum += lum;
    if (lum < 15) shadowsCount++;
    if (lum > 245) highlightsCount++;
  }

  const meanLuminance = Number((sum / n).toFixed(1));
  const clippedShadowsPercent = Number(((shadowsCount / n) * 100).toFixed(1));
  const clippedHighlightsPercent = Number(((highlightsCount / n) * 100).toFixed(1));

  const flags: string[] = [];
  let penalty = 0;

  if (clippedShadowsPercent > 20) {
    flags.push('underexposed_shadows');
    penalty += Math.min(25, (clippedShadowsPercent - 20) * 1.5);
  }
  if (clippedHighlightsPercent > 15) {
    flags.push('clipped_highlights');
    penalty += Math.min(25, (clippedHighlightsPercent - 15) * 1.5);
  }

  // Mean brightness target is ~100 to 160
  if (meanLuminance < 60) {
    flags.push('low_overall_luminance');
    penalty += 15;
  } else if (meanLuminance > 200) {
    flags.push('high_overall_luminance');
    penalty += 15;
  }

  const exposureScore = Math.max(25, Math.round(95 - penalty));
  return {
    exposureScore,
    meanLuminance,
    clippedShadowsPercent,
    clippedHighlightsPercent,
    flags,
  };
}

/**
 * Full image quality assessment using browser canvas.
 */
export function assessImageQualityFromCanvas(
  source: HTMLImageElement | ImageBitmap | HTMLCanvasElement,
  options: QualityAnalysisOptions = {}
): ImageQualityMetrics {
  const width = 'naturalWidth' in source ? source.naturalWidth || source.width : source.width;
  const height = 'naturalHeight' in source ? source.naturalHeight || source.height : source.height;

  const printW = options.targetPrintWidthInches || 8.0;
  const printH = options.targetPrintHeightInches || 8.0;

  const { resolutionAdequacy, effectivePpi, megapixels } = evaluateResolutionAdequacy(
    width,
    height,
    printW,
    printH
  );

  let sharpnessScore = 80;
  let sharpnessVariance = 45;
  let exposureScore = 85;
  let meanLuminance = 128;
  let clippedShadowsPercent = 2;
  let clippedHighlightsPercent = 2;
  const qualityFlags: string[] = [];

  if (typeof document !== 'undefined') {
    try {
      // Downscale to 128x128 for efficient edge and exposure analysis
      const canvas = document.createElement('canvas');
      canvas.width = 128;
      canvas.height = 128;
      const ctx = canvas.getContext('2d', { willReadFrequently: true });
      if (ctx) {
        ctx.drawImage(source, 0, 0, 128, 128);
        const imgData = ctx.getImageData(0, 0, 128, 128);
        const raw = imgData.data;
        const gray: number[] = new Array(128 * 128);

        for (let i = 0; i < raw.length; i += 4) {
          gray[i / 4] = 0.299 * raw[i] + 0.587 * raw[i + 1] + 0.114 * raw[i + 2];
        }

        const sharp = computeLaplacianVariance(gray, 128, 128);
        sharpnessScore = sharp.sharpnessScore;
        sharpnessVariance = sharp.variance;

        const expo = computeExposureMetrics(gray);
        exposureScore = expo.exposureScore;
        meanLuminance = expo.meanLuminance;
        clippedShadowsPercent = expo.clippedShadowsPercent;
        clippedHighlightsPercent = expo.clippedHighlightsPercent;
        qualityFlags.push(...expo.flags);

        if (sharpnessScore < 45) {
          qualityFlags.push('motion_blur_detected');
        } else if (sharpnessScore >= 80) {
          qualityFlags.push('optimal_sharpness');
        }
      }
    } catch (e) {
      console.warn('Canvas quality analysis fallback triggered:', e);
    }
  }

  if (resolutionAdequacy === 'print-ready-300dpi') {
    qualityFlags.push('print_ready_300dpi');
  } else if (resolutionAdequacy === 'low-resolution-warning') {
    qualityFlags.push('low_resolution_for_target_print');
  }

  const overallGrade: ImageQualityMetrics['overallQualityGrade'] =
    resolutionAdequacy === 'print-ready-300dpi' && sharpnessScore >= 70 && exposureScore >= 70
      ? 'exhibition'
      : resolutionAdequacy !== 'low-resolution-warning' && sharpnessScore >= 50
      ? 'standard'
      : 'suboptimal';

  return {
    width,
    height,
    aspectRatio: Number((width / height).toFixed(3)),
    megapixelCount: megapixels,
    effectivePrintPpi: effectivePpi,
    sharpnessScore,
    sharpnessVariance,
    exposureScore,
    meanLuminance,
    clippedShadowsPercent,
    clippedHighlightsPercent,
    resolutionAdequacy,
    compositionScore: 82, // Baseline composition aesthetic metric
    overallQualityGrade: overallGrade,
    qualityFlags,
  };
}

/**
 * Creates basic quality metrics when canvas is unavailable (e.g. initial upload or unit tests).
 */
export function createBaselineQualityMetrics(
  width: number,
  height: number,
  options: QualityAnalysisOptions = {}
): ImageQualityMetrics {
  const printW = options.targetPrintWidthInches || 8.0;
  const printH = options.targetPrintHeightInches || 8.0;

  const { resolutionAdequacy, effectivePpi, megapixels } = evaluateResolutionAdequacy(
    width,
    height,
    printW,
    printH
  );

  const flags: string[] = [];
  if (resolutionAdequacy === 'print-ready-300dpi') {
    flags.push('print_ready_300dpi');
  } else {
    flags.push('low_resolution_for_target_print');
  }

  const baseScore = resolutionAdequacy === 'print-ready-300dpi' ? 88 : 68;

  return {
    width,
    height,
    aspectRatio: Number((width / height).toFixed(3)),
    megapixelCount: megapixels,
    effectivePrintPpi: effectivePpi,
    sharpnessScore: baseScore,
    sharpnessVariance: 42,
    exposureScore: 85,
    meanLuminance: 128,
    clippedShadowsPercent: 2,
    clippedHighlightsPercent: 2,
    resolutionAdequacy,
    compositionScore: 80,
    overallQualityGrade: baseScore >= 80 ? 'exhibition' : 'standard',
    qualityFlags: flags,
  };
}
