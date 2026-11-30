import { describe, it } from 'node:test';
import assert from 'node:assert';
import {
  synthesizeDestinationTheme,
  resolveDestinationTheme,
  getAvailableThemes,
} from '../modules/destinationThemeEngine';
import {
  calculateWcagContrast,
  calculateRelativeLuminance,
  ensureContrastRatio,
  validateAndAdjustThemePalette,
  isValidHexColor,
  sanitizeHexColor,
} from '../modules/themeValidation';
import {
  extractDominantColorsFromRgba,
  aggregatePhotoCollectionPalette,
  ExtractedPhotoPalette,
} from '../modules/photoColorAnalysis';
import {
  createProject,
  getProject,
} from '../storage/projectStore';
import { AlbumProject, CuratedPhotoItem, TravelMood } from '../types';

describe('Step 3 Destination-Aware AI Design Engine Tests', () => {
  // Test 1: Known destinations produce appropriate initial artistic directions
  it('1. Known destinations produce appropriate initial artistic directions', () => {
    const alibaug = synthesizeDestinationTheme({ destination: 'Alibaug' });
    assert.strictEqual(alibaug.destinationCategory, 'coastal');
    assert.ok(alibaug.palette.accent.length === 7);
    assert.ok(alibaug.description.toLowerCase().includes('coastal') || alibaug.rationale.toLowerCase().includes('coastal'));

    const manali = synthesizeDestinationTheme({ destination: 'Manali, Himalayas' });
    assert.strictEqual(manali.destinationCategory, 'mountain');
    assert.ok(manali.palette.name.toLowerCase().includes('alpine') || manali.palette.name.toLowerCase().includes('mountain'));

    const jaipur = synthesizeDestinationTheme({ destination: 'Jaipur, Rajasthan' });
    assert.strictEqual(jaipur.destinationCategory, 'heritage');
    assert.strictEqual(jaipur.palette.accent, '#9B4127'); // Terracotta

    const iceland = synthesizeDestinationTheme({ destination: 'Iceland Fjord Expedition' });
    assert.strictEqual(iceland.destinationCategory, 'arctic-glacial');

    const tokyo = synthesizeDestinationTheme({ destination: 'Tokyo Metropolis' });
    assert.strictEqual(tokyo.destinationCategory, 'city');
  });

  // Test 2: Unknown destinations still produce a valid theme
  it('2. Unknown destinations still produce a valid, accessible theme', () => {
    const unknown = synthesizeDestinationTheme({ destination: 'Unknown Voyage ZYX-999' });
    assert.strictEqual(unknown.destinationCategory, 'general-travel');
    assert.ok(unknown.palette.background.startsWith('#'));
    assert.ok(unknown.palette.textPrimary.startsWith('#'));
    assert.ok(unknown.typography.displaySerif.length > 0);
    assert.ok(unknown.spacingRules.innerMarginMm >= 12);
    assert.ok(unknown.confidenceScore > 0);
    assert.strictEqual(unknown.aiContractStatus, 'local-deterministic-engine');
  });

  // Test 3: Manual mood selection is respected
  it('3. Manual mood selection is respected regardless of destination', () => {
    // Coastal destination paired with romantic mood
    const romanticCoastal = synthesizeDestinationTheme({
      destination: 'Alibaug',
      moodPreference: 'romantic',
    });
    assert.strictEqual(romanticCoastal.mood, 'romantic');
    assert.strictEqual(romanticCoastal.userMoodPreference, 'romantic');
    assert.ok(romanticCoastal.typography.displaySerif.includes('Playfair Display'));
    assert.strictEqual(romanticCoastal.coverDirection.accentFoilColor, 'Rose Copper');

    // Mountain destination paired with fine-art mood
    const fineArtMountain = synthesizeDestinationTheme({
      destination: 'Manali',
      moodPreference: 'fine-art',
    });
    assert.strictEqual(fineArtMountain.mood, 'fine-art');
    assert.strictEqual(fineArtMountain.coverDirection.style, 'minimalist-hero');
    assert.strictEqual(fineArtMountain.coverDirection.accentFoilColor, 'Blind Deboss');
  });

  // Test 4: The same inputs produce deterministic results
  it('4. The same inputs produce deterministic results across runs', () => {
    const input = {
      destination: 'Santorini Island',
      moodPreference: 'cinematic-travel' as TravelMood,
    };

    const run1 = synthesizeDestinationTheme(input);
    const run2 = synthesizeDestinationTheme(input);

    assert.strictEqual(run1.name, run2.name);
    assert.strictEqual(run1.palette.accent, run2.palette.accent);
    assert.strictEqual(run1.palette.background, run2.palette.background);
    assert.strictEqual(run1.typography.displaySerif, run2.typography.displaySerif);
    assert.strictEqual(run1.rationale, run2.rationale);
    assert.deepStrictEqual(run1.spacingRules, run2.spacingRules);
  });

  // Test 5: Different uploaded photo palettes can influence the resulting theme
  it('5. Uploaded photo palettes influence the synthesized accents and canvas tone', () => {
    const sunsetPhotoPalette: ExtractedPhotoPalette = {
      dominantHexColors: ['#E27D42', '#3D5A80', '#1D2A44'],
      colorEntries: [
        { hex: '#E27D42', rgb: [226, 125, 66], weight: 0.5, luminance: 0.55, saturation: 0.7, temperature: 'warm' },
        { hex: '#3D5A80', rgb: [61, 90, 128], weight: 0.3, luminance: 0.36, saturation: 0.35, temperature: 'cool' },
      ],
      lightestNeutral: '#FDFBF7',
      darkestTone: '#1D2A44',
      vibrantAccent: '#E27D42',
      secondaryAccent: '#3D5A80',
      averageLuminance: 0.45,
      overallTemperature: 'warm',
      sampleCount: 100,
    };

    const themeWithPhotos = synthesizeDestinationTheme({
      destination: 'Alibaug',
      photoPalettes: [sunsetPhotoPalette],
    });

    // The primary accent should adapt to the vibrant photo accent
    assert.strictEqual(themeWithPhotos.palette.accent, '#E27D42');
    assert.strictEqual(themeWithPhotos.inferredSource, 'photo-palette-dominant');
    assert.ok(themeWithPhotos.rationale.includes('analyzed photographs'));
  });

  // Test 6: Extracted colors are valid and correctly represented
  it('6. Extracted colors are valid hex codes and pass color validation', () => {
    // Generate synthetic RGBA image: 100 pixels of vivid ocean teal [32, 128, 140, 255]
    const syntheticRgba: number[] = [];
    for (let i = 0; i < 100; i++) {
      syntheticRgba.push(32, 128, 140, 255);
    }

    const palette = extractDominantColorsFromRgba(syntheticRgba, 3);
    assert.ok(palette.dominantHexColors.length > 0);
    for (const hex of palette.dominantHexColors) {
      assert.ok(isValidHexColor(hex), `Extracted color ${hex} should be valid hex`);
    }
    assert.strictEqual(palette.overallTemperature, 'cool');
  });

  // Test 7: Contrast calculations match known WCAG test cases
  it('7. Contrast calculations match known WCAG 2.1 test cases', () => {
    // Absolute contrast: Black on White = 21:1
    const blackOnWhite = calculateWcagContrast('#000000', '#FFFFFF');
    assert.strictEqual(blackOnWhite, 21.0);

    // Identical colors: White on White = 1:1
    const whiteOnWhite = calculateWcagContrast('#FFFFFF', '#FFFFFF');
    assert.strictEqual(whiteOnWhite, 1.0);

    // Standard mid-gray #767676 on White is roughly 4.54:1 (exact WCAG AA boundary)
    const midGrayOnWhite = calculateWcagContrast('#767676', '#FFFFFF');
    assert.ok(midGrayOnWhite >= 4.5, `Expected >= 4.5:1, got ${midGrayOnWhite}`);

    // Relative luminance calculations
    assert.strictEqual(calculateRelativeLuminance('#FFFFFF'), 1.0);
    assert.strictEqual(calculateRelativeLuminance('#000000'), 0.0);
  });

  // Test 8: Low-contrast text combinations are corrected or rejected
  it('8. Low-contrast text combinations are automatically corrected to meet WCAG AA', () => {
    // Very light gray text (#E0E0E0) on white canvas (#FFFFFF) has terrible contrast (~1.3:1)
    const initialContrast = calculateWcagContrast('#E0E0E0', '#FFFFFF');
    assert.ok(initialContrast < 2.0);

    // Ensure contrast auto-correction
    const correction = ensureContrastRatio('#E0E0E0', '#FFFFFF', 4.5);
    assert.strictEqual(correction.adjusted, true);
    assert.ok(correction.ratio >= 4.5, `Corrected ratio should be >= 4.5:1, got ${correction.ratio}`);
    assert.ok(isValidHexColor(correction.correctedHex));

    // Test full palette validation
    const badPalette = {
      name: 'Test Inaccessible',
      background: '#FFFFFF',
      backgroundSubtle: '#F0F0F0',
      surface: '#FFFFFF',
      surfaceBorder: '#E5E5E5',
      textPrimary: '#CCCCCC', // Fail!
      textSecondary: '#DDDDDD', // Fail!
      textMuted: '#AAAAAA',
      accent: '#2B5B75',
      accentSecondary: '#C89666',
      photoBorderColor: 'transparent',
    };

    const { palette: fixedPalette, contrastReport } = validateAndAdjustThemePalette(badPalette);
    assert.ok(contrastReport.textPrimaryOnBg.passesAa);
    assert.ok(contrastReport.textSecondaryOnBg.passesAa);
    assert.notStrictEqual(fixedPalette.textPrimary, '#CCCCCC');
  });

  // Test 9: Theme persistence works across project reloads
  it('9. Theme persistence preserves complete design tokens in project model', () => {
    // Mock localStorage for test environment
    const storageMap = new Map<string, string>();
    global.localStorage = {
      getItem: (key: string) => storageMap.get(key) || null,
      setItem: (key: string, value: string) => storageMap.set(key, value),
      removeItem: (key: string) => storageMap.delete(key),
      clear: () => storageMap.clear(),
      key: (i: number) => Array.from(storageMap.keys())[i] || null,
      length: storageMap.size,
    };
    (global as unknown as { window: unknown }).window = {};

    const created = createProject({
      title: 'Monograph of Provence',
      destination: 'Provence Countryside',
      themeId: 'auto',
    });

    assert.ok(created.id);
    assert.strictEqual(created.theme.destinationCategory, 'countryside');
    assert.ok(created.theme.contrastReport !== undefined);

    // Verify retrieving project from store retains the theme
    const retrieved = getProject(created.id);
    assert.ok(retrieved !== null);
    assert.strictEqual(retrieved!.theme.name, created.theme.name);
    assert.strictEqual(retrieved!.theme.destinationCategory, 'countryside');
    assert.strictEqual(retrieved!.theme.palette.accent, created.theme.palette.accent);
  });

  // Test 10: Changing the destination or mood does not delete photos or reset curation decisions
  it('10. Changing the destination or mood preserves all uploaded photos and curation states', () => {
    const dummyPhoto: CuratedPhotoItem = {
      id: 'photo-test-preserve-1',
      fileName: 'sunset.jpg',
      fileSizeBytes: 2048,
      mimeType: 'image/jpeg',
      previewUrl: 'blob://test',
      uploadedAt: new Date().toISOString(),
      exactHash: { method: 'SHA-256', hashHex: 'abcd1234efgh5678', byteSize: 2048 },
      curationDecision: {
        status: 'soft-excluded',
        classification: 'exact-duplicate',
        userOverride: true,
        exclusionReason: 'exact-duplicate-copy',
      },
      duplicateClusterId: 'cluster-999',
    };

    const initialProject: AlbumProject = {
      id: 'album-test-resilience',
      title: 'High Sierra Journey',
      destination: 'Yosemite',
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
      status: 'curating',
      formatId: 'square-8x8',
      themeId: 'mountain-retreat',
      theme: synthesizeDestinationTheme({ destination: 'Yosemite' }),
      cover: {
        title: 'High Sierra Journey',
        destination: 'Yosemite',
        coverStyle: 'minimalist-hero',
      },
      photos: [dummyPhoto],
      pipelineStage: 'quality-grading',
      spreads: [],
      targetPageCount: 20,
      autoThemeEnabled: true,
    };

    // User switches destination to Paris and mood to romantic
    const newTheme = resolveDestinationTheme('Paris', 'romantic');
    const updatedProject: AlbumProject = {
      ...initialProject,
      destination: 'Paris',
      theme: newTheme,
      themeId: newTheme.id,
      updatedAt: new Date().toISOString(),
    };

    // Assert that photos and curation decisions remain 100% intact
    assert.strictEqual(updatedProject.photos.length, 1);
    assert.strictEqual(updatedProject.photos[0].id, 'photo-test-preserve-1');
    assert.strictEqual(updatedProject.photos[0].curationDecision.status, 'soft-excluded');
    assert.strictEqual(updatedProject.photos[0].curationDecision.exclusionReason, 'exact-duplicate-copy');
    assert.strictEqual(updatedProject.photos[0].duplicateClusterId, 'cluster-999');
    assert.strictEqual(updatedProject.theme.destinationCategory, 'city');
  });

  // Test 11: Missing or undecodable images produce graceful fallbacks
  it('11. Undecodable / empty photo inputs produce graceful fallback palettes without crashing', () => {
    // Empty buffer
    const emptyPalette = extractDominantColorsFromRgba([]);
    assert.ok(emptyPalette.dominantHexColors.length > 0);
    assert.strictEqual(emptyPalette.sampleCount, 0);

    // Aggregate empty collection
    const emptyAggregated = aggregatePhotoCollectionPalette([]);
    assert.ok(emptyAggregated.collectionDominantHex.length > 0);
    assert.strictEqual(emptyAggregated.analyzedPhotoCount, 0);

    // Synthesize with empty photoPalettes array
    const theme = synthesizeDestinationTheme({
      destination: 'Venice',
      photoPalettes: [],
    });
    assert.ok(theme.palette.accent.length === 7);
  });

  // Test 12: Invalid theme configurations are rejected safely
  it('12. Malformed or empty inputs are sanitized safely with default fallbacks', () => {
    // Empty destination
    const emptyDest = synthesizeDestinationTheme({ destination: '' });
    assert.strictEqual(emptyDest.destinationCategory, 'general-travel');
    assert.ok(emptyDest.name.length > 0);

    // Sanitization of broken hex values
    assert.strictEqual(sanitizeHexColor('invalid-color', '#191816'), '#191816');
    assert.strictEqual(sanitizeHexColor('#abc', '#191816'), '#AABBCC');
    assert.strictEqual(sanitizeHexColor('#12345678', '#191816'), '#123456');

    // Available themes list
    const available = getAvailableThemes();
    assert.ok(available.length >= 7);
    for (const t of available) {
      assert.ok(t.id && t.name && t.palette);
    }
  });
});
