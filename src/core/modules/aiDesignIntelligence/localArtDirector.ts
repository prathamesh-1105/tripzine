/**
 * Local Deterministic Editorial Art Director Service
 * Synthesizes cohesive, professional Art Direction Briefs and alternative design directions
 * based on destination category, trip metadata, photo color analysis, and layout rhythm.
 * Active when cloud AI is unconfigured or as an instant local reference.
 */

import {
  EditorialArtBrief,
  ArtDirectionOption,
  ArtDirectionStyle,
} from '../../types/aiIntelligence';
import { CuratedPhotoItem, DestinationTheme, TravelMood } from '../../types';
import { resolveDestinationTheme } from '../destinationThemeEngine';
import { STANDARD_ALBUM_FORMATS } from '../printExportEngine';

export const ALTERNATIVE_ART_DIRECTIONS: ArtDirectionOption[] = [
  {
    id: 'minimal-editorial',
    title: 'Minimal Editorial',
    tagline: 'Expansive negative space with archival restraint',
    description: 'Prioritizes breathing room, generous margins, and quiet single-image spreads to honor individual photographic compositions.',
    recommendedMood: 'minimal-editorial',
    typographyPairing: {
      headingFont: 'Playfair Display / Editorial Serif',
      bodyFont: 'Inter / Grotesque',
      scaleRatio: '1.25 (Major Third)',
    },
    colorRationale: 'Pale natural linen canvas with obsidian carbon accents.',
    suggestedDensity: 'airy',
    recommendedArchetypes: ['minimal-single-image', 'panoramic-hero', 'asymmetric-diptych'],
  },
  {
    id: 'warm-travel-journal',
    title: 'Warm Travel Journal',
    tagline: 'Evocative earth tones with literary intimacy',
    description: 'Evokes parchment, tactile film grain, and narrative notes reminiscent of an explorer’s bespoke leather journal.',
    recommendedMood: 'warm-nostalgic',
    typographyPairing: {
      headingFont: 'Cormorant Garamond',
      bodyFont: 'Newsreader / Libre Baskerville',
      scaleRatio: '1.333 (Perfect Fourth)',
    },
    colorRationale: 'Warm ochre and terracotta highlights over soft cream paper.',
    suggestedDensity: 'balanced',
    recommendedArchetypes: ['scrapbook-composition', 'asymmetric-diptych', 'feature-plus-two'],
  },
  {
    id: 'cinematic-story',
    title: 'Cinematic Travel Story',
    tagline: 'Wide anamorphic vistas and dramatic visual pacing',
    description: 'Sequenced like an auteur film, shifting from edge-to-edge establishing horizons to intimate close-up character moments.',
    recommendedMood: 'cinematic-travel',
    typographyPairing: {
      headingFont: 'Cinzel / Classic Serif',
      bodyFont: 'Montserrat / Wide Sans',
      scaleRatio: '1.414 (Augmented Fourth)',
    },
    colorRationale: 'Deep midnight blue and burnished bronze accents.',
    suggestedDensity: 'balanced',
    recommendedArchetypes: ['hero-full-bleed', 'panoramic-hero', 'horizon-triptych'],
  },
  {
    id: 'coastal-airy',
    title: 'Coastal & Airy',
    tagline: 'Sun-drenched horizons and Mediterranean serenity',
    description: 'Light-filled layouts with crisp maritime whites, sapphire washes, and gentle rhythmic margins.',
    recommendedMood: 'contemporary',
    typographyPairing: {
      headingFont: 'Prata / Classic Didone',
      bodyFont: 'Outfit / Clean Modern',
      scaleRatio: '1.25 (Major Third)',
    },
    colorRationale: 'Aegean blue, sea-salt white, and golden-hour sand tones.',
    suggestedDensity: 'airy',
    recommendedArchetypes: ['panoramic-hero', 'feature-plus-two', 'minimal-single-image'],
  },
  {
    id: 'heritage-inspired',
    title: 'Heritage-Inspired',
    tagline: 'Timeless typography and classic museum proportions',
    description: 'Emulates century-old European publishing monographs with traditional double folios, structured grids, and formal typography.',
    recommendedMood: 'romantic',
    typographyPairing: {
      headingFont: 'EB Garamond / Bodoni MT',
      bodyFont: 'Lora / Literary Serif',
      scaleRatio: '1.333 (Perfect Fourth)',
    },
    colorRationale: 'Classic sepia, charcoal, and warm travertine neutral canvas.',
    suggestedDensity: 'balanced',
    recommendedArchetypes: ['contact-sheet', 'asymmetric-diptych', 'chapter-divider'],
  },
  {
    id: 'photographic-fine-art',
    title: 'Photographic Fine-Art Monograph',
    tagline: 'Gallery exhibition presentation with archival passe-partout',
    description: 'Presents each plate as an exhibition print with standardized archival borders and restrained museum folios.',
    recommendedMood: 'fine-art',
    typographyPairing: {
      headingFont: 'Italiana / Archival Roman',
      bodyFont: 'Plus Jakarta Sans / Neutral Grotesque',
      scaleRatio: '1.2 (Minor Third)',
    },
    colorRationale: 'Neutral museum white with subtle carbon graphite caption folios.',
    suggestedDensity: 'airy',
    recommendedArchetypes: ['minimal-single-image', 'asymmetric-diptych', 'panoramic-hero'],
  },
];

