import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  mmToPoints,
  pointsToMm,
  inchesToPoints,
  pointsToInches,
  computePageGeometry,
  generateCropMarksCoordinates,
} from '../modules/printExportEngine/pageGeometry';
import {
  calculateEffectivePpi,
  auditSlotResolution,
} from '../modules/printExportEngine/imageProcessor';
import {
  wrapTextToWidth,
  sanitizeTextForPdf,
  hexToPdfRgb,
} from '../modules/printExportEngine/typographyRenderer';
import { generateAlbumPdf } from '../modules/printExportEngine/pdfGenerator';
import { resolveDestinationTheme } from '../modules/destinationThemeEngine';
import {
  STANDARD_ALBUM_FORMATS,
  DEFAULT_PAPER_SPECIFICATION,
  calculateBookSpineThickness,
  getAlbumFormatSpec,
} from '../modules/printExportEngine';
import { AlbumProject, CuratedPhotoItem, LayoutSlot } from '../types';
import { PDFDocument, StandardFonts } from 'pdf-lib';

describe('Print Export Engine — Step 8 Prepress Tests', () => {
  describe('Unit Conversions & Page Geometry', () => {
    it('converts accurately between millimeters and PDF PostScript points (72 pt / inch)', () => {
      // 25.4 mm = exactly 72 points
      assert.ok(Math.abs(mmToPoints(25.4) - 72.0) < 0.1);
      assert.ok(Math.abs(pointsToMm(72) - 25.4) < 0.1);

      // Standard bleed 3.175mm (0.125 inches) = exactly 9 points
      assert.ok(Math.abs(mmToPoints(3.175) - 9.0) < 0.1);
      assert.ok(Math.abs(pointsToMm(9) - 3.175) < 0.1);
    });

    it('converts accurately between inches and PDF points', () => {
      assert.strictEqual(inchesToPoints(8.0), 576);
      assert.strictEqual(inchesToPoints(10.0), 720);
      assert.strictEqual(pointsToInches(576), 8.0);
      assert.strictEqual(pointsToInches(720), 10.0);
    });

    it('computes correct MediaBox, BleedBox, and TrimBox offsets for standard 8x8 square', () => {
      const format = STANDARD_ALBUM_FORMATS['square-8x8'];
      const geo = computePageGeometry(format, { includeBleed: true, includeCropMarks: true });

      assert.strictEqual(geo.trimWidthPt, 576);
      assert.strictEqual(geo.trimHeightPt, 576);
      assert.ok(Math.abs(geo.bleedMarginPt - 9.0) < 0.1);
      assert.strictEqual(geo.slugMarginPt, 24);

      // Trim origin starts at slug (24) + bleed (9) = 33 pt
      assert.ok(Math.abs(geo.trimOriginX - 33.0) < 0.1);
      assert.ok(Math.abs(geo.trimOriginY - 33.0) < 0.1);

      // Total page width = 576 + 33*2 = 642 pt
      assert.ok(Math.abs(geo.pageWidthPt - 642.0) < 0.1);
      assert.ok(Math.abs(geo.pageHeightPt - 642.0) < 0.1);
    });

    it('generates 8 vector crop mark segments outside the trim boundary', () => {
      const format = STANDARD_ALBUM_FORMATS['square-8x8'];
      const geo = computePageGeometry(format, { includeBleed: true, includeCropMarks: true });
      const marks = generateCropMarksCoordinates(geo);

      assert.strictEqual(marks.length, 8); // 2 ticks per corner * 4 corners
      marks.forEach((m) => {
        assert.strictEqual(typeof m.x1, 'number');
        assert.strictEqual(typeof m.y1, 'number');
        assert.strictEqual(typeof m.x2, 'number');
        assert.strictEqual(typeof m.y2, 'number');
      });
    });

    it('calculates physical spine thickness for 40-page album on 200 gsm fine art paper', () => {
      const spine = calculateBookSpineThickness(40, DEFAULT_PAPER_SPECIFICATION);
      assert.strictEqual(spine.sheetCount, 20);
      // 20 sheets * 0.14mm + 2.5mm binder board = 5.3 mm
      assert.strictEqual(spine.spineWidthMm, 5.3);
      assert.ok(spine.spineWidthPoints > 14);
    });

    it('retrieves A4 portrait and landscape specifications correctly', () => {
      const a4p = getAlbumFormatSpec('a4-portrait');
      assert.strictEqual(a4p.dimensions.widthMm, 210);
      assert.strictEqual(a4p.dimensions.heightMm, 297);

      const a4l = getAlbumFormatSpec('a4-landscape');
      assert.strictEqual(a4l.dimensions.widthMm, 297);
      assert.strictEqual(a4l.dimensions.heightMm, 210);
    });
  });

  describe('Effective PPI & Photographic Resolution', () => {
    const mockPhoto: CuratedPhotoItem = {
      id: 'photo-test-1',
      fileName: 'matterhorn_dawn.jpg',
      fileSizeBytes: 4500000,
      mimeType: 'image/jpeg',
      previewUrl: 'data:image/jpeg;base64,/9j/4AAQSkZJRg==',
      uploadedAt: '2026-06-01T00:00:00Z',
      exactHash: { method: 'SHA-256', hashHex: 'abc', byteSize: 4500000 },
      quality: {
        width: 3600,
        height: 2400,
        aspectRatio: 1.5,
        megapixelCount: 8.64,
        sharpnessScore: 92,
        exposureScore: 90,
        resolutionAdequacy: 'print-ready-300dpi',
        compositionScore: 88,
        overallQualityGrade: 'exhibition',
        qualityFlags: [],
      },
      curationDecision: { status: 'included', userOverride: false },
    };

    it('calculates true placed PPI based on frame dimensions and source pixels', () => {
      const format = STANDARD_ALBUM_FORMATS['square-8x8']; // 8 x 8 inches
      const fullBleedSlot: LayoutSlot = {
        slotId: 'slot-1',
        xPercent: 0,
        yPercent: 0,
        widthPercent: 100, // 8 inches
        heightPercent: 100, // 8 inches
      };

      // 3600px / 8in = 450 PPI (X), 2400px / 8in = 300 PPI (Y) -> min = 300 PPI
      const ppi = calculateEffectivePpi(mockPhoto, fullBleedSlot, format);
      assert.strictEqual(ppi, 300);
    });

    it('reduces effective PPI proportionally when in-frame zoom is increased', () => {
      const format = STANDARD_ALBUM_FORMATS['square-8x8'];
      const zoomedSlot: LayoutSlot = {
        slotId: 'slot-2',
        xPercent: 0,
        yPercent: 0,
        widthPercent: 100,
        heightPercent: 100,
        zoomLevel: 2.0, // Zoomed in 2x: visible pixels halved
      };

      const ppi = calculateEffectivePpi(mockPhoto, zoomedSlot, format);
      assert.strictEqual(ppi, 150); // 300 / 2.0 = 150 PPI
    });

    it('audits resolution severity accurately (optimal, moderate-warning, low-warning)', () => {
      const format = STANDARD_ALBUM_FORMATS['square-8x8'];
      const slot: LayoutSlot = {
        slotId: 'slot-audit',
        xPercent: 10,
        yPercent: 10,
        widthPercent: 80,
        heightPercent: 80,
      };

      const auditHigh = auditSlotResolution(mockPhoto, slot, format, 1, 300);
      assert.strictEqual(auditHigh.severity, 'optimal');

      const lowResPhoto: CuratedPhotoItem = {
        ...mockPhoto,
        quality: { ...mockPhoto.quality!, width: 800, height: 600 },
      };
      const auditLow = auditSlotResolution(lowResPhoto, slot, format, 1, 300);
      assert.strictEqual(auditLow.severity, 'low-warning');
      assert.ok(auditLow.effectivePpi < 170);
    });

    it('handles missing or unassigned photographs gracefully in preflight audit', () => {
      const format = STANDARD_ALBUM_FORMATS['square-8x8'];
      const emptySlot: LayoutSlot = {
        slotId: 'slot-empty',
        xPercent: 10,
        yPercent: 10,
        widthPercent: 50,
        heightPercent: 50,
      };

      const auditMissing = auditSlotResolution(undefined, emptySlot, format, 2, 300);
      assert.strictEqual(auditMissing.severity, 'missing');
      assert.strictEqual(auditMissing.effectivePpi, 0);
    });
  });

  describe('Typography & Unicode Safety', () => {
    it('normalizes Unicode smart punctuation to WinAnsi compatible characters', () => {
      const fancyText = '“The Amalfi Horizon” — It’s breathtaking…';
      const safe = sanitizeTextForPdf(fancyText);
      assert.strictEqual(safe, '"The Amalfi Horizon" -- It\'s breathtaking...');
    });

    it('correctly wraps long captions within specified maxWidth', async () => {
      const doc = await PDFDocument.create();
      const font = await doc.embedFont(StandardFonts.Helvetica);
      const longCaption = 'A panoramic vista of Positano terraces tumbling into the Mediterranean sea at dusk.';
      const lines = wrapTextToWidth(longCaption, 120, font, 10);

      assert.ok(lines.length > 1);
      lines.forEach((l) => {
        assert.ok(font.widthOfTextAtSize(l, 10) <= 120);
      });
    });

    it('parses hex colors to pdf-lib RGB channels (0-1 float range)', () => {
      const white = hexToPdfRgb('#FFFFFF');
      assert.strictEqual(white.red, 1);
      assert.strictEqual(white.green, 1);
      assert.strictEqual(white.blue, 1);

      const black = hexToPdfRgb('#000000');
      assert.strictEqual(black.red, 0);
      assert.strictEqual(black.green, 0);
      assert.strictEqual(black.blue, 0);
    });
  });

  describe('Full PDF Generation & Integrity', () => {
    const mockAlbum: AlbumProject = {
      id: 'album-print-test',
      title: 'Voyage à Amalfi',
      destination: 'Amalfi Coast, Italy',
      status: 'ready-to-export',
      createdAt: '2026-06-01T00:00:00Z',
      updatedAt: '2026-06-02T00:00:00Z',
      formatId: 'square-8x8',
      themeId: 'coastal-escape',
      theme: resolveDestinationTheme('Amalfi Coast'),
      cover: {
        title: 'Voyage à Amalfi',
        destination: 'Amalfi Coast',
        coverStyle: 'minimalist-hero',
      },
      photos: [],
      pipelineStage: 'ready',
      targetPageCount: 20,
      spreads: [
        {
          spreadIndex: 0,
          leftPage: {
            pageNumber: 1,
            isLeftSpread: false,
            layoutType: 'minimal-single-image',
            slots: [
              {
                slotId: 'slot-l1',
                xPercent: 15,
                yPercent: 15,
                widthPercent: 70,
                heightPercent: 70,
                assignedPhotoId: 'mock-p1',
                caption: 'Sunlight over Ravello gardens',
              },
            ],
            pageTitle: 'Ravello Heights',
          },
          rightPage: {
            pageNumber: 2,
            isLeftSpread: true,
            layoutType: 'hero-full-bleed',
            slots: [
              {
                slotId: 'slot-r1',
                xPercent: 0,
                yPercent: 0,
                widthPercent: 100,
                heightPercent: 100,
                assignedPhotoId: 'mock-p2',
              },
            ],
            pageTitle: 'The Horizon',
          },
        },
      ],
      autoThemeEnabled: false,
    };

    it('generates a valid binary PDF document with %PDF- header and expected page count', async () => {
      const format = STANDARD_ALBUM_FORMATS['square-8x8'];
      const photosMap = new Map<string, CuratedPhotoItem>();

      // Minimal 1x1 transparent PNG data URI for testing embedding
      const samplePng = new Uint8Array([
        0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0x00, 0x00, 0x00, 0x0d,
        0x49, 0x48, 0x44, 0x52, 0x00, 0x00, 0x00, 0x01, 0x00, 0x00, 0x00, 0x01,
        0x08, 0x06, 0x00, 0x00, 0x00, 0x1f, 0x15, 0xc4, 0x89, 0x00, 0x00, 0x00,
        0x0a, 0x49, 0x44, 0x41, 0x54, 0x78, 0x9c, 0x63, 0x00, 0x01, 0x00, 0x00,
        0x05, 0x00, 0x01, 0x0d, 0x0a, 0x2d, 0xb4, 0x00, 0x00, 0x00, 0x00, 0x49,
        0x45, 0x4e, 0x44, 0xae, 0x42, 0x60, 0x82,
      ]);

      const photoResolver = async () => samplePng;

      const pdfBytes = await generateAlbumPdf({
        album: mockAlbum,
        format,
        config: {
          formatId: 'square-8x8',
          exportMode: 'print-ready',
          targetDpi: 300,
          colorProfile: 'sRGB',
          includeCropMarks: true,
          includeBleedArea: true,
          paperStock: DEFAULT_PAPER_SPECIFICATION,
        },
        photosMap,
        photoDataResolver: photoResolver,
      });

      assert.ok(pdfBytes instanceof Uint8Array);
      assert.ok(pdfBytes.byteLength > 1000);

      // Verify valid PDF standard magic bytes: %PDF-
      const headerStr = String.fromCharCode(...pdfBytes.slice(0, 5));
      assert.strictEqual(headerStr, '%PDF-');

      // Programmatically inspect the generated PDF with pdf-lib
      const loadedDoc = await PDFDocument.load(pdfBytes);
      assert.strictEqual(loadedDoc.getPageCount(), 2); // 2 pages (leftPage and rightPage)
    });

    it('supports A4 portrait borderless direct print with optional cover page', async () => {
      const format = STANDARD_ALBUM_FORMATS['a4-portrait'];
      const samplePng = new Uint8Array([
        0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0x00, 0x00, 0x00, 0x0d,
        0x49, 0x48, 0x44, 0x52, 0x00, 0x00, 0x00, 0x01, 0x00, 0x00, 0x00, 0x01,
        0x08, 0x06, 0x00, 0x00, 0x00, 0x1f, 0x15, 0xc4, 0x89, 0x00, 0x00, 0x00,
        0x0a, 0x49, 0x44, 0x41, 0x54, 0x78, 0x9c, 0x63, 0x00, 0x01, 0x00, 0x00,
        0x05, 0x00, 0x01, 0x0d, 0x0a, 0x2d, 0xb4, 0x00, 0x00, 0x00, 0x00, 0x49,
        0x45, 0x4e, 0x44, 0xae, 0x42, 0x60, 0x82,
      ]);

      const pdfBytes = await generateAlbumPdf({
        album: mockAlbum,
        format,
        config: {
          formatId: 'a4-portrait',
          exportMode: 'print-ready',
          targetDpi: 300,
          colorProfile: 'sRGB',
          includeCropMarks: false,
          includeBleedArea: false,
          includeCoverPage: true,
          paperStock: DEFAULT_PAPER_SPECIFICATION,
        },
        photosMap: new Map(),
        photoDataResolver: async () => samplePng,
      });

      const loadedDoc = await PDFDocument.load(pdfBytes);
      assert.strictEqual(loadedDoc.getPageCount(), 3); // 1 Cover + 2 interior pages
      const firstPage = loadedDoc.getPage(0);
      assert.ok(Math.abs(firstPage.getWidth() - format.dimensions.widthPoints) < 0.5);
      assert.ok(Math.abs(firstPage.getHeight() - format.dimensions.heightPoints) < 0.5);
    });

    it('does not mutate the source AlbumProject during PDF generation', async () => {
      const originalTitle = mockAlbum.title;
      const originalSpreadsCount = mockAlbum.spreads.length;

      await generateAlbumPdf({
        album: mockAlbum,
        format: STANDARD_ALBUM_FORMATS['square-8x8'],
        config: {
          formatId: 'square-8x8',
          exportMode: 'digital-monograph',
          targetDpi: 150,
          colorProfile: 'sRGB',
          includeCropMarks: false,
          includeBleedArea: false,
          paperStock: DEFAULT_PAPER_SPECIFICATION,
        },
        photosMap: new Map(),
        photoDataResolver: async () => null,
      });

      assert.strictEqual(mockAlbum.title, originalTitle);
      assert.strictEqual(mockAlbum.spreads.length, originalSpreadsCount);
    });

    it('supports cancellation via AbortSignal without corrupting state', async () => {
      const controller = new AbortController();
      controller.abort(); // pre-aborted

      await assert.rejects(
        async () => {
          await generateAlbumPdf({
            album: mockAlbum,
            format: STANDARD_ALBUM_FORMATS['square-8x8'],
            config: {
              formatId: 'square-8x8',
              exportMode: 'print-ready',
              targetDpi: 300,
              colorProfile: 'sRGB',
              includeCropMarks: true,
              includeBleedArea: true,
              paperStock: DEFAULT_PAPER_SPECIFICATION,
            },
            photosMap: new Map(),
            photoDataResolver: async () => null,
            abortSignal: controller.signal,
          });
        },
        {
          name: 'Error',
          message: 'PDF Export was cancelled by user.',
        }
      );
    });
  });
});
