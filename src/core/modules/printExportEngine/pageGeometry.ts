/**
 * Print Page Geometry & Unit Conversion Engine
 * Calculates physical page boxes (MediaBox, BleedBox, TrimBox, Safe Area)
 * according to ISO 12647 and professional prepress printing specifications.
 */

import {
  AlbumFormatSpecification,
} from '../../types/export';

export const POINTS_PER_INCH = 72;
export const MM_PER_INCH = 25.4;
export const POINTS_PER_MM = POINTS_PER_INCH / MM_PER_INCH; // ~2.83465 pt/mm

/**
 * Converts millimeters to PostScript PDF points (1/72 inch).
 */
export function mmToPoints(mm: number): number {
  return Number((mm * POINTS_PER_MM).toFixed(3));
}

/**
 * Converts PDF points to millimeters.
 */
export function pointsToMm(points: number): number {
  return Number((points / POINTS_PER_MM).toFixed(2));
}

/**
 * Converts inches to PDF points.
 */
export function inchesToPoints(inches: number): number {
  return Number((inches * POINTS_PER_INCH).toFixed(3));
}

/**
 * Converts PDF points to inches.
 */
export function pointsToInches(points: number): number {
  return Number((points / POINTS_PER_INCH).toFixed(3));
}

export interface CalculatedPageGeometry {
  trimWidthPt: number;
  trimHeightPt: number;
  bleedMarginPt: number;
  safeMarginPt: number;
  spineGutterPt: number;
  slugMarginPt: number; // Space around bleed for printer crop marks
  pageWidthPt: number; // Final PDF MediaBox width
  pageHeightPt: number; // Final PDF MediaBox height
  trimOriginX: number; // X offset where trim starts inside PDF page
  trimOriginY: number; // Y offset where trim starts inside PDF page
  safeBounds: {
    minX: number;
    minY: number;
    maxX: number;
    maxY: number;
    width: number;
    height: number;
  };
}

/**
 * Calculates complete 2D bounding boxes for rendering an album page.
 */
export function computePageGeometry(
  format: AlbumFormatSpecification,
  options: {
    includeBleed?: boolean;
    includeCropMarks?: boolean;
    isLeftSpread?: boolean;
  } = {}
): CalculatedPageGeometry {
  const includeBleed = options.includeBleed ?? true;
  const includeCropMarks = options.includeCropMarks ?? false;
  const isLeftSpread = options.isLeftSpread ?? false;

  const trimWidthPt = format.dimensions.widthPoints;
  const trimHeightPt = format.dimensions.heightPoints;

  const bleedMarginPt = includeBleed ? mmToPoints(format.bleed.bleedMarginMm) : 0;
  const safeMarginPt = mmToPoints(format.bleed.trimSafeMarginMm);
  const spineGutterPt = mmToPoints(format.bleed.spineGutterSafetyMm);

  // Slug margin reserved for crop mark ticks (typically 24 points ~ 8.5mm)
  const slugMarginPt = includeCropMarks ? 24 : 0;

  // The actual coordinate offset of the trim edge relative to the bottom-left of the PDF page
  const trimOriginX = slugMarginPt + bleedMarginPt;
  const trimOriginY = slugMarginPt + bleedMarginPt;

  // Total canvas dimensions (MediaBox)
  const pageWidthPt = trimWidthPt + (trimOriginX * 2);
  const pageHeightPt = trimHeightPt + (trimOriginY * 2);

  // Spine gutter is placed on the binding side (right edge for left page, left edge for right page)
  const leftSafeOffset = isLeftSpread ? safeMarginPt : spineGutterPt;
  const rightSafeOffset = isLeftSpread ? spineGutterPt : safeMarginPt;

  const minX = trimOriginX + leftSafeOffset;
  const minY = trimOriginY + safeMarginPt;
  const maxX = trimOriginX + trimWidthPt - rightSafeOffset;
  const maxY = trimOriginY + trimHeightPt - safeMarginPt;

  return {
    trimWidthPt,
    trimHeightPt,
    bleedMarginPt,
    safeMarginPt,
    spineGutterPt,
    slugMarginPt,
    pageWidthPt,
    pageHeightPt,
    trimOriginX,
    trimOriginY,
    safeBounds: {
      minX,
      minY,
      maxX,
      maxY,
      width: maxX - minX,
      height: maxY - minY,
    },
  };
}

/**
 * Generates vector lines for Japanese/Western standard 4-corner crop marks.
 */
export function generateCropMarksCoordinates(
  geo: CalculatedPageGeometry,
  markLengthPt: number = 14,
  offsetPt: number = 3
): Array<{ x1: number; y1: number; x2: number; y2: number }> {
  const { trimOriginX, trimOriginY, trimWidthPt, trimHeightPt } = geo;

  const left = trimOriginX;
  const right = trimOriginX + trimWidthPt;
  const bottom = trimOriginY;
  const top = trimOriginY + trimHeightPt;

  return [
    // Bottom-Left
    { x1: left, y1: bottom - offsetPt, x2: left, y2: bottom - offsetPt - markLengthPt },
    { x1: left - offsetPt, y1: bottom, x2: left - offsetPt - markLengthPt, y2: bottom },
    // Top-Left
    { x1: left, y1: top + offsetPt, x2: left, y2: top + offsetPt + markLengthPt },
    { x1: left - offsetPt, y1: top, x2: left - offsetPt - markLengthPt, y2: top },
    // Bottom-Right
    { x1: right, y1: bottom - offsetPt, x2: right, y2: bottom - offsetPt - markLengthPt },
    { x1: right + offsetPt, y1: bottom, x2: right + offsetPt + markLengthPt, y2: bottom },
    // Top-Right
    { x1: right, y1: top + offsetPt, x2: right, y2: top + offsetPt + markLengthPt },
    { x1: right + offsetPt, y1: top, x2: right + offsetPt + markLengthPt, y2: top },
  ];
}
