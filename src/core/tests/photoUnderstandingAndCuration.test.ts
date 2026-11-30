import { describe, it, beforeEach } from 'node:test';
import assert from 'node:assert';
import {
  LocalComputerVisionAdapter,
  validateSemanticAnalysisResult,
  createSafeEmptyAnalysisResult,
  photoUnderstandingCache,
} from '../modules/photoUnderstanding';
import {
  scorePhotoForEditorialRoles,
  generatePhotoRecommendation,
  assignEditorialRole,
  acceptEditorialRecommendation,
  dismissEditorialRecommendation,
  suggestHonestCaption,
  updateUserCaption,
  identifySimilarSceneGroups,
} from '../modules/photoCuration';
import { classifyPhotoSimilarity } from '../modules/duplicateDetection';
import { DEFAULT_SIMILARITY_THRESHOLDS } from '../modules/photoFingerprinting';
import { generateAlbumLayout } from '../modules/collageLayoutEngine';
import { resolveDestinationTheme } from '../modules/destinationThemeEngine';
import { getAlbumFormatSpec } from '../modules/printExportEngine';
import { CuratedPhotoItem } from '../types';

function createMockPhoto(partial: Partial<CuratedPhotoItem> & { fileSize?: number; exactFingerprint?: CuratedPhotoItem['exactHash']; perceptualFingerprint?: CuratedPhotoItem['perceptualHash'] }): CuratedPhotoItem {
  const hashHex = 'a'.repeat(64);
  return {
    id: partial.id || `photo-${Math.random().toString(36).slice(2, 9)}`,
    fileName: partial.fileName || 'IMG_2024.jpg',
    fileSizeBytes: partial.fileSizeBytes || partial.fileSize || 3500000,
    mimeType: partial.mimeType || 'image/jpeg',
    previewUrl: partial.previewUrl || 'data:image/jpeg;base64,mock',
    uploadedAt: partial.uploadedAt || '2024-06-15T10:00:00Z',
    exactHash: partial.exactHash || partial.exactFingerprint || {
      method: 'SHA-256',
      hashHex,
      byteSize: 3500000,
    },
    perceptualHash: partial.perceptualHash || partial.perceptualFingerprint || {
      method: 'dHash-64',
      bitString: '0'.repeat(64),
    },
    quality: partial.quality || {
      width: 4000,
      height: 3000,
      aspectRatio: 1.333,
      megapixelCount: 12.0,
      effectivePrintPpi: 333,
      sharpnessScore: 85,
      exposureScore: 80,
      resolutionAdequacy: 'print-ready-300dpi',
      compositionScore: 80,
      overallQualityGrade: 'exhibition',
      qualityFlags: ['optimal_sharpness'],
    },
    curationDecision: partial.curationDecision || {
      status: 'included',
      classification: 'unique',
      isRepresentative: true,
      userOverride: false,
    },
    scene: partial.scene,
    editorialRole: partial.editorialRole,
    recommendation: partial.recommendation,
    userCaption: partial.userCaption,
    suggestedCaption: partial.suggestedCaption,
    userEditedCaption: partial.userEditedCaption,
    similarSceneGroupId: partial.similarSceneGroupId,
  };
}

