import {
  AlbumPage,
  PageSpread,
  SpreadLayoutType,
  DestinationTheme,
  CuratedPhotoItem,
  AlbumLayoutGenerationOptions,
  LayoutSlot,
  AlbumFormatSpecification,
} from '../../types';
import { getLayoutBlueprint } from './blueprints';
import {
  prepareRankedCandidates,
  selectBestPhotoForSlot,
  ScoredPhotoCandidate,
} from './photoSelector';
import { planAlbumSequence, generateHonestPhotoCaption } from './sequencer';
import { findVacantBackgroundRegion } from './vacantSpace';
import { composePageEditorialCopy } from '../aiDesignIntelligence/pageTextComposer';

/**
 * Calculates page-level safe margins in percentage units based on
 * theme spacing rules and album physical dimensions.
 */
function calculateSafeMargins(
  theme: DestinationTheme,
  isLeftSpread: boolean
): { top: number; bottom: number; left: number; right: number } {
  const top = Math.max(3, Math.min(10, Math.round((theme.spacingRules?.topMarginMm || 15) / 3)));
  const bottom = Math.max(4, Math.min(12, Math.round((theme.spacingRules?.bottomMarginMm || 20) / 3)));

  // Inner margin corresponds to bookbinding spine gutter
  const inner = Math.max(4, Math.min(12, Math.round((theme.spacingRules?.innerMarginMm || 18) / 3)));
  const outer = Math.max(3, Math.min(10, Math.round((theme.spacingRules?.outerMarginMm || 15) / 3)));

  return {
    top,
    bottom,
    left: isLeftSpread ? outer : inner,
    right: isLeftSpread ? inner : outer,
  };
}

/**
 * Generates an AlbumPage from an editorial blueprint with geometric slot coordinates,
 * safe margins, folio typography, and assigned photo.
 */
export function createEditorialPage(
  pageNumber: number,
  isLeftSpread: boolean,
  layoutType: SpreadLayoutType,
  destination: string,
  theme: DestinationTheme,
  candidates: ScoredPhotoCandidate[],
  usedPhotoIds: Set<string>,
  totalPages: number = 16
): AlbumPage {
  const blueprint = getLayoutBlueprint(layoutType);
  const safeMargins = calculateSafeMargins(theme, isLeftSpread);
  const bleedMarginPercent = 1.5; // Standard 1.5% bleed safety

  const pageAssignedPhotos: CuratedPhotoItem[] = [];

  const slots: LayoutSlot[] = blueprint.slots.map((template, idx) => {
    const slotId = `p${pageNumber}-s${idx + 1}-${template.slotSuffix}`;

    const slot: LayoutSlot = {
      slotId,
      xPercent: template.xPercent,
      yPercent: template.yPercent,
      widthPercent: template.widthPercent,
      heightPercent: template.heightPercent,
      targetAspectRatio: template.targetAspectRatio,
      fitMode: template.fitMode || 'cover',
      focalPosition: { x: 0.5, y: 0.5 },
      rotationDeg: template.rotationDeg || 0,
      borderRadius: '0px',
      borderWidthPx: 0,
      borderColor: theme.palette?.accentSecondary || '#E5DDD0',
      zIndex: template.zIndex || 1,
      slotStyle: template.slotStyle || 'clean',
      captionPlacement: template.captionPlacement || 'none',
    };

    // Assign best photo matching slot geometry AND harmonizing with photos already on this page
    const assignedPhoto = selectBestPhotoForSlot(candidates, slot, usedPhotoIds, {
      preferHeroQuality: layoutType === 'hero-full-bleed' || template.slotSuffix === 'lead' || template.slotSuffix === 'feature',
      pageAnchorPhotos: pageAssignedPhotos,
    });

    if (assignedPhoto) {
      slot.assignedPhotoId = assignedPhoto.id;
      usedPhotoIds.add(assignedPhoto.id);
      pageAssignedPhotos.push(assignedPhoto);

      // Always preserve user-edited captions; otherwise generate honest metadata caption when enabled
      if (assignedPhoto.userEditedCaption && assignedPhoto.userCaption) {
        slot.caption = assignedPhoto.userCaption;
        if (!slot.captionPlacement || slot.captionPlacement === 'none') {
          slot.captionPlacement = 'overlay';
        }
      } else if (slot.captionPlacement && slot.captionPlacement !== 'none') {
        slot.caption = generateHonestPhotoCaption(
          {
            fileName: assignedPhoto.fileName,
            sceneType: assignedPhoto.scene?.sceneType,
            timeOfDay: assignedPhoto.scene?.timeOfDay,
            dateTimeOriginal: assignedPhoto.scene?.exifData?.dateTimeOriginal,
            cameraModel: assignedPhoto.scene?.exifData?.cameraModel,
          },
          destination
        );
      }
    }

    return slot;
  });

  const folioText = `FOLIO ${String(pageNumber).padStart(2, '0')} — ${destination.toUpperCase()}`;

  const page: AlbumPage = {
    pageNumber,
    isLeftSpread,
    layoutType,
    slots,
    folioText,
    safeMargins,
    bleedMarginPercent,
  };

  // Add chapter headers or AI scene-aware copy in vacant blurred background regions
  if (blueprint.hasChapterHeader) {
    page.chapterTitle = `${destination}`;
    page.chapterSubtitle = `Chapter Folio • ${theme.name}`;
  }

  if (pageAssignedPhotos.length > 0) {
    const vacant = findVacantBackgroundRegion(slots);
    if (vacant) {
      const aiCopy = composePageEditorialCopy({
        photosOnPage: pageAssignedPhotos,
        destination,
        theme,
        pageNumber,
        totalPages,
      });
      page.pageTitle = aiCopy.pageTitle;
      page.narrativeQuote = aiCopy.narrativeQuote;
    }
  } else if (blueprint.hasNarrativeQuote) {
    page.narrativeQuote = theme.tagline || `Memories gathered in ${destination}.`;
  }

  return page;
}

