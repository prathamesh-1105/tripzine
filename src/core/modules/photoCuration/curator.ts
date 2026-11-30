import {
  CuratedPhotoItem,
  EditorialPhotoRole,
  PhotoCurationRecommendation,
  SimilarSceneGroup,
} from '../../types';
import { parseBitStringPair, fastBitHammingDistance } from '../duplicateDetection';

export interface ScoredRoleResult {
  role: EditorialPhotoRole;
  score: number;
  rationales: string[];
}

/**
 * Calculates suitability scores and transparent rationales for each editorial role.
 */
export function scorePhotoForEditorialRoles(
  photo: CuratedPhotoItem,
  destination: string = 'Voyage'
): ScoredRoleResult[] {
  const quality = photo.quality;
  const scene = photo.scene;
  const width = quality?.width || 1200;
  const height = quality?.height || 800;
  const ratio = width / height;
  const sharpness = quality?.sharpnessScore || 50;
  const is300Dpi = quality?.resolutionAdequacy === 'print-ready-300dpi';
  const isExhibition = quality?.overallQualityGrade === 'exhibition';

  const results: ScoredRoleResult[] = [];

  // 1. Cover Candidate
  {
    let score = 40;
    const rationales: string[] = [];

    if (isExhibition) {
      score += 25;
      rationales.push('Exhibition-grade overall composition and clarity');
    }
    if (sharpness >= 90) {
      score += 20;
      rationales.push(`High edge definition (${sharpness}% sharpness score)`);
    }
    if (is300Dpi) {
      score += 15;
      rationales.push('Full 300 DPI print-ready resolution for casewrap print');
    }
    if (ratio >= 1.2 && ratio <= 1.6) {
      score += 10;
      rationales.push('Ideal aspect ratio for monograph cover framing');
    }

    results.push({ role: 'cover', score: Math.min(100, score), rationales });
  }

  // 2. Opening Hero
  {
    let score = 35;
    const rationales: string[] = [];

    if (ratio >= 1.3) {
      score += 25;
      rationales.push('Broad horizontal orientation ideal for introductory spread');
    }
    if (sharpness >= 85) {
      score += 20;
      rationales.push(`Sharp scenic details (${sharpness}% sharpness)`);
    }
    if (scene?.sceneType === 'coastal' || scene?.sceneType === 'mountain' || scene?.sceneType === 'landscape') {
      score += 25;
      rationales.push(`Expansive ${scene.sceneType} vista establishes voyage destination (${destination})`);
    }
    if (scene?.timeOfDay === 'golden-hour') {
      score += 10;
      rationales.push('Warm golden hour lighting sets an evocative opening mood');
    }

    results.push({ role: 'opening-hero', score: Math.min(100, score), rationales });
  }

  // 3. Supporting Detail
  {
    let score = 30;
    const rationales: string[] = [];

    if (ratio >= 0.85 && ratio <= 1.15) {
      score += 35;
      rationales.push('Square/near-square geometry suited for detail columns');
    }
    if (scene?.sceneType === 'macro-detail' || scene?.sceneType === 'food-dining' || scene?.sceneType === 'urban-architecture') {
      score += 30;
      rationales.push(`Textural subject (${scene.sceneType}) adds rhythm to multi-photo pages`);
    }
    if (quality?.megapixelCount && quality.megapixelCount < 8) {
      score += 15;
      rationales.push('Comfortable size for inset and multi-photo placement');
    }

    results.push({ role: 'supporting-detail', score: Math.min(100, score), rationales });
  }

  // 4. Portrait-Focused
  {
    let score = 25;
    const rationales: string[] = [];

    if (ratio < 0.88) {
      score += 35;
      rationales.push('Vertical portrait aspect ratio (< 0.88)');
    }
    if (scene?.subjectClassification === 'portrait' || scene?.facePresence) {
      score += 35;
      rationales.push('Human subject/face detected with centered focal presence');
    }
    if (quality?.exposureScore && quality.exposureScore >= 85) {
      score += 15;
      rationales.push('Balanced natural skin-tone exposure');
    }

    results.push({ role: 'portrait-focused', score: Math.min(100, score), rationales });
  }

  // 5. Landscape / Panoramic
  {
    let score = 30;
    const rationales: string[] = [];

    if (ratio > 1.8) {
      score += 45;
      rationales.push('Ultra-wide panoramic framing (> 1.80 ratio)');
    } else if (ratio > 1.3) {
      score += 25;
      rationales.push('Horizontal landscape aspect ratio');
    }
    if (scene?.sceneType === 'landscape' || scene?.sceneType === 'coastal' || scene?.sceneType === 'mountain') {
      score += 25;
      rationales.push(`Natural horizon line and ${scene.sceneType} scenery`);
    }

    results.push({ role: 'landscape-panoramic', score: Math.min(100, score), rationales });
  }

  // 6. Closing Coda
  {
    let score = 30;
    const rationales: string[] = [];

    if (scene?.timeOfDay === 'golden-hour' || scene?.timeOfDay === 'blue-hour') {
      score += 35;
      rationales.push('Atmospheric twilight / golden lighting brings reflective closure');
    }
    if (sharpness >= 80) {
      score += 15;
      rationales.push('Clean tonal gradient transition');
    }
    if (scene?.dominantColors && scene.dominantColors.length > 0) {
      score += 15;
      rationales.push('Rich chromatic resonance ideal for concluding folio');
    }

    results.push({ role: 'closing-coda', score: Math.min(100, score), rationales });
  }

  // Sort by score descending
  return results.sort((a, b) => b.score - a.score);
}

