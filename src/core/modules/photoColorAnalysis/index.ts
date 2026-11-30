/**
 * Photo Color Analysis & Palette Extraction Engine
 * Browser-compatible color quantization and dominant palette aggregation.
 * Extracts representative harmonious palettes from photo pixels using
 * 5-bit color space binning and perceptual color-distance clustering.
 */

import { rgbToHex, hexToRgb } from '../themeValidation';

export interface ExtractedColorEntry {
  hex: string;
  rgb: [number, number, number];
  weight: number; // Normalized pixel population (0.0 to 1.0)
  luminance: number; // 0.0 to 1.0
  saturation: number; // 0.0 to 1.0
  temperature: 'warm' | 'cool' | 'neutral';
}

export interface ExtractedPhotoPalette {
  dominantHexColors: string[];
  colorEntries: ExtractedColorEntry[];
  lightestNeutral: string;
  darkestTone: string;
  vibrantAccent: string;
  secondaryAccent: string;
  averageLuminance: number;
  overallTemperature: 'warm' | 'cool' | 'neutral';
  sampleCount: number;
}

export interface AggregatedCollectionPalette {
  collectionDominantHex: string[];
  suggestedCanvasBackground: string;
  suggestedPrimaryAccent: string;
  suggestedSecondaryAccent: string;
  suggestedInkText: string;
  overallMoodBias: 'warm' | 'cool' | 'neutral';
  analyzedPhotoCount: number;
}

// In-memory cache keyed by photo SHA-256 fingerprint or unique identifier
const PALETTE_CACHE = new Map<string, ExtractedPhotoPalette>();

/**
 * Calculates Euclidean distance between two RGB colors in 3D color space.
 */
export function calculateRgbDistance(
  rgb1: [number, number, number],
  rgb2: [number, number, number]
): number {
  const dr = rgb1[0] - rgb2[0];
  const dg = rgb1[1] - rgb2[1];
  const db = rgb1[2] - rgb2[2];
  return Math.sqrt(dr * dr + dg * dg + db * db);
}

/**
 * Determines whether a color is warm (red/orange/yellow), cool (blue/cyan/violet), or neutral.
 */
export function classifyColorTemperature(r: number, g: number, b: number): 'warm' | 'cool' | 'neutral' {
  const max = Math.max(r, g, b);
  const min = Math.min(r, g, b);
  const delta = max - min;

  // Low saturation is neutral (grays, beiges, desaturated slates)
  if (delta < 20) return 'neutral';

  // Red and green dominance indicates warm tones (amber, terracotta, olive)
  if (r > b + 15) return 'warm';
  // Blue dominance indicates cool tones (ocean, sky, mountain ice)
  if (b > r + 15) return 'cool';

  return 'neutral';
}

/**
 * Calculates HSL saturation (0.0 to 1.0) of an RGB color.
 */
export function calculateSaturation(r: number, g: number, b: number): number {
  const max = Math.max(r, g, b) / 255;
  const min = Math.min(r, g, b) / 255;
  const delta = max - min;
  const lightness = (max + min) / 2;

  if (delta === 0) return 0;
  return lightness > 0.5 ? delta / (2 - 2 * lightness) : delta / (2 * lightness);
}

/**
 * Quantizes an array of RGBA bytes into a structured representative palette.
 * Uses 5-bit channel binning (32,768 discrete buckets) and Euclidean cluster merging.
 */