/**
 * Master Album Layout Generator
 * Transforms real curated photographs into a complete multi-page editorial travel album.
 */
export function generateAlbumLayout(
  photos: CuratedPhotoItem[],
  theme: DestinationTheme,
  formatSpec?: AlbumFormatSpecification,
  options: AlbumLayoutGenerationOptions = {}
): PageSpread[] {
  const targetPageCount = options.targetPageCount || formatSpec?.minPages || 20;
  const destination = theme.destination || 'Voyage';

  // 1. Prepare ranked, deduplicated photo candidates
  const candidates = prepareRankedCandidates(photos);
  const usedPhotoIds = new Set<string>();

  // 2. Plan sequence
  const plans = planAlbumSequence({
    photoCount: candidates.length,
    targetPageCount,
    theme,
    density: options.density || 'balanced',
    sequencingMode: options.sequencingMode || 'chronological',
    includeChapterDividers: options.includeChapterDividers ?? true,
  });

  // 3. Assemble spreads, upgrading qualifying wide landscape hero spreads into
  //    continuous 2-page panoramic spreads when enough photos are available.
  const spreads: PageSpread[] = [];
  let panoramicSpreadsCreated = 0;

  for (const plan of plans) {
    const pageNumLeft = plan.spreadIndex * 2 + 1;
    const pageNumRight = plan.spreadIndex * 2 + 2;

    // Look for an unused wide landscape hero for a continuous 2-page spread
    const canPlacePanoramicDouble =
      candidates.length >= 4 &&
      !plan.isOpeningSpread &&
      !plan.isEndingSpread &&
      panoramicSpreadsCreated < 2 &&
      plan.spreadIndex % 2 === 1;

    const wideHeroCandidate = canPlacePanoramicDouble
      ? candidates.find(
          (c) =>
            !usedPhotoIds.has(c.photo.id) &&
            c.aspectRatio >= 1.35 &&
            c.heroScore >= 75
        )
      : undefined;

    if (wideHeroCandidate) {
      usedPhotoIds.add(wideHeroCandidate.photo.id);
      panoramicSpreadsCreated++;

      const makeHalfPage = (pageNum: number, isLeft: boolean, half: 'left' | 'right'): AlbumPage => ({
        pageNumber: pageNum,
        isLeftSpread: isLeft,
        layoutType: 'hero-full-bleed',
        folioText: `FOLIO ${String(pageNum).padStart(2, '0')} — ${destination.toUpperCase()}`,
        safeMargins: calculateSafeMargins(theme, isLeft),
        bleedMarginPercent: 1.5,
        slots: [
          {
            slotId: `p${pageNum}-s1-panoramic-${half}`,
            xPercent: 0,
            yPercent: 0,
            widthPercent: 100,
            heightPercent: 100,
            targetAspectRatio: 'landscape',
            assignedPhotoId: wideHeroCandidate.photo.id,
            fitMode: 'cover',
            focalPosition: { x: 0.5, y: 0.5 },
            rotationDeg: 0,
            borderRadius: '0px',
            borderWidthPx: 0,
            zIndex: 1,
            slotStyle: 'clean',
            panoramicHalf: half,
            captionPlacement: 'none',
          },
        ],
      });

      spreads.push({
        spreadIndex: plan.spreadIndex,
        leftPage: makeHalfPage(pageNumLeft, true, 'left'),
        rightPage: makeHalfPage(pageNumRight, false, 'right'),
        themeContextId: theme.id,
        isCoverSpread: false,
        isPanoramicDoubleSpread: true,
      });
      continue;
    }

    const totalPlannedPages = plans.length * 2;
    const leftPage = createEditorialPage(
      pageNumLeft,
      true,
      plan.leftLayout,
      destination,
      theme,
      candidates,
      usedPhotoIds,
      totalPlannedPages
    );

    const rightPage = createEditorialPage(
      pageNumRight,
      false,
      plan.rightLayout,
      destination,
      theme,
      candidates,
      usedPhotoIds,
      totalPlannedPages
    );

    // Creatively convert 1 accent slot on multi-photo pages into a subject sticker cutout
    // when the assigned photo is a portrait, food, or detail shot
    const applyAccentSticker = (page: AlbumPage) => {
      if (page.slots.length >= 3 && page.layoutType === 'feature-plus-two') {
        const lastSlot = page.slots[page.slots.length - 1];
        const photo = candidates.find((c) => c.photo.id === lastSlot?.assignedPhotoId)?.photo;
        const st = photo?.scene?.sceneType;
        if (
          lastSlot &&
          photo &&
          (st === 'portrait' || st === 'food-dining' || st === 'macro-detail' || st === 'urban-architecture')
        ) {
          lastSlot.slotStyle = 'sticker-cutout';
          lastSlot.rotationDeg = -2.5;
        }
      }
    };
    applyAccentSticker(leftPage);
    applyAccentSticker(rightPage);

    spreads.push({
      spreadIndex: plan.spreadIndex,
      leftPage,
      rightPage,
      themeContextId: theme.id,
      isCoverSpread: plan.isOpeningSpread,
    });
  }

  return spreads;
}

