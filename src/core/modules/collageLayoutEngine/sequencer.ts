import {
  SpreadLayoutType,
  DestinationTheme,
  LayoutDensity,
  LayoutSequencingMode,
} from '../../types';
import { getLayoutBlueprint } from './blueprints';

export interface SpreadLayoutPlan {
  spreadIndex: number;
  leftLayout: SpreadLayoutType;
  rightLayout: SpreadLayoutType;
  isOpeningSpread?: boolean;
  isEndingSpread?: boolean;
  hasChapterDivider?: boolean;
  totalSlotsNeeded: number;
}

export interface SequencingPlanOptions {
  photoCount: number;
  targetPageCount: number;
  theme: DestinationTheme;
  density?: LayoutDensity;
  sequencingMode?: LayoutSequencingMode;
  includeChapterDividers?: boolean;
}

/**
 * Maps theme preferences to prioritized layout choices.
 */
function getPrioritizedLayouts(theme: DestinationTheme, density: LayoutDensity): SpreadLayoutType[] {
  const preferred = theme.layoutPreferences?.preferredSpreadTypes || [];

  const densityDefaults: Record<LayoutDensity, SpreadLayoutType[]> = {
    spacious: ['hero-full-bleed', 'panoramic-hero', 'asymmetric-diptych', 'minimal-single-image'],
    balanced: ['asymmetric-diptych', 'feature-plus-two', 'photo-mosaic', 'scrapbook-composition', 'horizon-triptych', 'hero-full-bleed'],
    dense: ['feature-plus-two', 'photo-mosaic', 'contact-sheet', 'scrapbook-composition', 'horizon-triptych', 'asymmetric-diptych'],
  };

  const pool = [...preferred, ...(densityDefaults[density] || densityDefaults.balanced)];
  // Remove duplicates preserving order
  return Array.from(new Set(pool));
}

/**
 * Plans a visually rhythmic and art-directed sequence of spreads for the album.
 * Enforces non-repetition, destination-awareness, and graceful page count adaptation.
 */
export function planAlbumSequence(options: SequencingPlanOptions): SpreadLayoutPlan[] {
  const {
    photoCount,
    targetPageCount,
    theme,
    density = 'balanced',
    includeChapterDividers = true,
  } = options;

  // Calculate target spread count (each spread has 2 pages)
  let desiredSpreads = Math.max(1, Math.floor(targetPageCount / 2));

  // If photos are very scarce (e.g. 1 to 4 photos), adapt spread count gracefully
  // rather than generating many empty pages
  if (photoCount > 0 && photoCount <= 4 && desiredSpreads > 3) {
    desiredSpreads = Math.max(1, Math.ceil(photoCount / 2));
  }

  const prioritized = getPrioritizedLayouts(theme, density);
  const plans: SpreadLayoutPlan[] = [];

  let lastLeftLayout: SpreadLayoutType | null = null;
  let lastRightLayout: SpreadLayoutType | null = null;

  for (let spreadIdx = 0; spreadIdx < desiredSpreads; spreadIdx++) {
    const isOpening = spreadIdx === 0;
    const isEnding = spreadIdx === desiredSpreads - 1 && desiredSpreads > 1;

    let leftLayout: SpreadLayoutType;
    let rightLayout: SpreadLayoutType;

    // 1. Opening Spread
    if (isOpening) {
      if (includeChapterDividers && photoCount >= 4) {
        leftLayout = 'chapter-divider';
        rightLayout = theme.layoutPreferences?.allowFullBleedHeroes ? 'hero-full-bleed' : 'asymmetric-diptych';
      } else {
        leftLayout = 'minimal-single-image';
        rightLayout = 'hero-full-bleed';
      }
    }
    // 2. Ending Spread
    else if (isEnding) {
      leftLayout = 'asymmetric-diptych';
      rightLayout = 'minimal-single-image';
    }
    // 3. Middle Spreads (Rhythmic Variation)
    else {
      // Pick left layout from prioritized list ensuring it doesn't duplicate immediate predecessor
      const candidateLeft = prioritized.filter((l) => l !== lastRightLayout && l !== lastLeftLayout);
      leftLayout = candidateLeft[(spreadIdx * 2) % (candidateLeft.length || 1)] || 'asymmetric-diptych';

      // Pick right layout ensuring it has different slot density from leftLayout
      const leftBp = getLayoutBlueprint(leftLayout);
      const candidateRight = prioritized.filter((l) => {
        if (l === leftLayout) return false;
        const bp = getLayoutBlueprint(l);
        // If left is multi-photo (slotCount >= 3), prefer a more spacious right page (slotCount <= 2)
        if (leftBp.slotCount >= 3) return bp.slotCount <= 2;
        // If left is single-photo, prefer a multi-photo right page
        if (leftBp.slotCount <= 1) return bp.slotCount >= 2;
        return true;
      });

      rightLayout = candidateRight[(spreadIdx * 3 + 1) % (candidateRight.length || 1)] || 'feature-plus-two';
    }

    lastLeftLayout = leftLayout;
    lastRightLayout = rightLayout;

    const leftSlots = getLayoutBlueprint(leftLayout).slotCount;
    const rightSlots = getLayoutBlueprint(rightLayout).slotCount;

    plans.push({
      spreadIndex: spreadIdx,
      leftLayout,
      rightLayout,
      isOpeningSpread: isOpening,
      isEndingSpread: isEnding,
      hasChapterDivider: leftLayout === 'chapter-divider' || rightLayout === 'chapter-divider',
      totalSlotsNeeded: leftSlots + rightSlots,
    });
  }

  return plans;
}

/**
 * Suggests an editorial caption based on available, honest photo metadata.
 * Does not invent fake stories or places.
 */
export function generateHonestPhotoCaption(
  photoMetadata: {
    fileName: string;
    sceneType?: string;
    timeOfDay?: string;
    dateTimeOriginal?: string;
    cameraModel?: string;
  },
  destination: string
): string | undefined {
  const parts: string[] = [];

  if (photoMetadata.sceneType) {
    const sceneLabel = photoMetadata.sceneType.replace(/-/g, ' ');
    parts.push(sceneLabel.charAt(0).toUpperCase() + sceneLabel.slice(1));
  }

  if (photoMetadata.timeOfDay) {
    const timeLabel = photoMetadata.timeOfDay.replace(/-/g, ' ');
    parts.push(timeLabel);
  }

  if (photoMetadata.dateTimeOriginal) {
    try {
      const d = new Date(photoMetadata.dateTimeOriginal);
      if (!isNaN(d.getTime())) {
        parts.push(d.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' }));
      }
    } catch {
      // Ignore parse failure
    }
  }

  if (parts.length > 0) {
    return `${parts.join(' • ')} — ${destination}`;
  }

  return undefined;
}
