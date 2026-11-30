/**
 * Intelligent Photo Curation & Pipeline Architecture Types
 * Separates cryptographic file hashing from perceptual visual similarity.
 */

export type PipelineStage =
  | 'idle'
  | 'validating'
  | 'exact-deduplication'
  | 'perceptual-similarity'
  | 'quality-grading'
  | 'scene-understanding'
  | 'curatorial-sequencing'
  | 'layout-synthesis'
  | 'ready';

export interface ExactFingerprint {
  method: 'SHA-256';
  hashHex: string;
  byteSize: number;
}

export interface PerceptualFingerprint {
  method: 'dHash-64' | 'pHash-64' | 'aHash-64';
  bitString: string;
  gradientSignature?: number[];
}

export type DuplicateClassification =
  | 'exact-duplicate'
  | 'likely-visual-duplicate'
  | 'similar-photo'
  | 'similar-scene'
  | 'unique';

export type SceneCategory =
  | 'landscape'
  | 'coastal'
  | 'mountain'
  | 'urban-architecture'
  | 'portrait'
  | 'group'
  | 'food-dining'
  | 'street-life'
  | 'cultural-landmark'
  | 'nature-forest'
  | 'macro-detail'
  | 'general-travel';

export type EditorialPhotoRole =
  | 'cover'
  | 'opening-hero'
  | 'supporting-detail'
  | 'portrait-focused'
  | 'landscape-panoramic'
  | 'closing-coda'
  | 'unassigned';

export type RecommendationStatus = 'suggested' | 'accepted' | 'dismissed' | 'manual';

export interface PhotoCurationRecommendation {
  recommendedRole: EditorialPhotoRole;
  suitabilityScore: number;     // 0 to 100
  rationales: string[];          // Transparent reasons why photo was recommended
  alternativeRoles?: EditorialPhotoRole[];
  status: RecommendationStatus;
  userAssignedRole?: EditorialPhotoRole;
  timestamp: string;
}

export interface ImageQualityMetrics {
  width: number;
  height: number;
  aspectRatio: number;
  megapixelCount: number;
  effectivePrintPpi?: number;   // Calculated from width & intended physical print dimension
  sharpnessScore: number;       // 0 to 100 (Laplacian variance heuristic)
  sharpnessVariance?: number;   // Raw variance of discrete Laplacian
  exposureScore: number;        // 0 to 100 (Histogram balance / clipping penalty)
  meanLuminance?: number;       // 0 to 255 average pixel brightness
  clippedShadowsPercent?: number;    // % of pixels with luminance < 15
  clippedHighlightsPercent?: number; // % of pixels with luminance > 245
  resolutionAdequacy: 'print-ready-300dpi' | 'acceptable-150-300dpi' | 'low-resolution-warning';
  compositionScore: number;     // 0 to 100
  overallQualityGrade: 'exhibition' | 'standard' | 'suboptimal';
  qualityFlags: string[];       // e.g. ["motion_blur_detected", "underexposed", "optimal_sharpness"]
}

export interface SceneUnderstanding {
  sceneType?: SceneCategory;
  timeOfDay?: 'golden-hour' | 'midday-sun' | 'blue-hour' | 'night' | 'overcast';
  dominantColors: string[];     // Hex color codes extracted from image
  subjectClassification?: 'portrait' | 'group' | 'landscape' | 'macro-detail' | 'architectural';
  detectedObjects?: string[];
  detectedFacesCount?: number;
  facePresence?: boolean;
  focalPoint?: { x: number; y: number }; // AI-detected subject centroid (0..1)
  localAnalysisFlags?: string[];
  landmarkSuggestion?: {
    name: string;
    confidence: number;
    requiresConfirmation: boolean;
  };
  exifData?: {
    cameraMake?: string;
    cameraModel?: string;
    focalLengthMm?: number;
    iso?: number;
    aperture?: string;
    shutterSpeed?: string;
    dateTimeOriginal?: string;
    gpsCoordinates?: {
      latitude: number;
      longitude: number;
    };
  };
}

export interface DuplicateCluster {
  clusterId: string;
  clusterType: 'exact-duplicate' | 'burst-sequence' | 'repeated-pose' | 'similar-scene';
  representativePhotoId: string; // The recommended sharpest/best-composed photo
  similarityScore: number;       // 0 to 1.0 (for perceptual near-duplicates)
  minHammingDistance?: number;   // Lowest bit difference within cluster
  allPhotoIds: string[];
  rationale: string;
}

export interface SimilarSceneGroup {
  groupId: string;
  groupLabel: string;
  locationContext?: string;
  photoIds: string[];
  preferredPhotoId?: string;
  estimatedTimespanSeconds?: number;
  colorConsistencyScore: number; // 0 to 1.0
}

export interface PhotoCurationDecision {
  status: 'included' | 'soft-excluded' | 'awaiting-review' | 'candidate';
  classification?: DuplicateClassification;
  similarityDistance?: number;   // Hamming distance to representative
  isRepresentative?: boolean;
  representativePhotoId?: string; // Reference to preferred photo in group
  exclusionReason?:
    | 'exact-duplicate-copy'
    | 'near-duplicate-inferior-sharpness'
    | 'poor-exposure'
    | 'user-manual-exclusion';
  userOverride: boolean;         // True if user deliberately restored/excluded
}

export interface CuratedPhotoItem {
  id: string;
  fileName: string;
  originalFileName?: string;
  fileSizeBytes: number;
  mimeType: string;
  previewUrl: string;
  uploadedAt: string;
  exactHash?: ExactFingerprint;
  perceptualHash?: PerceptualFingerprint;
  quality?: ImageQualityMetrics;
  scene?: SceneUnderstanding;
  curationDecision: PhotoCurationDecision;
  duplicateClusterId?: string;
  similarSceneGroupId?: string;
  blobStoredLocally?: boolean;

  // Step 5: Intelligent Photo Understanding & Editorial Curation Extensions
  recommendation?: PhotoCurationRecommendation;
  editorialRole?: EditorialPhotoRole;
  userCaption?: string;
  suggestedCaption?: string;
  userEditedCaption?: boolean;
}