/**
 * Regenerates the layout for a single page without altering any other spreads or photos.
 */
export function regenerateSinglePageLayout(
  currentSpreads: PageSpread[],
  pageNumber: number,
  newLayoutType: SpreadLayoutType,
  photos: CuratedPhotoItem[],
  theme: DestinationTheme,
  destination: string
): PageSpread[] {
  // Collect currently assigned photo IDs from ALL OTHER pages to preserve uniqueness
  const usedPhotoIds = new Set<string>();
  for (const spread of currentSpreads) {
    for (const slot of spread.leftPage.slots) {
      if (spread.leftPage.pageNumber !== pageNumber && slot.assignedPhotoId) {
        usedPhotoIds.add(slot.assignedPhotoId);
      }
    }
    for (const slot of spread.rightPage.slots) {
      if (spread.rightPage.pageNumber !== pageNumber && slot.assignedPhotoId) {
        usedPhotoIds.add(slot.assignedPhotoId);
      }
    }
  }

  const candidates = prepareRankedCandidates(photos);

  return currentSpreads.map((spread) => {
    if (spread.leftPage.pageNumber === pageNumber) {
      const updatedLeft = createEditorialPage(
        pageNumber,
        true,
        newLayoutType,
        destination,
        theme,
        candidates,
        usedPhotoIds
      );
      updatedLeft.userCustomized = true;
      return { ...spread, leftPage: updatedLeft };
    }

    if (spread.rightPage.pageNumber === pageNumber) {
      const updatedRight = createEditorialPage(
        pageNumber,
        false,
        newLayoutType,
        destination,
        theme,
        candidates,
        usedPhotoIds
      );
      updatedRight.userCustomized = true;
      return { ...spread, rightPage: updatedRight };
    }

    return spread;
  });
}

/**
 * Reassigns or removes a photo from a specific slot in a spread.
 * Non-destructive: Does NOT alter or delete the original photo in the library.
 */
export function updateSlotAssignment(
  currentSpreads: PageSpread[],
  pageNumber: number,
  slotId: string,
  newPhotoId?: string
): PageSpread[] {
  return currentSpreads.map((spread) => {
    const updatePage = (page: AlbumPage): AlbumPage => {
      if (page.pageNumber !== pageNumber) return page;

      const updatedSlots = page.slots.map((s) => {
        if (s.slotId !== slotId) return s;
        return {
          ...s,
          assignedPhotoId: newPhotoId || undefined,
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
 * Backward-compatible helper to create a page from blueprint with empty slots.
 */
export function createPageFromBlueprint(
  pageNumber: number,
  isLeftSpread: boolean,
  layoutType: SpreadLayoutType,
  destinationName: string
): AlbumPage {
  const blueprint = getLayoutBlueprint(layoutType);

  return {
    pageNumber,
    isLeftSpread,
    layoutType,
    folioText: `FOLIO ${String(pageNumber).padStart(2, '0')} — ${destinationName.toUpperCase()}`,
    slots: blueprint.slots.map((s, idx) => ({
      slotId: `p${pageNumber}-s${idx + 1}-${s.slotSuffix}`,
      xPercent: s.xPercent,
      yPercent: s.yPercent,
      widthPercent: s.widthPercent,
      heightPercent: s.heightPercent,
      targetAspectRatio: s.targetAspectRatio,
      fitMode: s.fitMode || 'cover',
      focalPosition: { x: 0.5, y: 0.5 },
      rotationDeg: s.rotationDeg || 0,
      zIndex: s.zIndex || 1,
      slotStyle: s.slotStyle || 'clean',
      captionPlacement: s.captionPlacement || 'none',
    })),
  };
}

/**
 * Backward-compatible initial spread generator.
 */
export function generateInitialSpreads(
  targetPageCount: number,
  destination: string,
  theme: DestinationTheme
): PageSpread[] {
  return generateAlbumLayout([], theme, undefined, {
    targetPageCount,
  });
}
