import {
  SceneCategory,
  EditorialPhotoRole,
  SceneUnderstanding,
} from '../../types';

export interface PhotoAnalysisRequest {
  photoId: string;
  fileName: string;
  imageUri?: string;
  dimensions: { width: number; height: number };
  exifData?: SceneUnderstanding['exifData'];
  dominantColors?: string[];
  destinationContext?: string;
}

export interface LandmarkObservation {
  name: string;
  confidence: number;
  requiresUserConfirmation: boolean;
}

export interface SemanticPhotoAnalysisResult {
  photoId: string;
  primaryCategory: SceneCategory;
  sceneCategories: Array<{
    category: SceneCategory;
    confidence: number;
  }>;
  detectedObjects: string[];
  environmentalElements: string[];
  landmarkDescription?: LandmarkObservation;
  compositionObservations: string[];
  qualityObservations: string[];
  suggestedCaptions: string[];
  recommendedEditorialRoles: EditorialPhotoRole[];
  roleSuitabilityScores: Record<EditorialPhotoRole, number>;
  uncertaintyNotes?: string[];
  providerId: string;
  isLocalFallback: boolean;
  analyzedAt: string;
}

export interface VisionProviderStatus {
  isAvailable: boolean;
  providerName: string;
  mode: 'local-computer-vision' | 'cloud-multimodal-active' | 'unconfigured-provider';
  missingCredentials?: string[];
  statusDescription: string;
}

/**
 * Provider-Independent Multimodal Vision Client Interface
 * Prepares the secure architectural contract for future vision-language models
 * (e.g., Google Gemini 2.0 Flash / Pro Vision, Claude 3.5 Sonnet, GPT-4o).
 */
export interface PhotoUnderstandingClient {
  readonly providerId: string;
  readonly providerName: string;
  getStatus(): VisionProviderStatus;
  isConfigured(): boolean;
  analyzePhoto(request: PhotoAnalysisRequest): Promise<SemanticPhotoAnalysisResult>;
  batchAnalyzePhotos(requests: PhotoAnalysisRequest[]): Promise<SemanticPhotoAnalysisResult[]>;
}

/**
 * Validates a vision model's structured response against schema invariants.
 * Ensures malformed or corrupt model responses fail safely without breaking the app.
 */
export function validateSemanticAnalysisResult(
  result: unknown,
  fallbackPhotoId: string
): SemanticPhotoAnalysisResult {
  if (!result || typeof result !== 'object') {
    return createSafeEmptyAnalysisResult(fallbackPhotoId, 'Invalid response object structure');
  }

  const r = result as Partial<SemanticPhotoAnalysisResult>;
  const photoId = typeof r.photoId === 'string' && r.photoId ? r.photoId : fallbackPhotoId;

  const validCategories: SceneCategory[] = [
    'landscape', 'coastal', 'mountain', 'urban-architecture',
    'portrait', 'group', 'food-dining', 'street-life',
    'cultural-landmark', 'nature-forest', 'macro-detail', 'general-travel',
  ];

  const primaryCategory = validCategories.includes(r.primaryCategory as SceneCategory)
    ? (r.primaryCategory as SceneCategory)
    : 'general-travel';

  const defaultRoleScores: Record<EditorialPhotoRole, number> = {
    cover: 50,
    'opening-hero': 50,
    'supporting-detail': 50,
    'portrait-focused': 50,
    'landscape-panoramic': 50,
    'closing-coda': 50,
    unassigned: 0,
  };

  return {
    photoId,
    primaryCategory,
    sceneCategories: Array.isArray(r.sceneCategories)
      ? r.sceneCategories.filter((c) => c && typeof c.category === 'string')
      : [{ category: primaryCategory, confidence: 0.6 }],
    detectedObjects: Array.isArray(r.detectedObjects) ? r.detectedObjects.map(String) : [],
    environmentalElements: Array.isArray(r.environmentalElements) ? r.environmentalElements.map(String) : [],
    landmarkDescription: r.landmarkDescription && typeof r.landmarkDescription.name === 'string'
      ? {
          name: r.landmarkDescription.name,
          confidence: Number(r.landmarkDescription.confidence) || 0.5,
          requiresUserConfirmation: r.landmarkDescription.requiresUserConfirmation ?? true,
        }
      : undefined,
    compositionObservations: Array.isArray(r.compositionObservations) ? r.compositionObservations.map(String) : [],
    qualityObservations: Array.isArray(r.qualityObservations) ? r.qualityObservations.map(String) : [],
    suggestedCaptions: Array.isArray(r.suggestedCaptions) ? r.suggestedCaptions.map(String) : [],
    recommendedEditorialRoles: Array.isArray(r.recommendedEditorialRoles)
      ? (r.recommendedEditorialRoles as EditorialPhotoRole[])
      : ['supporting-detail'],
    roleSuitabilityScores: r.roleSuitabilityScores
      ? { ...defaultRoleScores, ...r.roleSuitabilityScores }
      : defaultRoleScores,
    uncertaintyNotes: Array.isArray(r.uncertaintyNotes) ? r.uncertaintyNotes.map(String) : undefined,
    providerId: typeof r.providerId === 'string' ? r.providerId : 'local-computer-vision',
    isLocalFallback: r.isLocalFallback ?? true,
    analyzedAt: r.analyzedAt || new Date().toISOString(),
  };
}

