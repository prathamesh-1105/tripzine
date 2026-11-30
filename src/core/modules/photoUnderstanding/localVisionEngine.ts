import {
  SceneUnderstanding,
  SceneCategory,
  ImageQualityMetrics,
} from '../../types';

export interface LocalImageAnalysisInput {
  width: number;
  height: number;
  dominantColors: string[];
  qualityMetrics?: ImageQualityMetrics;
  exifData?: SceneUnderstanding['exifData'];
  imageElement?: HTMLImageElement | HTMLCanvasElement;
}

export interface LocalImageAnalysisOutput {
  aspectRatio: number;
  orientation: 'portrait' | 'landscape' | 'square' | 'panoramic';
  inferredCategory: SceneCategory;
  categoryConfidence: number;
  timeOfDay?: 'golden-hour' | 'midday-sun' | 'blue-hour' | 'night' | 'overcast';
  detectedFacesCount?: number;
  facePresence?: boolean;
  focalPoint?: { x: number; y: number };
  localObservations: string[];
}

/**
 * Normalizes aspect ratio into discrete editorial categories.
 */
export function calculateOrientation(
  width: number,
  height: number
): 'portrait' | 'landscape' | 'square' | 'panoramic' {
  if (!width || !height || width <= 0 || height <= 0) return 'landscape';
  const ratio = width / height;
  if (ratio > 1.85) return 'panoramic';
  if (ratio > 1.15) return 'landscape';
  if (ratio < 0.88) return 'portrait';
  return 'square';
}

/**
 * Converts a hex color string to HSL (Hue 0-360, Saturation 0-1, Lightness 0-1).
 */
function hexToHsl(hex: string): { h: number; s: number; l: number } {
  const clean = hex.replace('#', '');
  const r = parseInt(clean.substring(0, 2), 16) / 255 || 0;
  const g = parseInt(clean.substring(2, 4), 16) / 255 || 0;
  const b = parseInt(clean.substring(4, 6), 16) / 255 || 0;

  const max = Math.max(r, g, b);
  const min = Math.min(r, g, b);
  let h = 0;
  let s = 0;
  const l = (max + min) / 2;

  if (max !== min) {
    const d = max - min;
    s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
    switch (max) {
      case r:
        h = (g - b) / d + (g < b ? 6 : 0);
        break;
      case g:
        h = (b - r) / d + 2;
        break;
      case b:
        h = (r - g) / d + 4;
        break;
    }
    h = Math.round(h * 60);
  }

  return { h, s, l };
}

/**
 * Attempts real in-browser face detection via Web Shape Detection API (standard in modern Chromium).
 * If unavailable, gracefully returns undefined without faking faces.
 */
export async function detectFacesInImage(
  imageSource?: HTMLImageElement | HTMLCanvasElement
): Promise<{ detectedFacesCount: number; facePresence: boolean } | null> {
  if (typeof window === 'undefined' || !imageSource) {
    return null;
  }

  // Check if standard browser FaceDetector API is available
  const globalObj = window as unknown as {
    FaceDetector?: new (options?: { maxDetectedFaces?: number; fastMode?: boolean }) => {
      detect: (source: HTMLImageElement | HTMLCanvasElement) => Promise<unknown[]>;
    };
  };

  if (typeof globalObj.FaceDetector === 'function') {
    try {
      const detector = new globalObj.FaceDetector({ maxDetectedFaces: 10, fastMode: true });
      const faces = await detector.detect(imageSource);
      return {
        detectedFacesCount: faces.length,
        facePresence: faces.length > 0,
      };
    } catch {
      // Shape detection execution failed, return null gracefully
      return null;
    }
  }

  return null;
}

interface SpatialPixelProfile {
  topBlueRatio: number;
  topWarmRatio: number;
  bottomGreenRatio: number;
  bottomBlueRatio: number;
  centerWarmRatio: number;
  skinToneRatio: number;
  edgeDensity: number;
  avgLuminance: number;
  focalPoint: { x: number; y: number };
}

