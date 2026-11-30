import {
  AlbumPage,
  PageSpread,
  SpreadLayoutType,
  DestinationTheme,
  CuratedPhotoItem,
  AlbumLayoutGenerationOptions,
  LayoutSlot,
  AlbumFormatSpecification,
  DoodleStyle,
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
      if (assignedPhoto.scene?.focalPoint) {
        slot.focalPosition = assignedPhoto.scene.focalPoint;
      } else if (assignedPhoto.scene?.facePresence || assignedPhoto.scene?.sceneType === 'portrait') {
        slot.focalPosition = { x: 0.5, y: 0.34 };
      }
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

  // Pick a fitting subtle aesthetic doodle motif aligned with the theme
  const themeDoodles: DoodleStyle[] =
    theme.destinationCategory === 'coastal' || theme.destinationCategory === 'tropical'
      ? ['sun', 'compass', 'tape', 'postmark']
      : theme.destinationCategory === 'mountain' ||
          theme.destinationCategory === 'countryside' ||
          theme.destinationCategory === 'arctic-glacial'
      ? ['botanical', 'compass', 'tape', 'none']
      : ['postmark', 'tape', 'sun', 'botanical'];

  const doodleAccent: DoodleStyle =
    blueprint.slotCount >= 3 || slots.some((s) => s.slotStyle === 'sticker-cutout')
      ? themeDoodles[pageNumber % themeDoodles.length]
      : 'none';

  const page: AlbumPage = {
    pageNumber,
    isLeftSpread,
    layoutType,
    slots,
    folioText,
    backgroundMode: 'blurred',
    ...(pageAssignedPhotos[0]?.id ? { backgroundPhotoId: pageAssignedPhotos[0].id } : {}),
    doodleAccent,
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
  options: AlbumLayoutGenerationOptions & { lockedPhotoIds?: Set<string> } = {}
): PageSpread[] {
  const targetPageCount = options.targetPageCount || formatSpec?.minPages || 20;
  const destination = theme.destination || 'Voyage';

  // 1. Prepare ranked, deduplicated photo candidates & sort chronologically/by hero when editorial
  const rawCandidates = prepareRankedCandidates(photos);
  const candidates =
    options.sequencingMode === 'chronological'
      ? [...rawCandidates].sort((a, b) => {
          const ta = new Date(a.photo.scene?.exifData?.dateTimeOriginal || a.photo.uploadedAt).getTime();
          const tb = new Date(b.photo.scene?.exifData?.dateTimeOriginal || b.photo.uploadedAt).getTime();
          return ta - tb;
        })
      : rawCandidates;

  const usedPhotoIds = new Set<string>(options.lockedPhotoIds ? Array.from(options.lockedPhotoIds) : []);
  const remainingUnassigned = () => candidates.filter((c) => !usedPhotoIds.has(c.photo.id));

  // 2. Plan initial spread rhythm
  const plans = planAlbumSequence({
    photoCount: candidates.length,
    targetPageCount,
    theme,
    density: options.density || 'balanced',
    sequencingMode: options.sequencingMode || 'chronological',
    includeChapterDividers: options.includeChapterDividers ?? true,
  });

  // Helper to upgrade accent slots into die-cut background-removed subject stickers
  const applyAccentSticker = (page: AlbumPage) => {
    if (page.slots.length >= 3 && (page.layoutType === 'feature-plus-two' || page.layoutType === 'scrapbook-composition')) {
      const lastSlot = page.slots[page.slots.length - 1];
      const photo = lastSlot?.assignedPhotoId
        ? candidates.find((c) => c.photo.id === lastSlot.assignedPhotoId)?.photo
        : undefined;
      const st = photo?.scene?.sceneType;
      if (
        lastSlot &&
        photo &&
        (st === 'portrait' ||
          st === 'food-dining' ||
          st === 'macro-detail' ||
          st === 'urban-architecture' ||
          st === 'cultural-landmark' ||
          photo.scene?.facePresence)
      ) {
        lastSlot.slotStyle = 'sticker-cutout';
        lastSlot.rotationDeg = page.isLeftSpread ? -2.5 : 2.5;
      }
    }
  };

  // Helper to compose an unblurred complete full-bleed hero page with optional overlay sticker/inset
  const tryCreateSharpFullBleedHeroPage = (
    pageNumber: number,
    isLeftSpread: boolean,
    totalPlanned: number
  ): AlbumPage | null => {
    const heroIdx = activePool.findIndex((c) => !usedPhotoIds.has(c.photo.id) && c.heroScore >= 72);
    if (heroIdx === -1) return null;
    const heroCandidate = activePool[heroIdx];
    usedPhotoIds.add(heroCandidate.photo.id);

    const safeMargins = calculateSafeMargins(theme, isLeftSpread);
    const accentSlotPhoto = selectBestPhotoForSlot(
      activePool,
      {
        slotId: `p${pageNumber}-overlay`,
        xPercent: isLeftSpread ? 58 : 6,
        yPercent: 56,
        widthPercent: 34,
        heightPercent: 33,
        targetAspectRatio: 'square',
      },
      usedPhotoIds,
      { pageAnchorPhotos: [heroCandidate.photo] }
    );

    const overlaySlots: LayoutSlot[] = [];
    const pagePhotos = [heroCandidate.photo];
    if (accentSlotPhoto) {
      usedPhotoIds.add(accentSlotPhoto.id);
      pagePhotos.push(accentSlotPhoto);
      const useStickerOverlay =
        accentSlotPhoto.scene?.facePresence ||
        accentSlotPhoto.scene?.sceneType === 'portrait' ||
        accentSlotPhoto.scene?.sceneType === 'food-dining' ||
        accentSlotPhoto.scene?.sceneType === 'macro-detail' ||
        pageNumber % 2 === 0;

      overlaySlots.push({
        slotId: `p${pageNumber}-s1-hero-overlay`,
        xPercent: isLeftSpread ? 59 : 6,
        yPercent: 55,
        widthPercent: 34,
        heightPercent: 33,
        targetAspectRatio: 'square',
        assignedPhotoId: accentSlotPhoto.id,
        fitMode: 'cover',
        focalPosition: accentSlotPhoto.scene?.focalPoint || { x: 0.5, y: 0.5 },
        rotationDeg: isLeftSpread ? 2.2 : -2.2,
        borderRadius: useStickerOverlay ? '0px' : '4px',
        borderWidthPx: 0,
        zIndex: 4,
        slotStyle: useStickerOverlay ? 'sticker-cutout' : 'polaroid',
        captionPlacement: 'none',
      });
    }

    const aiCopy = composePageEditorialCopy({
      photosOnPage: pagePhotos,
      destination,
      theme,
      pageNumber,
      totalPages: totalPlanned,
    });

    return {
      pageNumber,
      isLeftSpread,
      layoutType: 'hero-full-bleed',
      slots: overlaySlots,
      folioText: `FOLIO ${String(pageNumber).padStart(2, '0')} — ${destination.toUpperCase()}`,
      pageTitle: aiCopy.pageTitle,
      narrativeQuote: aiCopy.narrativeQuote,
      backgroundMode: 'full-bleed-hero',
      backgroundPhotoId: heroCandidate.photo.id,
      doodleAccent: pageNumber % 2 === 0 ? 'postmark' : 'sun',
      safeMargins,
      bleedMarginPercent: 1.5,
    };
  };

  // Maintain compact active pool for O(N) layout performance even with 10,000 photos
  let activePool = candidates;
  const prunePoolIfLarge = () => {
    if (activePool.length > 250) {
      activePool = activePool.filter((c) => !usedPhotoIds.has(c.photo.id));
    }
  };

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
      panoramicSpreadsCreated < Math.max(2, Math.floor(candidates.length / 25)) &&
      plan.spreadIndex % 2 === 1;

    const wideHeroCandidate = canPlacePanoramicDouble
      ? activePool.find(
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
            focalPosition: wideHeroCandidate.photo.scene?.focalPoint || { x: 0.5, y: 0.5 },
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
      prunePoolIfLarge();
      continue;
    }

    const totalPlannedPages = Math.max(plans.length * 2, Math.ceil(candidates.length * 0.7));
    const useFullBleedHeroLeft =
      candidates.length >= 6 &&
      !plan.isOpeningSpread &&
      !plan.isEndingSpread &&
      plan.spreadIndex % 3 === 2;

    const leftPage =
      (useFullBleedHeroLeft
        ? tryCreateSharpFullBleedHeroPage(pageNumLeft, true, totalPlannedPages)
        : null) ||
      createEditorialPage(
        pageNumLeft,
        true,
        plan.leftLayout,
        destination,
        theme,
        activePool,
        usedPhotoIds,
        totalPlannedPages
      );

    const rightPage = createEditorialPage(
      pageNumRight,
      false,
      plan.rightLayout,
      destination,
      theme,
      activePool,
      usedPhotoIds,
      totalPlannedPages
    );

    applyAccentSticker(leftPage);
    applyAccentSticker(rightPage);

    spreads.push({
      spreadIndex: plan.spreadIndex,
      leftPage,
      rightPage,
      themeContextId: theme.id,
      isCoverSpread: plan.isOpeningSpread,
    });
    prunePoolIfLarge();
  }

  // 4. GUARANTEE 100% COVERAGE OF ALL UNIQUE INCLUDED PHOTOS (unless strictPageCount is set):
  //    Automatically compose continuation multi-photo spreads until zero unique photos remain unplaced.
  if (!options.strictPageCount) {
    const continuationPairs: Array<[SpreadLayoutType, SpreadLayoutType]> = [
      ['feature-plus-two', 'photo-mosaic'],
      ['scrapbook-composition', 'horizon-triptych'],
      ['photo-mosaic', 'feature-plus-two'],
      ['asymmetric-diptych', 'scrapbook-composition'],
    ];

    let extraIdx = 0;
    while (usedPhotoIds.size < candidates.length) {
      const beforeCount = usedPhotoIds.size;
      const spreadIdx = spreads.length;
      const pageNumLeft = spreadIdx * 2 + 1;
      const pageNumRight = spreadIdx * 2 + 2;
      const remaining = remainingUnassigned();
      if (remaining.length === 0) break;

      const estimatedTotalPages = Math.max(spreads.length * 2 + 2, Math.ceil(candidates.length * 0.65));

      // Occasionally insert a panoramic double spread when plenty of photos remain and a crisp wide shot waits
      const wideHero =
        remaining.length >= 6 && extraIdx % 5 === 2
          ? remaining.find((c) => c.aspectRatio >= 1.4 && c.heroScore >= 72)
          : undefined;

      if (wideHero) {
        usedPhotoIds.add(wideHero.photo.id);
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
              assignedPhotoId: wideHero.photo.id,
              fitMode: 'cover',
              focalPosition: wideHero.photo.scene?.focalPoint || { x: 0.5, y: 0.5 },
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
          spreadIndex: spreadIdx,
          leftPage: makeHalfPage(pageNumLeft, true, 'left'),
          rightPage: makeHalfPage(pageNumRight, false, 'right'),
          themeContextId: theme.id,
          isCoverSpread: false,
          isPanoramicDoubleSpread: true,
        });
        extraIdx++;
        prunePoolIfLarge();
        continue;
      }

      // Pick appropriate layouts based on remaining photo count so we don't leave mostly empty final spreads
      let [leftLayout, rightLayout] = continuationPairs[extraIdx % continuationPairs.length];
      if (remaining.length === 1) {
        leftLayout = 'hero-full-bleed';
        rightLayout = 'minimal-single-image';
      } else if (remaining.length === 2) {
        leftLayout = 'hero-full-bleed';
        rightLayout = 'panoramic-hero';
      } else if (remaining.length === 3) {
        leftLayout = 'asymmetric-diptych';
        rightLayout = 'panoramic-hero';
      } else if (remaining.length >= 24 && options.density === 'dense') {
        leftLayout = 'contact-sheet';
        rightLayout = 'photo-mosaic';
      }

      const leftPage =
        (extraIdx % 3 === 1 && remaining.length >= 4
          ? tryCreateSharpFullBleedHeroPage(pageNumLeft, true, estimatedTotalPages)
          : null) ||
        createEditorialPage(
          pageNumLeft,
          true,
          leftLayout,
          destination,
          theme,
          activePool,
          usedPhotoIds,
          estimatedTotalPages
        );
      const rightPage = createEditorialPage(
        pageNumRight,
        false,
        rightLayout,
        destination,
        theme,
        activePool,
        usedPhotoIds,
        estimatedTotalPages
      );

      applyAccentSticker(leftPage);
      applyAccentSticker(rightPage);

      spreads.push({
        spreadIndex: spreadIdx,
        leftPage,
        rightPage,
        themeContextId: theme.id,
        isCoverSpread: false,
      });

      extraIdx++;
      prunePoolIfLarge();
      if (usedPhotoIds.size === beforeCount) break; // Defensive termination guard
    }
  }

  return spreads;
}

