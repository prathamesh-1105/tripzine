/**
 * Multimodal AI Theme Service Interface & Contracts
 * Prepares the architectural contract for future vision-language models (e.g., Gemini Pro Vision, Claude 3.5 Sonnet).
 * In Step 3, the LocalDeterministicThemeAdapter serves as the active, zero-dependency offline implementation.
 */

import { DestinationTheme, TravelMood } from '../../types';
import { ExtractedPhotoPalette } from '../photoColorAnalysis';
import { synthesizeDestinationTheme } from '../destinationThemeEngine';

export interface MultimodalPhotoSample {
  photoId: string;
  thumbnailUrl?: string;
  sha256Hash: string;
  dominantColors: string[];
  dimensions: { width: number; height: number };
  captureDate?: string;
  userCaption?: string;
}

export interface MultimodalThemeRequest {
  destination: string;
  tripTitle?: string;
  travelDates?: { startDate?: string; endDate?: string };
  requestedMood?: TravelMood;
  photoSamples?: MultimodalPhotoSample[];
  intendedTrimDimensions?: { widthInches: number; heightInches: number };
}

export interface MultimodalThemeResponse {
  suggestedTheme: DestinationTheme;
  aiRationale: string;
  detectedScenes: string[];
  suggestedCaptions: Record<string, string>; // photoId -> caption
  confidence: number;
  modelIdentifier: string;
  isLocalFallback: boolean;
}

export interface AiThemeServiceClient {
  readonly serviceName: string;
  isAvailable(): boolean;
  generateThemeProposal(request: MultimodalThemeRequest): Promise<MultimodalThemeResponse>;
}

/**
 * Local Deterministic Theme Adapter
 * Implements the AiThemeServiceClient contract using the client-side rule and color engine.
 * Explicitly declares that remote generative vision models are unavailable without an active API key.
 */
export class LocalDeterministicThemeAdapter implements AiThemeServiceClient {
  readonly serviceName = 'Local Deterministic Design Intelligence Engine';

  /**
   * Always returns false for external remote AI model connectivity,
   * honestly confirming that local rule-based intelligence is active.
   */
  isAvailable(): boolean {
    return false;
  }

  /**
   * Generates a destination-aware theme using deterministic local algorithms.
   */
  async generateThemeProposal(request: MultimodalThemeRequest): Promise<MultimodalThemeResponse> {
    // Map photo samples to ExtractedPhotoPalettes if colors are present
    const photoPalettes: ExtractedPhotoPalette[] = (request.photoSamples || [])
      .filter((s) => s.dominantColors && s.dominantColors.length > 0)
      .map((s) => ({
        dominantHexColors: s.dominantColors,
        colorEntries: s.dominantColors.map((hex) => ({
          hex,
          rgb: [0, 0, 0],
          weight: 0.2,
          luminance: 0.5,
          saturation: 0.5,
          temperature: 'neutral' as const,
        })),
        lightestNeutral: '#F9F8F5',
        darkestTone: '#191816',
        vibrantAccent: s.dominantColors[0] || '#2B5B75',
        secondaryAccent: s.dominantColors[1] || '#C89666',
        averageLuminance: 0.5,
        overallTemperature: 'neutral' as const,
        sampleCount: 1,
      }));

    const theme = synthesizeDestinationTheme({
      destination: request.destination,
      moodPreference: request.requestedMood,
      photoPalettes,
      tripTitle: request.tripTitle,
      travelDates: request.travelDates,
      intendedTrimDimensions: request.intendedTrimDimensions,
    });

    return {
      suggestedTheme: theme,
      aiRationale:
        'Local deterministic intelligence synthesized this theme from geographic categorization, selected mood, and photo pixel colors. Remote generative vision API is unconfigured.',
      detectedScenes: [],
      suggestedCaptions: {},
      confidence: theme.confidenceScore,
      modelIdentifier: 'local-deterministic-engine-v3',
      isLocalFallback: true,
    };
  }
}

/**
 * Singleton client instance.
 */
export const defaultAiThemeService: AiThemeServiceClient = new LocalDeterministicThemeAdapter();
