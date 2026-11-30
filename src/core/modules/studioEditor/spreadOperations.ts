/**
 * Studio Spread & Page Operations Engine
 * Direct manipulation of spreads, pages, slot geometries, text elements, and reordering.
 */

import { PageSpread, AlbumPage, LayoutSlot, SpreadLayoutType, DestinationTheme, PageBackgroundMode, DoodleStyle } from '../../types';
import { SlotGeometryUpdate, TextElementUpdate } from '../../types/studio';
import { getLayoutBlueprint } from '../collageLayoutEngine/blueprints';
import { clampPercent, clampFocalCoordinate, normalizeRotation } from './geometryHelpers';

/**
 * Ensures sequential 1-based page numbering across all spreads.
 */
export function renumberAllPages(spreads: PageSpread[], destination: string = 'Voyage'): PageSpread[] {
  return spreads.map((spread, index) => {
    const leftPageNumber = index * 2 + 1;
    const rightPageNumber = index * 2 + 2;

    const updatePageMeta = (page: AlbumPage, newPageNum: number, isLeft: boolean): AlbumPage => ({
      ...page,
      pageNumber: newPageNum,
      isLeftSpread: isLeft,
      folioText: page.folioText || `FOLIO ${String(newPageNum).padStart(2, '0')} — ${destination.toUpperCase()}`,
      slots: page.slots.map((slot, sIdx) => ({
        ...slot,
        slotId: slot.slotId.includes(`p${newPageNum}-`)
          ? slot.slotId
          : `p${newPageNum}-s${sIdx + 1}-${slot.slotId.split('-').pop() || 'slot'}`,
      })),
    });

    return {
      ...spread,
      spreadIndex: index,
      isCoverSpread: index === 0,
      leftPage: updatePageMeta(spread.leftPage, leftPageNumber, true),
      rightPage: updatePageMeta(spread.rightPage, rightPageNumber, false),
    };
  });
}

/**
 * Updates slot geometry, crop, focal position, rotation, and borders.
 */
export function updateSlotGeometry(
  spreads: PageSpread[],
  pageNumber: number,
  slotId: string,
  updates: SlotGeometryUpdate
): PageSpread[] {
  return spreads.map((spread) => {
    const updatePage = (page: AlbumPage): AlbumPage => {
      if (page.pageNumber !== pageNumber) return page;

      const updatedSlots = page.slots.map((slot) => {
        if (slot.slotId !== slotId) return slot;

        return {
          ...slot,
          assignedPhotoId:
            updates.assignedPhotoId !== undefined
              ? updates.assignedPhotoId === null
                ? undefined
                : updates.assignedPhotoId
              : slot.assignedPhotoId,
          xPercent: updates.xPercent !== undefined ? clampPercent(updates.xPercent, 0, 100) : slot.xPercent,
          yPercent: updates.yPercent !== undefined ? clampPercent(updates.yPercent, 0, 100) : slot.yPercent,
          widthPercent: updates.widthPercent !== undefined ? clampPercent(updates.widthPercent, 10, 100) : slot.widthPercent,
          heightPercent: updates.heightPercent !== undefined ? clampPercent(updates.heightPercent, 10, 100) : slot.heightPercent,
          rotationDeg: updates.rotationDeg !== undefined ? normalizeRotation(updates.rotationDeg) : slot.rotationDeg,
          zoomLevel: updates.zoomLevel !== undefined ? Math.max(1.0, Math.min(3.0, updates.zoomLevel)) : slot.zoomLevel,
          focalPosition: updates.focalPosition
            ? {
                x: clampFocalCoordinate(updates.focalPosition.x),
                y: clampFocalCoordinate(updates.focalPosition.y),
              }
            : slot.focalPosition,
          fitMode: updates.fitMode || slot.fitMode,
          borderRadius: updates.borderRadius !== undefined ? updates.borderRadius : slot.borderRadius,
          borderWidthPx: updates.borderWidthPx !== undefined ? updates.borderWidthPx : slot.borderWidthPx,
          borderColor: updates.borderColor !== undefined ? updates.borderColor : slot.borderColor,
          slotStyle: updates.slotStyle || slot.slotStyle,
          caption: updates.caption !== undefined ? updates.caption : slot.caption,
          captionPlacement: updates.captionPlacement || slot.captionPlacement,
          captionAlignment: updates.captionAlignment || slot.captionAlignment,
          captionFontSize: updates.captionFontSize || slot.captionFontSize,
        };
      });

      return {
        ...page,
        slots: updatedSlots,
        userCustomized: true,
      };
    };

    return {
      ...spread,
      leftPage: updatePage(spread.leftPage),
      rightPage: updatePage(spread.rightPage),
    };
  });
}

/**
 * Updates typographic text elements for an individual page.
 */
