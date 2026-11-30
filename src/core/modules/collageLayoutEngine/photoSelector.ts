import { CuratedPhotoItem, LayoutSlot } from '../../types';

export interface ScoredPhotoCandidate {
  photo: CuratedPhotoItem;
  heroScore: number;
  orientation: 'portrait' | 'landscape' | 'square' | 'panoramic';
  aspectRatio: number;
  isRepresentative: boolean;
  clusterId?: string;
}

/**
 * Normalizes aspect ratio into discrete editorial categories.
 */
export function classifyPhotoOrientation(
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
 * Filters photos eligible for album layout assignment.
 * Respects curation status, exclusions, and user overrides.
 */
export function filterEligiblePhotos(photos: CuratedPhotoItem[]): CuratedPhotoItem[] {
  return photos.filter((photo) => {
    // 1. If user explicitly overrode status, respect it
    if (photo.curationDecision.userOverride) {
      return photo.curationDecision.status === 'included';
    }

    // 2. By default, only 'included' photos are eligible
    if (photo.curationDecision.status !== 'included') {
      return false;
    }

    // 3. Reject exact duplicates that were soft-excluded
    if (photo.curationDecision.exclusionReason === 'exact-duplicate-copy') {
      return false;
    }

    return true;
  });
}

/**
 * Deduplicates the candidate pool so burst sequences and near-duplicates
 * do not repeat in the album unless explicitly restored by the user.
 */
export function deduplicatePhotoPool(photos: CuratedPhotoItem[]): CuratedPhotoItem[] {
  const eligible = filterEligiblePhotos(photos);
  const seenClusters = new Set<string>();
  const seenExactHashes = new Set<string>();
  const deduplicated: CuratedPhotoItem[] = [];

  for (const photo of eligible) {
    // Check exact SHA-256 hash deduplication
    const exactHex = photo.exactHash?.hashHex;
    if (exactHex) {
      if (seenExactHashes.has(exactHex) && !photo.curationDecision.userOverride) {
        continue;
      }
      seenExactHashes.add(exactHex);
    }

    // Check cluster deduplication
    const clusterId = photo.duplicateClusterId;
    if (clusterId) {
      if (seenClusters.has(clusterId)) {
        // If user explicitly marked this photo as included with override, we allow it
        if (!photo.curationDecision.userOverride) {
          continue;
        }
      } else {
        seenClusters.add(clusterId);
      }
    }

    deduplicated.push(photo);
  }

  return deduplicated;
}

/**
 * Calculates a measurable hero suitability score based on:
 * - Resolution adequacy (print-ready-300dpi is prioritized)
 * - Laplacian sharpness score
 * - Exposure balance
 * - Composition score
 */
export function calculateHeroSuitabilityScore(photo: CuratedPhotoItem): number {
  const quality = photo.quality;
  if (!quality) return 50; // Fallback baseline score

  let score = 0;

  // 1. Resolution Adequacy (Weight: 30%)
  if (quality.resolutionAdequacy === 'print-ready-300dpi') {
    score += 30;
  } else if (quality.resolutionAdequacy === 'acceptable-150-300dpi') {
    score += 20;
  } else {
    score += 5;
  }

  // Megapixel bonus for large prints
  const mp = quality.megapixelCount || 0;
  if (mp >= 12) score += 5;
  else if (mp >= 6) score += 3;

  // 2. Sharpness Score (Weight: 30%)
  const sharpness = Math.min(100, Math.max(0, quality.sharpnessScore || 50));
  score += (sharpness / 100) * 30;

  // 3. Exposure Balance (Weight: 20%)
  const exposure = Math.min(100, Math.max(0, quality.exposureScore || 50));
  score += (exposure / 100) * 20;

  // 4. Composition & Overall Grade (Weight: 15%)
  if (quality.overallQualityGrade === 'exhibition') {
    score += 15;
  } else if (quality.overallQualityGrade === 'standard') {
    score += 10;
  } else {
    score += 4;
  }

  return Math.round(score);
}

/**
 * Prepares and ranks candidate photos for layout selection.
 */
export function prepareRankedCandidates(photos: CuratedPhotoItem[]): ScoredPhotoCandidate[] {
  const deduplicated = deduplicatePhotoPool(photos);

  return deduplicated.map((photo) => {
    const width = photo.quality?.width || 1200;
    const height = photo.quality?.height || 800;
    const orientation = classifyPhotoOrientation(width, height);
    const heroScore = calculateHeroSuitabilityScore(photo);

    return {
      photo,
      heroScore,
      orientation,
      aspectRatio: width / height,
      isRepresentative: Boolean(photo.curationDecision.isRepresentative),
      clusterId: photo.duplicateClusterId,
    };
  });
}

/**
 * Parses a #RRGGBB hex color into [r, g, b].
 */
function parseHexRgb(hex: string): [number, number, number] | null {
  if (!hex || typeof hex !== 'string') return null;
  const clean = hex.replace('#', '').trim();
  if (clean.length !== 6) return null;
  const r = parseInt(clean.substring(0, 2), 16);
  const g = parseInt(clean.substring(2, 4), 16);
  const b = parseInt(clean.substring(4, 6), 16);
  if (isNaN(r) || isNaN(g) || isNaN(b)) return null;
  return [r, g, b];
}

/**
 * Computes visual, chromatic, lighting, and storytelling harmony (0-100)
 * between two photographs so the AI can merge harmonious photos onto the same page.
 */
export function calculatePhotoHarmonyScore(
  anchor: CuratedPhotoItem,
  candidate: CuratedPhotoItem
): number {
  let score = 30; // Baseline neutral compatibility

  // 1. Dominant Color Palette Compatibility (up to +35 pts)
  const colorsA = anchor.scene?.dominantColors || [];
  const colorsB = candidate.scene?.dominantColors || [];
  if (colorsA.length > 0 && colorsB.length > 0) {
    let minDistance = Infinity;
    for (const hexA of colorsA.slice(0, 3)) {
      const rgbA = parseHexRgb(hexA);
      if (!rgbA) continue;
      for (const hexB of colorsB.slice(0, 3)) {
        const rgbB = parseHexRgb(hexB);
        if (!rgbB) continue;
        const dist = Math.sqrt(
          (rgbA[0] - rgbB[0]) ** 2 +
            (rgbA[1] - rgbB[1]) ** 2 +
            (rgbA[2] - rgbB[2]) ** 2
        );
        if (dist < minDistance) minDistance = dist;
      }
    }
    if (minDistance < Infinity) {
      // Max Euclidean RGB distance is ~441. Closer palettes merge seamlessly.
      const colorSim = Math.max(0, 1 - minDistance / 260);
      score += Math.round(colorSim * 35);
    }
  }

  // 2. Lighting & Time-of-Day Atmosphere Match (up to +20 pts)
  const timeA = anchor.scene?.timeOfDay;
  const timeB = candidate.scene?.timeOfDay;
  if (timeA && timeB) {
    if (timeA === timeB) {
      score += 20;
    } else if (
      (timeA === 'golden-hour' && timeB === 'midday-sun') ||
      (timeA === 'blue-hour' && timeB === 'night') ||
      (timeB === 'blue-hour' && timeA === 'night')
    ) {
      score += 12;
    }
  }

  // 3. Moment / Chronological Proximity (up to +15 pts)
  const tsA = new Date(anchor.scene?.exifData?.dateTimeOriginal || anchor.uploadedAt).getTime();
  const tsB = new Date(candidate.scene?.exifData?.dateTimeOriginal || candidate.uploadedAt).getTime();
  if (!isNaN(tsA) && !isNaN(tsB)) {
    const hoursApart = Math.abs(tsA - tsB) / (1000 * 60 * 60);
    if (hoursApart <= 4) score += 15;
    else if (hoursApart <= 24) score += 10;
    else if (hoursApart <= 72) score += 5;
  }

  // 4. Complementary Storytelling Subject Bonus (+10 pts)
  // Wide hero + intimate detail or portrait merges with richer depth than identical subjects
  const sceneA = anchor.scene?.sceneType;
  const sceneB = candidate.scene?.sceneType;
  if (sceneA && sceneB) {
    const wideScenes = new Set(['landscape', 'coastal', 'mountain', 'aerial']);
    const intimateScenes = new Set(['portrait', 'group', 'food-dining', 'macro-detail', 'street-life', 'urban-architecture']);
    if (
      (wideScenes.has(sceneA) && intimateScenes.has(sceneB)) ||
      (intimateScenes.has(sceneA) && wideScenes.has(sceneB))
    ) {
      score += 10;
    } else if (sceneA === sceneB) {
      score += 6;
    }
  }

  return Math.min(100, Math.max(0, score));
}

/**
 * Selects the optimal photo for a specific layout slot.
 * Matches target aspect ratio, prefers unassigned photos, and maximizes
 * visual harmony with photos already placed on the same page.
 */
export function selectBestPhotoForSlot(
  candidates: ScoredPhotoCandidate[],
  slot: LayoutSlot,
  usedPhotoIds: Set<string>,
  options: {
    preferHeroQuality?: boolean;
    allowReuse?: boolean;
    pageAnchorPhotos?: CuratedPhotoItem[];
  } = {}
): CuratedPhotoItem | null {
  if (candidates.length === 0) return null;

  // 1. Separate available (unassigned) candidates from already-used ones.
  // For huge 1,000–10,000 photo albums, inspect a rolling window of candidates so layout runs in O(N).
  const available: ScoredPhotoCandidate[] = [];
  const cap = options.allowReuse ? 250 : 180;
  for (let i = 0; i < candidates.length && available.length < cap; i++) {
    if (!usedPhotoIds.has(candidates[i].photo.id)) {
      available.push(candidates[i]);
    }
  }
  const pool = available.length > 0 ? available : options.allowReuse ? candidates.slice(0, 120) : [];

  if (pool.length === 0) return null;

  const targetOrientation = slot.targetAspectRatio;
  const anchors = options.pageAnchorPhotos || [];

  // 2. Score candidates holistically: orientation fit + quality + harmony with page anchors
  const orientationMatches = targetOrientation
    ? pool.filter((c) => {
        if (targetOrientation === 'panoramic') return c.orientation === 'panoramic' || c.orientation === 'landscape';
        return c.orientation === targetOrientation;
      })
    : pool;

  const candidatePool = orientationMatches.length > 0 ? orientationMatches : pool;

  // When merging additional photos onto a page that already has anchor photo(s),
  // prioritize chromatic & atmospheric harmony so the images blend beautifully together.
  if (anchors.length > 0) {
    const rankedByHarmony = [...candidatePool].sort((a, b) => {
      const harmonyA =
        anchors.reduce((acc, anc) => acc + calculatePhotoHarmonyScore(anc, a.photo), 0) /
        anchors.length;
      const harmonyB =
        anchors.reduce((acc, anc) => acc + calculatePhotoHarmonyScore(anc, b.photo), 0) /
        anchors.length;

      const combinedA = harmonyA * 0.65 + a.heroScore * 0.35;
      const combinedB = harmonyB * 0.65 + b.heroScore * 0.35;
      return combinedB - combinedA;
    });

    return rankedByHarmony[0]?.photo || null;
  }

  // 3. Anchor slot selection: respect editorial role & quality
  const sorted = [...candidatePool].sort((a, b) => {
    const roleA = a.photo.editorialRole || a.photo.recommendation?.recommendedRole;
    const roleB = b.photo.editorialRole || b.photo.recommendation?.recommendedRole;

    if (options.preferHeroQuality) {
      const aIsHero = roleA === 'opening-hero' || roleA === 'cover';
      const bIsHero = roleB === 'opening-hero' || roleB === 'cover';
      if (aIsHero && !bIsHero) return -1;
      if (!aIsHero && bIsHero) return 1;
      return b.heroScore - a.heroScore;
    }

    if (targetOrientation === 'portrait') {
      const aIsPortrait = roleA === 'portrait-focused';
      const bIsPortrait = roleB === 'portrait-focused';
      if (aIsPortrait && !bIsPortrait) return -1;
      if (!aIsPortrait && bIsPortrait) return 1;
    }

    if (targetOrientation === 'square') {
      const aIsDetail = roleA === 'supporting-detail';
      const bIsDetail = roleB === 'supporting-detail';
      if (aIsDetail && !bIsDetail) return -1;
      if (!aIsDetail && bIsDetail) return 1;
    }

  // Default: Sort by chronological timestamp, falling back to heroScore
    const timeA = new Date(a.photo.scene?.exifData?.dateTimeOriginal || a.photo.uploadedAt).getTime();
    const timeB = new Date(b.photo.scene?.exifData?.dateTimeOriginal || b.photo.uploadedAt).getTime();
    if (timeA !== timeB) return timeA - timeB;

    return b.heroScore - a.heroScore;
  });

  return sorted[0]?.photo || null;
}

/**
 * Evaluates all uploaded/included photos and selects the strongest cover photo.
 * Prioritizes sharpness, print-ready resolution, exposure, composition, and iconic scenic roles.
 */
export function selectBestCoverPhoto(photos: CuratedPhotoItem[]): CuratedPhotoItem | null {
  const candidates = prepareRankedCandidates(photos);
  if (candidates.length === 0) return null;

  const scored = [...candidates].sort((a, b) => {
    const scoreFor = (c: ScoredPhotoCandidate): number => {
      let s = c.heroScore;
      const role = c.photo.editorialRole || c.photo.recommendation?.recommendedRole;
      if (role === 'cover') s += 20;
      else if (role === 'opening-hero') s += 14;

      const scene = c.photo.scene?.sceneType;
      if (scene === 'coastal' || scene === 'mountain' || scene === 'landscape' || scene === 'nature-forest' || scene === 'cultural-landmark') {
        s += 10;
      }
      if (c.photo.scene?.timeOfDay === 'golden-hour') {
        s += 8;
      }
      if (c.photo.quality?.resolutionAdequacy === 'print-ready-300dpi') {
        s += 8;
      }
      if (c.isRepresentative) {
        s += 4;
      }
      return s;
    };

    return scoreFor(b) - scoreFor(a);
  });

  return scored[0]?.photo || null;
}