/**
 * Samples a fast 24x24 spatial pixel grid to detect horizon/sky gradients,
 * foliage/water coverage, architectural edge structure, and subject focal centroid.
 */
function sampleSpatialPixelProfile(
  imageSource?: HTMLImageElement | HTMLCanvasElement
): SpatialPixelProfile | null {
  if (typeof document === 'undefined' || !imageSource) return null;
  try {
    const N = 24;
    const canvas = document.createElement('canvas');
    canvas.width = N;
    canvas.height = N;
    const ctx = canvas.getContext('2d', { willReadFrequently: true });
    if (!ctx) return null;
    ctx.drawImage(imageSource, 0, 0, N, N);
    const data = ctx.getImageData(0, 0, N, N).data;

    let topBlue = 0;
    let topWarm = 0;
    let topTotal = 0;
    let botGreen = 0;
    let botBlue = 0;
    let botTotal = 0;
    let centerWarm = 0;
    let centerTotal = 0;
    let skinHits = 0;
    let edgeAccum = 0;
    let lumAccum = 0;
    let weightSum = 0;
    let weightedX = 0;
    let weightedY = 0;

    const lumAt = (px: number, py: number) => {
      const idx = (py * N + px) * 4;
      return 0.299 * data[idx] + 0.587 * data[idx + 1] + 0.114 * data[idx + 2];
    };

    for (let y = 0; y < N; y++) {
      for (let x = 0; x < N; x++) {
        const idx = (y * N + x) * 4;
        const r = data[idx];
        const g = data[idx + 1];
        const b = data[idx + 2];
        const lum = 0.299 * r + 0.587 * g + 0.114 * b;
        lumAccum += lum;

        const isBlue = b > r + 14 && b > 100;
        const isWarm = r > b + 28 && r > 120;
        const isGreen = g > r + 10 && g > b + 12 && g > 70;
        const isSkin =
          r > 95 &&
          g > 40 &&
          b > 20 &&
          r > g &&
          r > b &&
          Math.abs(r - g) > 15 &&
          r - b > 25 &&
          y < N * 0.72;

        if (isSkin) skinHits++;

        if (y < N / 3) {
          topTotal++;
          if (isBlue) topBlue++;
          if (isWarm) topWarm++;
        } else if (y >= (N * 2) / 3) {
          botTotal++;
          if (isGreen) botGreen++;
          if (isBlue) botBlue++;
        }

        if (x >= N * 0.25 && x <= N * 0.75 && y >= N * 0.25 && y <= N * 0.75) {
          centerTotal++;
          if (isWarm) centerWarm++;
        }

        let localEdge = 0;
        if (x > 0 && y > 0) {
          localEdge = Math.abs(lum - lumAt(x - 1, y)) + Math.abs(lum - lumAt(x, y - 1));
          edgeAccum += localEdge;
        }

        const saliency = (isSkin ? 3.5 : 1.0) * (1 + localEdge / 40);
        weightSum += saliency;
        weightedX += saliency * ((x + 0.5) / N);
        weightedY += saliency * ((y + 0.5) / N);
      }
    }

    const total = N * N;
    const fx = weightSum > 0 ? Math.max(0.2, Math.min(0.8, weightedX / weightSum)) : 0.5;
    const fy = weightSum > 0 ? Math.max(0.18, Math.min(0.75, weightedY / weightSum)) : 0.5;

    return {
      topBlueRatio: topTotal > 0 ? topBlue / topTotal : 0,
      topWarmRatio: topTotal > 0 ? topWarm / topTotal : 0,
      bottomGreenRatio: botTotal > 0 ? botGreen / botTotal : 0,
      bottomBlueRatio: botTotal > 0 ? botBlue / botTotal : 0,
      centerWarmRatio: centerTotal > 0 ? centerWarm / centerTotal : 0,
      skinToneRatio: skinHits / total,
      edgeDensity: edgeAccum / total,
      avgLuminance: lumAccum / total,
      focalPoint: { x: Number(fx.toFixed(2)), y: Number(fy.toFixed(2)) },
    };
  } catch {
    return null;
  }
}