/**
 * Generates an intelligent, transparent recommendation for a photograph.
 */
export function generatePhotoRecommendation(
  photo: CuratedPhotoItem,
  destination: string = 'Voyage'
): PhotoCurationRecommendation {
  const scoredRoles = scorePhotoForEditorialRoles(photo, destination);
  const top = scoredRoles[0] || {
    role: 'supporting-detail' as EditorialPhotoRole,
    score: 50,
    rationales: ['Balanced travel memory suited for editorial spreads'],
  };

  const alternatives = scoredRoles
    .slice(1, 3)
    .filter((r) => r.score >= 55)
    .map((r) => r.role);

  return {
    recommendedRole: top.role,
    suitabilityScore: top.score,
    rationales: top.rationales,
    alternativeRoles: alternatives,
    status: 'suggested',
    timestamp: new Date().toISOString(),
  };
}

/**
 * Groups similar photographs of the same scene or timeframe into review groups
 * without automatically excluding them.
 */
export function identifySimilarSceneGroups(
  photos: CuratedPhotoItem[]
): SimilarSceneGroup[] {
  const groups: SimilarSceneGroup[] = [];
  const processedPhotoIds = new Set<string>();

  const parsedPairs = photos.map((p) => parseBitStringPair(p.perceptualHash?.bitString));
  const timestamps = photos.map((p) => {
    const raw = p.scene?.exifData?.dateTimeOriginal;
    if (!raw) return NaN;
    const ms = new Date(raw).getTime();
    return Number.isNaN(ms) ? NaN : ms;
  });

  const maxWindow = photos.length > 2500 ? 60 : photos.length;
  for (let i = 0; i < photos.length; i++) {
    const photoA = photos[i];
    if (processedPhotoIds.has(photoA.id)) continue;

    const groupMembers: string[] = [photoA.id];
    let preferredPhotoId = photoA.id;
    let maxSharpness = photoA.quality?.sharpnessScore || 0;
    const pairA = parsedPairs[i];
    const timeAMs = timestamps[i];

    const jEnd = Math.min(photos.length, i + 1 + maxWindow);
    for (let j = i + 1; j < jEnd; j++) {
      const photoB = photos[j];
      if (processedPhotoIds.has(photoB.id)) continue;

      let isSimilarScene = false;

      // 1. Perceptual dHash check for similar scene (distance 9 to 16)
      if (photoA.perceptualHash && photoB.perceptualHash) {
        const dist = fastBitHammingDistance(
          pairA,
          parsedPairs[j],
          photoA.perceptualHash.bitString,
          photoB.perceptualHash.bitString
        );
        if (dist >= 9 && dist <= 16) {
          isSimilarScene = true;
        }
      }

      // 2. EXIF Temporal proximity check (< 90 seconds)
      const timeBMs = timestamps[j];
      if (!Number.isNaN(timeAMs) && !Number.isNaN(timeBMs)) {
        if (Math.abs(timeAMs - timeBMs) <= 90_000) {
          isSimilarScene = true;
        }
      }

      if (isSimilarScene) {
        groupMembers.push(photoB.id);
        const sharpnessB = photoB.quality?.sharpnessScore || 0;
        if (sharpnessB > maxSharpness) {
          maxSharpness = sharpnessB;
          preferredPhotoId = photoB.id;
        }
      }
    }

    if (groupMembers.length > 1) {
      for (const id of groupMembers) {
        processedPhotoIds.add(id);
      }

      groups.push({
        groupId: `scene-group-${photoA.id.slice(0, 8)}`,
        groupLabel: `Scene Series: ${photoA.scene?.sceneType || 'Travel Moment'} (${groupMembers.length} variations)`,
        photoIds: groupMembers,
        preferredPhotoId,
        colorConsistencyScore: 0.85,
      });
    }
  }

  return groups;
}

