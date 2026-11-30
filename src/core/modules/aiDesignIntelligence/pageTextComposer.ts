/**
 * AI Page Editorial Copy Composer
 * Generates image-aware titles and poetic reflections tailored to the actual
 * photographs placed on a page, destination atmosphere, and story arc.
 */

import { CuratedPhotoItem, DestinationTheme, SceneCategory } from '../../types';

export interface PageCopyContext {
  photosOnPage: CuratedPhotoItem[];
  destination: string;
  theme: DestinationTheme;
  pageNumber: number;
  totalPages: number;
}

export interface PageEditorialCopy {
  pageTitle: string;
  narrativeQuote: string;
}

const SCENE_TITLES: Record<SceneCategory, string[]> = {
  coastal: ['Where Sea Meets Stone', 'Tide & Salt Air', 'Horizon in Blue'],
  mountain: ['Above the Ridgeline', 'Quiet Alpine Air', 'Peaks in Morning Mist'],
  landscape: ['Open Horizons', 'Along the Wide Trail', 'Land & Light'],
  'urban-architecture': ['Geometry in Stone', 'Old Streets & Facades', 'Lines of the City'],
  portrait: ['Faces of the Journey', 'Quiet Presence', 'In Natural Light'],
  group: ['Shared Moments', 'Together Along the Way', 'Company & Laughter'],
  'food-dining': ['Flavors at the Table', 'Midday Pause', 'Local Craft & Spice'],
  'street-life': ['Rhythm of the Streets', 'Fleeting Encounters', 'City Pulse'],
  'cultural-landmark': ['Timeless Heritage', 'Stories in Stone', 'Sacred Thresholds'],
  'nature-forest': ['Beneath the Canopy', 'Green Stillness', 'Along Forest Paths'],
  'macro-detail': ['Small Quiet Details', 'Textures Up Close', 'Moments in Miniature'],
  'general-travel': ['Notes From the Road', 'Unfolding Chapters', 'Along the Route'],
};

const TIME_PHRASES: Record<string, string[]> = {
  'golden-hour': [
    'Warm amber light lingers across the edges of the frame.',
    'Low afternoon sun turns every shadow soft and golden.',
    'Captured in the unhurried glow just before dusk.',
  ],
  'blue-hour': [
    'Cool twilight settles gently as evening lamps awaken.',
    'Deep cobalt sky holds the quiet hush after sunset.',
  ],
  night: [
    'Nighttime calm wraps the scene in contrast and quiet glow.',
    'After dark, every light becomes a small anchor in memory.',
  ],
  'midday-sun': [
    'Crisp daylight reveals bright color and clean architectural contrast.',
    'Under high sun, shapes and textures stand vivid and clear.',
  ],
  overcast: [
    'Soft diffused light brings calm depth and gentle tones to the moment.',
    'Muted skies lend a quiet, timeless stillness to the scene.',
  ],
};

const SCENE_REFLECTIONS: Record<SceneCategory, string[]> = {
  coastal: [
    'Salt breeze, sunlit water, and the slow cadence of the shoreline.',
    'Waves trace an unhurried rhythm along the coast.',
  ],
  mountain: [
    'High altitude air clears away everything except scale and stillness.',
    'Ridgelines stack into the distance, framed by shifting cloud and light.',
  ],
  landscape: [
    'Wide terrain opens up ahead, inviting a slower pace and closer look.',
    'Every mile reveals a quiet shift in light, texture, and horizon.',
  ],
  'urban-architecture': [
    'Weathered stone, archways, and craft shaped over generations.',
    'Light cuts cleanly across facades that carry the memory of the place.',
  ],
  portrait: [
    'A candid expression holds the warmth of the day better than any map.',
    'Natural light and an unposed moment tell the heart of the story.',
  ],
  group: [
    'The best parts of the trip live in shared smiles and unscripted pauses.',
    'Moments gathered together become the anchors we return to first.',
  ],
  'food-dining': [
    'Simple ingredients, warm hospitality, and a welcome pause from walking.',
    'Every region tells its story through color, aroma, and the table.',
  ],
  'street-life': [
    'Everyday movement and passing gestures give the streets their quiet magic.',
    'Footsteps, storefronts, and small details woven into a single afternoon.',
  ],
  'cultural-landmark': [
    'Centuries of craft and quiet reverence gathered in one frame.',
    'History feels close in the texture of carved stone and open courtyards.',
  ],
  'nature-forest': [
    'Filtered sunlight through leaves slows the morning to a gentle hush.',
    'Dappled shade and quiet trails offer a breath between distant stops.',
  ],
  'macro-detail': [
    'Looking closer uncovers textures and colors easy to miss in passing.',
    'Small details anchor the broader memory of where we stood.',
  ],
  'general-travel': [
    'Collected frames from an unhurried stretch along the journey.',
    'Light, place, and memory held together in a quiet pause.',
  ],
};

function describeTimeLabel(timeOfDay?: string): string | null {
  if (!timeOfDay) return null;
  return timeOfDay.replace(/-/g, ' ');
}

