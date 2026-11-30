/**
 * AI Design Intelligence Types & Contracts
 * Definitions for server-side AI provider integration, Art Director briefs,
 * natural-language album editing pipeline, and allowlisted safe actions.
 */

import { SpreadLayoutType, ImageFitMode } from './layout';
import { TravelMood } from './theme';

export type AiProviderId = 'google-gemini' | 'local-deterministic';

export interface AiProviderStatus {
  isConfigured: boolean;
  providerId: AiProviderId;
  providerName: string;
  modelIdentifier: string;
  statusDescription: string;
  missingCredentials?: string[];
  supportedCapabilities: Array<
    'multimodal-vision' | 'editorial-art-direction' | 'natural-language-editing'
  >;
}

export type ArtDirectionStyle =
  | 'minimal-editorial'
  | 'warm-travel-journal'
  | 'cinematic-story'
  | 'coastal-airy'
  | 'heritage-inspired'
  | 'photographic-fine-art';

export interface ArtDirectionOption {
  id: ArtDirectionStyle;
  title: string;
  tagline: string;
  description: string;
  recommendedMood: TravelMood;
  typographyPairing: {
    headingFont: string;
    bodyFont: string;
    scaleRatio: string;
  };
  colorRationale: string;
  suggestedDensity: 'airy' | 'balanced' | 'dense';
  recommendedArchetypes: SpreadLayoutType[];
}

export interface EditorialArtBrief {
  briefId: string;
  destination: string;
  title: string;
  executiveSummary: string;
  colorStrategy: {
    primaryAccent: string;
    secondaryAccent: string;
    backgroundWash: string;
    rationale: string;
  };
  visualRhythmStrategy: {
    paceDescription: string;
    whitespacePhilosophy: string;
    heroPlacementRationale: string;
  };
  typographyDirection: {
    titleScale: string;
    bodyStyle: string;
    captionTreatment: string;
  };
  openingSpreadRecommendation: {
    layoutType: SpreadLayoutType;
    suggestedPhotoId?: string;
    narrativePrompt: string;
  };
  closingSpreadRecommendation: {
    layoutType: SpreadLayoutType;
    suggestedPhotoId?: string;
    codaPrompt: string;
  };
  alternativeDirections: ArtDirectionOption[];
  isModelGenerated: boolean;
  generatedAt: string;
}

// Allowlisted, strictly verified actions that AI can propose.
// Arbitrary code, SQL, JS execution, or unconstrained DOM manipulation is strictly barred.
export type AiAllowlistedAction =
  | {
      type: 'CHANGE_PAGE_LAYOUT';
      pageNumber: number;
      layoutType: SpreadLayoutType;
      rationale?: string;
    }
  | {
      type: 'ADJUST_FRAME_FIT_AND_ZOOM';
      pageNumber: number;
      slotId: string;
      fitMode?: ImageFitMode;
      zoomLevel?: number;
      focalPosition?: { x: number; y: number };
      rationale?: string;
    }
  | {
      type: 'ADJUST_FRAME_GEOMETRY';
      pageNumber: number;
      slotId: string;
      xPercent?: number;
      yPercent?: number;
      widthPercent?: number;
      heightPercent?: number;
      rotationDeg?: number;
      rationale?: string;
    }
  | {
      type: 'APPLY_THEME_MOOD';
      mood: TravelMood;
      backgroundTint?: string;
      rationale?: string;
    }
  | {
      type: 'UPDATE_SLOT_CAPTION';
      pageNumber: number;
      slotId: string;
      caption: string;
      rationale?: string;
    }
  | {
      type: 'UPDATE_PAGE_TITLE';
      pageNumber: number;
      pageTitle?: string;
      narrativeQuote?: string;
      rationale?: string;
    }
  | {
      type: 'SWAP_SLOT_PHOTO';
      pageNumber: number;
      slotId: string;
      photoId: string;
      rationale?: string;
    }
  | {
      type: 'REORDER_SPREAD';
      fromIndex: number;
      toIndex: number;
      rationale?: string;
    };

export interface AiDesignProposal {
  proposalId: string;
  userPrompt: string;
  interpretedIntent: string;
  rationale: string;
  actions: AiAllowlistedAction[];
  impactedPageNumbers: number[];
  isModelGenerated: boolean;
  confidence: number;
  clarificationQuestion?: string;
  timestamp: string;
}

export interface NaturalLanguageEditRequest {
  userPrompt: string;
  albumId: string;
  destination: string;
  albumTitle: string;
  activeSpreadIndex: number;
  activePageNumber?: number;
  spreadContext: Array<{
    spreadIndex: number;
    leftPage: {
      pageNumber: number;
      layoutType: SpreadLayoutType;
      photoCount: number;
      hasUserCustomization: boolean;
    };
    rightPage?: {
      pageNumber: number;
      layoutType: SpreadLayoutType;
      photoCount: number;
      hasUserCustomization: boolean;
    };
  }>;
  themeSummary: {
    mood: TravelMood;
    dominantHexColors: string[];
    paletteName?: string;
  };
}

export interface NaturalLanguageEditResponse {
  proposal: AiDesignProposal;
  providerStatus: AiProviderStatus;
}