/**
 * Assigns an editorial role manually to a photo, respecting user authority.
 */
export function assignEditorialRole(
  photo: CuratedPhotoItem,
  role: EditorialPhotoRole
): CuratedPhotoItem {
  return {
    ...photo,
    editorialRole: role,
    recommendation: photo.recommendation
      ? {
          ...photo.recommendation,
          status: 'manual',
          userAssignedRole: role,
        }
      : {
          recommendedRole: role,
          suitabilityScore: 100,
          rationales: ['Manually assigned by user'],
          status: 'manual',
          userAssignedRole: role,
          timestamp: new Date().toISOString(),
        },
  };
}

/**
 * Accepts the system's recommended editorial role for a photo.
 */
export function acceptEditorialRecommendation(
  photo: CuratedPhotoItem
): CuratedPhotoItem {
  if (!photo.recommendation) return photo;

  return {
    ...photo,
    editorialRole: photo.recommendation.recommendedRole,
    recommendation: {
      ...photo.recommendation,
      status: 'accepted',
      userAssignedRole: photo.recommendation.recommendedRole,
    },
  };
}

/**
 * Dismisses the system's recommendation for a photo.
 */
export function dismissEditorialRecommendation(
  photo: CuratedPhotoItem
): CuratedPhotoItem {
  if (!photo.recommendation) return photo;

  return {
    ...photo,
    editorialRole: 'unassigned',
    recommendation: {
      ...photo.recommendation,
      status: 'dismissed',
    },
  };
}

/**
 * Generates an honest editorial caption proposal based on verified metadata,
 * preserving user-written captions if present.
 */
export function suggestHonestCaption(
  photo: CuratedPhotoItem,
  destination: string = 'Voyage'
): string | undefined {
  if (photo.userEditedCaption && photo.userCaption) {
    return photo.userCaption; // Strictly preserve user-written captions
  }

  const parts: string[] = [];
  const scene = photo.scene;

  if (scene?.sceneType) {
    const formatted = scene.sceneType.replace(/-/g, ' ');
    parts.push(formatted.charAt(0).toUpperCase() + formatted.slice(1));
  }

  if (scene?.timeOfDay) {
    const formatted = scene.timeOfDay.replace(/-/g, ' ');
    parts.push(formatted);
  }

  if (scene?.exifData?.dateTimeOriginal) {
    try {
      const d = new Date(scene.exifData.dateTimeOriginal);
      if (!isNaN(d.getTime())) {
        parts.push(d.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' }));
      }
    } catch {
      // Ignore
    }
  }

  if (parts.length > 0) {
    return `${parts.join(' • ')} — ${destination}`;
  }

  return undefined;
}

/**
 * Updates a user-edited caption on a photo, marking it as userEdited so it survives regenerations.
 */
export function updateUserCaption(
  photo: CuratedPhotoItem,
  newCaption: string
): CuratedPhotoItem {
  return {
    ...photo,
    userCaption: newCaption.trim(),
    userEditedCaption: true,
  };
}
