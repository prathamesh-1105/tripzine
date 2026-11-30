/**
 * Print Export Engine Types & Physical Page Specifications
 * Real-world print metrics for photobooks (8x8", 10x10", 8.5x11", etc.)
 */

export type AlbumFormatId =
  | 'square-8x8'
  | 'grand-square-10x10'
  | 'portrait-editorial-8.5x11'
  | 'landscape-chronicle-11x8.5'
  | 'landscape-art-11x8'
  | 'a4-portrait'
  | 'a4-landscape';

export type ExportMode = 'print-ready' | 'digital-monograph';

export interface PhysicalDimensions {
  widthInches: number;
  heightInches: number;
  widthMm: number;
  heightMm: number;
  widthPoints: number;        // 72 points per inch (PDF units)
  heightPoints: number;
  widthPixelsAt300Dpi: number; // Native 300 DPI resolution required
  heightPixelsAt300Dpi: number;
}

export interface PaperSpecification {
  name: string;
  weightGsm: number;          // Grams per square meter (e.g. 170gsm, 200gsm)
  finish: 'luster-semi-gloss' | 'matte-fine-art' | 'uncoated-eggshall';
  caliperThicknessMmPerPage: number; // Approximate sheet thickness for spine computation
}

export interface PrintBleedSpecification {
  bleedMarginMm: number;      // Standard: 3.175 mm (0.125 inches)
  trimSafeMarginMm: number;   // Content safe area: 6.35 mm (0.25 inches) inside cut line
  spineGutterSafetyMm: number;// Gutter allowance for bookbinding: 8.0 mm
}

export interface AlbumFormatSpecification {
  id: AlbumFormatId;
  name: string;
  subtitle: string;
  aspectRatioLabel: string;
  dimensions: PhysicalDimensions;
  minPages: number;
  maxPages: number;
  recommendedPhotoCountRange: [number, number];
  bleed: PrintBleedSpecification;
  isPopular?: boolean;
}

export interface SpineCalculationResult {
  pageCount: number;
  sheetCount: number;         // pageCount / 2
  paperType: PaperSpecification;
  spineWidthMm: number;
  spineWidthPoints: number;
  wrapMarginMm: number;       // For hardcover casewrap folding (typically 15-20mm)
}

export interface PrintExportJobConfig {
  formatId: AlbumFormatId;
  exportMode: ExportMode;
  targetDpi: number;          // 300 DPI standard (print) or 150 DPI (digital)
  colorProfile: 'sRGB' | 'AdobeRGB' | 'CMYK-FOGRA39';
  includeCropMarks: boolean;
  includeBleedArea: boolean;
  includeCoverPage?: boolean; // Optional cover page prepended to exported PDF
  paperStock: PaperSpecification;
  singlePagesOnly?: boolean;  // Output individual pages vs complete book
}

export interface ResolutionAuditItem {
  pageNumber: number;
  slotId: string;
  photoId: string;
  fileName: string;
  effectivePpi: number;
  targetPpi: number;
  severity: 'optimal' | 'moderate-warning' | 'low-warning' | 'missing';
  message: string;
}

export interface ExportValidationReport {
  isValid: boolean;
  formatId: AlbumFormatId;
  pageCount: number;
  targetDpi: number;
  warnings: ResolutionAuditItem[];
  safeMarginViolations: Array<{ pageNumber: number; description: string }>;
  estimatedFileSizeBytes: number;
}

export interface PdfGenerationProgress {
  currentPage: number;
  totalPages: number;
  phase: 'preparing' | 'rendering-pages' | 'embedding-images' | 'vector-typography' | 'finalizing';
  percent: number;
  statusText: string;
}
