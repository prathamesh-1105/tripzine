import {
  AlbumFormatId,
  AlbumFormatSpecification,
  PaperSpecification,
  SpineCalculationResult,
} from '../../types';

export const STANDARD_ALBUM_FORMATS: Record<AlbumFormatId, AlbumFormatSpecification> = {
  'square-8x8': {
    id: 'square-8x8',
    name: '8" × 8" Square Classic',
    subtitle: 'The timeless personal travel chronicle',
    aspectRatioLabel: '1:1 Square',
    isPopular: true,
    dimensions: {
      widthInches: 8.0,
      heightInches: 8.0,
      widthMm: 203.2,
      heightMm: 203.2,
      widthPoints: 576,        // 8 * 72 pt
      heightPoints: 576,
      widthPixelsAt300Dpi: 2400, // 8 * 300
      heightPixelsAt300Dpi: 2400,
    },
    minPages: 20,
    maxPages: 8000,
    recommendedPhotoCountRange: [40, 30000],
    bleed: {
      bleedMarginMm: 3.175,    // 0.125 inches
      trimSafeMarginMm: 6.35,   // 0.25 inches
      spineGutterSafetyMm: 8.0,
    },
  },

  'grand-square-10x10': {
    id: 'grand-square-10x10',
    name: '10" × 10" Grand Exhibition',
    subtitle: 'Gallery monograph with expansive presence',
    aspectRatioLabel: '1:1 Large Square',
    dimensions: {
      widthInches: 10.0,
      heightInches: 10.0,
      widthMm: 254.0,
      heightMm: 254.0,
      widthPoints: 720,
      heightPoints: 720,
      widthPixelsAt300Dpi: 3000,
      heightPixelsAt300Dpi: 3000,
    },
    minPages: 24,
    maxPages: 8000,
    recommendedPhotoCountRange: [60, 30000],
    bleed: {
      bleedMarginMm: 3.175,
      trimSafeMarginMm: 6.35,
      spineGutterSafetyMm: 10.0,
    },
  },

  'portrait-editorial-8.5x11': {
    id: 'portrait-editorial-8.5x11',
    name: '8.5" × 11" Editorial Portrait',
    subtitle: 'High-fashion art magazine format',
    aspectRatioLabel: '3:4 Magazine',
    dimensions: {
      widthInches: 8.5,
      heightInches: 11.0,
      widthMm: 215.9,
      heightMm: 279.4,
      widthPoints: 612,
      heightPoints: 792,
      widthPixelsAt300Dpi: 2550,
      heightPixelsAt300Dpi: 3300,
    },
    minPages: 24,
    maxPages: 8000,
    recommendedPhotoCountRange: [50, 30000],
    bleed: {
      bleedMarginMm: 3.175,
      trimSafeMarginMm: 6.35,
      spineGutterSafetyMm: 8.5,
    },
  },

  'landscape-chronicle-11x8.5': {
    id: 'landscape-chronicle-11x8.5',
    name: '11" × 8.5" Panoramic Chronicle',
    subtitle: 'Widescreen format for mountain summits and coastlines',
    aspectRatioLabel: '4:3 Panoramic',
    dimensions: {
      widthInches: 11.0,
      heightInches: 8.5,
      widthMm: 279.4,
      heightMm: 215.9,
      widthPoints: 792,
      heightPoints: 612,
      widthPixelsAt300Dpi: 3300,
      heightPixelsAt300Dpi: 2550,
    },
    minPages: 20,
    maxPages: 8000,
    recommendedPhotoCountRange: [45, 30000],
    bleed: {
      bleedMarginMm: 3.175,
      trimSafeMarginMm: 6.35,
      spineGutterSafetyMm: 8.0,
    },
  },

  'landscape-art-11x8': {
    id: 'landscape-art-11x8',
    name: '11" × 8" Fine Art Landscape',
    subtitle: 'Gallery monograph with horizontal flow',
    aspectRatioLabel: '11:8 Fine Art',
    dimensions: {
      widthInches: 11.0,
      heightInches: 8.0,
      widthMm: 279.4,
      heightMm: 203.2,
      widthPoints: 792,
      heightPoints: 576,
      widthPixelsAt300Dpi: 3300,
      heightPixelsAt300Dpi: 2400,
    },
    minPages: 20,
    maxPages: 8000,
    recommendedPhotoCountRange: [40, 30000],
    bleed: {
      bleedMarginMm: 3.175,
      trimSafeMarginMm: 6.35,
      spineGutterSafetyMm: 8.0,
    },
  },

  'a4-portrait': {
    id: 'a4-portrait',
    name: 'A4 Portrait Monograph (210 × 297 mm)',
    subtitle: 'European international standard editorial format',
    aspectRatioLabel: 'A4 Portrait',
    dimensions: {
      widthInches: 8.27,
      heightInches: 11.69,
      widthMm: 210.0,
      heightMm: 297.0,
      widthPoints: 595.28,
      heightPoints: 841.89,
      widthPixelsAt300Dpi: 2480,
      heightPixelsAt300Dpi: 3508,
    },
    minPages: 20,
    maxPages: 8000,
    recommendedPhotoCountRange: [40, 30000],
    bleed: {
      bleedMarginMm: 3.175,
      trimSafeMarginMm: 6.35,
      spineGutterSafetyMm: 8.0,
    },
  },

  'a4-landscape': {
    id: 'a4-landscape',
    name: 'A4 Landscape Monograph (297 × 210 mm)',
    subtitle: 'European international panoramic layout',
    aspectRatioLabel: 'A4 Landscape',
    dimensions: {
      widthInches: 11.69,
      heightInches: 8.27,
      widthMm: 297.0,
      heightMm: 210.0,
      widthPoints: 841.89,
      heightPoints: 595.28,
      widthPixelsAt300Dpi: 3508,
      heightPixelsAt300Dpi: 2480,
    },
    minPages: 20,
    maxPages: 8000,
    recommendedPhotoCountRange: [40, 30000],
    bleed: {
      bleedMarginMm: 3.175,
      trimSafeMarginMm: 6.35,
      spineGutterSafetyMm: 8.0,
    },
  },
};

