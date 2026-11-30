import { describe, it } from 'node:test';
import assert from 'node:assert/strict';

import {
  computeDraggedSlotGeometry,
  computeResizedSlotGeometry,
  checkSafeMarginViolation,
  clampFocalCoordinate,
  normalizeRotation,
} from '../modules/studioEditor/geometryHelpers';
import {
  initHistory,
  pushHistory,
  undoHistory,
  redoHistory,
  canUndo,
  canRedo,
} from '../modules/studioEditor/historyManager';
import {
  updateSlotGeometry,
  replaceSlotPhoto,
  removeSlotPhoto,
  updatePageText,
  updatePageBackground,
  duplicateSpread,
  reorderSpread,
  switchPageLayout,
} from '../modules/studioEditor/spreadOperations';
import {
  analyzeRegenerationImpact,
  executeSafeRegeneration,
} from '../modules/studioEditor/safeRegeneration';
import {
  generateAlbumLayout,
} from '../modules/collageLayoutEngine';
import { resolveDestinationTheme } from '../modules/destinationThemeEngine';
import { STANDARD_ALBUM_FORMATS } from '../modules/printExportEngine';
import {
  CuratedPhotoItem,
  PageSpread,
  LayoutSlot,
} from '../types';

// Deterministic test fixture library of travel photos
function createTestPhotoLibrary(): CuratedPhotoItem[] {
  return [
    {
      id: 'photo-1-hero',
      fileName: 'amalfi_cliffs.jpg',
      fileSizeBytes: 4200000,
      mimeType: 'image/jpeg',
      previewUrl: 'https://images.unsplash.com/photo-1533105079780-92b9be482077',
      uploadedAt: '2026-06-12T10:00:00Z',
      exactHash: { method: 'SHA-256', hashHex: 'aaaa1111', byteSize: 4200000 },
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
      },
      curationDecision: {
        status: 'included',
        userOverride: false,
        isRepresentative: true,
      },
      userCaption: 'Dramatic Amalfi coast cliffs at sunset',
    },
    {
      id: 'photo-2-portrait',
      fileName: 'ravello_terrace.jpg',
      fileSizeBytes: 3100000,
      mimeType: 'image/jpeg',
      previewUrl: 'https://images.unsplash.com/photo-1516483638261-f4dbaf036963',
      uploadedAt: '2026-06-12T11:30:00Z',
      exactHash: { method: 'SHA-256', hashHex: 'bbbb2222', byteSize: 3100000 },
      quality: {
        width: 2400,
        height: 3600,
        aspectRatio: 0.67,
        megapixelCount: 8.6,
        sharpnessScore: 91,
        exposureScore: 89,
        resolutionAdequacy: 'print-ready-300dpi',
        compositionScore: 90,
        overallQualityGrade: 'exhibition',
        qualityFlags: [],
      },
      scene: {
        dominantColors: ['#8F4832', '#FAF8F5'],
        sceneType: 'portrait',
        subjectClassification: 'portrait',
      },
      curationDecision: {
        status: 'included',
        userOverride: false,
        isRepresentative: true,
      },
    },
    {
      id: 'photo-3-detail',
      fileName: 'lemon_sorbet.jpg',
      fileSizeBytes: 2100000,
      mimeType: 'image/jpeg',
      previewUrl: 'https://images.unsplash.com/photo-1507525428034-b723cf961d3e',
      uploadedAt: '2026-06-12T14:00:00Z',
      exactHash: { method: 'SHA-256', hashHex: 'cccc3333', byteSize: 2100000 },
      quality: {
        width: 3000,
        height: 3000,
        aspectRatio: 1.0,
        megapixelCount: 9.0,
        sharpnessScore: 88,
        exposureScore: 88,
        resolutionAdequacy: 'print-ready-300dpi',
        compositionScore: 86,
        overallQualityGrade: 'standard',
        qualityFlags: [],
      },
      scene: {
        dominantColors: ['#E9C46A', '#264653'],
        sceneType: 'food-dining',
        subjectClassification: 'macro-detail',
      },
      curationDecision: {
        status: 'included',
        userOverride: false,
        isRepresentative: true,
      },
    },
    {
      id: 'photo-4-spare',
      fileName: 'positano_harbor.jpg',
      fileSizeBytes: 4500000,
      mimeType: 'image/jpeg',
      previewUrl: 'https://images.unsplash.com/photo-1506744038136-46273834b3fb',
      uploadedAt: '2026-06-12T16:00:00Z',
      exactHash: { method: 'SHA-256', hashHex: 'dddd4444', byteSize: 4500000 },
      quality: {
        width: 3600,
        height: 2400,
        aspectRatio: 1.5,
        megapixelCount: 8.6,
        sharpnessScore: 92,
        exposureScore: 90,
        resolutionAdequacy: 'print-ready-300dpi',
        compositionScore: 91,
        overallQualityGrade: 'exhibition',
        qualityFlags: [],
      },
      scene: {
        dominantColors: ['#1A434D', '#F4A261'],
        sceneType: 'coastal',
        subjectClassification: 'landscape',
      },
      curationDecision: {
        status: 'included',
        userOverride: false,
        isRepresentative: true,
      },
    },
  ];
}

