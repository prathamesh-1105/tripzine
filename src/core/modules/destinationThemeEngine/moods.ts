/**
 * Travel Mood & Visual Personality Specifications
 * Controls typography pairings, cover style, whitespace, motifs, and caption voice.
 */

import {
  TravelMood,
  TypographyPairing,
  CoverDesignDirection,
  PageLayoutPreferences,
  DecorativeMotifGuidance,
  ImageTreatmentRecommendation,
  CaptionToneGuidance,
  DestinationCategory,
} from '../../types';

export interface MoodSpecification {
  mood: TravelMood;
  displayName: string;
  description: string;
  typography: TypographyPairing;
  coverDirection: CoverDesignDirection;
  layoutPreferences: PageLayoutPreferences;
  decorativeMotif: DecorativeMotifGuidance;
  imageTreatment: ImageTreatmentRecommendation;
  captionTone: CaptionToneGuidance;
}

export const MOOD_SPECIFICATIONS: Record<Exclude<TravelMood, 'auto'>, MoodSpecification> = {
  'minimal-editorial': {
    mood: 'minimal-editorial',
    displayName: 'Minimal Editorial',
    description: 'Quiet, museum-grade layouts with expansive white space and restrained typography.',
    typography: {
      name: 'Cormorant & Airy Sans',
      displaySerif: '"Cormorant Garamond", "Playfair Display", Georgia, serif',
      bodySans: '"Plus Jakarta Sans", system-ui, sans-serif',
      monoFolio: '"SF Mono", "Fira Code", monospace',
      titleLetterSpacing: '0.12em',
      titleFontWeight: '400',
      quoteStyle: 'italic',
    },
    coverDirection: {
      style: 'minimalist-hero',
      description: 'Single heroic focal photograph surrounded by generous linen margins and letterspaced serif title.',
      recommendedPhotoOrientation: 'portrait',
      titlePlacement: 'top-center',
      accentFoilColor: 'Blind Deboss',
      clothBindingColor: '#2B2927',
      subtitleFormat: 'coordinates-season',
    },
    layoutPreferences: {
      defaultSpacing: 'editorial-generous',
      gridRhythm: 'asymmetric-dynamic',
      whiteSpaceRatio: 'gallery-maximal',
      preferredSpreadTypes: ['hero-full-bleed', 'asymmetric-diptych', 'feature-plus-two'],
      allowFullBleedHeroes: true,
      photoCornerRadius: '0px',
      photoDropShadow: false,
      photoBorderWidthMm: 0,
    },
    decorativeMotif: {
      style: 'minimal-whitespace',
      motifName: 'Pure Editorial Whitespace',
      description: 'No unnecessary graphical clutter; let the rhythm of the photographic frame breathe.',
    },
    imageTreatment: {
      tone: 'natural-neutral',
      description: 'Faithful color reproduction with subtle natural contrast.',
      saturationAdjustmentPercent: 0,
      contrastAdjustmentPercent: 2,
      recommendedVignette: false,
    },
    captionTone: {
      tone: 'minimal-curatorial',
      suggestedPromptPrefix: 'Curatorial observation of',
      sampleCaption: 'Late afternoon tide receding across the volcanic shelf. 17:42.',
    },
  },

  'cinematic-travel': {
    mood: 'cinematic-travel',
    displayName: 'Cinematic Travel',
    description: 'High-contrast, widescreen compositions with dramatic atmospheric presence.',
    typography: {
      name: 'Cinzel & Crisp Sans',
      displaySerif: '"Cinzel", "Cormorant Garamond", Georgia, serif',
      bodySans: '"Inter", "Plus Jakarta Sans", sans-serif',
      monoFolio: '"JetBrains Mono", monospace',
      titleLetterSpacing: '0.14em',
      titleFontWeight: '600',
      quoteStyle: 'small-caps',
    },
    coverDirection: {
      style: 'split-duotone',
      description: 'Bold panoramic horizon framing with metallic foil lettering.',
      recommendedPhotoOrientation: 'landscape',
      titlePlacement: 'bottom-left',
      accentFoilColor: 'Matte Silver',
      clothBindingColor: '#1A2129',
      subtitleFormat: 'coordinates-season',
    },
    layoutPreferences: {
      defaultSpacing: 'spacious',
      gridRhythm: 'cinematic-widescreen',
      whiteSpaceRatio: 'generous',
      preferredSpreadTypes: ['hero-full-bleed', 'classic-single-framed', 'feature-plus-two'],
      allowFullBleedHeroes: true,
      photoCornerRadius: '0px',
      photoDropShadow: false,
      photoBorderWidthMm: 0,
    },
    decorativeMotif: {
      style: 'geographic-coordinates',
      motifName: 'Navigational Folios & Coordinates',
      description: 'Precise latitude, longitude, and elevation indices alongside page folios.',
    },
    imageTreatment: {
      tone: 'high-contrast-editorial',
      description: 'Deeper shadows and crisp edge micro-contrast.',
      saturationAdjustmentPercent: 5,
      contrastAdjustmentPercent: 8,
      recommendedVignette: false,
    },
    captionTone: {
      tone: 'documentary-journalistic',
      suggestedPromptPrefix: 'Field note from',
      sampleCaption: 'Overlooking the gorge at dawn, as cloud inversions sweep through the valley.',
    },
  },

  'romantic': {
    mood: 'romantic',
    displayName: 'Romantic & Intimate',
    description: 'Soft warm ivory canvas, delicate serif headlines, and tender poetic pacing.',
    typography: {
      name: 'Playfair & Soft Sans',
      displaySerif: '"Playfair Display", "Bodoni Moda", Georgia, serif',
      bodySans: '"Plus Jakarta Sans", system-ui, sans-serif',
      monoFolio: '"SF Mono", monospace',
      titleLetterSpacing: '0.06em',
      titleFontWeight: '500',
      quoteStyle: 'italic',
    },
    coverDirection: {
      style: 'classic-framing',
      description: 'Embossed border deboss with rose copper foil and intimate portrait window.',
      recommendedPhotoOrientation: 'portrait',
      titlePlacement: 'center-framed',
      accentFoilColor: 'Rose Copper',
      clothBindingColor: '#4A2A2E',
      subtitleFormat: 'date-destination',
    },
    layoutPreferences: {
      defaultSpacing: 'comfortable',
      gridRhythm: 'symmetric',
      whiteSpaceRatio: 'balanced',
      preferredSpreadTypes: ['asymmetric-diptych', 'feature-plus-two', 'triptych-horizontal'],
      allowFullBleedHeroes: false,
      photoCornerRadius: '1px',
      photoDropShadow: false,
      photoBorderWidthMm: 1,
    },
    decorativeMotif: {
      style: 'botanical-filigree',
      motifName: 'Delicate Editorial Rule Lines',
      description: 'Subtle hairline division rules and fine-point asterisks between story chapters.',
    },
    imageTreatment: {
      tone: 'warm-sunlight',
      description: 'Gentle golden-hour warming filter with soft shadow roll-off.',
      saturationAdjustmentPercent: 4,
      contrastAdjustmentPercent: -2,
      recommendedVignette: true,
    },
    captionTone: {
      tone: 'poetic-evocative',
      suggestedPromptPrefix: 'Poetic reflection on',
      sampleCaption: 'Golden light filtering through the terrace shutters, carrying the scent of jasmine.',
    },
  },

  'warm-nostalgic': {
    mood: 'warm-nostalgic',
    displayName: 'Warm Nostalgic',
    description: 'Sepia undertones, earthy terracotta, and classic artisanal bookbinding aesthetics.',
    typography: {
      name: 'Fraunces & Newsreader',
      displaySerif: '"Fraunces", "Cormorant Garamond", Georgia, serif',
      bodySans: '"Newsreader", Georgia, serif',
      monoFolio: '"Courier Prime", monospace',
      titleLetterSpacing: '0.04em',
      titleFontWeight: '600',
      quoteStyle: 'italic',
    },
    coverDirection: {
      style: 'asymmetric-artisan',
      description: 'Textured book cloth with warm gold hot-stamped foil and tactile paper insert.',
      recommendedPhotoOrientation: 'square',
      titlePlacement: 'top-left-stacked',
      accentFoilColor: 'Warm Gold',
      clothBindingColor: '#6B3E26',
      subtitleFormat: 'date-destination',
    },
    layoutPreferences: {
      defaultSpacing: 'comfortable',
      gridRhythm: 'asymmetric-dynamic',
      whiteSpaceRatio: 'balanced',
      preferredSpreadTypes: ['asymmetric-diptych', 'feature-plus-two', 'four-photo-editorial'],
      allowFullBleedHeroes: false,
      photoCornerRadius: '2px',
      photoDropShadow: false,
      photoBorderWidthMm: 1.5,
    },
    decorativeMotif: {
      style: 'stamp-insignia',
      motifName: 'Archival Monogram Stamp',
      description: 'Vintage circular seal and date stamp emblems evocative of travel journals.',
    },
    imageTreatment: {
      tone: 'film-grain-matte',
      description: 'Subtle film emulation with slightly lifted black points and warm midtones.',
      saturationAdjustmentPercent: -4,
      contrastAdjustmentPercent: -3,
      recommendedVignette: true,
    },
    captionTone: {
      tone: 'poetic-evocative',
      suggestedPromptPrefix: 'Remembered moments at',
      sampleCaption: 'An unhurried morning along the canal, recorded just before the market opened.',
    },
  },

  'contemporary': {
    mood: 'contemporary',
    displayName: 'Contemporary Urban',
    description: 'Structured grids, razor-sharp alignment, modern typography, and clean architectural rhythm.',
    typography: {
      name: 'Bodoni & Sharp Sans',
      displaySerif: '"Bodoni Moda", "Cinzel", Georgia, serif',
      bodySans: '"Plus Jakarta Sans", system-ui, sans-serif',
      monoFolio: '"Space Mono", monospace',
      titleLetterSpacing: '0.10em',
      titleFontWeight: '500',
      quoteStyle: 'regular',
    },
    coverDirection: {
      style: 'editorial-typographic',
      description: 'Oversized modernist typography framing a sharp horizontal architectural crop.',
      recommendedPhotoOrientation: 'landscape',
      titlePlacement: 'top-left-stacked',
      accentFoilColor: 'Matte Silver',
      clothBindingColor: '#1F2326',
      subtitleFormat: 'coordinates-season',
    },
    layoutPreferences: {
      defaultSpacing: 'compact',
      gridRhythm: 'symmetric',
      whiteSpaceRatio: 'balanced',
      preferredSpreadTypes: ['hero-full-bleed', 'triptych-horizontal', 'four-photo-editorial'],
      allowFullBleedHeroes: true,
      photoCornerRadius: '0px',
      photoDropShadow: false,
      photoBorderWidthMm: 0,
    },
    decorativeMotif: {
      style: 'understated-rules',
      motifName: 'Architectural Grid Rules',
      description: 'Precision vertical guidelines and crisp corner register marks.',
    },
    imageTreatment: {
      tone: 'high-contrast-editorial',
      description: 'Clean architectural sharpness with neutral color balance.',
      saturationAdjustmentPercent: 2,
      contrastAdjustmentPercent: 6,
      recommendedVignette: false,
    },
    captionTone: {
      tone: 'minimal-curatorial',
      suggestedPromptPrefix: 'Urban study of',
      sampleCaption: 'Geometric angles and reflections in the Ginza district at twilight.',
    },
  },

  'scrapbook': {
    mood: 'scrapbook',
    displayName: 'Scrapbook & Keepsake',
    description: 'Artisanal, relaxed pacing with varied picture matting and playful story vignettes.',
    typography: {
      name: 'Playfair & Casual Sans',
      displaySerif: '"Playfair Display", Georgia, serif',
      bodySans: '"Plus Jakarta Sans", sans-serif',
      monoFolio: '"SF Mono", monospace',
      titleLetterSpacing: '0.04em',
      titleFontWeight: '500',
      quoteStyle: 'italic',
    },
    coverDirection: {
      style: 'asymmetric-artisan',
      description: 'Corner-tabbed keepsake photo window with hand-scripted subtitle option.',
      recommendedPhotoOrientation: 'square',
      titlePlacement: 'bottom-left',
      accentFoilColor: 'Warm Gold',
      clothBindingColor: '#8C5835',
      subtitleFormat: 'date-destination',
    },
    layoutPreferences: {
      defaultSpacing: 'comfortable',
      gridRhythm: 'asymmetric-dynamic',
      whiteSpaceRatio: 'balanced',
      preferredSpreadTypes: ['feature-plus-two', 'four-photo-editorial', 'asymmetric-diptych'],
      allowFullBleedHeroes: false,
      photoCornerRadius: '2px',
      photoDropShadow: true,
      photoBorderWidthMm: 2,
    },
    decorativeMotif: {
      style: 'stamp-insignia',
      motifName: 'Postcard & Vignette Emblems',
      description: 'Decorative postage stamp borders and faux photo corners.',
    },
    imageTreatment: {
      tone: 'warm-sunlight',
      description: 'Bright saturated tones evoking vibrant vacation memories.',
      saturationAdjustmentPercent: 8,
      contrastAdjustmentPercent: 0,
      recommendedVignette: false,
    },
    captionTone: {
      tone: 'whimsical-personal',
      suggestedPromptPrefix: 'Personal memory from',
      sampleCaption: 'We got lost looking for the hidden gelateria and ended up finding the best sunset spot in town.',
    },
  },

  'fine-art': {
    mood: 'fine-art',
    displayName: 'Fine-Art Photography',
    description: 'Gallery exhibition presentation with generous white passe-partout borders.',
    typography: {
      name: 'Cormorant & Museum Sans',
      displaySerif: '"Cormorant Garamond", Georgia, serif',
      bodySans: '"Plus Jakarta Sans", system-ui, sans-serif',
      monoFolio: '"JetBrains Mono", monospace',
      titleLetterSpacing: '0.16em',
      titleFontWeight: '400',
      quoteStyle: 'italic',
    },
    coverDirection: {
      style: 'minimalist-hero',
      description: 'Single square fine-art plate framed by deep tactile linen margins.',
      recommendedPhotoOrientation: 'square',
      titlePlacement: 'top-center',
      accentFoilColor: 'Blind Deboss',
      clothBindingColor: '#1C1C1E',
      subtitleFormat: 'curator-note',
    },
    layoutPreferences: {
      defaultSpacing: 'editorial-generous',
      gridRhythm: 'symmetric',
      whiteSpaceRatio: 'gallery-maximal',
      preferredSpreadTypes: ['hero-full-bleed', 'asymmetric-diptych'],
      allowFullBleedHeroes: false,
      photoCornerRadius: '0px',
      photoDropShadow: false,
      photoBorderWidthMm: 2,
    },
    decorativeMotif: {
      style: 'minimal-whitespace',
      motifName: 'Gallery Passe-Partout Matting',
      description: 'Pristine exhibition borders elevating each image to archival standing.',
    },
    imageTreatment: {
      tone: 'natural-neutral',
      description: 'Linear color response with archival gallery neutrality.',
      saturationAdjustmentPercent: 0,
      contrastAdjustmentPercent: 0,
      recommendedVignette: false,
    },
    captionTone: {
      tone: 'minimal-curatorial',
      suggestedPromptPrefix: 'Gallery catalog plate:',
      sampleCaption: 'Plate 14. Monolith emerging from morning fog. Platinum print simulation.',
    },
  },

  'playful-adventure': {
    mood: 'playful-adventure',
    displayName: 'Playful Adventure',
    description: 'Dynamic spread rhythms, bold contrast, and energetic outdoor framing.',
    typography: {
      name: 'Cinzel & Energetic Sans',
      displaySerif: '"Cinzel", "Playfair Display", Georgia, serif',
      bodySans: '"Plus Jakarta Sans", system-ui, sans-serif',
      monoFolio: '"Space Mono", monospace',
      titleLetterSpacing: '0.08em',
      titleFontWeight: '600',
      quoteStyle: 'regular',
    },
    coverDirection: {
      style: 'asymmetric-artisan',
      description: 'Dynamic diagonal title placement with bold outdoor hero frame.',
      recommendedPhotoOrientation: 'landscape',
      titlePlacement: 'top-left-stacked',
      accentFoilColor: 'Warm Gold',
      clothBindingColor: '#36533A',
      subtitleFormat: 'coordinates-season',
    },
    layoutPreferences: {
      defaultSpacing: 'comfortable',
      gridRhythm: 'asymmetric-dynamic',
      whiteSpaceRatio: 'balanced',
      preferredSpreadTypes: ['hero-full-bleed', 'triptych-horizontal', 'feature-plus-two'],
      allowFullBleedHeroes: true,
      photoCornerRadius: '1px',
      photoDropShadow: false,
      photoBorderWidthMm: 0,
    },
    decorativeMotif: {
      style: 'geographic-coordinates',
      motifName: 'Trailhead Compass & Waypoints',
      description: 'Subtle trail indices, compass roses, and elevation indicators.',
    },
    imageTreatment: {
      tone: 'warm-sunlight',
      description: 'Vibrant outdoor highlights and enriched greens and blues.',
      saturationAdjustmentPercent: 10,
      contrastAdjustmentPercent: 6,
      recommendedVignette: false,
    },
    captionTone: {
      tone: 'documentary-journalistic',
      suggestedPromptPrefix: 'Trail log:',
      sampleCaption: 'Reaching the high pass after 4 hours of switchbacks. The wind picked up, but the view was unreal.',
    },
  },
};

/**
 * Automatically infers the most suitable visual mood based on destination category
 * and optional photo color attributes.
 */
export function inferAutoMood(
  category: DestinationCategory,
  photoTemperature?: 'warm' | 'cool' | 'neutral',
  photoAverageLuminance?: number
): Exclude<TravelMood, 'auto'> {
  switch (category) {
    case 'coastal':
      return photoTemperature === 'warm' ? 'romantic' : 'minimal-editorial';
    case 'mountain':
      return 'cinematic-travel';
    case 'heritage':
      return 'warm-nostalgic';
    case 'city':
      return 'contemporary';
    case 'arctic-glacial':
      return 'cinematic-travel';
    case 'countryside':
      return 'warm-nostalgic';
    case 'tropical':
      return 'playful-adventure';
    case 'desert':
      return 'cinematic-travel';
    default:
      if (photoAverageLuminance && photoAverageLuminance > 0.6) {
        return 'minimal-editorial';
      }
      return 'fine-art';
  }
}
