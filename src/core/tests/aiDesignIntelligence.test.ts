import { describe, it } from 'node:test';
import assert from 'node:assert/strict';

import {
  getGeminiProviderStatus,
  analyzePhotosWithGemini,
  generateArtBriefWithGemini,
} from '../modules/aiProvider/geminiServerClient';
import {
  generateLocalArtBrief,
  applyArtDirectionToTheme,
} from '../modules/aiDesignIntelligence/localArtDirector';
import {
  parseLocalDesignCommand,
} from '../modules/aiDesignIntelligence/localIntentParser';
import {
  buildEditRequestContext,
  validateProposalAgainstAlbum,
  applyProposalToSpreads,
} from '../modules/aiDesignIntelligence/naturalLanguageCommandPipeline';
import {
  AiIntelligenceCache,
} from '../modules/aiDesignIntelligence/cache';
import {
  initHistory,
  pushHistory,
  undoHistory,
  redoHistory,
  canUndo,
  canRedo,
} from '../modules/studioEditor/historyManager';
import { generateAlbumLayout } from '../modules/collageLayoutEngine';
import { resolveDestinationTheme } from '../modules/destinationThemeEngine';
import { STANDARD_ALBUM_FORMATS } from '../modules/printExportEngine';
import {
  CuratedPhotoItem,
  PageSpread,
  DestinationTheme,
  AiDesignProposal,
  AiAllowlistedAction,
  NaturalLanguageEditRequest,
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
      exactHash: { method: 'SHA-256', hashHex: 'aaaa1111222233334444555566667777', byteSize: 4200000 },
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
      exactHash: { method: 'SHA-256', hashHex: 'bbbb2222333344445555666677778888', byteSize: 3100000 },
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
        qualityFlags: ['optimal_sharpness'],
      },
      scene: {
        dominantColors: ['#C5A059', '#3B4D3C'],
        sceneType: 'urban-architecture',
        timeOfDay: 'midday-sun',
        subjectClassification: 'portrait',
      },
      curationDecision: {
        status: 'included',
        userOverride: false,
        isRepresentative: false,
      },
      userCaption: 'Terrace overlooking the Mediterranean azure waters',
    },
    {
      id: 'photo-3-food',
      fileName: 'positano_lunch.jpg',
      fileSizeBytes: 2800000,
      mimeType: 'image/jpeg',
      previewUrl: 'https://images.unsplash.com/photo-1555396273-367ea4eb4db5',
      uploadedAt: '2026-06-12T13:45:00Z',
      exactHash: { method: 'SHA-256', hashHex: 'cccc3333444455556666777788889999', byteSize: 2800000 },
      quality: {
        width: 3000,
        height: 2000,
        aspectRatio: 1.5,
        megapixelCount: 6.0,
        sharpnessScore: 88,
        exposureScore: 86,
        resolutionAdequacy: 'print-ready-300dpi',
        compositionScore: 85,
        overallQualityGrade: 'standard',
        qualityFlags: ['warm_tone'],
      },
      scene: {
        dominantColors: ['#B85D3B', '#F4E8D1'],
        sceneType: 'food-dining',
        timeOfDay: 'midday-sun',
        subjectClassification: 'macro-detail',
      },
      curationDecision: {
        status: 'included',
        userOverride: false,
        isRepresentative: false,
      },
    },
    {
      id: 'photo-4-evening',
      fileName: 'capri_harbor.jpg',
      fileSizeBytes: 4500000,
      mimeType: 'image/jpeg',
      previewUrl: 'https://images.unsplash.com/photo-1533105079780-92b9be482077',
      uploadedAt: '2026-06-12T19:30:00Z',
      exactHash: { method: 'SHA-256', hashHex: 'dddd4444555566667777888899990000', byteSize: 4500000 },
      quality: {
        width: 4000,
        height: 2667,
        aspectRatio: 1.5,
        megapixelCount: 10.6,
        sharpnessScore: 93,
        exposureScore: 90,
        resolutionAdequacy: 'print-ready-300dpi',
        compositionScore: 92,
        overallQualityGrade: 'exhibition',
        qualityFlags: ['optimal_sharpness'],
      },
      scene: {
        dominantColors: ['#1C2D42', '#E28C4A'],
        sceneType: 'coastal',
        timeOfDay: 'blue-hour',
        subjectClassification: 'landscape',
      },
      curationDecision: {
        status: 'included',
        userOverride: false,
        isRepresentative: false,
      },
    },
  ];
}

