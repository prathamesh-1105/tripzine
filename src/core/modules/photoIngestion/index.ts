import { CuratedPhotoItem, AlbumProject } from '../../types';
import { computeExactFileHash, computeDHashFromCanvas } from '../photoFingerprinting';
import { assessImageQualityFromCanvas } from '../imageQualityAssessment';
import { savePhotoBlob, getOrCreatePhotoObjectUrl } from '../../storage/photoBlobStore';
import { runComprehensiveDuplicateAnalysis } from '../duplicateDetection';
import { STANDARD_ALBUM_FORMATS } from '../printExportEngine';
import { extractDominantColorsFromImageElement, ExtractedPhotoPalette } from '../photoColorAnalysis';
import { resolveDestinationTheme } from '../destinationThemeEngine';
import { generateAlbumLayout, selectBestCoverPhoto } from '../collageLayoutEngine';
import { executeSafeRegeneration } from '../studioEditor/safeRegeneration';
import { analyzeLocalImage, photoUnderstandingCache } from '../photoUnderstanding';
import {
  generatePhotoRecommendation,
  suggestHonestCaption,
  identifySimilarSceneGroups,
} from '../photoCuration';

export interface FileValidationError {
  fileName: string;
  fileSizeBytes: number;
  reason: 'unsupported-format' | 'corrupted-file' | 'file-too-large' | 'empty-file';
  message: string;
}

export interface IngestionProgress {
  current: number;
  total: number;
  currentFileName: string;
  stage: 'validating' | 'hashing' | 'analyzing' | 'storing' | 'deduplicating';
  percent: number;
}

export interface IngestionResult {
  ingestedPhotos: CuratedPhotoItem[];
  errors: FileValidationError[];
  updatedProject: AlbumProject;
  exactDuplicatesCount: number;
  likelyVisualDuplicatesCount: number;
  similarPhotosCount: number;
}

export const MAX_ALBUM_PHOTOS = 10000;
export const MAX_UPLOAD_BATCH_FILES = 10000;

const SUPPORTED_MIME_TYPES = new Set([
  'image/jpeg',
  'image/jpg',
  'image/png',
  'image/webp',
  'image/gif',
  'image/bmp',
  'image/avif',
]);

const MAX_FILE_SIZE_BYTES = 50 * 1024 * 1024; // 50MB per file

/**
 * Validates a single file before deep processing.
 */
export function validateImageFile(file: File): FileValidationError | null {
  if (file.size === 0) {
    return {
      fileName: file.name,
      fileSizeBytes: file.size,
      reason: 'empty-file',
      message: 'The file contains 0 bytes and cannot be ingested.',
    };
  }

  if (file.size > MAX_FILE_SIZE_BYTES) {
    return {
      fileName: file.name,
      fileSizeBytes: file.size,
      reason: 'file-too-large',
      message: `The file exceeds the 50MB size limit (${(file.size / (1024 * 1024)).toFixed(1)}MB).`,
    };
  }

  const mime = file.type.toLowerCase();
  const name = file.name.toLowerCase();

  // Check HEIC / HEIF
  if (mime === 'image/heic' || mime === 'image/heif' || name.endsWith('.heic') || name.endsWith('.heif')) {
    // Note: HEIC decoding in browser requires conversion or native decoder
    return {
      fileName: file.name,
      fileSizeBytes: file.size,
      reason: 'unsupported-format',
      message: 'HEIC/HEIF files require standard JPEG/PNG conversion for browser color management.',
    };
  }

  if (!SUPPORTED_MIME_TYPES.has(mime) && !name.match(/\.(jpe?g|png|webp|gif|bmp|avif)$/i)) {
    return {
      fileName: file.name,
      fileSizeBytes: file.size,
      reason: 'unsupported-format',
      message: `Unsupported format (${file.type || 'unknown'}). Supported formats are JPEG, PNG, WebP, GIF, BMP, and AVIF.`,
    };
  }

  return null;
}

/**
 * Loads an image from a Blob into an HTMLImageElement safely.
 */