export function updatePageText(
  spreads: PageSpread[],
  pageNumber: number,
  updates: TextElementUpdate
): PageSpread[] {
  return spreads.map((spread) => {
    const updatePage = (page: AlbumPage): AlbumPage => {
      if (page.pageNumber !== pageNumber) return page;

      return {
        ...page,
        headerText: updates.headerText !== undefined ? updates.headerText : page.headerText,
        folioText: updates.folioText !== undefined ? updates.folioText : page.folioText,
        chapterTitle: updates.chapterTitle !== undefined ? updates.chapterTitle : page.chapterTitle,
        chapterSubtitle: updates.chapterSubtitle !== undefined ? updates.chapterSubtitle : page.chapterSubtitle,
        narrativeQuote: updates.narrativeQuote !== undefined ? updates.narrativeQuote : page.narrativeQuote,
        pageTitle: updates.pageTitle !== undefined ? updates.pageTitle : page.pageTitle,
        pageNotes: updates.pageNotes !== undefined ? updates.pageNotes : page.pageNotes,
        userCustomized: true,
      };
    };

    return {
      ...spread,
      leftPage: updatePage(spread.leftPage),
      rightPage: updatePage(spread.rightPage),
    };
  });
}

/**
 * Overrides or resets the background tint of a specific page.
 */
export function updatePageBackground(
  spreads: PageSpread[],
  pageNumber: number,
  bgOverride: string | undefined,
  extra?: {
    backgroundMode?: PageBackgroundMode;
    backgroundPhotoId?: string | null;
    doodleAccent?: DoodleStyle;
  }
): PageSpread[] {
  return spreads.map((spread) => {
    const updatePage = (page: AlbumPage): AlbumPage => {
      if (page.pageNumber !== pageNumber) return page;

      return {
        ...page,
        pageBackgroundOverride: bgOverride,
        backgroundMode: extra?.backgroundMode ?? page.backgroundMode,
        backgroundPhotoId:
          extra?.backgroundPhotoId !== undefined
            ? extra.backgroundPhotoId === null
              ? undefined
              : extra.backgroundPhotoId
            : page.backgroundPhotoId,
        doodleAccent: extra?.doodleAccent ?? page.doodleAccent,
        userCustomized: true,
      };
    };

    return {
      ...spread,
      leftPage: updatePage(spread.leftPage),
      rightPage: updatePage(spread.rightPage),
    };
  });
}

/**
 * Duplicates a spread, placing it immediately after the original.
 */
export function duplicateSpread(
  spreads: PageSpread[],
  spreadIndex: number,
  destination: string = 'Voyage'
): PageSpread[] {
  if (spreadIndex < 0 || spreadIndex >= spreads.length) return spreads;

  const original = spreads[spreadIndex];
  const duplicated: PageSpread = {
    ...JSON.parse(JSON.stringify(original)),
    spreadIndex: spreadIndex + 1,
    isCoverSpread: false,
    leftPage: {
      ...JSON.parse(JSON.stringify(original.leftPage)),
      userCustomized: true,
    },
    rightPage: {
      ...JSON.parse(JSON.stringify(original.rightPage)),
      userCustomized: true,
    },
  };

  const updatedSpreads = [...spreads];
  updatedSpreads.splice(spreadIndex + 1, 0, duplicated);

  return renumberAllPages(updatedSpreads, destination);
}

/**
 * Deletes a spread from the album (ensuring at least one spread remains).
 */
export function deleteSpread(
  spreads: PageSpread[],
  spreadIndex: number,
  destination: string = 'Voyage'
): PageSpread[] {
  if (spreads.length <= 1) return spreads; // Do not delete the last spread
  if (spreadIndex < 0 || spreadIndex >= spreads.length) return spreads;

  const updatedSpreads = spreads.filter((_, idx) => idx !== spreadIndex);
  return renumberAllPages(updatedSpreads, destination);
}

/**
 * Reorders a spread to a new position in the album.
 */
export function reorderSpread(
  spreads: PageSpread[],
  fromIndex: number,
  toIndex: number,
  destination: string = 'Voyage'
): PageSpread[] {
  if (fromIndex === toIndex) return spreads;
  if (fromIndex < 0 || fromIndex >= spreads.length) return spreads;
  if (toIndex < 0 || toIndex >= spreads.length) return spreads;

  const result = [...spreads];
  const [removed] = result.splice(fromIndex, 1);
  result.splice(toIndex, 0, removed);

  return renumberAllPages(result, destination);
}

/**
 * Switches the layout archetype of an individual page, carrying over existing photos.
 */