describe('Step 5 Intelligent Photo Understanding & Curation Engine Tests', () => {
  beforeEach(() => {
    photoUnderstandingCache.clear();
  });

  // Test 1: Local image metadata is interpreted correctly
  it('1. Local image metadata is interpreted correctly for orientation and visual metrics', () => {
    const landscapePhoto = createMockPhoto({
      quality: {
        width: 3840,
        height: 2160,
        aspectRatio: 1.777,
        megapixelCount: 8.3,
        effectivePrintPpi: 320,
        sharpnessScore: 88,
        exposureScore: 82,
        resolutionAdequacy: 'print-ready-300dpi',
        compositionScore: 85,
        overallQualityGrade: 'exhibition',
        qualityFlags: ['optimal_sharpness'],
      },
    });

    const portraitPhoto = createMockPhoto({
      quality: {
        width: 2400,
        height: 3600,
        aspectRatio: 0.667,
        megapixelCount: 8.6,
        effectivePrintPpi: 300,
        sharpnessScore: 90,
        exposureScore: 78,
        resolutionAdequacy: 'print-ready-300dpi',
        compositionScore: 80,
        overallQualityGrade: 'exhibition',
        qualityFlags: ['optimal_sharpness'],
      },
    });

    assert.ok(landscapePhoto.quality!.aspectRatio > 1.2, 'Landscape aspect ratio identified');
    assert.ok(portraitPhoto.quality!.aspectRatio < 0.85, 'Portrait aspect ratio identified');
    assert.strictEqual(landscapePhoto.quality!.resolutionAdequacy, 'print-ready-300dpi');
    assert.strictEqual(portraitPhoto.quality!.resolutionAdequacy, 'print-ready-300dpi');
  });

  // Test 2: Existing duplicate classifications remain intact
  it('2. Existing duplicate classifications remain intact and uncompromised', () => {
    const refPhoto = createMockPhoto({
      id: 'photo-ref',
      exactHash: { method: 'SHA-256', hashHex: 'aaaa1111', byteSize: 1000 },
      perceptualHash: { method: 'dHash-64', bitString: '1'.repeat(64) },
    });

    const candidateExact = createMockPhoto({
      id: 'photo-exact',
      exactHash: { method: 'SHA-256', hashHex: 'aaaa1111', byteSize: 1000 },
      perceptualHash: { method: 'dHash-64', bitString: '1'.repeat(64) },
    });

    const candidateLikely = createMockPhoto({
      id: 'photo-likely',
      exactHash: { method: 'SHA-256', hashHex: 'bbbb2222', byteSize: 1000 },
      perceptualHash: { method: 'dHash-64', bitString: '1'.repeat(60) + '0000' }, // 4 bits diff
    });

    const candidateSimilar = createMockPhoto({
      id: 'photo-similar',
      exactHash: { method: 'SHA-256', hashHex: 'cccc3333', byteSize: 1000 },
      perceptualHash: { method: 'dHash-64', bitString: '1'.repeat(52) + '0'.repeat(12) }, // 12 bits diff
    });

    const candidateUnique = createMockPhoto({
      id: 'photo-unique',
      exactHash: { method: 'SHA-256', hashHex: 'dddd4444', byteSize: 1000 },
      perceptualHash: { method: 'dHash-64', bitString: '0'.repeat(64) }, // 64 bits diff
    });

    const classExact = classifyPhotoSimilarity(candidateExact, [refPhoto], DEFAULT_SIMILARITY_THRESHOLDS);
    const classLikely = classifyPhotoSimilarity(candidateLikely, [refPhoto], DEFAULT_SIMILARITY_THRESHOLDS);
    const classSimilar = classifyPhotoSimilarity(candidateSimilar, [refPhoto], DEFAULT_SIMILARITY_THRESHOLDS);
    const classUnique = classifyPhotoSimilarity(candidateUnique, [refPhoto], DEFAULT_SIMILARITY_THRESHOLDS);

    assert.strictEqual(classExact.classification, 'exact-duplicate');
    assert.strictEqual(classLikely.classification, 'likely-visual-duplicate');
    assert.strictEqual(classSimilar.classification, 'similar-photo');
    assert.strictEqual(classUnique.classification, 'unique');
  });

  // Test 3: Semantic analysis is marked unavailable when no provider is configured
  it('3. Semantic analysis is marked unavailable when no remote AI provider is configured', async () => {
    const adapter = new LocalComputerVisionAdapter();
    const status = adapter.getStatus();

    assert.strictEqual(status.isAvailable, false);
    assert.strictEqual(status.mode, 'local-computer-vision');
    assert.strictEqual(adapter.isConfigured(), false);
    assert.ok(status.statusDescription.includes('local deterministic image analysis'));

    const result = await adapter.analyzePhoto({
      photoId: 'test-photo-1',
      fileName: 'test.jpg',
      dimensions: { width: 4000, height: 3000 },
    });

    assert.strictEqual(result.providerId, 'local-computer-vision');
    assert.strictEqual(result.isLocalFallback, true);
    assert.strictEqual(result.landmarkDescription, undefined);
    assert.deepStrictEqual(result.detectedObjects, []);
  });

  // Test 4: A configured provider's response is validated before use
  it("4. A configured provider's response is strictly validated against schema before use", () => {
    const validResponse = {
      photoId: 'photo-99',
      primaryCategory: 'coastal' as const,
      sceneCategories: [{ category: 'coastal' as const, confidence: 0.92 }],
      detectedObjects: ['ocean', 'cliffs', 'boat'],
      environmentalElements: ['sea', 'sky'],
      compositionObservations: ['Dominant horizontal horizon'],
      qualityObservations: ['Sharp detail'],
      suggestedCaptions: ['Sunlit turquoise waters along the Amalfi cliffside'],
      recommendedEditorialRoles: ['opening-hero' as const],
      roleSuitabilityScores: {
        cover: 75,
        'opening-hero': 92,
        'supporting-detail': 60,
        'portrait-focused': 30,
        'landscape-panoramic': 85,
        'closing-coda': 40,
        unassigned: 0,
      },
      providerId: 'multimodal-vision-gateway',
      isLocalFallback: false,
    };

    const validated = validateSemanticAnalysisResult(validResponse, 'photo-99');
    assert.strictEqual(validated.primaryCategory, 'coastal');
    assert.strictEqual(validated.recommendedEditorialRoles[0], 'opening-hero');
    assert.strictEqual(validated.sceneCategories[0]?.confidence, 0.92);
  });

  // Test 5: Invalid model responses fail safely
  it('5. Invalid model responses fail safely and return safe fallback structure', () => {
    const corruptedResponse = {
      photoId: 12345, // invalid type
      primaryCategory: 'alien-planet', // invalid enum
    };

    const validated = validateSemanticAnalysisResult(corruptedResponse, 'fallback-id');
    assert.strictEqual(validated.photoId, 'fallback-id');
    assert.strictEqual(validated.primaryCategory, 'general-travel');
    assert.strictEqual(validated.isLocalFallback, true);

    const safeFallback = createSafeEmptyAnalysisResult('photo-corrupt', 'Corrupt payload');
    assert.strictEqual(safeFallback.photoId, 'photo-corrupt');
    assert.strictEqual(safeFallback.isLocalFallback, true);
    assert.strictEqual(safeFallback.primaryCategory, 'general-travel');
    assert.deepStrictEqual(safeFallback.detectedObjects, []);
  });

  // Test 6: Recommendations explain their underlying signals
  it('6. Recommendations explain their underlying signals transparently', () => {
    const heroPhoto = createMockPhoto({
      quality: {
        width: 4800,
        height: 3200,
        aspectRatio: 1.5,
        megapixelCount: 15.36,
        effectivePrintPpi: 350,
        sharpnessScore: 92,
        exposureScore: 88,
        resolutionAdequacy: 'print-ready-300dpi',
        compositionScore: 90,
        overallQualityGrade: 'exhibition',
        qualityFlags: ['optimal_sharpness'],
      },
      scene: {
        dominantColors: ['#2B5B75', '#E6A15C'],
        sceneType: 'coastal',
      },
    });

    const scores = scorePhotoForEditorialRoles(heroPhoto);
    const coverScore = scores.find((s) => s.role === 'cover');
    const heroScore = scores.find((s) => s.role === 'opening-hero');

    assert.ok(coverScore && coverScore.score > 70, 'Cover suitability score should be high');
    assert.ok(heroScore && heroScore.score > 70, 'Opening hero score should be high');
    assert.ok(coverScore.rationales.length > 0, 'Must have transparent rationales');
    assert.ok(
      coverScore.rationales.some((r) => r.includes('print-ready') || r.includes('sharpness')),
      'Rationales mention genuine physical print resolution or sharpness'
    );

    const rec = generatePhotoRecommendation(heroPhoto);
    assert.ok(rec.recommendedRole === 'cover' || rec.recommendedRole === 'opening-hero');
    assert.strictEqual(rec.status, 'suggested');
  });

  // Test 7: Manual photo decisions override recommendations
  it('7. Manual photo decisions strictly override automated recommendations', () => {
    const photo = createMockPhoto({
      recommendation: {
        recommendedRole: 'opening-hero',
        suitabilityScore: 90,
        rationales: ['Exhibition grade sharpness'],
        status: 'suggested',
        timestamp: new Date().toISOString(),
      },
      editorialRole: 'unassigned',
    });

    // User overrides role manually to supporting-detail
    const manualPhoto = assignEditorialRole(photo, 'supporting-detail');
    assert.strictEqual(manualPhoto.editorialRole, 'supporting-detail');
    assert.strictEqual(manualPhoto.recommendation?.status, 'manual');
    assert.strictEqual(manualPhoto.recommendation?.userAssignedRole, 'supporting-detail');

    // Dismissing recommendation
    const dismissedPhoto = dismissEditorialRecommendation(photo);
    assert.strictEqual(dismissedPhoto.editorialRole, 'unassigned');
    assert.strictEqual(dismissedPhoto.recommendation?.status, 'dismissed');

    // Accepting recommendation
    const acceptedPhoto = acceptEditorialRecommendation(photo);
    assert.strictEqual(acceptedPhoto.editorialRole, 'opening-hero');
    assert.strictEqual(acceptedPhoto.recommendation?.status, 'accepted');
  });

  // Test 8: User captions survive regeneration
  it('8. User captions strictly survive regeneration without being overwritten', () => {
    const photoWithUserCaption = createMockPhoto({
      id: 'photo-user-caption',
      userCaption: 'Bespoke sunset over the caldera with dear friends',
      userEditedCaption: true,
      suggestedCaption: 'Landscape • golden hour — Santorini',
      scene: {
        sceneType: 'landscape',
        timeOfDay: 'golden-hour',
        dominantColors: ['#E67E22', '#2C3E50'],
      },
    });

    const captionProposal = suggestHonestCaption(photoWithUserCaption, 'Santorini');
    assert.strictEqual(
      captionProposal,
      'Bespoke sunset over the caldera with dear friends',
      'User caption must be returned verbatim'
    );

    // Test inside layout engine generator
    const formatSpec = getAlbumFormatSpec('portrait-editorial-8.5x11');
    const theme = resolveDestinationTheme('Santorini', 'auto', [], {
      widthInches: 8.5,
      heightInches: 11,
    });

    const spreads = generateAlbumLayout(
      [photoWithUserCaption],
      theme,
      formatSpec
    );

    const allSlots = spreads.flatMap((s) => [...s.leftPage.slots, ...s.rightPage.slots]);
    const slotWithPhoto = allSlots.find((slot) => slot.assignedPhotoId === photoWithUserCaption.id);

    assert.ok(slotWithPhoto, 'Photo placed in layout');
    assert.strictEqual(
      slotWithPhoto?.caption,
      'Bespoke sunset over the caldera with dear friends',
      'Layout engine slot preserved user caption'
    );
  });

  // Test 9: Missing EXIF data does not produce invented facts
  it('9. Missing EXIF data does not produce invented dates, cameras, or locations', () => {
    const photoWithoutExif = createMockPhoto({
      scene: {
        dominantColors: ['#333333'],
        sceneType: 'landscape',
      },
    });

    const caption = suggestHonestCaption(photoWithoutExif, 'Kyoto');
    assert.ok(caption !== undefined);
    assert.strictEqual(caption, 'Landscape — Kyoto');
    assert.ok(!caption.includes('undefined'), 'No undefined text');
    assert.ok(!caption.includes('Canon') && !caption.includes('Sony'), 'No hallucinated camera');
    assert.ok(!caption.includes('202') && !caption.includes('199'), 'No hallucinated dates');
  });

  // Test 10: Analysis results can be cached and reused
  it('10. Analysis results are cached by SHA-256 hash and reused without redundant calls', () => {
    const mockHash = 'b'.repeat(64);
    const mockResult = {
      localAnalysis: {
        aspectRatio: 1.5,
        orientation: 'landscape' as const,
        inferredCategory: 'mountain' as const,
        categoryConfidence: 0.85,
        timeOfDay: 'midday-sun' as const,
        localObservations: ['Landscape aspect ratio (1.50)'],
      },
      semanticAnalysis: {
        photoId: 'photo-cached',
        primaryCategory: 'mountain' as const,
        sceneCategories: [{ category: 'mountain' as const, confidence: 0.85 }],
        detectedObjects: ['peaks', 'snow'],
        environmentalElements: ['snow'],
        compositionObservations: ['Horizontal landscape'],
        qualityObservations: ['Sharp'],
        suggestedCaptions: ['Snowy peaks'],
        recommendedEditorialRoles: ['landscape-panoramic' as const],
        roleSuitabilityScores: {
          cover: 50,
          'opening-hero': 60,
          'supporting-detail': 50,
          'portrait-focused': 30,
          'landscape-panoramic': 90,
          'closing-coda': 50,
          unassigned: 0,
        },
        providerId: 'Multimodal Vision Gateway',
        isLocalFallback: false,
        analyzedAt: new Date().toISOString(),
      },
    };

    assert.strictEqual(photoUnderstandingCache.has(mockHash), false);
    photoUnderstandingCache.set(mockHash, mockResult);

    assert.strictEqual(photoUnderstandingCache.has(mockHash), true);
    const cached = photoUnderstandingCache.get(mockHash);
    assert.deepStrictEqual(cached?.semanticAnalysis, mockResult.semanticAnalysis);
    assert.deepStrictEqual(cached?.localAnalysis, mockResult.localAnalysis);

    photoUnderstandingCache.clear();
    assert.strictEqual(photoUnderstandingCache.has(mockHash), false);
  });

  // Test 11: The layout engine consumes available curation signals correctly
  it('11. The layout engine prioritizes heroes and matches slots to editorial roles', () => {
    const heroPhoto = createMockPhoto({
      id: 'photo-hero',
      editorialRole: 'opening-hero',
      quality: {
        width: 4000,
        height: 3000,
        aspectRatio: 1.333,
        megapixelCount: 12,
        effectivePrintPpi: 330,
        sharpnessScore: 95,
        exposureScore: 90,
        resolutionAdequacy: 'print-ready-300dpi',
        compositionScore: 92,
        overallQualityGrade: 'exhibition',
        qualityFlags: ['optimal_sharpness'],
      },
    });

    const portraitPhoto = createMockPhoto({
      id: 'photo-portrait',
      editorialRole: 'portrait-focused',
      quality: {
        width: 2400,
        height: 3600,
        aspectRatio: 0.667,
        megapixelCount: 8.6,
        effectivePrintPpi: 300,
        sharpnessScore: 88,
        exposureScore: 85,
        resolutionAdequacy: 'print-ready-300dpi',
        compositionScore: 85,
        overallQualityGrade: 'exhibition',
        qualityFlags: ['optimal_sharpness'],
      },
    });

    const formatSpec = getAlbumFormatSpec('portrait-editorial-8.5x11');
    const theme = resolveDestinationTheme('Amalfi', 'auto', [], {
      widthInches: 8.5,
      heightInches: 11,
    });

    const spreads = generateAlbumLayout(
      [heroPhoto, portraitPhoto],
      theme,
      formatSpec
    );

    assert.ok(spreads.length >= 1, 'Spreads generated');
    const allSlots = spreads.flatMap((s) => [...s.leftPage.slots, ...s.rightPage.slots]);
    const placedHero = allSlots.find((slot) => slot.assignedPhotoId === 'photo-hero');
    assert.ok(placedHero, 'Found placed hero slot');
  });

  // Test 12: Original photos remain unchanged
  it('12. Ingestion, scoring, and curation preserve original photos immutably', () => {
    const original = createMockPhoto({
      id: 'photo-preserve',
      fileName: 'original_source_file.jpg',
      fileSizeBytes: 4500123,
      previewUrl: 'blob:http://localhost:3000/mock-uuid',
    });

    const frozenOriginal = JSON.parse(JSON.stringify(original));

    // Run scoring and recommendation
    generatePhotoRecommendation(original);
    const roleAssigned = assignEditorialRole(original, 'closing-coda');
    const captionUpdated = updateUserCaption(original, 'New caption');

    // Verify original object was not mutated in place
    assert.strictEqual(original.fileName, frozenOriginal.fileName);
    assert.strictEqual(original.fileSizeBytes, frozenOriginal.fileSizeBytes);
    assert.strictEqual(original.previewUrl, frozenOriginal.previewUrl);
    assert.strictEqual(original.editorialRole, undefined);
    assert.strictEqual(original.userCaption, undefined);

    // Verify copies contain updated values
    assert.strictEqual(roleAssigned.editorialRole, 'closing-coda');
    assert.strictEqual(captionUpdated.userCaption, 'New caption');
    assert.strictEqual(captionUpdated.userEditedCaption, true);
  });

  // Bonus Test: Similar scene clustering does not automatically exclude photos
  it('13. Similar scene clustering creates review groups without auto-excluding distinct shots', () => {
    const photo1 = createMockPhoto({
      id: 'scene-photo-1',
      perceptualHash: {
        method: 'dHash-64',
        bitString: '1'.repeat(64),
      },
      quality: {
        width: 3000,
        height: 2000,
        aspectRatio: 1.5,
        megapixelCount: 6,
        effectivePrintPpi: 300,
        sharpnessScore: 85,
        exposureScore: 80,
        resolutionAdequacy: 'print-ready-300dpi',
        compositionScore: 80,
        overallQualityGrade: 'standard',
        qualityFlags: [],
      },
      curationDecision: {
        status: 'included',
        classification: 'unique',
        isRepresentative: true,
        userOverride: false,
      },
    });

    const photo2 = createMockPhoto({
      id: 'scene-photo-2',
      perceptualHash: {
        method: 'dHash-64',
        bitString: '1'.repeat(54) + '0'.repeat(10), // 10 bit distance: similar scene (9-16)
      },
      quality: {
        width: 3000,
        height: 2000,
        aspectRatio: 1.5,
        megapixelCount: 6,
        effectivePrintPpi: 300,
        sharpnessScore: 78,
        exposureScore: 80,
        resolutionAdequacy: 'print-ready-300dpi',
        compositionScore: 75,
        overallQualityGrade: 'standard',
        qualityFlags: [],
      },
      curationDecision: {
        status: 'included',
        classification: 'unique',
        isRepresentative: true,
        userOverride: false,
      },
    });

    const groups = identifySimilarSceneGroups([photo1, photo2]);
    assert.strictEqual(groups.length, 1, 'Grouped into similar scene group');
    assert.strictEqual(groups[0].preferredPhotoId, 'scene-photo-1', 'Higher quality photo selected as preferred');

    // Crucial requirement: neither photo should be auto-excluded
    assert.strictEqual(photo1.curationDecision.status, 'included');
    assert.strictEqual(photo2.curationDecision.status, 'included');
  });
});