export function extractDominantColorsFromRgba(
  rgba: Uint8ClampedArray | number[],
  maxPaletteSize = 5
): ExtractedPhotoPalette {
  const pixelCount = Math.floor(rgba.length / 4);
  if (pixelCount === 0) {
    return createDefaultFallbackPalette();
  }

  // 1. Bin colors into 5-bit RGB buckets: (r >> 3) << 10 | (g >> 3) << 5 | (b >> 3)
  const binCounts = new Map<number, { rSum: number; gSum: number; bSum: number; count: number }>();
  let totalLuminance = 0;
  let lightestLuminance = -1;
  let lightestRgb: [number, number, number] = [249, 248, 245];
  let darkestLuminance = 2;
  let darkestRgb: [number, number, number] = [25, 24, 22];

  for (let i = 0; i < rgba.length; i += 4) {
    const r = rgba[i];
    const g = rgba[i + 1];
    const b = rgba[i + 2];
    const a = rgba[i + 3];

    // Skip fully transparent pixels
    if (a < 128) continue;

    const lum = (0.299 * r + 0.587 * g + 0.114 * b) / 255;
    totalLuminance += lum;

    // Track extreme light and dark candidates
    if (lum > lightestLuminance && lum < 0.98) {
      lightestLuminance = lum;
      lightestRgb = [r, g, b];
    }
    if (lum < darkestLuminance && lum > 0.02) {
      darkestLuminance = lum;
      darkestRgb = [r, g, b];
    }

    // 5-bit bin index
    const binKey = ((r >> 3) << 10) | ((g >> 3) << 5) | (b >> 3);
    const existing = binCounts.get(binKey);
    if (existing) {
      existing.rSum += r;
      existing.gSum += g;
      existing.bSum += b;
      existing.count++;
    } else {
      binCounts.set(binKey, { rSum: r, gSum: g, bSum: b, count: 1 });
    }
  }

  // 2. Convert populated bins to average RGB entries and sort by frequency
  const rawBins = Array.from(binCounts.values())
    .map((b) => {
      const avgR = Math.round(b.rSum / b.count);
      const avgG = Math.round(b.gSum / b.count);
      const avgB = Math.round(b.bSum / b.count);
      return {
        rgb: [avgR, avgG, avgB] as [number, number, number],
        count: b.count,
      };
    })
    .sort((a, b) => b.count - a.count);

  // 3. Cluster merging: discard candidates that are perceptually too close (RGB distance < 38)
  const selectedEntries: ExtractedColorEntry[] = [];
  const minColorDistance = 38;

  for (const candidate of rawBins) {
    if (selectedEntries.length >= maxPaletteSize) break;

    const isTooClose = selectedEntries.some(
      (sel) => calculateRgbDistance(candidate.rgb, sel.rgb) < minColorDistance
    );

    if (!isTooClose) {
      const [r, g, b] = candidate.rgb;
      const lum = (0.299 * r + 0.587 * g + 0.114 * b) / 255;
      const sat = calculateSaturation(r, g, b);
      const temp = classifyColorTemperature(r, g, b);

      selectedEntries.push({
        hex: rgbToHex(r, g, b),
        rgb: candidate.rgb,
        weight: Number((candidate.count / pixelCount).toFixed(3)),
        luminance: Number(lum.toFixed(3)),
        saturation: Number(sat.toFixed(3)),
        temperature: temp,
      });
    }
  }

  // Ensure at least one entry exists
  if (selectedEntries.length === 0) {
    return createDefaultFallbackPalette();
  }

  // Find vibrant accent (highest saturation with reasonable luminance 0.2 to 0.8)
  const vibrantCandidates = [...selectedEntries].sort((a, b) => b.saturation - a.saturation);
  const vibrantAccent = vibrantCandidates[0]?.hex || selectedEntries[0].hex;
  const secondaryAccent = vibrantCandidates[1]?.hex || selectedEntries[1]?.hex || selectedEntries[0].hex;

  // Determine overall temperature
  let warmCount = 0;
  let coolCount = 0;
  for (const entry of selectedEntries) {
    if (entry.temperature === 'warm') warmCount++;
    if (entry.temperature === 'cool') coolCount++;
  }
  const overallTemperature: 'warm' | 'cool' | 'neutral' =
    warmCount > coolCount ? 'warm' : coolCount > warmCount ? 'cool' : 'neutral';

  return {
    dominantHexColors: selectedEntries.map((e) => e.hex),
    colorEntries: selectedEntries,
    lightestNeutral: rgbToHex(lightestRgb[0], lightestRgb[1], lightestRgb[2]),
    darkestTone: rgbToHex(darkestRgb[0], darkestRgb[1], darkestRgb[2]),
    vibrantAccent,
    secondaryAccent,
    averageLuminance: Number((totalLuminance / pixelCount).toFixed(3)),
    overallTemperature,
    sampleCount: pixelCount,
  };
}

/**
 * Extracts palette from an HTML canvas element.
 */
export function extractDominantColorsFromCanvas(canvas: HTMLCanvasElement): ExtractedPhotoPalette {
  const ctx = canvas.getContext('2d');
  if (!ctx) return createDefaultFallbackPalette();

  // Downsample to 100x100 for fast, high-quality representative extraction
  const targetWidth = Math.min(canvas.width, 100);
  const targetHeight = Math.min(canvas.height, 100);

  const sampleCanvas = document.createElement('canvas');
  sampleCanvas.width = targetWidth;
  sampleCanvas.height = targetHeight;
  const sampleCtx = sampleCanvas.getContext('2d');
  if (!sampleCtx) return createDefaultFallbackPalette();

  sampleCtx.drawImage(canvas, 0, 0, targetWidth, targetHeight);
  const imageData = sampleCtx.getImageData(0, 0, targetWidth, targetHeight);
  return extractDominantColorsFromRgba(imageData.data);
}

/**
 * Extracts dominant palette from an HTMLImageElement with caching by SHA-256 or image URL.
 */
export async function extractDominantColorsFromImageElement(
  img: HTMLImageElement,
  cacheKey?: string
): Promise<ExtractedPhotoPalette> {
  if (cacheKey && PALETTE_CACHE.has(cacheKey)) {
    return PALETTE_CACHE.get(cacheKey)!;
  }

  const canvas = document.createElement('canvas');
  canvas.width = Math.min(img.naturalWidth || 100, 100);
  canvas.height = Math.min(img.naturalHeight || 100, 100);
  const ctx = canvas.getContext('2d');
  if (!ctx) return createDefaultFallbackPalette();

  ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
  const imageData = ctx.getImageData(0, 0, canvas.width, canvas.height);
  const palette = extractDominantColorsFromRgba(imageData.data);

  if (cacheKey) {
    PALETTE_CACHE.set(cacheKey, palette);
  }

  return palette;
}