function getThemeVoiceCadence(theme: DestinationTheme): {
  prefix: string;
  moodSuffix: string;
} {
  const id = (theme.id || '').toLowerCase();
  const mood = (theme.mood || '').toLowerCase();
  const cat = (theme.destinationCategory || '').toLowerCase();

  if (id.includes('coastal') || cat.includes('coastal') || cat.includes('island')) {
    return {
      prefix: 'Sunlit Tide',
      moodSuffix: 'Held in coastal salt air and horizon blue.',
    };
  }
  if (id.includes('mountain') || cat.includes('mountain') || cat.includes('alpine')) {
    return {
      prefix: 'High Ridge',
      moodSuffix: 'Framed in quiet alpine air and shifting mist.',
    };
  }
  if (id.includes('heritage') || cat.includes('heritage') || mood.includes('warm')) {
    return {
      prefix: 'Chronicle',
      moodSuffix: 'Carved in warm stone, craft, and golden stillness.',
    };
  }
  if (id.includes('romantic') || mood.includes('romantic')) {
    return {
      prefix: 'Evening Note',
      moodSuffix: 'Soft twilight lingers like an unhurried letter.',
    };
  }
  if (id.includes('minimal') || mood.includes('minimal') || mood.includes('fine-art')) {
    return {
      prefix: 'Edition Plate',
      moodSuffix: 'Balanced form, light, and quiet architectural poise.',
    };
  }
  return {
    prefix: theme.name || 'Travel Note',
    moodSuffix: 'Held in light, texture, and living memory.',
  };
}

/**
 * Composes scene-aware editorial text suited strictly to BOTH the page's photos AND theme.
 */
export function composePageEditorialCopy(ctx: PageCopyContext): PageEditorialCopy {
  const { photosOnPage, destination, theme, pageNumber, totalPages } = ctx;
  const cleanDest = (destination || theme.destination || 'Voyage').trim();
  const cadence = getThemeVoiceCadence(theme);

  if (!photosOnPage || photosOnPage.length === 0) {
    return {
      pageTitle: `${cadence.prefix} • ${cleanDest}`,
      narrativeQuote: theme.tagline || `A quiet chapter along ${cleanDest}.`,
    };
  }

  // Collect scene types & lighting from all photos placed on this page
  const scenes = photosOnPage
    .map((p) => p.scene?.sceneType)
    .filter((s): s is SceneCategory => Boolean(s));
  const uniqueScenes = Array.from(new Set(scenes));
  const primaryScene: SceneCategory = uniqueScenes[0] || 'general-travel';
  const secondaryScene: SceneCategory | undefined = uniqueScenes[1];

  const times = photosOnPage
    .map((p) => p.scene?.timeOfDay)
    .filter((t): t is NonNullable<typeof t> => Boolean(t));
  const primaryTime = times[0];

  const hasFaces = photosOnPage.some((p) => p.scene?.facePresence || (p.scene?.detectedFacesCount ?? 0) > 0);

  // Pick varied, theme-harmonized headline
  const titlePool = SCENE_TITLES[primaryScene] || SCENE_TITLES['general-travel'];
  let pageTitle = titlePool[pageNumber % titlePool.length];

  if (secondaryScene && secondaryScene !== primaryScene) {
    const labelA = primaryScene.replace(/-/g, ' ');
    const labelB = secondaryScene.replace(/-/g, ' ');
    const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);
    if (pageNumber % 2 === 0) {
      pageTitle = `${cap(labelA)} & ${cap(labelB)}`;
    }
  } else if (primaryTime && pageNumber % 3 === 1) {
    const tLabel = describeTimeLabel(primaryTime);
    if (tLabel) {
      pageTitle = `${cleanDest} • ${tLabel.replace(/\b\w/g, (c) => c.toUpperCase())}`;
    }
  } else if (pageNumber % 3 === 2) {
    pageTitle = `${cadence.prefix} — ${cleanDest}`;
  }

  // Compose poetic reflection tailored strictly to page visuals + destination theme
  const scenePool = SCENE_REFLECTIONS[primaryScene] || SCENE_REFLECTIONS['general-travel'];
  const baseLine = scenePool[pageNumber % scenePool.length];

  const timePool = primaryTime ? TIME_PHRASES[primaryTime] : undefined;
  const timeLine = timePool ? timePool[pageNumber % timePool.length] : undefined;

  let narrativeQuote = baseLine;
  if (hasFaces && primaryScene !== 'portrait' && primaryScene !== 'group') {
    narrativeQuote = `${baseLine} Familiar faces bring warmth to ${cleanDest}.`;
  } else if (timeLine && pageNumber % 2 === 0) {
    narrativeQuote = `${timeLine} ${cadence.moodSuffix}`;
  } else if (pageNumber <= 2) {
    narrativeQuote = `Arriving in ${cleanDest} — ${baseLine.charAt(0).toLowerCase()}${baseLine.slice(1)}`;
  } else if (totalPages > 4 && pageNumber >= totalPages - 1) {
    narrativeQuote = `A lingering look back at ${cleanDest}: ${baseLine.charAt(0).toLowerCase()}${baseLine.slice(1)}`;
  } else if (pageNumber % 4 === 3) {
    narrativeQuote = `${baseLine} ${cadence.moodSuffix}`;
  }

  return {
    pageTitle,
    narrativeQuote,
  };
}
