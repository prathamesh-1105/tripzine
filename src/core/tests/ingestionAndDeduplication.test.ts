import { describe, it } from 'node:test';
import assert from 'node:assert';
import {
  computeExactFileHash,
  computeDHashFromGrayscaleMatrix,
  calculateHammingDistance,
  DEFAULT_SIMILARITY_THRESHOLDS,
} from '../modules/photoFingerprinting';
import {
  classifyPhotoSimilarity,
  runComprehensiveDuplicateAnalysis,
  togglePhotoInclusion,
} from '../modules/duplicateDetection';
import {
  calculateEffectivePrintPpi,
  evaluateResolutionAdequacy,
  computeLaplacianVariance,
  computeExposureMetrics,
} from '../modules/imageQualityAssessment';
import { validateImageFile, MAX_ALBUM_PHOTOS, MAX_UPLOAD_BATCH_FILES } from '../modules/photoIngestion';
import { CuratedPhotoItem } from '../types';

describe('Step 2 Photo Ingestion & Duplicate Intelligence Engine Tests', () => {
  // Test 1: Two byte-identical files with different filenames produce the same SHA-256 fingerprint
  it('1. Byte-identical files with different names produce identical SHA-256 fingerprints', async () => {
    const rawBytes = new TextEncoder().encode('ATELIER_VOYAGE_IMAGE_PAYLOAD_TEST_DATA_BYTES_12345');
    const fileA = new File([rawBytes], 'amalfi_original.jpg', { type: 'image/jpeg' });
    const fileB = new File([rawBytes], 'amalfi_renamed_copy.jpg', { type: 'image/jpeg' });

    const hashA = await computeExactFileHash(fileA);
    const hashB = await computeExactFileHash(fileB);

    assert.strictEqual(hashA.method, 'SHA-256');
    assert.strictEqual(hashB.method, 'SHA-256');
    assert.strictEqual(hashA.hashHex, hashB.hashHex);
    assert.strictEqual(hashA.byteSize, hashB.byteSize);
  });

  // Test 2: Two different image contents produce different fingerprints
  it('2. Different image contents produce distinct fingerprints', async () => {
    const bytesA = new TextEncoder().encode('IMAGE_CONTENT_SAMPLE_A');
    const bytesB = new TextEncoder().encode('IMAGE_CONTENT_SAMPLE_B');

    const fileA = new File([bytesA], 'photo_a.jpg', { type: 'image/jpeg' });
    const fileB = new File([bytesB], 'photo_b.jpg', { type: 'image/jpeg' });

    const hashA = await computeExactFileHash(fileA);
    const hashB = await computeExactFileHash(fileB);

    assert.notStrictEqual(hashA.hashHex, hashB.hashHex);
  });

  // Test 3: Known perceptual-hash test fixture produces expected hash
  it('3. Deterministic grayscale matrix fixture produces expected 64-bit dHash', () => {
    // 8 rows x 9 columns matrix where row 0 is strictly decreasing: 9, 8, 7, 6, 5, 4, 3, 2, 1 -> bits 11111111
    // and row 1 is strictly increasing: 1, 2, 3, 4, 5, 6, 7, 8, 9 -> bits 00000000
    const fixtureMatrix: number[][] = [
      [9, 8, 7, 6, 5, 4, 3, 2, 1],
      [1, 2, 3, 4, 5, 6, 7, 8, 9],
      [9, 8, 7, 6, 5, 4, 3, 2, 1],
      [1, 2, 3, 4, 5, 6, 7, 8, 9],
      [9, 8, 7, 6, 5, 4, 3, 2, 1],
      [1, 2, 3, 4, 5, 6, 7, 8, 9],
      [9, 8, 7, 6, 5, 4, 3, 2, 1],
      [1, 2, 3, 4, 5, 6, 7, 8, 9],
    ];

    const dHash = computeDHashFromGrayscaleMatrix(fixtureMatrix);
    assert.strictEqual(dHash.method, 'dHash-64');
    assert.strictEqual(dHash.bitString.length, 64);

    const expectedRow0 = '11111111';
    const expectedRow1 = '00000000';
    assert.strictEqual(dHash.bitString.slice(0, 8), expectedRow0);
    assert.strictEqual(dHash.bitString.slice(8, 16), expectedRow1);
  });

  // Test 4: The similarity distance calculation works correctly (Hamming distance)
  it('4. Hamming distance calculates bit-difference count accurately', () => {
    const hashA = '1111000011110000111100001111000011110000111100001111000011110000';
    const hashB = '1111000011110000111100001111000011110000111100001111000011110000'; // 0 diffs
    const hashC = '1111000011110000111100001111000011110000111100001111000011110011'; // 2 diffs at end
    const hashOpposite = '0000111100001111000011110000111100001111000011110000111100001111'; // 64 diffs

    assert.strictEqual(calculateHammingDistance(hashA, hashB), 0);
    assert.strictEqual(calculateHammingDistance(hashA, hashC), 2);
    assert.strictEqual(calculateHammingDistance(hashA, hashOpposite), 64);
  });

  // Test 5: A matching image is classified according to configured thresholds
  it('5. Matching images are categorized into exact-duplicate, likely-visual-duplicate, similar-photo, or unique', () => {
    const baseHash = '1'.repeat(64);
    const likelyDupHash = '1'.repeat(61) + '000'; // 3 bits diff
    const similarHash = '1'.repeat(55) + '0'.repeat(9); // 9 bits diff
    const uniqueHash = '0'.repeat(64); // 64 bits diff

    const refPhoto: CuratedPhotoItem = {
      id: 'photo-ref-1',
      fileName: 'ref.jpg',
      fileSizeBytes: 1000,
      mimeType: 'image/jpeg',
      previewUrl: '',
      uploadedAt: '2026-01-01T00:00:00Z',
      exactHash: { method: 'SHA-256', hashHex: 'aaaa1111', byteSize: 1000 },
      perceptualHash: { method: 'dHash-64', bitString: baseHash },
      curationDecision: { status: 'included', classification: 'unique', userOverride: false },
    };

    // Candidate 1: Exact duplicate
    const candidateExact: CuratedPhotoItem = {
      ...refPhoto,
      id: 'photo-cand-exact',
      fileName: 'ref_copy.jpg',
    };
    const classExact = classifyPhotoSimilarity(candidateExact, [refPhoto], DEFAULT_SIMILARITY_THRESHOLDS);
    assert.strictEqual(classExact.classification, 'exact-duplicate');
    assert.strictEqual(classExact.hammingDistance, 0);

    // Candidate 2: Likely visual duplicate (3 bits)
    const candidateLikely: CuratedPhotoItem = {
      ...refPhoto,
      id: 'photo-cand-likely',
      fileName: 'ref_compressed.jpg',
      exactHash: { method: 'SHA-256', hashHex: 'bbbb2222', byteSize: 950 },
      perceptualHash: { method: 'dHash-64', bitString: likelyDupHash },
    };
    const classLikely = classifyPhotoSimilarity(candidateLikely, [refPhoto], DEFAULT_SIMILARITY_THRESHOLDS);
    assert.strictEqual(classLikely.classification, 'likely-visual-duplicate');
    assert.strictEqual(classLikely.hammingDistance, 3);

    // Candidate 3: Similar alternate photo (9 bits)
    const candidateSimilar: CuratedPhotoItem = {
      ...refPhoto,
      id: 'photo-cand-similar',
      fileName: 'ref_burst_shot.jpg',
      exactHash: { method: 'SHA-256', hashHex: 'cccc3333', byteSize: 1020 },
      perceptualHash: { method: 'dHash-64', bitString: similarHash },
    };
    const classSimilar = classifyPhotoSimilarity(candidateSimilar, [refPhoto], DEFAULT_SIMILARITY_THRESHOLDS);
    assert.strictEqual(classSimilar.classification, 'similar-photo');
    assert.strictEqual(classSimilar.hammingDistance, 9);

    // Candidate 4: Unique (64 bits)
    const candidateUnique: CuratedPhotoItem = {
      ...refPhoto,
      id: 'photo-cand-unique',
      fileName: 'sunset.jpg',
      exactHash: { method: 'SHA-256', hashHex: 'dddd4444', byteSize: 2000 },
      perceptualHash: { method: 'dHash-64', bitString: uniqueHash },
    };
    const classUnique = classifyPhotoSimilarity(candidateUnique, [refPhoto], DEFAULT_SIMILARITY_THRESHOLDS);
    assert.strictEqual(classUnique.classification, 'unique');
  });

  // Test 6: A different image is not automatically excluded simply because it shares a filename pattern or destination
  it('6. Different images sharing filename prefixes or destinations are NEVER excluded', () => {
    const photo1: CuratedPhotoItem = {
      id: 'alibaug-photo-001',
      fileName: 'Alibaug_Trip_01.jpg',
      fileSizeBytes: 2000000,
      mimeType: 'image/jpeg',
      previewUrl: '',
      uploadedAt: '2026-03-20T10:00:00Z',
      exactHash: { method: 'SHA-256', hashHex: '1111111111111111', byteSize: 2000000 },
      perceptualHash: { method: 'dHash-64', bitString: '1'.repeat(64) },
      curationDecision: { status: 'included', classification: 'unique', userOverride: false },
    };

    const photo2: CuratedPhotoItem = {
      id: 'alibaug-photo-002',
      fileName: 'Alibaug_Trip_02.jpg',
      fileSizeBytes: 2500000,
      mimeType: 'image/jpeg',
      previewUrl: '',
      uploadedAt: '2026-03-20T10:05:00Z',
      exactHash: { method: 'SHA-256', hashHex: '2222222222222222', byteSize: 2500000 },
      perceptualHash: { method: 'dHash-64', bitString: '0'.repeat(64) }, // entirely different visual content
      curationDecision: { status: 'included', classification: 'unique', userOverride: false },
    };

    const analysis = runComprehensiveDuplicateAnalysis([photo1, photo2]);
    assert.strictEqual(analysis.summary.exactDuplicates, 0);
    assert.strictEqual(analysis.summary.softExcludedCount, 0);
    assert.strictEqual(analysis.updatedPhotos[0].curationDecision.status, 'included');
    assert.strictEqual(analysis.updatedPhotos[1].curationDecision.status, 'included');
    assert.strictEqual(analysis.updatedPhotos[0].curationDecision.classification, 'unique');
    assert.strictEqual(analysis.updatedPhotos[1].curationDecision.classification, 'unique');
  });

  // Test 7: Exact duplicate candidates can be restored or manually included
  it('7. Soft-excluded duplicate candidates can be manually included/restored', () => {
    const original: CuratedPhotoItem = {
      id: 'photo-orig',
      fileName: 'temple.jpg',
      fileSizeBytes: 3000000,
      mimeType: 'image/jpeg',
      previewUrl: '',
      uploadedAt: '2026-01-10T12:00:00Z',
      exactHash: { method: 'SHA-256', hashHex: 'abcdef123456', byteSize: 3000000 },
      curationDecision: { status: 'included', userOverride: false },
    };

    const duplicateCopy: CuratedPhotoItem = {
      id: 'photo-dup',
      fileName: 'temple_copy.jpg',
      fileSizeBytes: 3000000,
      mimeType: 'image/jpeg',
      previewUrl: '',
      uploadedAt: '2026-01-10T12:01:00Z',
      exactHash: { method: 'SHA-256', hashHex: 'abcdef123456', byteSize: 3000000 },
      curationDecision: { status: 'included', userOverride: false },
    };

    // Analyze duplicates: duplicateCopy becomes soft-excluded
    const { updatedPhotos } = runComprehensiveDuplicateAnalysis([original, duplicateCopy]);
    const dupAfterAnalysis = updatedPhotos.find((p) => p.id === 'photo-dup')!;
    assert.strictEqual(dupAfterAnalysis.curationDecision.status, 'soft-excluded');
    assert.strictEqual(dupAfterAnalysis.curationDecision.exclusionReason, 'exact-duplicate-copy');

    // User restores the photo
    const restored = togglePhotoInclusion(dupAfterAnalysis, true);
    assert.strictEqual(restored.curationDecision.status, 'included');
    assert.strictEqual(restored.curationDecision.userOverride, true);
    assert.strictEqual(restored.curationDecision.exclusionReason, undefined);
  });

  // Test 8: Original photographs are never deleted by duplicate detection
  it('8. Original photos are NEVER deleted from the library during duplicate detection', () => {
    const list: CuratedPhotoItem[] = [
      {
        id: 'p1',
        fileName: 'a.jpg',
        fileSizeBytes: 100,
        mimeType: 'image/jpeg',
        previewUrl: '',
        uploadedAt: '2026-01-01T00:00:00Z',
        exactHash: { method: 'SHA-256', hashHex: 'same-hash', byteSize: 100 },
        curationDecision: { status: 'included', userOverride: false },
      },
      {
        id: 'p2',
        fileName: 'a_dup.jpg',
        fileSizeBytes: 100,
        mimeType: 'image/jpeg',
        previewUrl: '',
        uploadedAt: '2026-01-01T00:01:00Z',
        exactHash: { method: 'SHA-256', hashHex: 'same-hash', byteSize: 100 },
        curationDecision: { status: 'included', userOverride: false },
      },
    ];

    const result = runComprehensiveDuplicateAnalysis(list);
    assert.strictEqual(result.updatedPhotos.length, 2, 'Total photo count must remain exactly 2');
    assert.strictEqual(result.updatedPhotos[0].id, 'p1');
    assert.strictEqual(result.updatedPhotos[1].id, 'p2');
    assert.strictEqual(result.updatedPhotos[0].curationDecision.status, 'included');
    assert.strictEqual(result.updatedPhotos[1].curationDecision.status, 'soft-excluded');
  });

  // Test 9: Quality calculations use actual image dimensions and intended print size
  it('9. Effective print PPI and resolution adequacy are calculated from actual dimensions and target size', () => {
    // 2400 x 2400 at 8" x 8" = exactly 300 PPI (print-ready)
    const ppi300 = calculateEffectivePrintPpi(2400, 2400, 8.0, 8.0);
    assert.strictEqual(ppi300, 300);

    const adequacy300 = evaluateResolutionAdequacy(2400, 2400, 8.0, 8.0);
    assert.strictEqual(adequacy300.resolutionAdequacy, 'print-ready-300dpi');
    assert.strictEqual(adequacy300.megapixels, 5.8);

    // 1200 x 1200 at 8" x 8" = 150 PPI (acceptable)
    const ppi150 = calculateEffectivePrintPpi(1200, 1200, 8.0, 8.0);
    assert.strictEqual(ppi150, 150);
    const adequacy150 = evaluateResolutionAdequacy(1200, 1200, 8.0, 8.0);
    assert.strictEqual(adequacy150.resolutionAdequacy, 'acceptable-150-300dpi');

    // 600 x 600 at 8" x 8" = 75 PPI (low resolution warning)
    const ppi75 = calculateEffectivePrintPpi(600, 600, 8.0, 8.0);
    assert.strictEqual(ppi75, 75);
    const adequacy75 = evaluateResolutionAdequacy(600, 600, 8.0, 8.0);
    assert.strictEqual(adequacy75.resolutionAdequacy, 'low-resolution-warning');
  });

  // Test 10: Upload errors and invalid files are handled gracefully
  it('10. Invalid, oversized, or unsupported files return explicit validation errors', () => {
    // 0-byte file
    const emptyFile = new File([], 'empty.jpg', { type: 'image/jpeg' });
    const emptyError = validateImageFile(emptyFile);
    assert.notStrictEqual(emptyError, null);
    assert.strictEqual(emptyError?.reason, 'empty-file');

    // Unsupported format (e.g. video or PDF)
    const pdfFile = new File([new Uint8Array(500)], 'notes.pdf', { type: 'application/pdf' });
    const pdfError = validateImageFile(pdfFile);
    assert.notStrictEqual(pdfError, null);
    assert.strictEqual(pdfError?.reason, 'unsupported-format');

    // Valid file
    const validJpg = new File([new Uint8Array(2048)], 'coastal_sunset.jpg', { type: 'image/jpeg' });
    const validError = validateImageFile(validJpg);
    assert.strictEqual(validError, null);
  });

  // Extra Test: Laplacian Sharpness Variance and Exposure Metrics
  it('Bonus: Laplacian variance heuristic distinguishes sharp edges from uniform blur', () => {
    // Sharp checkerboard pattern: high variance
    const sharpPixels: number[] = [];
    for (let y = 0; y < 10; y++) {
      for (let x = 0; x < 10; x++) {
        sharpPixels.push((x + y) % 2 === 0 ? 255 : 0);
      }
    }
    const sharpMetrics = computeLaplacianVariance(sharpPixels, 10, 10);
    assert.ok(sharpMetrics.variance > 50, `Sharp variance should be > 50 (got ${sharpMetrics.variance})`);
    assert.ok(sharpMetrics.sharpnessScore >= 80, 'Sharpness score should be >= 80');

    // Test exposure metrics
    const clippedPixels = [
      0, 1, 2, 0, // 4 clipped shadows (< 15)
      255, 254, 252, 255, // 4 clipped highlights (> 245)
      128, 128, // 2 midtones
    ];
    const exposure = computeExposureMetrics(clippedPixels);
    assert.strictEqual(exposure.clippedShadowsPercent, 40);
    assert.strictEqual(exposure.clippedHighlightsPercent, 40);
    assert.ok(exposure.flags.includes('underexposed_shadows'));
    assert.ok(exposure.flags.includes('clipped_highlights'));
  });

  it('Capacity & Performance: Supports 30,000 photo cap and high-volume duplicate analysis', () => {
    assert.strictEqual(MAX_ALBUM_PHOTOS, 30000);
    assert.strictEqual(MAX_UPLOAD_BATCH_FILES, 30000);

    // Synthesize 1,000 photos with distinct 64-bit hashes + 1 exact duplicate
    const batch: CuratedPhotoItem[] = [];
    for (let i = 0; i < 1000; i++) {
      const bitStr = i
        .toString(2)
        .padStart(16, '0')
        .repeat(4);
      batch.push({
        id: `bulk-${i}`,
        fileName: `img_${i}.jpg`,
        fileSizeBytes: 2048,
        mimeType: 'image/jpeg',
        previewUrl: '',
        uploadedAt: '2026-06-01T10:00:00Z',
        exactHash: { method: 'SHA-256', hashHex: `sha-${i}`, byteSize: 2048 },
        perceptualHash: { method: 'dHash-64', bitString: bitStr },
        curationDecision: { status: 'included', userOverride: false },
      });
    }
    batch.push({
      ...batch[0],
      id: 'bulk-exact-dup',
      fileName: 'img_0_dup.jpg',
    });

    const t0 = Date.now();
    const res = runComprehensiveDuplicateAnalysis(batch);
    const elapsed = Date.now() - t0;

    assert.strictEqual(res.updatedPhotos.length, 1001);
    assert.strictEqual(res.summary.exactDuplicates, 2);
    assert.ok(elapsed < 2000, `1,000-photo dedupe should complete rapidly (took ${elapsed}ms)`);
  });
});