/**
 * Computes exact placement coverage across all eligible (non-duplicate, included) album photos.
 */
export function getPhotoPlacementCoverage(
  photos: CuratedPhotoItem[],
  spreads: PageSpread[]
): {
  totalUniqueEligible: number;
  placedCount: number;
  unplacedPhotoIds: string[];
  duplicatesExcludedCount: number;
} {
  const candidates = prepareRankedCandidates(photos);
  const placedSet = new Set<string>();

  for (const s of spreads) {
    if (s.leftPage?.backgroundPhotoId) placedSet.add(s.leftPage.backgroundPhotoId);
    if (s.rightPage?.backgroundPhotoId) placedSet.add(s.rightPage.backgroundPhotoId);
    for (const sl of s.leftPage?.slots || []) {
      if (sl.assignedPhotoId) placedSet.add(sl.assignedPhotoId);
    }
    for (const sl of s.rightPage?.slots || []) {
      if (sl.assignedPhotoId) placedSet.add(sl.assignedPhotoId);
    }
  }

  const unplacedPhotoIds = candidates
    .filter((c) => !placedSet.has(c.photo.id))
    .map((c) => c.photo.id);

  return {
    totalUniqueEligible: candidates.length,
    placedCount: candidates.length - unplacedPhotoIds.length,
    unplacedPhotoIds,
    duplicatesExcludedCount: Math.max(0, photos.length - candidates.length),
  };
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
