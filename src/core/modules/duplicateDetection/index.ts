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

  const visitedPairs = new Set<string>();

  for (let i = 0; i < evaluatedForVisual.length; i++) {
    const photoA = evaluatedForVisual[i];
    const similarGroup: CuratedPhotoItem[] = [photoA];
    let minGroupDistance = Infinity;

    for (let j = i + 1; j < evaluatedForVisual.length; j++) {
      const photoB = evaluatedForVisual[j];
      const pairKey = `${photoA.id}_${photoB.id}`;
      if (visitedPairs.has(pairKey)) continue;

      try {
        const distance = calculateHammingDistance(
          photoA.perceptualHash!.bitString,
          photoB.perceptualHash!.bitString
        );

        if (distance <= thresholds.similarPhotoMaxDistance) {
          visitedPairs.add(pairKey);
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
