/**
 * Pre-synthesized Destination Theme Archetypes
 * Canonical starting points reflecting world travel archetypes.
 */

import { DestinationTheme, DestinationThemeId } from '../../types';
import { synthesizeDestinationTheme } from './synthesizer';

export const DESTINATION_THEMES: Record<string, DestinationTheme> = {
  'coastal-escape': synthesizeDestinationTheme({
    destination: 'Alibaug & Amalfi Coast',
    moodPreference: 'minimal-editorial',
  }),
  'parisian-romance': synthesizeDestinationTheme({
    destination: 'Paris & Continental Europe',
    moodPreference: 'romantic',
  }),
  'mountain-retreat': synthesizeDestinationTheme({
    destination: 'Manali & Alpine Summits',
    moodPreference: 'cinematic-travel',
  }),
  'heritage-journey': synthesizeDestinationTheme({
    destination: 'Jaipur & Imperial Heritage',
    moodPreference: 'warm-nostalgic',
  }),
  'modern-minimalist': synthesizeDestinationTheme({
    destination: 'Tokyo & Urban Metropolises',
    moodPreference: 'contemporary',
  }),
  'tropical-sanctuary': synthesizeDestinationTheme({
    destination: 'Bali & Rainforest Sanctuaries',
    moodPreference: 'playful-adventure',
  }),
  'arctic-solitude': synthesizeDestinationTheme({
    destination: 'Iceland & Glacial Fjords',
    moodPreference: 'cinematic-travel',
  }),
  'pastoral-countryside': synthesizeDestinationTheme({
    destination: 'Tuscany & Pastoral Hills',
    moodPreference: 'warm-nostalgic',
  }),
  'custom-adaptive': synthesizeDestinationTheme({
    destination: 'Global Journey Monograph',
    moodPreference: 'fine-art',
  }),
};

// Ensure exact IDs match the preset keys
(DESTINATION_THEMES['coastal-escape'] as DestinationTheme).id = 'coastal-escape';
(DESTINATION_THEMES['parisian-romance'] as DestinationTheme).id = 'parisian-romance';
(DESTINATION_THEMES['mountain-retreat'] as DestinationTheme).id = 'mountain-retreat';
(DESTINATION_THEMES['heritage-journey'] as DestinationTheme).id = 'heritage-journey';
(DESTINATION_THEMES['modern-minimalist'] as DestinationTheme).id = 'modern-minimalist';
(DESTINATION_THEMES['tropical-sanctuary'] as DestinationTheme).id = 'tropical-sanctuary';
(DESTINATION_THEMES['arctic-solitude'] as DestinationTheme).id = 'arctic-solitude';
(DESTINATION_THEMES['pastoral-countryside'] as DestinationTheme).id = 'pastoral-countryside';
(DESTINATION_THEMES['custom-adaptive'] as DestinationTheme).id = 'custom-adaptive';

export const DEFAULT_THEME_ID: DestinationThemeId = 'coastal-escape';