export const DEFAULT_PAPER_SPECIFICATION: PaperSpecification = {
  name: 'Archival Matte Fine Art (200 gsm)',
  weightGsm: 200,
  finish: 'matte-fine-art',
  caliperThicknessMmPerPage: 0.14, // 0.14 mm per sheet
};

/**
 * Calculates physical spine thickness based on page count and paper caliper.
 * Sheet count = Math.ceil(pageCount / 2).
 */
export function calculateBookSpineThickness(
  pageCount: number,
  paper: PaperSpecification = DEFAULT_PAPER_SPECIFICATION
): SpineCalculationResult {
  const sheetCount = Math.ceil(pageCount / 2);
  const rawSpineMm = sheetCount * paper.caliperThicknessMmPerPage;
  // Hardcover casewrap board thickness allowance (+ 2.5 mm for binder boards)
  const spineWidthMm = Number((rawSpineMm + 2.5).toFixed(2));
  // Convert mm to PostScript points (1 inch = 25.4 mm = 72 pt)
  const spineWidthPoints = Number(((spineWidthMm / 25.4) * 72).toFixed(1));

  return {
    pageCount,
    sheetCount,
    paperType: paper,
    spineWidthMm,
    spineWidthPoints,
    wrapMarginMm: 18.0, // standard 18mm turn-in margin for hardcover
  };
}

/**
 * Gets format details by ID with fallback to standard 8x8
 */
export function getAlbumFormatSpec(formatId: AlbumFormatId): AlbumFormatSpecification {
  return STANDARD_ALBUM_FORMATS[formatId] || STANDARD_ALBUM_FORMATS['square-8x8'];
}

export * from './pageGeometry';
export * from './imageProcessor';
export * from './typographyRenderer';
export * from './specValidator';
export * from './pdfGenerator';