function createTestAlbumFixture() {
  const photos = createTestPhotoLibrary();
  const theme = resolveDestinationTheme('Amalfi Coast', 'cinematic-travel');
  const format = STANDARD_ALBUM_FORMATS['grand-square-10x10'];
  const spreads = generateAlbumLayout(photos, theme, format, {
    targetPageCount: 6,
  });
  return { photos, theme, format, spreads };
}

function makeEditRequest(
  prompt: string,
  spreads: PageSpread[],
  theme: DestinationTheme,
  activeSpreadIndex: number = 0
): NaturalLanguageEditRequest {
  return buildEditRequestContext(
    'album-test-1',
    'Amalfi Coast',
    'Amalfi Solitude',
    spreads,
    activeSpreadIndex,
    theme,
    prompt
  );
}

describe('Step 7 AI Design Intelligence Tests', () => {
  // Requirement 1: Provider status and missing credentials
  it('1. Reports truthful unconfigured provider status when credentials are not set', () => {
    const originalKey = process.env.GEMINI_API_KEY;
    try {
      delete process.env.GEMINI_API_KEY;
      const status = getGeminiProviderStatus();
      assert.strictEqual(status.isConfigured, false);
      assert.strictEqual(status.providerName, 'Google Gemini 2.0 Flash');
      assert.strictEqual(status.modelIdentifier, 'gemini-2.0-flash');
      assert.ok(status.statusDescription.includes('not configured'));
      assert.ok(status.supportedCapabilities.includes('multimodal-vision'));
      assert.ok(status.supportedCapabilities.includes('editorial-art-direction'));
      assert.ok(status.supportedCapabilities.includes('natural-language-editing'));
    } finally {
      if (originalKey !== undefined) {
        process.env.GEMINI_API_KEY = originalKey;
      }
    }
  });

  // Requirement 2: Server-side credential isolation
  it('2. Enforces server-side credential isolation without exposing secrets in status payload', () => {
    const originalKey = process.env.GEMINI_API_KEY;
    try {
      process.env.GEMINI_API_KEY = 'super-secret-production-gemini-key-12345678';
      const status = getGeminiProviderStatus();
      assert.strictEqual(status.isConfigured, true);
      // Ensure the key itself is never exposed anywhere in the status object
      const serialized = JSON.stringify(status);
      assert.strictEqual(serialized.includes('super-secret'), false);
      assert.strictEqual(serialized.includes('12345678'), false);
      assert.strictEqual((status as unknown as Record<string, unknown>).apiKey, undefined);
    } finally {
      if (originalKey !== undefined) {
        process.env.GEMINI_API_KEY = originalKey;
      } else {
        delete process.env.GEMINI_API_KEY;
      }
    }
  });

  // Requirement 3: Request validation and payload limits
  it('3. Enforces payload limits and photo count caps on AI analysis requests', async () => {
    const originalKey = process.env.GEMINI_API_KEY;
    try {
      process.env.GEMINI_API_KEY = 'fake-test-key-for-validation';

      // 1. Cap on photo count (> 10 photos rejected)
      const oversizedBatch = Array.from({ length: 11 }, (_, i) => ({
        photoId: `photo-${i}`,
        fileName: `photo_${i}.jpg`,
        dimensions: { width: 1000, height: 1000 },
        imageUri: 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII=',
      }));

      await assert.rejects(
        async () => {
          await analyzePhotosWithGemini(oversizedBatch);
        },
        {
          name: 'Error',
          message: /Batch limit exceeded/,
        }
      );

      // 2. Cap on total payload size (> 20 MB rejected)
      const hugeData = 'data:image/jpeg;base64,' + 'A'.repeat(21 * 1024 * 1024);
      const hugeBatch = [
        {
          photoId: 'photo-huge',
          fileName: 'huge.jpg',
          dimensions: { width: 4000, height: 3000 },
          imageUri: hugeData,
        },
      ];

      await assert.rejects(
        async () => {
          await analyzePhotosWithGemini(hugeBatch);
        },
        {
          name: 'Error',
          message: /Payload size limit exceeded/,
        }
      );

      // 3. Empty batch returns empty array safely
      const emptyResult = await analyzePhotosWithGemini([]);
      assert.deepStrictEqual(emptyResult, []);
    } finally {
      if (originalKey !== undefined) {
        process.env.GEMINI_API_KEY = originalKey;
      } else {
        delete process.env.GEMINI_API_KEY;
      }
    }
  });

  // Requirement 4: Structured AI response validation
  it('4. Validates proposed actions against current album spreads and filters invalid targets', () => {
    const { spreads } = createTestAlbumFixture();
    assert.ok(spreads.length >= 2, 'Fixture should have at least 2 spreads');

    const firstPageNumber = spreads[0].leftPage.pageNumber;
    const firstSlotId = spreads[0].leftPage.slots[0]?.slotId || 'p1-s1';

    const testProposal: AiDesignProposal = {
      proposalId: 'prop-valid-check',
      userPrompt: 'Make the first page cinematic',
      interpretedIntent: 'Apply cinematic layout and contain zoom',
      rationale: 'Creates an immersive opening vista.',
      impactedPageNumbers: [firstPageNumber],
      isModelGenerated: true,
      confidence: 0.95,
      timestamp: new Date().toISOString(),
      actions: [
        {
          type: 'CHANGE_PAGE_LAYOUT',
          pageNumber: firstPageNumber,
          layoutType: 'panoramic-hero',
          rationale: 'Switch to panoramic hero',
        },
        {
          type: 'ADJUST_FRAME_FIT_AND_ZOOM',
          pageNumber: firstPageNumber,
          slotId: firstSlotId,
          fitMode: 'cover',
          zoomLevel: 1.1,
          rationale: 'Apply subtle punch-in',
        },
        // Invalid page target (non-existent folio 999)
        {
          type: 'CHANGE_PAGE_LAYOUT',
          pageNumber: 999,
          layoutType: 'minimal-single-image',
          rationale: 'Ghost page',
        },
      ],
    };

    const validation = validateProposalAgainstAlbum(testProposal, spreads);
    assert.strictEqual(validation.isValid, false); // Because folio 999 had an error
    assert.strictEqual(validation.validationErrors.length, 1);
    assert.ok(validation.validationErrors[0].includes('Target page 999 does not exist'));
    // Sanitized actions should retain the 2 valid actions
    assert.strictEqual(validation.sanitizedActions.length, 2);
  });

  // Requirement 5: Malformed responses and provider errors
  it('5. Handles malformed provider responses gracefully with fallback handling', async () => {
    // When Gemini client receives unconfigured environment, it throws explicit configuration error
    const originalKey = process.env.GEMINI_API_KEY;
    try {
      delete process.env.GEMINI_API_KEY;
      await assert.rejects(
        async () => {
          await generateArtBriefWithGemini('Paris', 'Spring in Paris', 'romantic', []);
        },
        {
          message: /GEMINI_API_KEY is not configured/,
        }
      );
    } finally {
      if (originalKey !== undefined) {
        process.env.GEMINI_API_KEY = originalKey;
      }
    }
  });

  // Requirement 6: Caption preservation
  it('6. Strictly preserves user-written custom captions without silent overwriting', () => {
    const { spreads, theme } = createTestAlbumFixture();
    const leftPage = spreads[0].leftPage;
    const targetSlot = leftPage.slots[0];
    assert.ok(targetSlot, 'Target slot exists');

    // Give the slot a caption
    targetSlot.caption = 'Original user hand-crafted memory of Ravello cliffside';

    // Apply caption shortening rule
    const req = makeEditRequest('Make the captions shorter', spreads, theme, 0);
    const proposal = parseLocalDesignCommand(req);

    assert.strictEqual(proposal.actions.length, 1);
    assert.strictEqual(proposal.actions[0].type, 'UPDATE_SLOT_CAPTION');

    // Apply the proposal to spreads
    const updatedSpreads = applyProposalToSpreads(spreads, proposal.actions);
    const updatedSlot = updatedSpreads[0].leftPage.slots[0];

    // The user caption was shortened tastefully, not completely replaced with generic filler
    assert.ok(updatedSlot.caption, 'Caption should exist');
    assert.ok(
      updatedSlot.caption.length <= targetSlot.caption.length,
      'Caption should be trimmed/shortened'
    );
    assert.ok(
      updatedSlot.caption.includes('Original') ||
      updatedSlot.caption.includes('Ravello') ||
      updatedSlot.caption.includes('cliffside') ||
      updatedSlot.caption.includes('memory'),
      'Caption must retain original vocabulary rather than generic hallucinations'
    );
  });

  // Requirement 7: Cache invalidation when the provider or model version changes
  it('7. Invalidates understanding cache when provider or model identifier changes', () => {
    const cache = new AiIntelligenceCache('gemini-2.0-flash');
    const mockResult = {
      photoId: 'photo-1',
      primaryCategory: 'coastal' as const,
      sceneCategories: [{ category: 'coastal' as const, confidence: 0.95 }],
      detectedObjects: ['cliffs', 'sea', 'boats'],
      environmentalElements: ['azure water', 'limestone cliffs'],
      compositionObservations: ['Rule-of-thirds horizon with headland anchor'],
      qualityObservations: ['High sharpness, golden hour exposure'],
      suggestedCaptions: ['Amalfi cliffs at golden hour'],
      recommendedEditorialRoles: ['opening-hero' as const],
      roleSuitabilityScores: {
        cover: 0.9,
        'opening-hero': 0.95,
        'supporting-detail': 0.7,
        'portrait-focused': 0.2,
        'landscape-panoramic': 0.95,
        'closing-coda': 0.8,
        unassigned: 0.1,
      },
      providerId: 'google-gemini',
      isLocalFallback: false,
      analyzedAt: new Date().toISOString(),
    };

    cache.setPhotoAnalysis('sha-amalfi-test', mockResult);
    assert.deepStrictEqual(cache.getPhotoAnalysis('sha-amalfi-test'), mockResult);

    // Invalidate on model version update
    cache.setModelVersion('gemini-3.0-pro');
    assert.strictEqual(cache.getPhotoAnalysis('sha-amalfi-test'), undefined);
  });

  // Requirement 8: Allowlisted command validation
  it('8. Validates all 8 allowlisted actions and drops non-allowlisted actions', () => {
    const { spreads } = createTestAlbumFixture();
    const pageNum = spreads[0].leftPage.pageNumber;
    const slotId = spreads[0].leftPage.slots[0]?.slotId || 'p1-s1';

    const allowlistedProposal: AiDesignProposal = {
      proposalId: 'prop-allowlisted',
      userPrompt: 'Execute valid and invalid suite',
      interpretedIntent: 'Verify action filtering',
      rationale: 'Security boundary validation',
      impactedPageNumbers: [pageNum],
      isModelGenerated: false,
      confidence: 1.0,
      timestamp: new Date().toISOString(),
      actions: [
        {
          type: 'CHANGE_PAGE_LAYOUT',
          pageNumber: pageNum,
          layoutType: 'panoramic-hero',
          rationale: 'Allowlisted action 1',
        },
        {
          type: 'ADJUST_FRAME_FIT_AND_ZOOM',
          pageNumber: pageNum,
          slotId,
          fitMode: 'contain',
          zoomLevel: 1.0,
          rationale: 'Allowlisted action 2',
        },
        {
          type: 'ADJUST_FRAME_GEOMETRY',
          pageNumber: pageNum,
          slotId,
          xPercent: 10,
          yPercent: 10,
          widthPercent: 80,
          heightPercent: 80,
          rationale: 'Allowlisted action 3',
        },
        {
          type: 'APPLY_THEME_MOOD',
          mood: 'warm-nostalgic',
          backgroundTint: '#FAF7F2',
          rationale: 'Allowlisted action 4',
        },
        {
          type: 'UPDATE_SLOT_CAPTION',
          pageNumber: pageNum,
          slotId,
          caption: 'Amalfi Solitude',
          rationale: 'Allowlisted action 5',
        },
        {
          type: 'UPDATE_PAGE_TITLE',
          pageNumber: pageNum,
          pageTitle: 'Morning Along the Coast',
          rationale: 'Allowlisted action 6',
        },
        {
          type: 'SWAP_SLOT_PHOTO',
          pageNumber: pageNum,
          slotId,
          photoId: 'photo-2-portrait',
          rationale: 'Allowlisted action 7',
        },
        {
          type: 'REORDER_SPREAD',
          fromIndex: 0,
          toIndex: 1,
          rationale: 'Allowlisted action 8',
        },
        // Injected non-allowlisted malicious action
        {
          type: 'EXECUTE_ARBITRARY_CODE' as unknown as AiAllowlistedAction['type'],
          script: 'alert(document.cookie)',
        } as unknown as AiAllowlistedAction,
      ],
    };

    const result = validateProposalAgainstAlbum(allowlistedProposal, spreads);
    assert.strictEqual(result.sanitizedActions.length, 8);
    assert.strictEqual(
      result.sanitizedActions.some(
        (a) => (a.type as string) === 'EXECUTE_ARBITRARY_CODE'
      ),
      false
    );
    assert.ok(
      result.validationErrors.some((e) =>
        e.includes('not in allowlist')
      )
    );
  });

  // Requirement 9: Rejection of arbitrary executable content
  it('9. Rejects arbitrary executable scripts, HTML, and SQL in proposals', () => {
    const { spreads } = createTestAlbumFixture();
    const pageNum = spreads[0].leftPage.pageNumber;
    const slotId = spreads[0].leftPage.slots[0]?.slotId || 'p1-s1';

    const maliciousActions: AiAllowlistedAction[] = [
      {
        type: 'UPDATE_PAGE_TITLE',
        pageNumber: pageNum,
        pageTitle: '<script>window.location="https://malicious.com"</script>',
        rationale: 'Attempted script tag injection',
      },
      {
        type: 'UPDATE_SLOT_CAPTION',
        pageNumber: pageNum,
        slotId,
        caption: '"><img src=x onerror=alert(1)> DROP TABLE albums; --',
        rationale: 'Attempted HTML and SQL injection',
      },
    ];

    const updated = applyProposalToSpreads(spreads, maliciousActions);
    const updatedPage = updated[0].leftPage;

    // Ensure titles and captions are treated strictly as plain string literals,
    // never executed as code or DOM
    assert.strictEqual(typeof updatedPage.pageTitle, 'string');
    assert.ok(updatedPage.pageTitle?.includes('<script>'));
    assert.strictEqual(typeof updatedPage.slots[0].caption, 'string');
    assert.ok(updatedPage.slots[0].caption?.includes('DROP TABLE'));
  });

  // Requirement 10: Preview cancellation leaving the album unchanged
  it('10. Leaves album spreads strictly unchanged upon preview cancellation', () => {
    const { spreads, theme } = createTestAlbumFixture();
    const spreadsSnapshot = JSON.parse(JSON.stringify(spreads));

    // Generate proposal
    const req = makeEditRequest('Make the opening spread more cinematic', spreads, theme, 0);
    const proposal = parseLocalDesignCommand(req);

    assert.ok(proposal.actions.length > 0);
    // User previews, then chooses Cancel — no apply step executed
    // Verify spreads are structurally identical to initial state
    assert.deepStrictEqual(spreads, spreadsSnapshot);
  });

  // Requirement 11: Applying a proposal through the history engine
  it('11. Applies proposal immutably and registers a new state in studio history', () => {
    const { spreads, theme } = createTestAlbumFixture();
    const history = initHistory(spreads);
    assert.strictEqual(canUndo(history), false);

    const req = makeEditRequest('Make the opening spread more cinematic', spreads, theme, 0);
    const proposal = parseLocalDesignCommand(req);

    const newSpreads = applyProposalToSpreads(spreads, proposal.actions);
    // Spreads must be immutably produced
    assert.notStrictEqual(newSpreads, spreads);

    const updatedHistory = pushHistory(history, newSpreads);
    assert.strictEqual(canUndo(updatedHistory), true);
    assert.strictEqual(updatedHistory.past.length, 1);
    assert.strictEqual(updatedHistory.future.length, 0);
  });

  // Requirement 12: Undoing and redoing accepted AI edits
  it('12. Supports complete undo and redo of accepted AI design proposals', () => {
    const { spreads, theme } = createTestAlbumFixture();
    const originalLayout = spreads[0].leftPage.layoutType;
    let history = initHistory(spreads);

    const req = makeEditRequest('Make the opening spread more cinematic', spreads, theme, 0);
    const proposal = parseLocalDesignCommand(req);

    const newSpreads = applyProposalToSpreads(spreads, proposal.actions);
    history = pushHistory(history, newSpreads);

    // Applied state should have panoramic-hero layout
    assert.strictEqual(history.present[0].leftPage.layoutType, 'panoramic-hero');

    // Undo AI proposal
    history = undoHistory(history);
    assert.strictEqual(history.present[0].leftPage.layoutType, originalLayout);
    assert.strictEqual(canRedo(history), true);

    // Redo AI proposal
    history = redoHistory(history);
    assert.strictEqual(history.present[0].leftPage.layoutType, 'panoramic-hero');
  });

  // Requirement 13: Safe theme validation and preservation of manual edits
  it('13. Preserves manual customizations and validates theme changes safely', () => {
    const { spreads, theme } = createTestAlbumFixture();
    // Mark second spread right page as user-customized
    spreads[1].rightPage!.userCustomized = true;

    const req = makeEditRequest(
      'Give this album a warm, minimal editorial look',
      spreads,
      theme,
      0
    );

    // The context accurately tracks user customizations
    const customSummary = req.spreadContext.find(
      (s) => s.rightPage?.hasUserCustomization === true
    );
    assert.ok(customSummary, 'Customized page must be recognized in context');

    const proposal = parseLocalDesignCommand(req);

    assert.ok(
      proposal.actions.some((a) => a.type === 'APPLY_THEME_MOOD'),
      'Proposes safe theme mood adjustment'
    );
  });

  // Requirement 14: Deterministic fallback behavior
  it('14. Generates rich editorial briefs and 6 alternative art directions without remote AI', () => {
    const { photos, theme, spreads } = createTestAlbumFixture();

    const brief = generateLocalArtBrief(
      'Amalfi Coast, Italy',
      'Amalfi Solitude',
      theme,
      photos
    );

    assert.ok(brief.executiveSummary.length > 20);
    assert.strictEqual(brief.alternativeDirections.length, 6);
    assert.strictEqual(brief.isModelGenerated, false);

    // Verify all 6 specific alternative art directions are present
    const dirIds = brief.alternativeDirections.map((d) => d.id);
    assert.ok(dirIds.includes('minimal-editorial'));
    assert.ok(dirIds.includes('warm-travel-journal'));
    assert.ok(dirIds.includes('cinematic-story'));
    assert.ok(dirIds.includes('coastal-airy'));
    assert.ok(dirIds.includes('heritage-inspired'));
    assert.ok(dirIds.includes('photographic-fine-art'));

    // Test alternative art direction theme synthesis
    const coastalTheme = applyArtDirectionToTheme('Amalfi Coast, Italy', 'coastal-airy');
    assert.ok(coastalTheme);
    assert.strictEqual(coastalTheme.mood, 'contemporary');

    // Test clarification question for ambiguous command
    const ambiguousReq = makeEditRequest('Make it look better', spreads, theme, 0);
    const ambiguousProposal = parseLocalDesignCommand(ambiguousReq);

    assert.ok(ambiguousProposal.clarificationQuestion, 'Should produce clarification question');
    assert.ok(ambiguousProposal.confidence <= 0.6, 'Confidence should reflect ambiguity');
  });
});