export function switchPageLayout(
  spreads: PageSpread[],
  pageNumber: number,
  newLayoutType: SpreadLayoutType
): PageSpread[] {
  const blueprint = getLayoutBlueprint(newLayoutType);

  return spreads.map((spread) => {
    const updatePage = (page: AlbumPage): AlbumPage => {
      if (page.pageNumber !== pageNumber) return page;

      // Extract existing assigned photos to carry forward
      const existingPhotoIds = page.slots
        .map((s) => s.assignedPhotoId)
        .filter((id): id is string => Boolean(id));

      const newSlots: LayoutSlot[] = blueprint.slots.map((bSlot, idx) => {
        const carriedPhotoId = existingPhotoIds[idx] || undefined;
        return {
          slotId: `p${pageNumber}-s${idx + 1}-${bSlot.slotSuffix}`,
          xPercent: bSlot.xPercent,
          yPercent: bSlot.yPercent,
          widthPercent: bSlot.widthPercent,
          heightPercent: bSlot.heightPercent,
          targetAspectRatio: bSlot.targetAspectRatio,
          assignedPhotoId: carriedPhotoId,
          fitMode: bSlot.fitMode || 'cover',
          focalPosition: { x: 0.5, y: 0.5 },
          rotationDeg: bSlot.rotationDeg || 0,
          zIndex: bSlot.zIndex || 1,
          captionPlacement: bSlot.captionPlacement || 'none',
          zoomLevel: 1.0,
        };
      });

      return {
        ...page,
        layoutType: newLayoutType,
        slots: newSlots,
        userCustomized: true,
      };
    };

    return {
      ...spread,
      leftPage: updatePage(spread.leftPage),
      rightPage: updatePage(spread.rightPage),
    };
  });
}

/**
 * Appends or inserts a new spread into the album.
 */
export function addNewSpread(
  spreads: PageSpread[],
  afterIndex: number,
  leftLayout: SpreadLayoutType = 'minimal-single-image',
  rightLayout: SpreadLayoutType = 'asymmetric-diptych',
  destination: string = 'Voyage',
  theme?: DestinationTheme
): PageSpread[] {
  const leftBlueprint = getLayoutBlueprint(leftLayout);
  const rightBlueprint = getLayoutBlueprint(rightLayout);

  const newSpread: PageSpread = {
    spreadIndex: afterIndex + 1,
    isCoverSpread: false,
    themeContextId: theme?.id,
    leftPage: {
      pageNumber: 0,
      isLeftSpread: true,
      layoutType: leftLayout,
      userCustomized: true,
      slots: leftBlueprint.slots.map((s, idx) => ({
        slotId: `new-l-s${idx + 1}`,
        xPercent: s.xPercent,
        yPercent: s.yPercent,
        widthPercent: s.widthPercent,
        heightPercent: s.heightPercent,
        targetAspectRatio: s.targetAspectRatio,
        fitMode: s.fitMode || 'cover',
        focalPosition: { x: 0.5, y: 0.5 },
        rotationDeg: s.rotationDeg || 0,
        zIndex: s.zIndex || 1,
        captionPlacement: s.captionPlacement || 'none',
        zoomLevel: 1.0,
      })),
    },
    rightPage: {
      pageNumber: 0,
      isLeftSpread: false,
      layoutType: rightLayout,
      userCustomized: true,
      slots: rightBlueprint.slots.map((s, idx) => ({
        slotId: `new-r-s${idx + 1}`,
        xPercent: s.xPercent,
        yPercent: s.yPercent,
        widthPercent: s.widthPercent,
        heightPercent: s.heightPercent,
        targetAspectRatio: s.targetAspectRatio,
        fitMode: s.fitMode || 'cover',
        focalPosition: { x: 0.5, y: 0.5 },
        rotationDeg: s.rotationDeg || 0,
        zIndex: s.zIndex || 1,
        captionPlacement: s.captionPlacement || 'none',
        zoomLevel: 1.0,
      })),
    },
  };

  const updatedSpreads = [...spreads];
  const insertPos = Math.max(0, Math.min(spreads.length, afterIndex + 1));
  updatedSpreads.splice(insertPos, 0, newSpread);

  return renumberAllPages(updatedSpreads, destination);
}

/**
 * Assigns or replaces a photograph within an existing layout slot.
 */
export function replaceSlotPhoto(
  spreads: PageSpread[],
  pageNumber: number,
  slotId: string,
  newPhotoId: string
): PageSpread[] {
  return updateSlotGeometry(spreads, pageNumber, slotId, { assignedPhotoId: newPhotoId });
}

/**
 * Removes a photo assignment from a slot without deleting the underlying photo.
 */
export function removeSlotPhoto(
  spreads: PageSpread[],
  pageNumber: number,
  slotId: string
): PageSpread[] {
  return updateSlotGeometry(spreads, pageNumber, slotId, { assignedPhotoId: null });
}
