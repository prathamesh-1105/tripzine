import {
  CuratedPhotoItem,
  DuplicateCluster,
  DuplicateClassification,
  PhotoCurationDecision,
} from '../../types';
import {
  calculateHammingDistance,
  DEFAULT_SIMILARITY_THRESHOLDS,
  SimilarityThresholdConfig,
} from '../photoFingerprinting';

interface ParsedBitHash {
  hi: number;
  lo: number;
}

/**
 * Converts a 64-char binary string into two unsigned 32-bit ints for O(1) XOR popcount.
 */
export function parseBitStringPair(bitString: string | undefined): ParsedBitHash | null {
  if (!bitString || bitString.length !== 64) return null;
  let hi = 0;
  let lo = 0;
  for (let i = 0; i < 32; i++) {
    hi = (hi << 1) | (bitString.charCodeAt(i) === 49 ? 1 : 0);
    lo = (lo << 1) | (bitString.charCodeAt(i + 32) === 49 ? 1 : 0);
  }
  return { hi: hi >>> 0, lo: lo >>> 0 };
}

function popcount32(x: number): number {
  let v = x - ((x >>> 1) & 0x55555555);
  v = (v & 0x33333333) + ((v >>> 2) & 0x33333333);
  return (((v + (v >>> 4)) & 0x0f0f0f0f) * 0x01010101) >>> 24;
}

export function fastBitHammingDistance(
  aPair: ParsedBitHash | null,
  bPair: ParsedBitHash | null,
  aStr: string,
  bStr: string
): number {
  if (aPair && bPair) {
    return popcount32((aPair.hi ^ bPair.hi) >>> 0) + popcount32((aPair.lo ^ bPair.lo) >>> 0);
  }
  return calculateHammingDistance(aStr, bStr);
}

export interface DeduplicationAnalysisResult {
  updatedPhotos: CuratedPhotoItem[];
  clusters: DuplicateCluster[];
  summary: {
    totalPhotos: number;
    exactDuplicates: number;
    likelyVisualDuplicates: number;
    similarPhotosAwaitingReview: number;
    uniquePhotos: number;
    softExcludedCount: number;
  };
}

/**
 * Evaluates duplicate status of a photo against existing reference photos.
 * Returns the classification, nearest matching photo, and distance.
 */
export function classifyPhotoSimilarity(
  candidate: CuratedPhotoItem,
  referencePhotos: CuratedPhotoItem[],
  thresholds: SimilarityThresholdConfig = DEFAULT_SIMILARITY_THRESHOLDS
): {
  classification: DuplicateClassification;
  matchedPhoto?: CuratedPhotoItem;
  hammingDistance?: number;
  reason?: PhotoCurationDecision['exclusionReason'];
} {
  // 1. Check Exact Cryptographic Hash (SHA-256)
  if (candidate.exactHash) {
    const exactMatch = referencePhotos.find(
      (ref) => ref.id !== candidate.id && ref.exactHash?.hashHex === candidate.exactHash?.hashHex
    );

    if (exactMatch) {
      return {
        classification: 'exact-duplicate',
        matchedPhoto: exactMatch,
        hammingDistance: 0,
        reason: 'exact-duplicate-copy',
      };
    }
  }

  // 2. Check Perceptual Difference Hash (dHash)
  if (candidate.perceptualHash) {
    let closestRef: CuratedPhotoItem | undefined;
    let minDistance = Infinity;

    for (const ref of referencePhotos) {
      if (ref.id === candidate.id || !ref.perceptualHash) continue;

      try {
        const dist = calculateHammingDistance(
          candidate.perceptualHash.bitString,
          ref.perceptualHash.bitString
        );
        if (dist < minDistance) {
          minDistance = dist;
          closestRef = ref;
        }
      } catch {
        // Continue if hash lengths don't match
      }
    }

    if (closestRef) {
      if (minDistance <= thresholds.exactDuplicateMaxDistance) {
        return {
          classification: 'exact-duplicate',
          matchedPhoto: closestRef,
          hammingDistance: minDistance,
          reason: 'exact-duplicate-copy',
        };
      } else if (minDistance <= thresholds.likelyVisualDuplicateMaxDistance) {
        return {
          classification: 'likely-visual-duplicate',
          matchedPhoto: closestRef,
          hammingDistance: minDistance,
          reason: 'near-duplicate-inferior-sharpness',
        };
      } else if (minDistance <= thresholds.similarPhotoMaxDistance) {
        // Similar photograph (possible alternate pose or burst) - conservative: require review
        return {
          classification: 'similar-photo',
          matchedPhoto: closestRef,
          hammingDistance: minDistance,
        };
      }
    }
  }

  // 3. Unique photograph
  return {
    classification: 'unique',
  };
}

