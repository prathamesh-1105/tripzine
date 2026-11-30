/**
 * Destination-Aware Design Architecture Types
 * Defines the structural design specification generated for travel albums.
 */

import { SpreadLayoutType } from './layout';

export type DestinationThemeId =
  | 'coastal-escape'
  | 'parisian-romance'
  | 'mountain-retreat'
  | 'heritage-journey'
  | 'modern-minimalist'
  | 'tropical-sanctuary'
  | 'arctic-solitude'
  | 'pastoral-countryside'
  | 'custom-adaptive';

export type DestinationCategory =
  | 'coastal'
  | 'city'
  | 'mountain'
  | 'heritage'
  | 'countryside'
  | 'tropical'
  | 'desert'
  | 'arctic-glacial'
  | 'general-travel';

export type TravelMood =
  | 'auto'
  | 'minimal-editorial'
  | 'cinematic-travel'
  | 'romantic'
  | 'warm-nostalgic'
  | 'contemporary'
  | 'scrapbook'
  | 'fine-art'
  | 'playful-adventure';

export interface ContrastRatioEvaluation {
  ratio: number;
  passesAa: boolean;
  passesAaa: boolean;
  adjusted: boolean;
}

export interface ThemeContrastReport {
  textPrimaryOnBg: ContrastRatioEvaluation;
  textSecondaryOnBg: ContrastRatioEvaluation;
  textPrimaryOnSurface: ContrastRatioEvaluation;
  accentOnBg: ContrastRatioEvaluation;
}

export interface ThemeColorPalette {
  name: string;
  background: string;         // Page canvas background (e.g. linen, ivory, mist)
  backgroundSubtle: string;   // Secondary spread / breakout page background
  surface: string;            // Card and container background
  surfaceBorder: string;      // Subtle rule and border color
  textPrimary: string;        // High-contrast editorial text (WCAG checked)
  textSecondary: string;      // Body and caption text (WCAG checked)
  textMuted: string;          // Folio numbers, metadata, technical notes
  accent: string;             // Destination-inspired primary accent
  accentSecondary: string;    // Complementary accent tone
  photoBorderColor: string;   // Border/matting around photographs
}

export interface TypographyPairing {
  name: string;
  displaySerif: string;       // Large titles, destination names, folio headers
  bodySans: string;           // Story text, captions, date stamps
  monoFolio?: string;         // GPS coordinates, camera specs, page indices
  titleLetterSpacing: string; // e.g. "0.05em", "0.15em"
  titleFontWeight: string;    // e.g. "400", "500", "600"
  quoteStyle: 'italic' | 'regular' | 'small-caps';
}

export interface CoverDesignDirection {
  style: 'minimalist-hero' | 'classic-framing' | 'split-duotone' | 'editorial-typographic' | 'asymmetric-artisan';
  description: string;
  recommendedPhotoOrientation: 'landscape' | 'portrait' | 'square';
  titlePlacement: 'top-center' | 'bottom-left' | 'center-framed' | 'top-left-stacked';
  accentFoilColor?: string;   // e.g. 'Warm Gold', 'Matte Silver', 'Blind Deboss'
  clothBindingColor?: string; // Physical spine fabric hex code
  subtitleFormat: 'date-destination' | 'coordinates-season' | 'curator-note';
}

export interface PageLayoutPreferences {
  defaultSpacing: 'compact' | 'comfortable' | 'spacious' | 'editorial-generous';
  gridRhythm: 'symmetric' | 'asymmetric-dynamic' | 'cinematic-widescreen';
  whiteSpaceRatio: 'balanced' | 'generous' | 'gallery-maximal';
  preferredSpreadTypes: SpreadLayoutType[];
  allowFullBleedHeroes: boolean;
  photoCornerRadius: string;  // e.g. "0px" (classic editorial) or "2px" (soft modern)
  photoDropShadow: boolean;
  photoBorderWidthMm: number; // 0 for flush borderless, 1-2 for fine-art matting
}

export interface PhotoSpacingRule {
  innerMarginMm: number;      // Book spine gutter safety margin (mm)
  outerMarginMm: number;      // Outer page margin (mm)
  topMarginMm: number;
  bottomMarginMm: number;
  photoGapMm: number;         // Gap between adjacent photos in multi-photo layouts
}

export interface CaptionStyling {
  fontStyle: 'italic' | 'regular';
  fontSizePt: number;
  alignment: 'left' | 'center' | 'right' | 'justified';
  includeDateStamp: boolean;
  includeGpsCoordinates: boolean;
  captionPosition: 'below-photo' | 'margin-note' | 'adjacent-column';
}

export interface ConsistencyRule {
  ruleId: string;
  name: string;
  description: string;
  enforced: boolean;
}

export interface DecorativeMotifGuidance {
  style: 'understated-rules' | 'geographic-coordinates' | 'botanical-filigree' | 'stamp-insignia' | 'minimal-whitespace';
  description: string;
  motifName: string;
}

export interface ImageTreatmentRecommendation {
  tone: 'natural-neutral' | 'warm-sunlight' | 'film-grain-matte' | 'high-contrast-editorial' | 'cool-nordic';
  description: string;
  saturationAdjustmentPercent: number;
  contrastAdjustmentPercent: number;
  recommendedVignette: boolean;
}

export interface CaptionToneGuidance {
  tone: 'poetic-evocative' | 'documentary-journalistic' | 'minimal-curatorial' | 'whimsical-personal';
  suggestedPromptPrefix: string;
  sampleCaption: string;
}

/**
 * Complete Modular Destination Theme Specification
 */
export interface DestinationTheme {
  id: DestinationThemeId;
  version: string;
  name: string;
  destination: string;
  destinationCategory: DestinationCategory;
  destinationArchetype: string;
  mood: TravelMood;
  userMoodPreference?: TravelMood;
  tagline: string;
  description: string;
  palette: ThemeColorPalette;
  contrastReport?: ThemeContrastReport;
  extractedPhotoColors?: string[];
  typography: TypographyPairing;
  coverDirection: CoverDesignDirection;
  layoutPreferences: PageLayoutPreferences;
  spacingRules: PhotoSpacingRule;
  captionStyling: CaptionStyling;
  decorativeMotif: DecorativeMotifGuidance;
  imageTreatment: ImageTreatmentRecommendation;
  captionTone: CaptionToneGuidance;
  consistencyRules: ConsistencyRule[];
  suggestedDestinations: string[];
  rationale: string;
  confidenceScore: number;
  inferredSource: 'exact-destination' | 'geographical-category' | 'photo-palette-dominant' | 'manual-override';
  aiContractStatus: 'local-deterministic-engine' | 'multimodal-ai-pending';
}
