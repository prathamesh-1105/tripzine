/**
 * Safe Layout Regeneration Engine
 * Protects user-authored layouts, custom captions, and manual positioning from accidental loss.
 */

import { PageSpread, CuratedPhotoItem, DestinationTheme, AlbumLayoutGenerationOptions } from '../../types';
import { RegenerationImpact } from '../../types/studio';
import { generateAlbumLayout } from '../collageLayoutEngine/generator';

/**
 * Assesses the impact of a full album regeneration on user-modified content.
 */
export function analyzeRegenerationImpact(currentSpreads: PageSpread[]): RegenerationImpact {
  const affectedPageNumbers: number[] = [];
  let hasUserCaptions = false;
  let totalPageCount = 0;

  for (const spread of currentSpreads) {
    const pages = [spread.leftPage, spread.rightPage];
    for (const page of pages) {
      totalPageCount++;
      if (page.userCustomized) {
        affectedPageNumbers.push(page.pageNumber);
      }
      for (const slot of page.slots) {
        if (slot.caption) {
          hasUserCaptions = true;
        }
      }
    }
  }

  return {
    customizedPageCount: affectedPageNumbers.length,
    affectedPageNumbers,
    hasUserCaptions,
    totalPageCount,
  };
}

/**
 * Safely executes regeneration, respecting user customization choices.
 */
export function executeSafeRegeneration(
  currentSpreads: PageSpread[],
  photos: CuratedPhotoItem[],
  theme: DestinationTheme,
  options: AlbumLayoutGenerationOptions = {}
): {
  updatedSpreads: PageSpread[];
  preservedCount: number;
} {
  const preserveCustomized = options.preserveUserCustomizedPages ?? true;

  // If preserving customized pages, map them by page number and lock their placed photo IDs
  const customizedPagesMap = new Map<number, PageSpread['leftPage']>();
  const lockedPhotoIds = new Set<string>();
  if (preserveCustomized) {
    for (const spread of currentSpreads) {
      if (spread.leftPage.userCustomized) {
        customizedPagesMap.set(spread.leftPage.pageNumber, spread.leftPage);
        if (spread.leftPage.backgroundPhotoId) lockedPhotoIds.add(spread.leftPage.backgroundPhotoId);
        for (const s of spread.leftPage.slots) {
          if (s.assignedPhotoId) lockedPhotoIds.add(s.assignedPhotoId);
        }
      }
      if (spread.rightPage.userCustomized) {
        customizedPagesMap.set(spread.rightPage.pageNumber, spread.rightPage);
        if (spread.rightPage.backgroundPhotoId) lockedPhotoIds.add(spread.rightPage.backgroundPhotoId);
        for (const s of spread.rightPage.slots) {
          if (s.assignedPhotoId) lockedPhotoIds.add(s.assignedPhotoId);
        }
      }
    }
  }

  // Generate new spreads from layout engine (automatically expanding to cover ALL unique photos)
  const targetPageCount = options.targetPageCount || Math.max(currentSpreads.length * 2, 20);
  const freshlyGenerated = generateAlbumLayout(photos, theme, undefined, {
    ...options,
    targetPageCount,
    lockedPhotoIds,
  });

  if (!preserveCustomized || customizedPagesMap.size === 0) {
    return {
      updatedSpreads: freshlyGenerated,
      preservedCount: 0,
    };
  }

  // Overlay preserved customized pages onto freshly generated spreads
  let preservedCount = 0;
  const mergedSpreads = freshlyGenerated.map((spread) => {
    const leftCustom = customizedPagesMap.get(spread.leftPage.pageNumber);
    const rightCustom = customizedPagesMap.get(spread.rightPage.pageNumber);

    if (leftCustom) preservedCount++;
    if (rightCustom) preservedCount++;

    return {
      ...spread,
      leftPage: leftCustom || spread.leftPage,
      rightPage: rightCustom || spread.rightPage,
    };
  });

  return {
    updatedSpreads: mergedSpreads,
    preservedCount,
  };
}