/**
 * Generates an Editorial Art Direction Brief deterministically.
 */
export function generateLocalArtBrief(
  destination: string,
  tripTitle: string,
  currentTheme: DestinationTheme,
  photos: CuratedPhotoItem[]
): EditorialArtBrief {
  const destName = destination.trim() || 'Voyage';
  const title = tripTitle.trim() || `${destName} Monograph`;

  // Determine dominant palette
  const primaryAccent = currentTheme.palette?.accent || '#8F4832';
  const secondaryAccent = currentTheme.palette?.accentSecondary || '#2E4C38';
  const bgWash = currentTheme.palette?.background || '#FBF9F5';

  // Find best hero photo candidate
  const heroCandidate = photos.find(
    (p) =>
      p.curationDecision.status === 'included' &&
      (p.editorialRole === 'cover' || p.editorialRole === 'opening-hero' || ((p.quality?.sharpnessScore ?? 0) > 85))
  );

  // Find closing photo candidate
  const closingCandidate = photos
    .slice()
    .reverse()
    .find(
      (p) =>
        p.curationDecision.status === 'included' &&
        (p.editorialRole === 'closing-coda' || p.editorialRole === 'supporting-detail')
    );

  return {
    briefId: `local-brief-${Date.now()}`,
    destination: destName,
    title,
    executiveSummary: `A refined editorial monograph chronicling ${destName}. The visual direction balances immersive hero photography with quiet archival margins, ensuring an intimate, heirloom-quality reading experience.`,
    colorStrategy: {
      primaryAccent,
      secondaryAccent,
      backgroundWash: bgWash,
      rationale: `Harmonized around ${currentTheme.destinationCategory || 'travel'} tones with a soft archival background wash for high visual comfort and print longevity.`,
    },
    visualRhythmStrategy: {
      paceDescription: 'Alternates between expansive full-bleed vistas and multi-image observational details, creating an organic musical tempo across spreads.',
      whitespacePhilosophy: 'Negative space is treated as an active design element, drawing the eye toward focal subjects without visual clutter.',
      heroPlacementRationale: 'Opening hero establishes immediate geographical presence; closing coda provides a contemplative sense of departure.',
    },
    typographyDirection: {
      titleScale: `${currentTheme.typography?.displaySerif || 'Editorial Serif'}, display scale with tracked small-caps folios.`,
      bodyStyle: `${currentTheme.typography?.bodySans || 'Sans-Serif'}, balanced line height for effortless readability.`,
      captionTreatment: 'Restrained, factual micro-captions positioned below frames or in archival margin notes.',
    },
    openingSpreadRecommendation: {
      layoutType: 'panoramic-hero',
      suggestedPhotoId: heroCandidate?.id,
      narrativePrompt: `Open with the strongest landscape or cultural vista of ${destName}.`,
    },
    closingSpreadRecommendation: {
      layoutType: 'minimal-single-image',
      suggestedPhotoId: closingCandidate?.id,
      codaPrompt: 'Close with a gentle detail, twilight scene, or quiet portrait concluding the journey.',
    },
    alternativeDirections: ALTERNATIVE_ART_DIRECTIONS,
    isModelGenerated: false,
    generatedAt: new Date().toISOString(),
  };
}

/**
 * Applies an alternative art direction style to an existing album theme.
 */
export function applyArtDirectionToTheme(
  destination: string,
  styleId: ArtDirectionStyle
): DestinationTheme {
  const option = ALTERNATIVE_ART_DIRECTIONS.find((opt) => opt.id === styleId);
  const mood: TravelMood = option?.recommendedMood || 'auto';
  const format = STANDARD_ALBUM_FORMATS['grand-square-10x10'];

  return resolveDestinationTheme(destination, mood, undefined, {
    widthInches: format.dimensions.widthInches,
    heightInches: format.dimensions.heightInches,
  });
}
