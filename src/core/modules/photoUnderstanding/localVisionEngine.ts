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

  // 2. Face detection
  let faceResult: { detectedFacesCount: number; facePresence: boolean } | null = null;
  if (imageElement) {
    faceResult = await detectFacesInImage(imageElement);
  }

  // 3. Time of day heuristic from EXIF or color temperature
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

  if (!timeOfDay && warmCount >= 2) {
    timeOfDay = 'golden-hour';
    observations.push('Warm golden color temperature detected');
  }

  // 4. Inferred Category Heuristic
  let inferredCategory: SceneCategory = 'general-travel';
  let categoryConfidence = 0.6;

  if (faceResult && faceResult.facePresence) {
    inferredCategory = faceResult.detectedFacesCount > 2 ? 'group' : 'portrait';
    categoryConfidence = 0.85;
    observations.push(`Local FaceDetector identified ${faceResult.detectedFacesCount} face(s)`);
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
    facePresence: faceResult?.facePresence,
    localObservations: observations,
  };
}