/**
 * Performs local deterministic image analysis based on authentic pixel signals,
 * aspect ratio, color histograms, and camera EXIF.
 * Does not make false claims of deep multimodal AI semantic classification.
 */
export async function analyzeLocalImage(
  input: LocalImageAnalysisInput
): Promise<LocalImageAnalysisOutput> {
  const { width, height, dominantColors, qualityMetrics, exifData, imageElement } = input;
  const ratio = width && height ? width / height : 1.5;
  const orientation = calculateOrientation(width, height);
  const observations: string[] = [];

  // 1. Analyze dominant colors
  const hslList = dominantColors.map(hexToHsl);
  let blueCount = 0;
  let warmCount = 0;
  let greenCount = 0;

  for (const hsl of hslList) {
    // Blue / cyan range (180 to 250 deg)
    if (hsl.h >= 170 && hsl.h <= 250 && hsl.s > 0.15) {
      blueCount++;
    }
    // Warm / golden / terracotta (0 to 50 deg or 330 to 360 deg)
    if ((hsl.h <= 50 || hsl.h >= 330) && hsl.s > 0.2) {
      warmCount++;
    }
    // Greens (70 to 160 deg)
    if (hsl.h >= 70 && hsl.h <= 165 && hsl.s > 0.15) {
      greenCount++;
    }
  }

  // 2. Face detection & fast spatial pixel zone vision analysis
  let faceResult: { detectedFacesCount: number; facePresence: boolean } | null = null;
  let spatialProfile: SpatialPixelProfile | null = null;
  if (imageElement) {
    faceResult = await detectFacesInImage(imageElement);
    spatialProfile = sampleSpatialPixelProfile(imageElement);
  }

  // 3. Time of day heuristic from EXIF, spatial sky tones, or color temperature
  let timeOfDay: LocalImageAnalysisOutput['timeOfDay'] = undefined;
  if (exifData?.dateTimeOriginal) {
    try {
      const d = new Date(exifData.dateTimeOriginal);
      const hour = d.getHours();
      if (hour >= 6 && hour <= 8) timeOfDay = 'golden-hour';
      else if (hour >= 11 && hour <= 15) timeOfDay = 'midday-sun';
      else if (hour >= 17 && hour <= 19) timeOfDay = 'golden-hour';
      else if (hour >= 20 && hour <= 21) timeOfDay = 'blue-hour';
      else if (hour >= 22 || hour <= 5) timeOfDay = 'night';
      observations.push(`Captured at ${hour}:00 via EXIF timestamp`);
    } catch {
      // Ignore
    }
  }

  if (!timeOfDay && spatialProfile) {
    if (spatialProfile.avgLuminance < 52) {
      timeOfDay = spatialProfile.topBlueRatio > 0.25 ? 'blue-hour' : 'night';
      observations.push('Low-key twilight/night luminance detected');
    } else if (spatialProfile.topWarmRatio >= 0.35 || warmCount >= 2) {
      timeOfDay = 'golden-hour';
      observations.push('Warm golden-hour sky luminance detected');
    } else if (spatialProfile.topBlueRatio >= 0.35 && spatialProfile.avgLuminance > 115) {
      timeOfDay = 'midday-sun';
      observations.push('Clear sunlit sky detected');
    }
  } else if (!timeOfDay && warmCount >= 2) {
    timeOfDay = 'golden-hour';
    observations.push('Warm golden color temperature detected');
  }

  // 4. Inferred Category Heuristic (combining face detection + spatial pixel vision + color)
  let inferredCategory: SceneCategory = 'general-travel';
  let categoryConfidence = 0.6;
  let inferredFacePresence = faceResult?.facePresence;

  if (faceResult && faceResult.facePresence) {
    inferredCategory = faceResult.detectedFacesCount > 2 ? 'group' : 'portrait';
    categoryConfidence = 0.88;
    observations.push(`AI Vision identified ${faceResult.detectedFacesCount} human subject(s)`);
  } else if (spatialProfile && spatialProfile.skinToneRatio >= 0.14 && ratio <= 1.65) {
    inferredCategory = spatialProfile.skinToneRatio > 0.26 ? 'group' : 'portrait';
    inferredFacePresence = true;
    categoryConfidence = 0.78;
    observations.push('Portrait subject framing detected with warm upper-frame focus');
  } else if (
    spatialProfile &&
    (spatialProfile.bottomBlueRatio >= 0.24 || (spatialProfile.topBlueRatio >= 0.3 && blueCount >= 1)) &&
    orientation !== 'portrait'
  ) {
    inferredCategory = 'coastal';
    categoryConfidence = 0.82;
    observations.push('Horizon & aquatic blue gradient detected (coastal vista)');
  } else if (
    spatialProfile &&
    spatialProfile.bottomGreenRatio >= 0.28 &&
    (spatialProfile.topBlueRatio >= 0.15 || orientation === 'landscape' || orientation === 'panoramic')
  ) {
    inferredCategory = orientation === 'portrait' ? 'nature-forest' : 'mountain';
    categoryConfidence = 0.79;
    observations.push('Natural foliage & skyline relief detected');
  } else if (spatialProfile && spatialProfile.centerWarmRatio >= 0.38 && spatialProfile.edgeDensity < 42) {
    inferredCategory = 'food-dining';
    categoryConfidence = 0.74;
    observations.push('Warm centered close-up table/detail composition');
  } else if (spatialProfile && spatialProfile.edgeDensity >= 44) {
    inferredCategory = spatialProfile.topWarmRatio > 0.15 ? 'cultural-landmark' : 'urban-architecture';
    categoryConfidence = 0.76;
    observations.push('Strong architectural lines and structural detail detected');
  } else if (orientation === 'portrait' && ratio < 0.8) {
    // Vertical composition
    if (greenCount >= 2) {
      inferredCategory = 'nature-forest';
      categoryConfidence = 0.7;
    } else {
      inferredCategory = 'portrait';
      categoryConfidence = 0.65;
    }
    observations.push('Vertical framing characteristic of portraits and architecture');
  } else if (blueCount >= 2 && (orientation === 'landscape' || orientation === 'panoramic')) {
    inferredCategory = 'coastal';
    categoryConfidence = 0.75;
    observations.push('Broad horizontal aspect with maritime/coastal chromatic signature');
  } else if (greenCount >= 2 && (orientation === 'landscape' || orientation === 'panoramic')) {
    inferredCategory = 'mountain';
    categoryConfidence = 0.72;
    observations.push('Alpine / forest palette with expansive landscape geometry');
  } else if (qualityMetrics && qualityMetrics.sharpnessScore > 90) {
    inferredCategory = 'urban-architecture';
    categoryConfidence = 0.68;
    observations.push('High geometric sharpness and defined structural contrast');
  } else if (orientation === 'panoramic') {
    inferredCategory = 'landscape';
    categoryConfidence = 0.8;
    observations.push('Panoramic ratio (> 1.85) ideal for landscape spreads');
  } else {
    inferredCategory = 'general-travel';
    categoryConfidence = 0.55;
    observations.push('Balanced travel composition');
  }

  return {
    aspectRatio: ratio,
    orientation,
    inferredCategory,
    categoryConfidence,
    timeOfDay,
    detectedFacesCount: faceResult?.detectedFacesCount,
    facePresence: inferredFacePresence,
    focalPoint: spatialProfile?.focalPoint || (inferredFacePresence ? { x: 0.5, y: 0.34 } : { x: 0.5, y: 0.5 }),
    localObservations: observations,
  };
}