function loadImageElement(blob: Blob): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    const url = URL.createObjectURL(blob);

    img.onload = () => {
      URL.revokeObjectURL(url);
      resolve(img);
    };

    img.onerror = () => {
      URL.revokeObjectURL(url);
      reject(new Error('Image decoding failed: corrupt or unreadable image file.'));
    };

    img.src = url;
  });
}

/**
 * Downscales an image to a lightweight thumbnail blob (~400px wide) for fast gallery rendering.
 */
async function generateThumbnailBlob(img: HTMLImageElement, mimeType: string): Promise<Blob> {
  const maxDim = 600;
  let w = img.naturalWidth || img.width;
  let h = img.naturalHeight || img.height;

  if (w > maxDim || h > maxDim) {
    if (w > h) {
      h = Math.round((h * maxDim) / w);
      w = maxDim;
    } else {
      w = Math.round((w * maxDim) / h);
      h = maxDim;
    }
  }

  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    ctx.drawImage(img, 0, 0, w, h);
  }

  return new Promise((resolve) => {
    canvas.toBlob(
      (blob) => {
        resolve(blob || new Blob([]));
      },
      mimeType === 'image/png' ? 'image/png' : 'image/jpeg',
      0.85
    );
  });
}

/**
 * Processes a single photo through the ingestion pipeline:
 * 1. Computes exact SHA-256 hash.
 * 2. Decodes image into canvas.
 * 3. Computes dHash-64 perceptual hash.
 * 4. Assesses resolution, effective PPI, sharpness variance, exposure.
 * 5. Saves raw blob and thumbnail to IndexedDB.
 */
async function processSinglePhoto(
  file: File,
  projectId: string,
  targetPrintWidthInches: number,
  targetPrintHeightInches: number
): Promise<CuratedPhotoItem> {
  const photoId = `photo-${Date.now()}-${Math.random().toString(36).substring(2, 7)}`;

  // 1 & 2. Compute exact SHA-256 fingerprint and decode image in parallel
  const [exactHash, imgElement] = await Promise.all([
    computeExactFileHash(file),
    loadImageElement(file),
  ]);

  // 3. Perceptual dHash-64
  const perceptualHash = computeDHashFromCanvas(imgElement);

  // 4. Quality assessment
  const quality = assessImageQualityFromCanvas(imgElement, {
    targetPrintWidthInches,
    targetPrintHeightInches,
  });

  // 5. Extract dominant photo palette
  let photoPalette: ExtractedPhotoPalette | undefined;
  try {
    photoPalette = await extractDominantColorsFromImageElement(imgElement, exactHash.hashHex);
  } catch {
    // Graceful fallback if color quantization has unexpected issue
  }

  // 6. Local computer vision analysis
  const dominantColors = photoPalette ? photoPalette.dominantHexColors : ['#2B5B75', '#E6E1D7'];
  const localAnalysis = await analyzeLocalImage({
    width: quality.width,
    height: quality.height,
    dominantColors,
    qualityMetrics: quality,
    imageElement: imgElement,
  });

  // Cache local analysis by SHA-256
  photoUnderstandingCache.set(exactHash.hashHex, {
    localAnalysis,
  });

  // 7. Generate thumbnail & save to IndexedDB
  const thumbnailBlob = await generateThumbnailBlob(imgElement, file.type);
  await savePhotoBlob(photoId, projectId, file, thumbnailBlob);

  // 8. Generate managed object URL for immediate display
  const previewUrl = (await getOrCreatePhotoObjectUrl(photoId, true)) || URL.createObjectURL(file);

  const photoItem: CuratedPhotoItem = {
    id: photoId,
    fileName: file.name,
    originalFileName: file.name,
    fileSizeBytes: file.size,
    mimeType: file.type || 'image/jpeg',
    previewUrl,
    uploadedAt: new Date().toISOString(),
    exactHash,
    perceptualHash,
    quality,
    curationDecision: {
      status: 'included',
      classification: 'unique',
      userOverride: false,
    },
    scene: {
      dominantColors,
      sceneType: localAnalysis.inferredCategory,
      timeOfDay: localAnalysis.timeOfDay,
      detectedFacesCount: localAnalysis.detectedFacesCount,
      facePresence: localAnalysis.facePresence,
      focalPoint: localAnalysis.focalPoint,
      localAnalysisFlags: localAnalysis.localObservations,
    },
    blobStoredLocally: true,
  };

  // 9. Intelligent curation: Generate recommendation and honest caption
  photoItem.recommendation = generatePhotoRecommendation(photoItem);
  photoItem.editorialRole = photoItem.recommendation.recommendedRole;
  photoItem.suggestedCaption = suggestHonestCaption(photoItem);

  return photoItem;
}

