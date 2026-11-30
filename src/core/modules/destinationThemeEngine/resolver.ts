/**
 * Destination Theme Resolver
 * Routes destination queries through the synthesizer or preset library.
 */

import { DestinationTheme, TravelMood } from '../../types';
import { DESTINATION_THEMES, DEFAULT_THEME_ID } from './themes';
import { synthesizeDestinationTheme } from './synthesizer';
import { ExtractedPhotoPalette } from '../photoColorAnalysis';

const KNOWN_MOODS = new Set<string>([
  'minimal-editorial',
  'cinematic-travel',
  'romantic',
  'warm-nostalgic',
  'contemporary',
  'scrapbook',
  'fine-art',
  'playful-adventure',
]);

/**
 * Resolves a DestinationTheme based on destination name, user mood preference,
 * and optional extracted photo color palettes.
 * - If user explicitly chose a preset ID (and no custom destination is provided), returns preset.
 * - Otherwise synthesizes an adaptive, accessible theme tailored to the voyage.
 */
export function resolveDestinationTheme(
  destination: string,
  userPreference?: string | null,
  photoPalettes?: ExtractedPhotoPalette[],
  trimDimensions?: { widthInches: number; heightInches: number }
): DestinationTheme {
  const cleanDest = (destination || '').trim();

  // If user explicitly chose a preset ID without providing a custom destination
  if (userPreference && userPreference !== 'auto' && DESTINATION_THEMES[userPreference] && !cleanDest) {
    return DESTINATION_THEMES[userPreference];
  }

  // Check if preference corresponds to a mood
  const moodPreference: TravelMood =
    userPreference && KNOWN_MOODS.has(userPreference)
      ? (userPreference as TravelMood)
      : 'auto';

  // If both destination and preference are missing, fallback to default theme preset
  if (!cleanDest && (!userPreference || userPreference === 'auto')) {
    return DESTINATION_THEMES[DEFAULT_THEME_ID];
  }

  return synthesizeDestinationTheme({
    destination: cleanDest || 'Travel Voyage',
    moodPreference,
    photoPalettes,
    intendedTrimDimensions: trimDimensions,
  });
}

/**
 * List all available archetype theme presets for user browsing.
 */
export function getAvailableThemes(): DestinationTheme[] {
  return Object.values(DESTINATION_THEMES);
}
