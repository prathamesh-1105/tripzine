import { describe, it } from 'node:test';
import assert from 'node:assert/strict';

import {
  generateAlbumLayout,
  regenerateSinglePageLayout,
  updateSlotAssignment,
  getLayoutBlueprint,
  CORE_LAYOUT_TYPES,
  filterEligiblePhotos,
  deduplicatePhotoPool,
  planAlbumSequence,
  generateHonestPhotoCaption,
  calculatePhotoHarmonyScore,
  selectBestCoverPhoto,
  findVacantBackgroundRegion,
  getPhotoPlacementCoverage,
} from '../modules/collageLayoutEngine';
import { resolveDestinationTheme } from '../modules/destinationThemeEngine';
import { STANDARD_ALBUM_FORMATS } from '../modules/printExportEngine';
import { CuratedPhotoItem } from '../types';

// Deterministic test fixture library of travel photographs
function createTestPhotoLibrary(): CuratedPhotoItem[] {
  return [
    {
      id: 'photo-1-hero-landscape',
      fileName: 'cliffside_vista.jpg',
      fileSizeBytes: 4200000,
      mimeType: 'image/jpeg',
      previewUrl: 'https://images.unsplash.com/photo-1533105079780-92b9be482077',
      uploadedAt: '2026-06-12T10:00:00Z',
      exactHash: { method: 'SHA-256', hashHex: 'aaaa1111bbbb2222', byteSize: 4200000 },
      quality: {
        width: 3840,
        height: 2560,
        aspectRatio: 1.5,
        megapixelCount: 9.8,
        sharpnessScore: 95,
        exposureScore: 92,
        resolutionAdequacy: 'print-ready-300dpi',
        compositionScore: 94,
        overallQualityGrade: 'exhibition',
        qualityFlags: ['optimal_sharpness'],
      },
      scene: {
        dominantColors: ['#2B5B75', '#D29C6D'],
        sceneType: 'coastal',
        timeOfDay: 'golden-hour',
        subjectClassification: 'landscape',
        exifData: {
          dateTimeOriginal: '2026-06-12T18:30:00Z',
          cameraModel: 'Leica Q2',
        },
      },
      curationDecision: {
        status: 'included',
        userOverride: false,
        isRepresentative: true,
      },
    },
    {
      id: 'photo-2-portrait-street',
      fileName: 'cobblestone_lane.jpg',
      fileSizeBytes: 3800000,
      mimeType: 'image/jpeg',
      previewUrl: 'https://images.unsplash.com/photo-1516483638261-f4dbaf036963',
      uploadedAt: '2026-06-12T11:00:00Z',
      exactHash: { method: 'SHA-256', hashHex: 'cccc3333dddd4444', byteSize: 3800000 },
      quality: {
        width: 2400,
        height: 3600,
        aspectRatio: 0.667,
        megapixelCount: 8.6,
        sharpnessScore: 92,
        exposureScore: 89,
        resolutionAdequacy: 'print-ready-300dpi',
        compositionScore: 90,
        overallQualityGrade: 'exhibition',
        qualityFlags: ['optimal_sharpness'],
      },
      scene: {
        dominantColors: ['#EAE0D5', '#3A6D88'],
        sceneType: 'urban-architecture',
        timeOfDay: 'midday-sun',
        subjectClassification: 'architectural',
      },
      curationDecision: {
        status: 'included',
        userOverride: false,
        isRepresentative: true,
      },
    },
    {
      id: 'photo-3-soft-excluded-duplicate',
      fileName: 'cliffside_vista_copy.jpg',
      fileSizeBytes: 4200000,
      mimeType: 'image/jpeg',
      previewUrl: 'https://images.unsplash.com/photo-1533105079780-92b9be482077',
      uploadedAt: '2026-06-12T10:01:00Z',
      exactHash: { method: 'SHA-256', hashHex: 'aaaa1111bbbb2222', byteSize: 4200000 },
      curationDecision: {
        status: 'soft-excluded',
        exclusionReason: 'exact-duplicate-copy',
        userOverride: false,
      },
      duplicateClusterId: 'cluster-exact-cliffside',
    },
    {
      id: 'photo-4-user-restored-burst',
      fileName: 'terrace_toast.jpg',
      fileSizeBytes: 3500000,
      mimeType: 'image/jpeg',
      previewUrl: 'https://images.unsplash.com/photo-1520250497591-112f2f40a3f4',
      uploadedAt: '2026-06-12T12:00:00Z',
      quality: {
        width: 3000,
        height: 2000,
        aspectRatio: 1.5,
        megapixelCount: 6.0,
        sharpnessScore: 88,
        exposureScore: 85,
        resolutionAdequacy: 'print-ready-300dpi',
        compositionScore: 86,
        overallQualityGrade: 'standard',
        qualityFlags: [],
      },
      curationDecision: {
        status: 'included',
        userOverride: true, // Deliberately restored by user
      },
      duplicateClusterId: 'cluster-burst-terrace',
    },
    {
      id: 'photo-5-user-manually-excluded',
      fileName: 'blurry_footsteps.jpg',
      fileSizeBytes: 2100000,
      mimeType: 'image/jpeg',
      previewUrl: 'https://images.unsplash.com/photo-1507525428034-b723cf961d3e',
      uploadedAt: '2026-06-12T13:00:00Z',
      quality: {
        width: 1920,
        height: 1080,
        aspectRatio: 1.77,
        megapixelCount: 2.1,
        sharpnessScore: 32,
        exposureScore: 40,
        resolutionAdequacy: 'low-resolution-warning',
        compositionScore: 35,
        overallQualityGrade: 'suboptimal',
        qualityFlags: ['motion_blur_detected'],
      },
      curationDecision: {
        status: 'soft-excluded',
        exclusionReason: 'user-manual-exclusion',
        userOverride: true, // Deliberately excluded by user
      },
    },
    {
      id: 'photo-6-panoramic-vista',
      fileName: 'horizon_coastline.jpg',
      fileSizeBytes: 5100000,
      mimeType: 'image/jpeg',
      previewUrl: 'https://images.unsplash.com/photo-1506744038136-46273834b3fb',
      uploadedAt: '2026-06-12T14:00:00Z',
      quality: {
        width: 4200,
        height: 1800,
        aspectRatio: 2.33,
        megapixelCount: 7.5,
        sharpnessScore: 94,
        exposureScore: 91,
        resolutionAdequacy: 'print-ready-300dpi',
        compositionScore: 92,
        overallQualityGrade: 'exhibition',
        qualityFlags: ['optimal_sharpness'],
      },
      scene: {
        dominantColors: ['#3A6D88', '#F9F8F5'],
        sceneType: 'coastal',
        timeOfDay: 'golden-hour',
      },
      curationDecision: {
        status: 'included',
        userOverride: false,
      },
    },
    {
      id: 'photo-7-square-detail',
      fileName: 'lemon_grove_doorway.jpg',
      fileSizeBytes: 2900000,
      mimeType: 'image/jpeg',
      previewUrl: 'https://images.unsplash.com/photo-1507525428034-b723cf961d3e',
      uploadedAt: '2026-06-12T15:00:00Z',
      quality: {
        width: 2400,
        height: 2400,
        aspectRatio: 1.0,
        megapixelCount: 5.76,
        sharpnessScore: 89,
        exposureScore: 88,
        resolutionAdequacy: 'print-ready-300dpi',
        compositionScore: 87,
        overallQualityGrade: 'standard',
        qualityFlags: [],
      },
      curationDecision: {
        status: 'included',
        userOverride: false,
      },
    },
  ];
}