/**
 * Ingests a batch of user-uploaded files into an album with bounded concurrency and progress reporting.
 */
export async function ingestPhotosIntoAlbum(
  files: File[],
  project: AlbumProject,
  options: {
    concurrency?: number;
    onProgress?: (progress: IngestionProgress) => void;
    abortSignal?: AbortSignal;
  } = {}
): Promise<IngestionResult> {
  const concurrency = options.concurrency || 6;
  const onProgress = options.onProgress;
  const abortSignal = options.abortSignal;

  const errors: FileValidationError[] = [];
  const validFiles: File[] = [];

  // Phase 1: Validate input files (supports up to 10,000 photos per album/batch)
  const remainingCapacity = Math.max(0, MAX_ALBUM_PHOTOS - project.photos.length);
  const cappedBatch = files.slice(0, Math.min(MAX_UPLOAD_BATCH_FILES, remainingCapacity));

  if (files.length > cappedBatch.length) {
    errors.push({
      fileName: `${files.length - cappedBatch.length} file(s) skipped`,
      fileSizeBytes: 0,
      reason: 'file-too-large',
      message: `Album limit is ${MAX_ALBUM_PHOTOS.toLocaleString()} photos. Only the first ${cappedBatch.length.toLocaleString()} files were processed.`,
    });
  }

  for (const file of cappedBatch) {
    const error = validateImageFile(file);
    if (error) {
      errors.push(error);
    } else {
      validFiles.push(file);
    }
  }

  const formatSpec = STANDARD_ALBUM_FORMATS[project.formatId] || STANDARD_ALBUM_FORMATS['square-8x8'];
  const targetPrintW = formatSpec.dimensions.widthInches;
  const targetPrintH = formatSpec.dimensions.heightInches;

  const total = validFiles.length;
  let completed = 0;
  let lastProgressAt = 0;
  const newlyIngested: CuratedPhotoItem[] = [];

  // Phase 2: Process valid files in chunks of bounded concurrency with event-loop yields
  for (let i = 0; i < validFiles.length; i += concurrency) {
    if (abortSignal?.aborted) {
      break;
    }

    const chunk = validFiles.slice(i, i + concurrency);
    const chunkPromises = chunk.map(async (file) => {
      if (abortSignal?.aborted) return null;

      const now = Date.now();
      if (now - lastProgressAt >= 80 || completed === 0 || completed + 1 >= total) {
        lastProgressAt = now;
        onProgress?.({
          current: Math.min(total, completed + 1),
          total,
          currentFileName: file.name,
          stage: 'analyzing',
          percent: total > 0 ? Math.round(((completed + 1) / total) * 90) : 90,
        });
      }

      try {
        const item = await processSinglePhoto(file, project.id, targetPrintW, targetPrintH);
        completed++;
        return item;
      } catch (err: unknown) {
        const errorMsg = err instanceof Error ? err.message : 'Failed to decode image data.';
        errors.push({
          fileName: file.name,
          fileSizeBytes: file.size,
          reason: 'corrupted-file',
          message: errorMsg,
        });
        return null;
      }
    });

    const results = await Promise.all(chunkPromises);
    for (const res of results) {
      if (res) newlyIngested.push(res);
    }

    // Yield periodically to keep browser responsive during massive multi-hundred/thousand uploads
    if ((i / concurrency) % 4 === 3) {
      await new Promise((resolve) => setTimeout(resolve, 0));
    }
  }

  onProgress?.({
    current: total,
    total,
    currentFileName: 'Synthesizing duplicate clusters...',
    stage: 'deduplicating',
    percent: 95,
  });

  // Phase 3: Combine with existing photos, run duplicate detection and similar-scene grouping
  const combinedPhotos = [...project.photos, ...newlyIngested];
  const deduplicationResult = runComprehensiveDuplicateAnalysis(combinedPhotos);

  // Identify similar scenes for user review without automatically excluding them
  const sceneGroups = identifySimilarSceneGroups(deduplicationResult.updatedPhotos);
  const groupMap = new Map<string, string>();
  for (const group of sceneGroups) {
    for (const pid of group.photoIds) {
      groupMap.set(pid, group.groupId);
    }
  }

  const updatedPhotosWithGroups = deduplicationResult.updatedPhotos.map((p) => {
    const groupId = groupMap.get(p.id);
    if (groupId) {
      return { ...p, similarSceneGroupId: groupId };
    }
    return p;
  });

  onProgress?.({
    current: total,
    total,
    currentFileName: 'Complete',
    stage: 'storing',
    percent: 100,
  });

  // Phase 4: Adapt theme to uploaded photo colors if autoThemeEnabled is true
  let updatedTheme = project.theme;
  if (project.autoThemeEnabled) {
    const photoPalettes: ExtractedPhotoPalette[] = updatedPhotosWithGroups
      .filter((p) => p.scene?.dominantColors && p.scene.dominantColors.length > 0)
      .map((p) => ({
        dominantHexColors: p.scene!.dominantColors,
        colorEntries: p.scene!.dominantColors.map((hex: string) => ({
          hex,
          rgb: [0, 0, 0] as [number, number, number],
          weight: 0.2,
          luminance: 0.5,
          saturation: 0.5,
          temperature: 'neutral' as const,
        })),
        lightestNeutral: '#F9F8F5',
        darkestTone: '#191816',
        vibrantAccent: p.scene!.dominantColors[0] || '#2B5B75',
        secondaryAccent: p.scene!.dominantColors[1] || '#C89666',
        averageLuminance: 0.5,
        overallTemperature: 'neutral' as const,
        sampleCount: 1,
      }));

    updatedTheme = resolveDestinationTheme(
      project.destination,
      project.theme.userMoodPreference || 'auto',
      photoPalettes,
      {
        widthInches: formatSpec.dimensions.widthInches,
        heightInches: formatSpec.dimensions.heightInches,
      }
    );
  }

  // Update Studio spreads whenever new photos arrive so EVERY unique non-duplicate photo is placed
  const hasCustomizedPages = (project.spreads || []).some(
    (s) => s.leftPage?.userCustomized || s.rightPage?.userCustomized
  );

  let updatedSpreads = project.spreads;
  if (newlyIngested.length > 0 && updatedPhotosWithGroups.length > 0) {
    if (hasCustomizedPages) {
      updatedSpreads = executeSafeRegeneration(
        project.spreads || [],
        updatedPhotosWithGroups,
        updatedTheme,
        {
          preserveUserCustomizedPages: true,
          formatId: project.formatId,
          density: 'balanced',
          sequencingMode: 'editorial-rhythm',
          includeChapterDividers: false,
        }
      ).updatedSpreads;
    } else {
      updatedSpreads = generateAlbumLayout(
        updatedPhotosWithGroups,
        updatedTheme,
        formatSpec,
        {
          targetPageCount: project.targetPageCount || formatSpec.minPages || 20,
          density: 'balanced',
          sequencingMode: 'editorial-rhythm',
          includeChapterDividers: false,
        }
      );
    }
  }

  // AI auto-selects the strongest cover photo if the user did not manually pick one
  const autoCoverId =
    project.cover?.coverPhotoId ||
    selectBestCoverPhoto(updatedPhotosWithGroups)?.id;

  const updatedProject: AlbumProject = {
    ...project,
    photos: updatedPhotosWithGroups,
    theme: updatedTheme,
    cover: {
      ...project.cover,
      coverPhotoId: autoCoverId,
    },
    spreads: updatedSpreads,
    pipelineStage: 'quality-grading',
    updatedAt: new Date().toISOString(),
  };

  return {
    ingestedPhotos: newlyIngested,
    errors,
    updatedProject,
    exactDuplicatesCount: deduplicationResult.summary.exactDuplicates,
    likelyVisualDuplicatesCount: deduplicationResult.summary.likelyVisualDuplicates,
    similarPhotosCount: deduplicationResult.summary.similarPhotosAwaitingReview,
  };
}