/**
 * Processes full duplicate analysis across all photos in an album.
 * Groups exact duplicates and near-duplicates into clusters.
 * Designates preferred representative photo based on sharpness & resolution.
 * Preserves user overrides.
 */
export function runComprehensiveDuplicateAnalysis(
  photos: CuratedPhotoItem[],
  thresholds: SimilarityThresholdConfig = DEFAULT_SIMILARITY_THRESHOLDS
): DeduplicationAnalysisResult {
  const clusters: DuplicateCluster[] = [];
  const processedPhotos = [...photos];

  // Map of photoId -> decision updates
  const decisionMap = new Map<string, Partial<PhotoCurationDecision>>();
  const clusterAssignment = new Map<string, string>();

  // PHASE 1: Exact Cryptographic Duplicates (SHA-256)
  const exactGroups = new Map<string, CuratedPhotoItem[]>();
  for (const photo of processedPhotos) {
    if (photo.exactHash) {
      const hash = photo.exactHash.hashHex;
      const group = exactGroups.get(hash) || [];
      group.push(photo);
      exactGroups.set(hash, group);
    }
  }

  for (const [hash, group] of exactGroups.entries()) {
    if (group.length > 1) {
      const clusterId = `exact-${hash.slice(0, 8)}`;
      // Preferred representative is the earliest uploaded
      const representative = group[0];

      clusters.push({
        clusterId,
        clusterType: 'exact-duplicate',
        representativePhotoId: representative.id,
        similarityScore: 1.0,
        minHammingDistance: 0,
        allPhotoIds: group.map((p) => p.id),
        rationale: `Detected ${group.length} exact cryptographic duplicate files (identical byte contents).`,
      });

      for (const item of group) {
        clusterAssignment.set(item.id, clusterId);
        const isRep = item.id === representative.id;

        decisionMap.set(item.id, {
          classification: 'exact-duplicate',
          similarityDistance: 0,
          isRepresentative: isRep,
          representativePhotoId: representative.id,
          status: isRep ? 'included' : 'soft-excluded',
          exclusionReason: isRep ? undefined : 'exact-duplicate-copy',
        });
      }
    }
  }

  // PHASE 2: Perceptual Visual Similarity (dHash & Hamming Distance)
  // Only evaluate photos not already in an exact cluster
  const evaluatedForVisual = processedPhotos.filter((p) => {
    if (!p.perceptualHash) return false;
    const exactCount = exactGroups.get(p.exactHash?.hashHex || '')?.length || 0;
    return exactCount <= 1;
  });

  // Pre-parse 64-bit hashes once; use 8-byte band LSH indexing for huge (>2500) batches up to 30,000+ photos
  const parsedHashPairs = evaluatedForVisual.map((p) => parseBitStringPair(p.perceptualHash?.bitString));
  const clusteredIds = new Set<string>();
  const useBandIndex = evaluatedForVisual.length > 2500;
  const bandBuckets: Array<Map<number, number[]>> = useBandIndex
    ? Array.from({ length: 8 }, () => new Map<number, number[]>())
    : [];

  if (useBandIndex) {
    for (let i = 0; i < evaluatedForVisual.length; i++) {
      const pair = parsedHashPairs[i];
      if (!pair) continue;
      for (let b = 0; b < 4; b++) {
        const byteHi = (pair.hi >>> (b * 8)) & 0xff;
        const byteLo = (pair.lo >>> (b * 8)) & 0xff;
        const arrHi = bandBuckets[b].get(byteHi);
        if (arrHi) arrHi.push(i);
        else bandBuckets[b].set(byteHi, [i]);
        const arrLo = bandBuckets[b + 4].get(byteLo);
        if (arrLo) arrLo.push(i);
        else bandBuckets[b + 4].set(byteLo, [i]);
      }
    }
  }

  for (let i = 0; i < evaluatedForVisual.length; i++) {
    const photoA = evaluatedForVisual[i];
    if (clusteredIds.has(photoA.id)) continue;

    const similarGroup: CuratedPhotoItem[] = [photoA];
    let minGroupDistance = Infinity;
    const pairA = parsedHashPairs[i];
    const strA = photoA.perceptualHash!.bitString;

    let candidateIndices: number[] | null = null;
    if (useBandIndex && pairA) {
      const seenIdx = new Set<number>();
      for (let b = 0; b < 4; b++) {
        const hArr = bandBuckets[b].get((pairA.hi >>> (b * 8)) & 0xff);
        if (hArr) {
          for (let k = 0; k < hArr.length; k++) {
            const idx = hArr[k];
            if (idx > i && !seenIdx.has(idx)) seenIdx.add(idx);
          }
        }
        const lArr = bandBuckets[b + 4].get((pairA.lo >>> (b * 8)) & 0xff);
        if (lArr) {
          for (let k = 0; k < lArr.length; k++) {
            const idx = lArr[k];
            if (idx > i && !seenIdx.has(idx)) seenIdx.add(idx);
          }
        }
      }
      // Also check immediate sequence window for sequential camera bursts
      const maxWin = Math.min(evaluatedForVisual.length - 1, i + 24);
      for (let idx = i + 1; idx <= maxWin; idx++) seenIdx.add(idx);
      candidateIndices = Array.from(seenIdx);
    }

    const totalChecks = candidateIndices ? candidateIndices.length : evaluatedForVisual.length - (i + 1);
    for (let c = 0; c < totalChecks; c++) {
      const j = candidateIndices ? candidateIndices[c] : i + 1 + c;
      const photoB = evaluatedForVisual[j];
      if (!photoB || clusteredIds.has(photoB.id)) continue;

      try {
        const distance = fastBitHammingDistance(
          pairA,
          parsedHashPairs[j],
          strA,
          photoB.perceptualHash!.bitString
        );

        if (distance <= thresholds.similarPhotoMaxDistance) {
          similarGroup.push(photoB);
          if (distance < minGroupDistance) {
            minGroupDistance = distance;
          }
        }
      } catch {
        // ignore
      }
    }

    if (similarGroup.length > 1) {
      for (const member of similarGroup) {
        clusteredIds.add(member.id);
      }
      const clusterId = `burst-${photoA.id.slice(0, 8)}`;

      // Pick preferred representative based on sharpness & resolution
      const sortedByQuality = [...similarGroup].sort((a, b) => {
        const scoreA = (a.quality?.sharpnessScore || 50) + (a.quality?.megapixelCount || 0) * 2;
        const scoreB = (b.quality?.sharpnessScore || 50) + (b.quality?.megapixelCount || 0) * 2;
        return scoreB - scoreA;
      });

      const representative = sortedByQuality[0];
      const isLikelyDuplicate = minGroupDistance <= thresholds.likelyVisualDuplicateMaxDistance;

      clusters.push({
        clusterId,
        clusterType: isLikelyDuplicate ? 'burst-sequence' : 'repeated-pose',
        representativePhotoId: representative.id,
        similarityScore: Number((1 - minGroupDistance / 64).toFixed(2)),
        minHammingDistance: minGroupDistance,
        allPhotoIds: similarGroup.map((p) => p.id),
        rationale: isLikelyDuplicate
          ? `Strong visual similarity (${minGroupDistance} bits difference). Sharpest image recommended.`
          : `Similar alternate composition (${minGroupDistance} bits difference). Marked for user review.`,
      });

      for (const item of similarGroup) {
        clusterAssignment.set(item.id, clusterId);
        const isRep = item.id === representative.id;
        const classification: DuplicateClassification = isLikelyDuplicate
          ? 'likely-visual-duplicate'
          : 'similar-photo';

        // Conservative rule: If similar-photo (distance 6-12), do NOT automatically soft-exclude!
        // Mark as 'awaiting-review' instead.
        const recommendedStatus: PhotoCurationDecision['status'] = isRep
          ? 'included'
          : isLikelyDuplicate
          ? 'soft-excluded'
          : 'awaiting-review';

        decisionMap.set(item.id, {
          classification,
          similarityDistance: minGroupDistance,
          isRepresentative: isRep,
          representativePhotoId: representative.id,
          status: recommendedStatus,
          exclusionReason:
            !isRep && isLikelyDuplicate ? 'near-duplicate-inferior-sharpness' : undefined,
        });
      }
    }
  }

  // Update photos combining existing user overrides
  let exactDuplicates = 0;
  let likelyVisualDuplicates = 0;
  let similarPhotosAwaitingReview = 0;
  let uniquePhotos = 0;
  let softExcludedCount = 0;

  const updatedPhotos = processedPhotos.map((photo) => {
    const update = decisionMap.get(photo.id);
    const clusterId = clusterAssignment.get(photo.id) || photo.duplicateClusterId;

    let decision: PhotoCurationDecision;

    if (photo.curationDecision.userOverride) {
      // User override is preserved!
      decision = {
        ...photo.curationDecision,
        classification: update?.classification || photo.curationDecision.classification || 'unique',
        similarityDistance: update?.similarityDistance ?? photo.curationDecision.similarityDistance,
        isRepresentative: update?.isRepresentative ?? photo.curationDecision.isRepresentative,
        representativePhotoId: update?.representativePhotoId ?? photo.curationDecision.representativePhotoId,
      };
    } else if (update) {
      decision = {
        status: update.status || 'included',
        classification: update.classification || 'unique',
        similarityDistance: update.similarityDistance,
        isRepresentative: update.isRepresentative,
        representativePhotoId: update.representativePhotoId,
        exclusionReason: update.exclusionReason,
        userOverride: false,
      };
    } else {
      decision = {
        status: 'included',
        classification: 'unique',
        userOverride: false,
      };
    }

    if (decision.classification === 'exact-duplicate') exactDuplicates++;
    else if (decision.classification === 'likely-visual-duplicate') likelyVisualDuplicates++;
    else if (decision.classification === 'similar-photo') similarPhotosAwaitingReview++;
    else uniquePhotos++;

    if (decision.status === 'soft-excluded') softExcludedCount++;

    return {
      ...photo,
      curationDecision: decision,
      duplicateClusterId: clusterId,
    };
  });

  return {
    updatedPhotos,
    clusters,
    summary: {
      totalPhotos: updatedPhotos.length,
      exactDuplicates,
      likelyVisualDuplicates,
      similarPhotosAwaitingReview,
      uniquePhotos,
      softExcludedCount,
    },
  };
}

