import { CuratedPhotoItem, PipelineStage } from '../../types';

export * from './curator';

export interface CurationPipelineStatus {
  stage: PipelineStage;
  progressPercent: number;
  stageMessage: string;
}

export interface CurationSummary {
  totalPhotos: number;
  includedCount: number;
  softExcludedCount: number;
  exactDuplicateCount: number;
  burstShotCount: number;
  exhibitionGradeCount: number;
}

/**
 * Computes live curation statistics for an album's photo library.
 */
export function getCurationSummary(photos: CuratedPhotoItem[]): CurationSummary {
  let includedCount = 0;
  let softExcludedCount = 0;
  let exactDuplicateCount = 0;
  let burstShotCount = 0;
  let exhibitionGradeCount = 0;

  for (const photo of photos) {
    if (photo.curationDecision.status === 'included') {
      includedCount++;
    } else {
      softExcludedCount++;
    }

    if (photo.curationDecision.exclusionReason === 'exact-duplicate-copy') {
      exactDuplicateCount++;
    }
    if (photo.curationDecision.exclusionReason === 'near-duplicate-inferior-sharpness') {
      burstShotCount++;
    }
    if (photo.quality?.overallQualityGrade === 'exhibition') {
      exhibitionGradeCount++;
    }
  }

  return {
    totalPhotos: photos.length,
    includedCount,
    softExcludedCount,
    exactDuplicateCount,
    burstShotCount,
    exhibitionGradeCount,
  };
}

/**
 * Filter active photos ready for collage and spread assignment.
 */
export function getIncludedPhotos(photos: CuratedPhotoItem[]): CuratedPhotoItem[] {
  return photos.filter((p) => p.curationDecision.status === 'included');
}

/**
 * Order photos chronologically to structure a natural travel journey narrative.
 */
export function sequencePhotosForNarrative(photos: CuratedPhotoItem[]): CuratedPhotoItem[] {
  return [...photos].sort((a, b) => {
    const timeA = a.scene?.exifData?.dateTimeOriginal || a.uploadedAt;
    const timeB = b.scene?.exifData?.dateTimeOriginal || b.uploadedAt;
    return new Date(timeA).getTime() - new Date(timeB).getTime();
  });
}
