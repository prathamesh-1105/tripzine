/**
 * Destination-Aware Design Synthesizer
 * Master intelligence engine generating structured, accessible, destination-tailored themes.
 * Combines destination geography, travel mood, and real photo pixel colors.
 */

import {
  DestinationTheme,
  DestinationThemeId,
  DestinationCategory,
  TravelMood,
  ThemeColorPalette,
  PhotoSpacingRule,
} from '../../types';
import { inferDestinationCategory } from './categories';
import { MOOD_SPECIFICATIONS, inferAutoMood } from './moods';
import { ExtractedPhotoPalette, aggregatePhotoCollectionPalette } from '../photoColorAnalysis';
import { validateAndAdjustThemePalette } from '../themeValidation';

export interface ThemeSynthesisInput {
  destination: string;
  moodPreference?: TravelMood;
  photoPalettes?: ExtractedPhotoPalette[];
  tripTitle?: string;
  travelDates?: { startDate?: string; endDate?: string };
  intendedTrimDimensions?: { widthInches: number; heightInches: number };
}

// Base archetypal color palettes per destination category
const CATEGORY_BASE_PALETTES: Record<DestinationCategory, ThemeColorPalette> = {
  coastal: {
    name: 'Azure Coast & Warm Sand',
    background: '#F9F8F5',       // Sunlit warm linen
    backgroundSubtle: '#F1EFE9', // Light seafoam mist
    surface: '#FFFFFF',
    surfaceBorder: '#E6E1D7',
    textPrimary: '#1E242B',      // Deep oceanic midnight
    textSecondary: '#4F5D6B',    // Muted coastal slate
    textMuted: '#8C97A1',        // Driftwood gray
    accent: '#2B5B75',           // Mediterranean azure
    accentSecondary: '#C89666',  // Warm sunlight amber
    photoBorderColor: 'transparent',
  },
  city: {
    name: 'Modernist Metropolitan & Graphite',
    background: '#FAFAFA',       // Architectural chalk
    backgroundSubtle: '#F0F0F2', // Cool pavement wash
    surface: '#FFFFFF',
    surfaceBorder: '#E2E2E6',
    textPrimary: '#141416',      // Pitch black
    textSecondary: '#52525B',    // Zinc gray
    textMuted: '#8E8E93',        // Architectural silver
    accent: '#B83227',           // Precise lacquer red
    accentSecondary: '#4A4B4D',  // Graphite tint
    photoBorderColor: 'transparent',
  },
  mountain: {
    name: 'Alpine Granite & Forest Pine',
    background: '#F6F7F8',       // Mountain mist white
    backgroundSubtle: '#ECF0F1', // Frost glacier wash
    surface: '#FFFFFF',
    surfaceBorder: '#D8DEE2',
    textPrimary: '#18221E',      // Dark evergreen ink
    textSecondary: '#4A5B52',    // Weathered pine slate
    textMuted: '#7E8F86',        // Lichen gray
    accent: '#2D4A3E',           // High alpine pine
    accentSecondary: '#4A6D7C',  // Cold glacier blue
    photoBorderColor: 'transparent',
  },
  heritage: {
    name: 'Terracotta & Sandstone Ochre',
    background: '#FAF5EE',       // Sandstone parchment
    backgroundSubtle: '#F2E9DC', // Ancient lime wash
    surface: '#FFFFFF',
    surfaceBorder: '#E2D4C3',
    textPrimary: '#231812',      // Deep umber ink
    textSecondary: '#5A4638',    // Spiced cinnamon
    textMuted: '#947D6B',        // Muted sandstone
    accent: '#9B4127',           // Jaipur terracotta
    accentSecondary: '#C48B47',  // Bounded gold ochre
    photoBorderColor: 'transparent',
  },
  countryside: {
    name: 'Pastoral Olive & Harvest Wheat',
    background: '#FAF8F3',       // Farmhouse linen
    backgroundSubtle: '#F0ECE1', // Muted limestone
    surface: '#FFFFFF',
    surfaceBorder: '#E4DDD0',
    textPrimary: '#24261D',      // Deep bark ink
    textSecondary: '#515444',    // Muted moss
    textMuted: '#848776',        // Dry grass gray
    accent: '#637243',           // Tuscan olive grove
    accentSecondary: '#B47F46',  // Harvest golden wheat
    photoBorderColor: 'transparent',
  },
  tropical: {
    name: 'Rainforest Canopy & Sunset Amber',
    background: '#F7F9F6',       // Tropical morning mist
    backgroundSubtle: '#EBF0E9', // Soft fern wash
    surface: '#FFFFFF',
    surfaceBorder: '#DDE5DA',
    textPrimary: '#14241C',      // Deep jungle shadow
    textSecondary: '#3B5746',    // Wet canopy green
    textMuted: '#748C7E',        // Bamboo reed gray
    accent: '#1F5E46',           // Lush emerald palm
    accentSecondary: '#D9822B',  // Sun-ripened papaya
    photoBorderColor: 'transparent',
  },
  desert: {
    name: 'Wadi Rum Dune & Obsidian Slate',
    background: '#FAF6F0',       // Warm desert sand
    backgroundSubtle: '#F2EADB', // Wind-swept dune
    surface: '#FFFFFF',
    surfaceBorder: '#E4D8C4',
    textPrimary: '#241B15',      // Desert basalt ink
    textSecondary: '#634F40',    // Roasted coffee
    textMuted: '#998472',        // Dry clay
    accent: '#A65532',           // Canyon clay red
    accentSecondary: '#CFA055',  // Golden hour haze
    photoBorderColor: 'transparent',
  },
  'arctic-glacial': {
    name: 'Glacial Ice & Basalt Stone',
    background: '#F4F6F8',       // Arctic permafrost
    backgroundSubtle: '#E7ECF0', // Pale iceberg blue
    surface: '#FFFFFF',
    surfaceBorder: '#D2DAE2',
    textPrimary: '#151B20',      // Volcanic obsidian ink
    textSecondary: '#43515D',    // Nordic sea slate
    textMuted: '#7E8D9B',        // Lichen frost
    accent: '#294A5C',           // Deep fjord blue
    accentSecondary: '#8FA1A9',  // Cool volcanic ash
    photoBorderColor: 'transparent',
  },
  'general-travel': {
    name: 'Curatorial Archival Monochrome',
    background: '#FBF9F5',       // Museum archival linen
    backgroundSubtle: '#F2EFE9', // Neutral mist
    surface: '#FFFFFF',
    surfaceBorder: '#E5DFD5',
    textPrimary: '#191816',      // Carbon black
    textSecondary: '#5C564E',    // Warm graphite
    textMuted: '#8F877E',        // Archival foil gray
    accent: '#3E444B',           // Neutral slate
    accentSecondary: '#8F4832',  // Editorial rust
    photoBorderColor: 'transparent',
  },
};