/**
 * Manually changes a photo's inclusion status with user override flag.
 */
export function togglePhotoInclusion(
  photo: CuratedPhotoItem,
  forceInclude: boolean
): CuratedPhotoItem {
  return {
    ...photo,
    curationDecision: {
      ...photo.curationDecision,
      status: forceInclude ? 'included' : 'soft-excluded',
      exclusionReason: forceInclude ? undefined : 'user-manual-exclusion',
      userOverride: true,
    },
  };
}

/**
 * Designates a specific photo as preferred representative of its cluster.
 * Updates the other photos in the cluster to reference this representative.
 */
export function setClusterRepresentative(
  photos: CuratedPhotoItem[],
  newRepresentativePhotoId: string,
  clusterId: string
): CuratedPhotoItem[] {
  return photos.map((photo) => {
    if (photo.duplicateClusterId !== clusterId) return photo;

    const isNewRep = photo.id === newRepresentativePhotoId;
    return {
      ...photo,
      curationDecision: {
        ...photo.curationDecision,
        isRepresentative: isNewRep,
        representativePhotoId: newRepresentativePhotoId,
        status: isNewRep ? 'included' : 'soft-excluded',
        exclusionReason: isNewRep ? undefined : 'near-duplicate-inferior-sharpness',
        userOverride: true,
      },
    };
  });
}