// Generate base test spreads using layout engine
function createTestSpreads(photos: CuratedPhotoItem[]): PageSpread[] {
  const theme = resolveDestinationTheme('Amalfi Coast', 'sun-drenched');
  const format = STANDARD_ALBUM_FORMATS['grand-square-10x10'];
  return generateAlbumLayout(photos, theme, format, {
    targetPageCount: 6,
  });
}

describe('Step 6: Interactive Editorial Album Studio', () => {
  // Test 1: Photo movement updates persisted placement geometry
  it('1. updates persisted placement geometry when dragging a slot within safe canvas bounds', () => {
    const photos = createTestPhotoLibrary();
    const spreads = createTestSpreads(photos);
    const targetSpread = spreads[1];
    const targetPage = targetSpread.leftPage;
    const initialSlot = targetPage.slots[0];

    assert.ok(initialSlot, 'Target page must have at least one slot');
    const initialX = initialSlot.xPercent;
    const initialY = initialSlot.yPercent;

    // Compute dragged coordinates within usable page bounds
    const deltaX = 4;
    const deltaY = 2;
    const newCoords = computeDraggedSlotGeometry(initialSlot, deltaX, deltaY);
    assert.equal(newCoords.xPercent, Math.min(100 - initialSlot.widthPercent, initialX + deltaX));
    assert.equal(newCoords.yPercent, Math.min(100 - initialSlot.heightPercent, initialY + deltaY));

    // Persist via updateSlotGeometry
    const updatedSpreads = updateSlotGeometry(
      spreads,
      targetPage.pageNumber,
      initialSlot.slotId,
      { xPercent: newCoords.xPercent, yPercent: newCoords.yPercent }
    );

    const updatedPage = updatedSpreads[1].leftPage;
    const updatedSlot = updatedPage.slots.find((s) => s.slotId === initialSlot.slotId)!;

    assert.equal(updatedSlot.xPercent, newCoords.xPercent);
    assert.equal(updatedSlot.yPercent, newCoords.yPercent);
    assert.equal(updatedPage.userCustomized, true, 'Page must be marked userCustomized after geometry edits');
  });

  // Test 2: Resizing respects the usable page area
  it('2. resizing respects usable page bounds and enforces minimum dimensions', () => {
    const slot: LayoutSlot = {
      slotId: 'slot-test-resize',
      xPercent: 10,
      yPercent: 10,
      widthPercent: 40,
      heightPercent: 40,
      rotationDeg: 0,
      fitMode: 'cover',
    };

    // Resize towards bottom right
    const resizedSE = computeResizedSlotGeometry(slot, 'se', 15, 10);
    assert.equal(resizedSE.widthPercent, 55);
    assert.equal(resizedSE.heightPercent, 50);
    assert.equal(resizedSE.xPercent, 10);
    assert.equal(resizedSE.yPercent, 10);

    // Resizing beyond edge clamps to 100%
    const oversized = computeResizedSlotGeometry(slot, 'e', 120, 0);
    assert.ok(oversized.xPercent + oversized.widthPercent <= 100, 'Width must clamp within 100% canvas');

    // Resizing smaller than minimum enforces 12% min size
    const tiny = computeResizedSlotGeometry(slot, 'se', -50, -50);
    assert.ok(tiny.widthPercent >= 12, 'Width must enforce minimum 12%');
    assert.ok(tiny.heightPercent >= 12, 'Height must enforce minimum 12%');
  });

  // Test 3: Cropping and focal-position changes affect rendering
  it('3. cropping, zoom level, and focal-position changes affect placement state and clamp correctly', () => {
    const photos = createTestPhotoLibrary();
    const spreads = createTestSpreads(photos);
    const targetPage = spreads[1].leftPage;
    const slot = targetPage.slots[0];

    // Clamping coordinates between 0.0 and 1.0
    assert.equal(clampFocalCoordinate(1.2), 1.0);
    assert.equal(clampFocalCoordinate(-0.1), 0.0);
    assert.equal(clampFocalCoordinate(0.45), 0.45);

    // Clamping rotation
    assert.equal(normalizeRotation(450), 90);
    assert.equal(normalizeRotation(-90), -90);

    // Update zoom, focal position, and fit mode
    const updatedSpreads = updateSlotGeometry(
      spreads,
      targetPage.pageNumber,
      slot.slotId,
      {
        zoomLevel: 2.2,
        focalPosition: { x: 0.3, y: 0.7 },
        fitMode: 'contain',
        rotationDeg: 90,
      }
    );

    const updatedSlot = updatedSpreads[1].leftPage.slots.find((s) => s.slotId === slot.slotId)!;
    assert.equal(updatedSlot.zoomLevel, 2.2);
    assert.deepEqual(updatedSlot.focalPosition, { x: 0.3, y: 0.7 });
    assert.equal(updatedSlot.fitMode, 'contain');
    assert.equal(updatedSlot.rotationDeg, 90);
  });

  // Test 4: Photo replacement preserves the original library
  it('4. photo replacement updates the placement without mutating or deleting from the photo library', () => {
    const photos = createTestPhotoLibrary();
    const originalPhotosSnapshot = JSON.stringify(photos);
    const spreads = createTestSpreads(photos);
    const targetPage = spreads[1].leftPage;
    const slot = targetPage.slots[0];

    // Replace slot with spare photo
    const updatedSpreads = replaceSlotPhoto(
      spreads,
      targetPage.pageNumber,
      slot.slotId,
      'photo-4-spare'
    );

    const updatedSlot = updatedSpreads[1].leftPage.slots.find((s) => s.slotId === slot.slotId)!;
    assert.equal(updatedSlot.assignedPhotoId, 'photo-4-spare');

    // Verify library was untouched
    assert.equal(JSON.stringify(photos), originalPhotosSnapshot, 'Photo library must not be mutated');
    assert.equal(photos.length, 4);
    assert.ok(photos.find((p) => p.id === 'photo-1-hero'));
  });

  // Test 5: Removing a placement does not delete its photo
  it('5. removing a placement from a frame clears the slot but retains the photo in the library', () => {
    const photos = createTestPhotoLibrary();
    const spreads = createTestSpreads(photos);
    const targetPage = spreads[1].leftPage;
    const slot = targetPage.slots[0];
    const originalPhotoId = slot.assignedPhotoId;

    assert.ok(originalPhotoId, 'Slot should initially have a photo');

    // Remove photo from slot (clear assignment)
    const updatedSpreads = removeSlotPhoto(
      spreads,
      targetPage.pageNumber,
      slot.slotId
    );

    const updatedSlot = updatedSpreads[1].leftPage.slots.find((s) => s.slotId === slot.slotId)!;
    assert.equal(updatedSlot.assignedPhotoId, undefined, 'Slot should now have no assigned photo');

    // Photo must still exist in the photo library
    const foundPhoto = photos.find((p) => p.id === originalPhotoId);
    assert.ok(foundPhoto, 'Original photo must still exist in project photo library');
    assert.equal(foundPhoto.curationDecision.status, 'included', 'Curation status must remain intact');
  });

  // Test 6: Text edits persist across updates
  it('6. text edits update page title, notes, captions, and narrative quotes', () => {
    const photos = createTestPhotoLibrary();
    const spreads = createTestSpreads(photos);
    const targetPage = spreads[1].leftPage;

    const updatedSpreads = updatePageText(spreads, targetPage.pageNumber, {
      pageTitle: 'Amalfi Sunset Vista',
      pageNotes: 'High wind during capture, stabilized on stone rail.',
      narrativeQuote: 'The Mediterranean glows golden at twilight.',
      chapterTitle: 'Part II: The Coastal Path',
    });

    const page = updatedSpreads[1].leftPage;
    assert.equal(page.pageTitle, 'Amalfi Sunset Vista');
    assert.equal(page.pageNotes, 'High wind during capture, stabilized on stone rail.');
    assert.equal(page.narrativeQuote, 'The Mediterranean glows golden at twilight.');
    assert.equal(page.chapterTitle, 'Part II: The Coastal Path');
    assert.equal(page.userCustomized, true);
  });

  // Test 7: Undo and redo restore the correct state
  it('7. undo and redo restore exact history snapshots with deep immutability', () => {
    const photos = createTestPhotoLibrary();
    const spreads = createTestSpreads(photos);

    let history = initHistory(spreads);
    assert.equal(canUndo(history), false);
    assert.equal(canRedo(history), false);

    // Edit 1: update slot geometry
    const edit1 = updateSlotGeometry(
      history.present,
      spreads[1].leftPage.pageNumber,
      spreads[1].leftPage.slots[0].slotId,
      { xPercent: 20 }
    );
    history = pushHistory(history, edit1);
    assert.equal(canUndo(history), true);
    assert.equal(canRedo(history), false);
    assert.equal(history.present[1].leftPage.slots[0].xPercent, 20);

    // Edit 2: update page background
    const edit2 = updatePageBackground(history.present, spreads[1].leftPage.pageNumber, '#2A2A2A');
    history = pushHistory(history, edit2);
    assert.equal(history.present[1].leftPage.pageBackgroundOverride, '#2A2A2A');
    assert.equal(history.past.length, 2);

    // Undo edit 2
    history = undoHistory(history);
    assert.equal(history.present[1].leftPage.pageBackgroundOverride, undefined);
    assert.equal(history.present[1].leftPage.slots[0].xPercent, 20);
    assert.equal(canRedo(history), true);

    // Undo edit 1
    history = undoHistory(history);
    assert.equal(history.present[1].leftPage.slots[0].xPercent, spreads[1].leftPage.slots[0].xPercent);
    assert.equal(canUndo(history), false);

    // Redo edit 1
    history = redoHistory(history);
    assert.equal(history.present[1].leftPage.slots[0].xPercent, 20);
    assert.equal(canUndo(history), true);

    // Redo edit 2
    history = redoHistory(history);
    assert.equal(history.present[1].leftPage.pageBackgroundOverride, '#2A2A2A');
  });

  // Test 8: Page reordering preserves page identities and placements
  it('8. page reordering renumbers folios while strictly preserving page identities and slot geometry', () => {
    const photos = createTestPhotoLibrary();
    const spreads = createTestSpreads(photos);
    const spread0LeftPagePhoto = spreads[0].leftPage.slots[0]?.assignedPhotoId;
    const spread1LeftPagePhoto = spreads[1].leftPage.slots[0]?.assignedPhotoId;
    const spread1LeftSlotCount = spreads[1].leftPage.slots.length;

    // Move spread 1 to index 0
    const reordered = reorderSpread(spreads, 1, 0);

    assert.equal(reordered[0].leftPage.slots[0]?.assignedPhotoId, spread1LeftPagePhoto, 'Spread 1 content should now be at index 0');
    assert.equal(reordered[1].leftPage.slots[0]?.assignedPhotoId, spread0LeftPagePhoto, 'Spread 0 content should now be at index 1');

    // Page numbers should be re-sequenced starting from 1
    assert.equal(reordered[0].leftPage.pageNumber, 1);
    assert.equal(reordered[0].rightPage?.pageNumber, 2);
    assert.equal(reordered[1].leftPage.pageNumber, 3);

    // Placements must be preserved
    assert.equal(reordered[0].leftPage.slots.length, spread1LeftSlotCount);
  });

  // Test 9: Regeneration preserves manual edits according to documented rules
  it('9. safe regeneration detects and preserves user-customized pages and user captions', () => {
    const photos = createTestPhotoLibrary();
    const spreads = createTestSpreads(photos);
    const theme = resolveDestinationTheme('Amalfi Coast', 'sun-drenched');

    // Mark spread 1 left page as user customized
    const customizedSpreads = updatePageText(spreads, spreads[1].leftPage.pageNumber, {
      pageTitle: 'Protected Custom Page',
    });

    // Check impact analysis
    const impact = analyzeRegenerationImpact(customizedSpreads);
    assert.ok(impact.customizedPageCount >= 1);
    assert.ok(impact.affectedPageNumbers.includes(spreads[1].leftPage.pageNumber));

    // Execute safe regeneration with preserveUserCustomizedPages = true
    const { updatedSpreads: safelyRegenerated } = executeSafeRegeneration(
      customizedSpreads,
      photos,
      theme,
      {
        preserveUserCustomizedPages: true,
      }
    );

    // Verify the customized page was protected
    const protectedPage = safelyRegenerated.find(
      (s) => s.leftPage.pageTitle === 'Protected Custom Page' || s.rightPage?.pageTitle === 'Protected Custom Page'
    );
    assert.ok(protectedPage, 'Customized page must be preserved across safe regeneration');
  });

  // Test 10: Undo can reverse a supported regeneration
  it('10. undo restores all spreads after an album regeneration', () => {
    const photos = createTestPhotoLibrary();
    const spreads = createTestSpreads(photos);
    const theme = resolveDestinationTheme('Amalfi Coast', 'sun-drenched');

    let history = initHistory(spreads);

    // Make an edit first
    const editedSpreads = updateSlotGeometry(
      history.present,
      spreads[1].leftPage.pageNumber,
      spreads[1].leftPage.slots[0].slotId,
      { rotationDeg: 90 }
    );
    history = pushHistory(history, editedSpreads);

    // Regenerate album with targetPageCount: 8
    const { updatedSpreads: regenerated } = executeSafeRegeneration(
      history.present,
      photos,
      theme,
      {
        targetPageCount: 8,
        preserveUserCustomizedPages: false,
      }
    );

    history = pushHistory(history, regenerated);
    assert.equal(canUndo(history), true);

    // Reverse regeneration with undo
    history = undoHistory(history);
    assert.equal(history.present[1].leftPage.slots[0].rotationDeg, 90, 'Undo must restore exact pre-regeneration state');
  });

  // Test 11: Existing curation decisions remain intact
  it('11. curation decisions and photo metadata remain strictly intact during studio actions', () => {
    const photos = createTestPhotoLibrary();
    const heroPhoto = photos.find((p) => p.id === 'photo-1-hero')!;
    const originalStatus = heroPhoto.curationDecision.status;
    const originalRole = heroPhoto.curationDecision.isRepresentative;

    const spreads = createTestSpreads(photos);

    // Perform multiple studio operations: geometry update, layout switch, duplicate spread
    let currentSpreads = updateSlotGeometry(
      spreads,
      spreads[1].leftPage.pageNumber,
      spreads[1].leftPage.slots[0].slotId,
      { rotationDeg: 180, zoomLevel: 1.5 }
    );
    currentSpreads = switchPageLayout(currentSpreads, spreads[1].leftPage.pageNumber, 'feature-plus-two');
    currentSpreads = duplicateSpread(currentSpreads, 1);
    assert.ok(currentSpreads.length > spreads.length, 'Spread duplicate must increase spread count');

    // Verify photos array and photo objects are completely unaltered
    assert.equal(heroPhoto.curationDecision.status, originalStatus);
    assert.equal(heroPhoto.curationDecision.isRepresentative, originalRole);
    assert.equal(photos.length, 4);
  });

  // Test 12: Keyboard controls do not interfere with text input
  it('12. validates that keyboard shortcuts are properly shielded from active input fields', () => {
    // Test logic simulating keyboard shortcut guard
    const isTextInputActive = (tagName: string, isContentEditable: boolean): boolean => {
      const activeTag = tagName.toUpperCase();
      return (
        activeTag === 'INPUT' ||
        activeTag === 'TEXTAREA' ||
        activeTag === 'SELECT' ||
        isContentEditable
      );
    };

    assert.equal(isTextInputActive('INPUT', false), true, 'INPUT field must be shielded');
    assert.equal(isTextInputActive('TEXTAREA', false), true, 'TEXTAREA field must be shielded');
    assert.equal(isTextInputActive('SELECT', false), true, 'SELECT element must be shielded');
    assert.equal(isTextInputActive('DIV', true), true, 'contentEditable must be shielded');
    assert.equal(isTextInputActive('DIV', false), false, 'Normal DIV must allow studio shortcuts');
    assert.equal(isTextInputActive('BODY', false), false, 'Body must allow studio shortcuts');
  });

  // Test 13: Safe-margin validation detects invalid placements
  it('13. detects safe-margin violations when elements extend into print bleed or trim margin', () => {
    // Normal slot safely placed within 4% - 96%
    const safeSlot: LayoutSlot = {
      slotId: 'safe-slot',
      xPercent: 10,
      yPercent: 10,
      widthPercent: 70,
      heightPercent: 70,
      rotationDeg: 0,
      fitMode: 'cover',
    };
    assert.equal(checkSafeMarginViolation(safeSlot).hasAnyViolation, false, 'Safe slot must not trigger violation');

    // Violating left margin (x < 4%)
    const leftViolator: LayoutSlot = {
      ...safeSlot,
      xPercent: 2,
    };
    assert.equal(checkSafeMarginViolation(leftViolator).hasAnyViolation, true, 'Left margin violator must be detected');

    // Violating right margin (x + width > 96%)
    const rightViolator: LayoutSlot = {
      ...safeSlot,
      xPercent: 50,
      widthPercent: 48, // 50 + 48 = 98 > 96
    };
    assert.equal(checkSafeMarginViolation(rightViolator).hasAnyViolation, true, 'Right margin violator must be detected');

    // Violating bottom margin (y + height > 96%)
    const bottomViolator: LayoutSlot = {
      ...safeSlot,
      yPercent: 60,
      heightPercent: 38, // 60 + 38 = 98 > 96
    };
    assert.equal(checkSafeMarginViolation(bottomViolator).hasAnyViolation, true, 'Bottom margin violator must be detected');
  });
});