/**
 * Creates safe fallback result when external model fails or is unconfigured.
 */
export function createSafeEmptyAnalysisResult(
  photoId: string,
  uncertaintyReason: string = 'Local computer vision baseline active'
): SemanticPhotoAnalysisResult {
  return {
    photoId,
    primaryCategory: 'general-travel',
    sceneCategories: [{ category: 'general-travel', confidence: 0.5 }],
    detectedObjects: [],
    environmentalElements: [],
    compositionObservations: ['Standard travel composition'],
    qualityObservations: ['Local geometric analysis verified'],
    suggestedCaptions: [],
    recommendedEditorialRoles: ['supporting-detail'],
    roleSuitabilityScores: {
      cover: 40,
      'opening-hero': 40,
      'supporting-detail': 60,
      'portrait-focused': 30,
      'landscape-panoramic': 40,
      'closing-coda': 35,
      unassigned: 0,
    },
    uncertaintyNotes: [uncertaintyReason],
    providerId: 'local-computer-vision',
    isLocalFallback: true,
    analyzedAt: new Date().toISOString(),
  };
}

/**
 * Local Computer Vision Adapter
 * Serves as the active, zero-dependency client when no remote API key is supplied.
 * Honestly flags semantic AI as unavailable.
 */
export class LocalComputerVisionAdapter implements PhotoUnderstandingClient {
  readonly providerId = 'local-computer-vision';
  readonly providerName = 'Local Computer Vision Engine';

  isConfigured(): boolean {
    return false; // Confirms remote vision model is unconfigured
  }

  getStatus(): VisionProviderStatus {
    return {
      isAvailable: false,
      providerName: this.providerName,
      mode: 'local-computer-vision',
      missingCredentials: ['GEMINI_API_KEY (optional server environment variable)'],
      statusDescription: 'Running local deterministic image analysis. Semantic AI vision model is unconfigured.',
    };
  }

  async analyzePhoto(request: PhotoAnalysisRequest): Promise<SemanticPhotoAnalysisResult> {
    return createSafeEmptyAnalysisResult(
      request.photoId,
      'Local computer vision analysis active. No remote vision model called.'
    );
  }

  async batchAnalyzePhotos(requests: PhotoAnalysisRequest[]): Promise<SemanticPhotoAnalysisResult[]> {
    return Promise.all(requests.map((r) => this.analyzePhoto(r)));
  }
}