describe('Step 4 Intelligent Editorial Collage and Album Layout Engine Tests', () => {
  const alibaugTheme = resolveDestinationTheme('Alibaug', 'coastal-escape');
  const parisTheme = resolveDestinationTheme('Paris', 'romantic');
  const square10x10Format = STANDARD_ALBUM_FORMATS['grand-square-10x10'];

  // Test 1: Excluded photos do not appear in generated pages by default
  it('1. Excluded photos do not appear in generated pages by default', () => {
    const photos = createTestPhotoLibrary();
    const spreads = generateAlbumLayout(photos, alibaugTheme, square10x10Format, {
      targetPageCount: 8,
    });

    const assignedPhotoIds = new Set<string>();
    for (const spread of spreads) {
      for (const slot of spread.leftPage.slots) {
        if (slot.assignedPhotoId) assignedPhotoIds.add(slot.assignedPhotoId);
      }
      for (const slot of spread.rightPage.slots) {
        if (slot.assignedPhotoId) assignedPhotoIds.add(slot.assignedPhotoId);
      }
    }

    // photo-3 is a soft-excluded duplicate copy
    assert.strictEqual(
      assignedPhotoIds.has('photo-3-soft-excluded-duplicate'),
      false,
      'Soft-excluded duplicate copy must not appear in any layout slot'
    );

    // photo-5 is user-manually excluded
    assert.strictEqual(
      assignedPhotoIds.has('photo-5-user-manually-excluded'),
      false,
      'Manually excluded photo must not appear in any layout slot'
    );
  });

  // Test 2: Manually included photos remain eligible
  it('2. Manually included photos remain eligible', () => {
    const photos = createTestPhotoLibrary();
    const eligible = filterEligiblePhotos(photos);

    // photo-4 was in a burst cluster but user explicitly set userOverride: true and status: included
    const foundPhoto4 = eligible.find((p) => p.id === 'photo-4-user-restored-burst');
    assert.ok(foundPhoto4, 'Manually included photos must remain in the eligible photo pool');
    assert.strictEqual(foundPhoto4.curationDecision.status, 'included');
  });

  // Test 3: Duplicate photographs are not repeatedly placed without justification
  it('3. Duplicate photographs are not repeatedly placed without justification', () => {
    const photos = createTestPhotoLibrary();
    const deduplicated = deduplicatePhotoPool(photos);

    // Verify exact duplicate photo-3 was stripped out during deduplication
    assert.strictEqual(
      deduplicated.some((p) => p.id === 'photo-3-soft-excluded-duplicate'),
      false,
      'Duplicate candidates must be pruned before slot allocation'
    );
  });

  // Test 4: Every placement references an existing photo
  it('4. Every placement references an existing photo in the library', () => {
    const photos = createTestPhotoLibrary();
    const photoIdSet = new Set(photos.map((p) => p.id));
    const spreads = generateAlbumLayout(photos, alibaugTheme, square10x10Format, {
      targetPageCount: 8,
    });

    for (const spread of spreads) {
      for (const slot of [...spread.leftPage.slots, ...spread.rightPage.slots]) {
        if (slot.assignedPhotoId) {
          assert.ok(
            photoIdSet.has(slot.assignedPhotoId),
            `Slot assigned photo ID "${slot.assignedPhotoId}" must exist in the library`
          );
        }
      }
    }
  });

  // Test 5: Placement coordinates are valid
  it('5. Placement coordinates are strictly within normalized bounds (0 to 100%)', () => {
    for (const layoutType of CORE_LAYOUT_TYPES) {
      const blueprint = getLayoutBlueprint(layoutType);
      for (const slot of blueprint.slots) {
        assert.ok(slot.xPercent >= 0, `xPercent (${slot.xPercent}) must be >= 0 in ${layoutType}`);
        assert.ok(slot.yPercent >= 0, `yPercent (${slot.yPercent}) must be >= 0 in ${layoutType}`);
        assert.ok(slot.widthPercent > 0, `widthPercent must be > 0 in ${layoutType}`);
        assert.ok(slot.heightPercent > 0, `heightPercent must be > 0 in ${layoutType}`);
        assert.ok(
          slot.xPercent + slot.widthPercent <= 100.01,
          `xPercent + widthPercent (${slot.xPercent + slot.widthPercent}) exceeds 100% in ${layoutType}`
        );
        assert.ok(
          slot.yPercent + slot.heightPercent <= 100.01,
          `yPercent + heightPercent (${slot.yPercent + slot.heightPercent}) exceeds 100% in ${layoutType}`
        );
      }
    }
  });

  // Test 6: Safe margins and page boundaries are respected
  it('6. Safe margins and page boundaries are computed and respected', () => {
    const photos = createTestPhotoLibrary();
    const spreads = generateAlbumLayout(photos, alibaugTheme, square10x10Format, {
      targetPageCount: 6,
    });

    for (const spread of spreads) {
      for (const page of [spread.leftPage, spread.rightPage]) {
        assert.ok(page.safeMargins, 'AlbumPage must include safe margins');
        assert.ok(page.safeMargins.top > 0, 'Top margin must be > 0');
        assert.ok(page.safeMargins.bottom > 0, 'Bottom margin must be > 0');
        assert.ok(page.safeMargins.left > 0, 'Left margin must be > 0');
        assert.ok(page.safeMargins.right > 0, 'Right margin must be > 0');
        assert.ok(page.bleedMarginPercent !== undefined && page.bleedMarginPercent > 0, 'Bleed must be defined');
      }
    }
  });

  // Test 7: The selected page dimensions are preserved
  it('7. The selected page dimensions and physical formats are preserved', () => {
    const photos = createTestPhotoLibrary();
    const spreads = generateAlbumLayout(photos, alibaugTheme, square10x10Format, {
      targetPageCount: 10,
    });

    // 10 pages requested = 5 spreads
    assert.strictEqual(spreads.length, 5, 'Target page count of 10 must yield 5 spreads');
    assert.strictEqual(square10x10Format.dimensions.widthInches, 10);
    assert.strictEqual(square10x10Format.dimensions.heightInches, 10);
  });

  // Test 8: Image crop modes and focal positions are valid
  it('8. Image crop modes and focal positions are valid', () => {
    const photos = createTestPhotoLibrary();
    const spreads = generateAlbumLayout(photos, alibaugTheme, square10x10Format, {
      targetPageCount: 6,
    });

    for (const spread of spreads) {
      for (const slot of [...spread.leftPage.slots, ...spread.rightPage.slots]) {
        assert.ok(
          slot.fitMode === 'cover' || slot.fitMode === 'contain',
          `fitMode must be 'cover' or 'contain', received: ${slot.fitMode}`
        );
        if (slot.focalPosition) {
          assert.ok(slot.focalPosition.x >= 0 && slot.focalPosition.x <= 1, 'Focal x must be in [0, 1]');
          assert.ok(slot.focalPosition.y >= 0 && slot.focalPosition.y <= 1, 'Focal y must be in [0, 1]');
        }
      }
    }
  });

  // Test 9: Different destination themes influence layout decisions
  it('9. Different destination themes influence layout decisions and preferred spreads', () => {
    const photos = createTestPhotoLibrary();
    const planAlibaug = planAlbumSequence({
      photoCount: photos.length,
      targetPageCount: 8,
      theme: alibaugTheme,
      density: 'spacious',
    });

    const planParis = planAlbumSequence({
      photoCount: photos.length,
      targetPageCount: 8,
      theme: parisTheme,
      density: 'balanced',
    });

    assert.ok(planAlibaug.length > 0);
    assert.ok(planParis.length > 0);

    // Verify themes influence layout rhythm
    const alibaugLayouts = planAlibaug.map((p) => `${p.leftLayout}+${p.rightLayout}`);
    const parisLayouts = planParis.map((p) => `${p.leftLayout}+${p.rightLayout}`);

    assert.notDeepStrictEqual(
      alibaugLayouts,
      parisLayouts,
      'Alibaug (coastal airy) and Paris (romantic editorial) must generate distinct layout sequences'
    );
  });

  // Test 10: The same inputs generate deterministic layouts
  it('10. The same inputs generate deterministic layouts across independent runs', () => {
    const photos = createTestPhotoLibrary();

    const runA = generateAlbumLayout(photos, alibaugTheme, square10x10Format, {
      targetPageCount: 8,
      sequencingMode: 'chronological',
    });

    const runB = generateAlbumLayout(photos, alibaugTheme, square10x10Format, {
      targetPageCount: 8,
      sequencingMode: 'chronological',
    });

    assert.strictEqual(runA.length, runB.length, 'Spread counts must be identical');

    for (let i = 0; i < runA.length; i++) {
      assert.strictEqual(runA[i].leftPage.layoutType, runB[i].leftPage.layoutType);
      assert.strictEqual(runA[i].rightPage.layoutType, runB[i].rightPage.layoutType);
      assert.strictEqual(runA[i].leftPage.slots.length, runB[i].leftPage.slots.length);
      assert.strictEqual(runA[i].rightPage.slots.length, runB[i].rightPage.slots.length);

      // Verify slot photo assignments match deterministically
      for (let s = 0; s < runA[i].leftPage.slots.length; s++) {
        assert.strictEqual(
          runA[i].leftPage.slots[s].assignedPhotoId,
          runB[i].leftPage.slots[s].assignedPhotoId
        );
      }
    }
  });

  // Test 11: The engine does not invent photo metadata
  it('11. The engine does not invent photo metadata or fictitious stories', () => {
    const emptyMeta = { fileName: 'IMG_001.JPG' };
    const caption1 = generateHonestPhotoCaption(emptyMeta, 'Alibaug');
    assert.strictEqual(caption1, undefined, 'Empty metadata must yield undefined caption, not fake prose');

    const realMeta = {
      fileName: 'cliff.jpg',
      sceneType: 'coastal',
      timeOfDay: 'golden-hour',
      dateTimeOriginal: '2026-06-12T18:30:00Z',
    };
    const caption2 = generateHonestPhotoCaption(realMeta, 'Amalfi');
    assert.ok(caption2?.includes('Coastal'), 'Must reflect real scene type');
    assert.ok(caption2?.includes('golden hour'), 'Must reflect real time of day');
    assert.ok(caption2?.includes('Amalfi'), 'Must append real destination');
  });

  // Test 12: Regenerating one page does not unexpectedly erase the rest of the album
  it('12. Regenerating one page does not unexpectedly erase the rest of the album', () => {
    const photos = createTestPhotoLibrary();
    const spreads = generateAlbumLayout(photos, alibaugTheme, square10x10Format, {
      targetPageCount: 6,
    });

    const page2OriginalLayout = spreads[0].rightPage.layoutType;
    const page4OriginalLayout = spreads[1].rightPage.layoutType;

    // Regenerate page 3 to 'horizon-triptych'
    const updatedSpreads = regenerateSinglePageLayout(
      spreads,
      3,
      'horizon-triptych',
      photos,
      alibaugTheme,
      'Alibaug'
    );

    // Page 3 should now have horizon-triptych layout
    assert.strictEqual(updatedSpreads[1].leftPage.layoutType, 'horizon-triptych');
    assert.strictEqual(updatedSpreads[1].leftPage.userCustomized, true);

    // Page 2 and Page 4 must remain untouched
    assert.strictEqual(updatedSpreads[0].rightPage.layoutType, page2OriginalLayout);
    assert.strictEqual(updatedSpreads[1].rightPage.layoutType, page4OriginalLayout);
  });

  // Test 13: User-selected layouts and slot assignments are preserved
  it('13. User-selected slot modifications preserve project integrity', () => {
    const photos = createTestPhotoLibrary();
    const spreads = generateAlbumLayout(photos, alibaugTheme, square10x10Format, {
      targetPageCount: 6,
    });

    const targetSlotId = spreads[0].leftPage.slots[0].slotId;

    // Reassign slot to a specific photo
    const modified = updateSlotAssignment(spreads, 1, targetSlotId, 'photo-2-portrait-street');
    assert.strictEqual(modified[0].leftPage.slots[0].assignedPhotoId, 'photo-2-portrait-street');

    // Remove photo from slot
    const cleared = updateSlotAssignment(modified, 1, targetSlotId, undefined);
    assert.strictEqual(cleared[0].leftPage.slots[0].assignedPhotoId, undefined);

    // Original library photos remain completely untouched
    assert.strictEqual(photos.length, 7, 'Original photo collection must not be modified or deleted');
  });

  // Test 14: Insufficient photo counts produce graceful results
  it('14. Insufficient photo counts produce graceful results without silent duplication', () => {
    // Zero photos
    const emptySpreads = generateAlbumLayout([], alibaugTheme, square10x10Format, {
      targetPageCount: 4,
    });
    assert.ok(emptySpreads.length > 0, 'Must produce valid spreads even with zero photos');
    for (const spread of emptySpreads) {
      for (const slot of [...spread.leftPage.slots, ...spread.rightPage.slots]) {
        assert.strictEqual(slot.assignedPhotoId, undefined, 'Slots must be empty, not crashed');
      }
    }

    // Only 1 photo
    const singlePhoto = [createTestPhotoLibrary()[0]];
    const singleSpreads = generateAlbumLayout(singlePhoto, alibaugTheme, square10x10Format, {
      targetPageCount: 8,
    });

    let assignedCount = 0;
    for (const spread of singleSpreads) {
      for (const slot of [...spread.leftPage.slots, ...spread.rightPage.slots]) {
        if (slot.assignedPhotoId === singlePhoto[0].id) {
          assignedCount++;
        }
      }
    }

    // Must NOT silently duplicate the single photo into all 15+ slots
    assert.strictEqual(
      assignedCount,
      1,
      'Single photo must be placed intentionally once, not silently cloned across every slot'
    );
  });

  // Test 15: AI Harmony Scoring pairs visually matching photos together on the same page
  it('15. Visual harmony scorer favors chromatically and atmospherically matching photos for merging', () => {
    const warmSunsetA: CuratedPhotoItem = {
      id: 'h-warm-1',
      fileName: 'sunset_cliff.jpg',
      fileSizeBytes: 3000000,
      mimeType: 'image/jpeg',
      previewUrl: 'data:image/jpeg;base64,',
      uploadedAt: '2026-06-12T18:10:00Z',
      scene: {
        dominantColors: ['#D29C6D', '#8F4832', '#F5E5D0'],
        sceneType: 'coastal',
        timeOfDay: 'golden-hour',
      },
      curationDecision: { status: 'included', userOverride: false },
    };

    const warmSunsetDetail: CuratedPhotoItem = {
      id: 'h-warm-2',
      fileName: 'sunset_cafe.jpg',
      fileSizeBytes: 2800000,
      mimeType: 'image/jpeg',
      previewUrl: 'data:image/jpeg;base64,',
      uploadedAt: '2026-06-12T18:40:00Z',
      scene: {
        dominantColors: ['#D49B6A', '#924A34', '#FAF0E2'],
        sceneType: 'food-dining',
        timeOfDay: 'golden-hour',
      },
      curationDecision: { status: 'included', userOverride: false },
    };

    const coldSnowNight: CuratedPhotoItem = {
      id: 'h-cold-1',
      fileName: 'glacier_night.jpg',
      fileSizeBytes: 2800000,
      mimeType: 'image/jpeg',
      previewUrl: 'data:image/jpeg;base64,',
      uploadedAt: '2026-01-05T23:00:00Z',
      scene: {
        dominantColors: ['#0F2038', '#1C3F60', '#8CA8C8'],
        sceneType: 'mountain',
        timeOfDay: 'night',
      },
      curationDecision: { status: 'included', userOverride: false },
    };

    const warmMatchScore = calculatePhotoHarmonyScore(warmSunsetA, warmSunsetDetail);
    const mismatchScore = calculatePhotoHarmonyScore(warmSunsetA, coldSnowNight);

    assert.ok(
      warmMatchScore > mismatchScore + 25,
      `Expected harmonious warm pair (${warmMatchScore}) to score much higher than mismatched pair (${mismatchScore})`
    );
  });

  // Test 16: Smart AI Cover Selection & Continuous 2-Page Panoramic Spreads
  it('16. AI selects the strongest cover photo and creates a 2-page panoramic landscape spread for wide heroes', () => {
    const photos = createTestPhotoLibrary();
    const bestCover = selectBestCoverPhoto(photos);
    assert.ok(bestCover, 'selectBestCoverPhoto must return a valid cover photo');
    assert.notStrictEqual(bestCover.id, 'photo-3-soft-excluded-duplicate');
    assert.notStrictEqual(bestCover.id, 'photo-5-user-manually-excluded');

    const spreads = generateAlbumLayout(photos, alibaugTheme, square10x10Format, {
      targetPageCount: 8,
    });

    const panoSpread = spreads.find((s) => s.isPanoramicDoubleSpread);
    assert.ok(panoSpread, 'Must create a 2-page panoramic landscape spread when a wide hero exists');
    assert.strictEqual(panoSpread.leftPage.slots[0]?.panoramicHalf, 'left');
    assert.strictEqual(panoSpread.rightPage.slots[0]?.panoramicHalf, 'right');
    assert.strictEqual(
      panoSpread.leftPage.slots[0]?.assignedPhotoId,
      panoSpread.rightPage.slots[0]?.assignedPhotoId
    );
  });

  // Test 17: Vacant blurred-background space detection & AI editorial text generation
  it('17. AI detects vacant blurred-background space and populates scene-aware page text without overlapping photos', () => {
    const photos = createTestPhotoLibrary();
    const spreads = generateAlbumLayout(photos, alibaugTheme, square10x10Format, {
      targetPageCount: 6,
    });

    const allPages = spreads.flatMap((s) => [s.leftPage, s.rightPage]);
    const pagesWithVacantText = allPages.filter((p) => {
      const region = findVacantBackgroundRegion(p.slots);
      return Boolean(region && p.pageTitle && p.narrativeQuote);
    });

    assert.ok(
      pagesWithVacantText.length >= 1,
      'At least one non-full-bleed page must have AI-generated title and reflection in its vacant region'
    );

    const fullBleedRegion = findVacantBackgroundRegion([
      {
        slotId: 'full',
        xPercent: 0,
        yPercent: 0,
        widthPercent: 100,
        heightPercent: 100,
        assignedPhotoId: 'photo-1-hero-landscape',
      },
    ]);
    assert.strictEqual(fullBleedRegion, null, 'Full-bleed pages must not return a vacant text region');
  });

  // Test 18: 100% unique photo coverage auto-expands spreads while skipping duplicates
  it('18. Places 100% of unique uploaded photos across auto-expanded spreads while excluding duplicates', () => {
    const largeLibrary: CuratedPhotoItem[] = [];
    for (let i = 0; i < 55; i++) {
      largeLibrary.push({
        id: `unique-trip-${i}`,
        fileName: `trip_${i}.jpg`,
        fileSizeBytes: 3000000,
        mimeType: 'image/jpeg',
        previewUrl: '',
        uploadedAt: `2026-06-${String((i % 28) + 1).padStart(2, '0')}T12:00:00Z`,
        exactHash: { method: 'SHA-256', hashHex: `unique-hash-${i}`, byteSize: 3000000 },
        quality: {
          width: i % 3 === 0 ? 1800 : 3200,
          height: i % 3 === 0 ? 2400 : 2100,
          aspectRatio: i % 3 === 0 ? 0.75 : 1.52,
          megapixelCount: 6.7,
          sharpnessScore: 85,
          exposureScore: 88,
          resolutionAdequacy: 'print-ready-300dpi',
          compositionScore: 86,
          overallQualityGrade: 'exhibition',
          qualityFlags: [],
        },
        scene: {
          dominantColors: ['#2B5B75', '#D29C6D'],
          sceneType: i % 4 === 0 ? 'portrait' : 'coastal',
          timeOfDay: 'golden-hour',
        },
        curationDecision: { status: 'included', classification: 'unique', userOverride: false },
      });
    }

    // Add 5 exact duplicate soft-excluded photos
    for (let d = 0; d < 5; d++) {
      largeLibrary.push({
        id: `dup-trip-${d}`,
        fileName: `trip_dup_${d}.jpg`,
        fileSizeBytes: 3000000,
        mimeType: 'image/jpeg',
        previewUrl: '',
        uploadedAt: '2026-06-15T12:00:00Z',
        exactHash: { method: 'SHA-256', hashHex: `unique-hash-${d}`, byteSize: 3000000 },
        curationDecision: {
          status: 'soft-excluded',
          classification: 'exact-duplicate',
          exclusionReason: 'exact-duplicate-copy',
          userOverride: false,
        },
      });
    }

    // Start with small targetPageCount (8 pages) — engine must auto-expand spreads to fit all 55 unique photos
    const spreads = generateAlbumLayout(largeLibrary, alibaugTheme, square10x10Format, {
      targetPageCount: 8,
    });
    const coverage = getPhotoPlacementCoverage(largeLibrary, spreads);

    assert.strictEqual(coverage.totalUniqueEligible, 55);
    assert.strictEqual(coverage.placedCount, 55, 'Every single unique photo must be placed in Studio');
    assert.strictEqual(coverage.unplacedPhotoIds.length, 0);
    assert.strictEqual(coverage.duplicatesExcludedCount, 5);

    const allPages = spreads.flatMap((s) => [s.leftPage, s.rightPage]);
    const hasSharpFullBleed = allPages.some(
      (p) => p.backgroundMode === 'full-bleed-hero' && Boolean(p.backgroundPhotoId)
    );
    const hasBlurred = allPages.some((p) => (p.backgroundMode || 'blurred') === 'blurred');
    const hasStickerOrDoodle = allPages.some(
      (p) =>
        (p.doodleAccent && p.doodleAccent !== 'none') ||
        p.slots.some((sl) => sl.slotStyle === 'sticker-cutout')
    );

    assert.ok(hasSharpFullBleed, 'AI must compose some pages with complete unblurred full-bleed background images');
    assert.ok(hasBlurred, 'AI must compose some pages with blurred ambient photo backgrounds');
    assert.ok(hasStickerOrDoodle, 'AI must include sticker cutouts or aesthetic travel doodles');
  });
});