/**
 * Maps a destination category to a default theme identifier.
 */
function mapCategoryToThemeId(cat: DestinationCategory): DestinationThemeId {
  switch (cat) {
    case 'coastal':
      return 'coastal-escape';
    case 'city':
      return 'modern-minimalist';
    case 'mountain':
      return 'mountain-retreat';
    case 'heritage':
      return 'heritage-journey';
    case 'countryside':
      return 'pastoral-countryside';
    case 'tropical':
      return 'tropical-sanctuary';
    case 'arctic-glacial':
      return 'arctic-solitude';
    default:
      return 'custom-adaptive';
  }
}

/**
 * Synthesizes a complete DestinationTheme by:
 * 1. Inferring destination category and geographic mood.
 * 2. Blending archetypal colors with actual photo palette colors if available.
 * 3. Enforcing WCAG contrast ratios on text against canvas.
 * 4. Applying layout rhythm and spacing rules.
 * 5. Producing a human-readable curatorial rationale.
 */
export function synthesizeDestinationTheme(input: ThemeSynthesisInput): DestinationTheme {
  const destName = (input.destination || 'Unspecified Voyage').trim();
  const categoryResult = inferDestinationCategory(destName);
  const category = categoryResult.category;

  // 1. Photo Palette Extraction & Aggregation
  const photoPalettes = input.photoPalettes || [];
  const aggregatedPhotoPalette = aggregatePhotoCollectionPalette(photoPalettes);
  const hasUploadedPhotos = photoPalettes.length > 0;

  // 2. Resolve Mood (Manual Preference or Auto-Inference)
  const requestedMood = input.moodPreference || 'auto';
  const effectiveMood: Exclude<TravelMood, 'auto'> =
    requestedMood === 'auto'
      ? inferAutoMood(
          category,
          aggregatedPhotoPalette.overallMoodBias,
          photoPalettes.length > 0 ? photoPalettes[0].averageLuminance : undefined
        )
      : requestedMood;

  const moodSpec = MOOD_SPECIFICATIONS[effectiveMood];

  // 3. Palette Synthesis
  const basePalette = CATEGORY_BASE_PALETTES[category] || CATEGORY_BASE_PALETTES['general-travel'];
  let rawPalette: ThemeColorPalette = { ...basePalette };

  if (hasUploadedPhotos) {
    // Dynamically harmonize accents using actual photo colors!
    const photoPrimary = aggregatedPhotoPalette.suggestedPrimaryAccent;
    const photoSecondary = aggregatedPhotoPalette.suggestedSecondaryAccent;

    rawPalette = {
      ...rawPalette,
      name: `${basePalette.name} (Photo-Adapted)`,
      accent: photoPrimary,
      accentSecondary: photoSecondary,
    };

    // If photos are overwhelmingly warm, adjust canvas undertone
    if (aggregatedPhotoPalette.overallMoodBias === 'warm' && category === 'general-travel') {
      rawPalette.background = '#FAF7F2';
    }
  }

  // 4. Validate & Adjust Palette for WCAG 2.1 Contrast
  const { palette: validatedPalette, contrastReport } = validateAndAdjustThemePalette(rawPalette);

  // 5. Spacing & Margin Calibration
  const trimWidth = input.intendedTrimDimensions?.widthInches || 10;
  const isCompactAlbum = trimWidth < 9;

  const spacingRules: PhotoSpacingRule = {
    innerMarginMm: isCompactAlbum ? 14 : 16,
    outerMarginMm: isCompactAlbum ? 10 : 14,
    topMarginMm: 14,
    bottomMarginMm: 16,
    photoGapMm: moodSpec.layoutPreferences.defaultSpacing === 'compact' ? 3 : 5,
  };

  // 6. Curatorial Rationale Synthesis
  const rationaleParts: string[] = [];
  if (categoryResult.isExactCityMatch) {
    rationaleParts.push(
      `Directly matched destination "${destName}" to the ${category.toUpperCase()} architectural category.`
    );
  } else if (categoryResult.matchedKeyword) {
    rationaleParts.push(
      `Inferred ${category.toUpperCase()} classification based on geographic keyword "${categoryResult.matchedKeyword}".`
    );
  } else {
    rationaleParts.push(
      `Synthesized a bespoke curatorial travel theme for "${destName}" with archival neutral canvas.`
    );
  }

  if (hasUploadedPhotos) {
    rationaleParts.push(
      `Harmonized primary accent (${validatedPalette.accent}) and secondary accent (${validatedPalette.accentSecondary}) from ${photoPalettes.length} analyzed photographs.`
    );
  }

  rationaleParts.push(
    `Applied the "${moodSpec.displayName}" visual personality with ${moodSpec.typography.displaySerif.split(',')[0]} headlines and ${moodSpec.coverDirection.accentFoilColor} cover debossing.`
  );

  const rationale = rationaleParts.join(' ');

  // 7. Assemble Structured Specification
  const themeId = mapCategoryToThemeId(category);

  return {
    id: themeId,
    version: '2.0.0',
    name: `${destName.toUpperCase()} — ${moodSpec.displayName}`,
    destination: destName,
    destinationCategory: category,
    destinationArchetype: `${category.charAt(0).toUpperCase() + category.slice(1)} Monograph`,
    mood: effectiveMood,
    userMoodPreference: requestedMood,
    tagline: moodSpec.description,
    description: rationale,
    palette: validatedPalette,
    contrastReport,
    extractedPhotoColors: hasUploadedPhotos ? aggregatedPhotoPalette.collectionDominantHex : undefined,
    typography: moodSpec.typography,
    coverDirection: moodSpec.coverDirection,
    layoutPreferences: moodSpec.layoutPreferences,
    spacingRules,
    captionStyling: {
      fontStyle: moodSpec.typography.quoteStyle === 'italic' ? 'italic' : 'regular',
      fontSizePt: 8.5,
      alignment: 'left',
      includeDateStamp: true,
      includeGpsCoordinates: moodSpec.decorativeMotif.style === 'geographic-coordinates',
      captionPosition: 'below-photo',
    },
    decorativeMotif: moodSpec.decorativeMotif,
    imageTreatment: moodSpec.imageTreatment,
    captionTone: moodSpec.captionTone,
    consistencyRules: [
      {
        ruleId: 'wcag-contrast-guarantee',
        name: 'Accessible Text Contrast',
        description: `Verified ${contrastReport.textPrimaryOnBg.ratio}:1 contrast for text against canvas.`,
        enforced: true,
      },
      {
        ruleId: 'margin-safety-gutter',
        name: 'Print Gutter Safety',
        description: `Enforces minimum ${spacingRules.innerMarginMm}mm inner gutter to prevent binder pinch.`,
        enforced: true,
      },
    ],
    suggestedDestinations: [destName],
    rationale,
    confidenceScore: categoryResult.confidence,
    inferredSource: hasUploadedPhotos
      ? 'photo-palette-dominant'
      : categoryResult.isExactCityMatch
      ? 'exact-destination'
      : 'geographical-category',
    aiContractStatus: 'local-deterministic-engine',
  };
}