/**
 * Stores a precomputed palette in the cache.
 */
export function setCachedPhotoPalette(cacheKey: string, palette: ExtractedPhotoPalette): void {
  PALETTE_CACHE.set(cacheKey, palette);
}

/**
 * Retrieves a cached palette if available.
 */
export function getCachedPhotoPalette(cacheKey: string): ExtractedPhotoPalette | undefined {
  return PALETTE_CACHE.get(cacheKey);
}

/**
 * Clears the palette cache.
 */
export function clearPaletteCache(): void {
  PALETTE_CACHE.clear();
}

/**
 * Aggregates dominant colors across a collection of photos to synthesize an album-wide harmony.
 * Produces suggested canvas background, primary accent, secondary accent, and ink text.
 */
export function aggregatePhotoCollectionPalette(
  palettes: ExtractedPhotoPalette[]
): AggregatedCollectionPalette {
  if (!palettes || palettes.length === 0) {
    return {
      collectionDominantHex: ['#2B5B75', '#C89666', '#1E242B', '#F9F8F5'],
      suggestedCanvasBackground: '#F9F8F5',
      suggestedPrimaryAccent: '#2B5B75',
      suggestedSecondaryAccent: '#C89666',
      suggestedInkText: '#1E242B',
      overallMoodBias: 'neutral',
      analyzedPhotoCount: 0,
    };
  }

  // Collect all color entries across photos
  const allEntries: ExtractedColorEntry[] = [];
  let warmVotes = 0;
  let coolVotes = 0;

  for (const p of palettes) {
    allEntries.push(...p.colorEntries);
    if (p.overallTemperature === 'warm') warmVotes++;
    if (p.overallTemperature === 'cool') coolVotes++;
  }

  // Sort entries by saturation and distinctness
  allEntries.sort((a, b) => b.weight * b.saturation - a.weight * a.saturation);

  // Select top 4 distinct collection colors
  const collectionColors: string[] = [];
  const minCollectionDistance = 45;

  for (const entry of allEntries) {
    if (collectionColors.length >= 6) break;
    const isClose = collectionColors.some((c) => calculateRgbDistance(entry.rgb, hexToRgb(c)) < minCollectionDistance);
    if (!isClose) {
      collectionColors.push(entry.hex);
    }
  }

  // Fallback defaults if few entries
  if (collectionColors.length === 0) {
    collectionColors.push('#2B5B75', '#C89666');
  }

  const primaryAccent = collectionColors[0] || '#2B5B75';
  const secondaryAccent = collectionColors[1] || '#C89666';

  const overallMoodBias: 'warm' | 'cool' | 'neutral' =
    warmVotes > coolVotes ? 'warm' : coolVotes > warmVotes ? 'cool' : 'neutral';

  return {
    collectionDominantHex: collectionColors,
    suggestedCanvasBackground: overallMoodBias === 'warm' ? '#FAF8F4' : '#F7F8F9',
    suggestedPrimaryAccent: primaryAccent,
    suggestedSecondaryAccent: secondaryAccent,
    suggestedInkText: '#191816',
    overallMoodBias,
    analyzedPhotoCount: palettes.length,
  };
}

/**
 * Creates a default fallback palette for testing or empty state.
 */
export function createDefaultFallbackPalette(sampleCount = 0): ExtractedPhotoPalette {
  return {
    dominantHexColors: ['#2B5B75', '#C89666', '#1E242B', '#E6E1D7', '#F9F8F5'],
    colorEntries: [
      { hex: '#2B5B75', rgb: [43, 91, 117], weight: 0.35, luminance: 0.28, saturation: 0.46, temperature: 'cool' },
      { hex: '#C89666', rgb: [200, 150, 102], weight: 0.25, luminance: 0.58, saturation: 0.49, temperature: 'warm' },
      { hex: '#1E242B', rgb: [30, 36, 43], weight: 0.2, luminance: 0.14, saturation: 0.18, temperature: 'cool' },
      { hex: '#E6E1D7', rgb: [230, 225, 215], weight: 0.15, luminance: 0.88, saturation: 0.15, temperature: 'warm' },
      { hex: '#F9F8F5', rgb: [249, 248, 245], weight: 0.05, luminance: 0.97, saturation: 0.05, temperature: 'neutral' },
    ],
    lightestNeutral: '#F9F8F5',
    darkestTone: '#1E242B',
    vibrantAccent: '#2B5B75',
    secondaryAccent: '#C89666',
    averageLuminance: 0.52,
    overallTemperature: 'neutral',
    sampleCount,
  };
}
