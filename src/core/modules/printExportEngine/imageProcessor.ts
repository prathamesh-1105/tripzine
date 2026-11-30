/**
 * Print Image Processor & PPI Analysis Engine
 * Calculates true placed physical resolution (effective PPI),
 * translates normalized 0-100% canvas coordinates to PostScript points,
 * and handles aspect ratio, crop, and zoom geometry.
 */

import { CuratedPhotoItem, LayoutSlot } from '../../types';
import { AlbumFormatSpecification, ResolutionAuditItem } from '../../types/export';
import { CalculatedPageGeometry } from './pageGeometry';

export interface PlacedImageGeometry {
  x: number; // PDF points from bottom-left
  y: number;
  width: number;
  height: number;
  cropRect?: {
    x: number;
    y: number;
    width: number;
    height: number;
  };
  effectivePpi: number;
  isFullBleed: boolean;
}

/**
 * Calculates effective photographic print PPI for an image placed in a slot.
 * Accounts for slot physical size, source image pixel dimensions, and in-frame zoom.
 */
export function calculateEffectivePpi(
  photo: CuratedPhotoItem,
  slot: LayoutSlot,
  format: AlbumFormatSpecification
): number {
  const sourceWidth = photo.quality?.width || 1200;
  const sourceHeight = photo.quality?.height || 800;

  const slotWidthInches = (slot.widthPercent / 100) * format.dimensions.widthInches;
  const slotHeightInches = (slot.heightPercent / 100) * format.dimensions.heightInches;

  if (slotWidthInches <= 0 || slotHeightInches <= 0) return 300;

  // Zooming in reduces the effective visible pixels in the frame
  const zoom = Math.max(1.0, slot.zoomLevel || 1.0);
  const visibleWidthPx = sourceWidth / zoom;
  const visibleHeightPx = sourceHeight / zoom;

  const ppiX = visibleWidthPx / slotWidthInches;
  const ppiY = visibleHeightPx / slotHeightInches;

  return Math.round(Math.min(ppiX, ppiY));
}

/**
 * Audits a photo slot against a target print resolution (default 300 PPI).
 */
export function auditSlotResolution(
  photo: CuratedPhotoItem | undefined,
  slot: LayoutSlot,
  format: AlbumFormatSpecification,
  pageNumber: number,
  targetPpi: number = 300
): ResolutionAuditItem {
  if (!photo) {
    return {
      pageNumber,
      slotId: slot.slotId,
      photoId: slot.assignedPhotoId || 'unassigned',
      fileName: 'No photograph assigned',
      effectivePpi: 0,
      targetPpi,
      severity: 'missing',
      message: `Frame on page ${pageNumber} has no photograph assigned.`,
    };
  }

  const effectivePpi = calculateEffectivePpi(photo, slot, format);

  if (effectivePpi >= 240) {
    return {
      pageNumber,
      slotId: slot.slotId,
      photoId: photo.id,
      fileName: photo.fileName,
      effectivePpi,
      targetPpi,
      severity: 'optimal',
      message: `Print-ready: ${effectivePpi} PPI exceeds recommended threshold.`,
    };
  }

  if (effectivePpi >= 170) {
    return {
      pageNumber,
      slotId: slot.slotId,
      photoId: photo.id,
      fileName: photo.fileName,
      effectivePpi,
      targetPpi,
      severity: 'moderate-warning',
      message: `Moderate resolution: ${effectivePpi} PPI (target ${targetPpi} PPI). Suitable for matte fine art but may soften slightly.`,
    };
  }

  return {
    pageNumber,
    slotId: slot.slotId,
    photoId: photo.id,
    fileName: photo.fileName,
    effectivePpi,
    targetPpi,
    severity: 'low-warning',
    message: `Low resolution warning: ${effectivePpi} PPI is below 170 PPI. Consider a smaller frame or higher-resolution original.`,
  };
}

/**
 * Maps slot percentage coordinates (top-left origin) to PDF points (bottom-left origin).
 * Automatically extends to bleed boundary when slot is edge-to-edge.
 */
export function calculatePlacedImageCoordinates(
  slot: LayoutSlot,
  pageGeo: CalculatedPageGeometry,
  photo?: CuratedPhotoItem
): PlacedImageGeometry {
  const { trimOriginX, trimOriginY, trimWidthPt, trimHeightPt, bleedMarginPt } = pageGeo;

  // Determine if this frame is a full-bleed edge-to-edge element
  const isFullBleed = slot.widthPercent >= 98 && slot.heightPercent >= 98;

  let x = trimOriginX + (slot.xPercent / 100) * trimWidthPt;
  let width = (slot.widthPercent / 100) * trimWidthPt;
  let height = (slot.heightPercent / 100) * trimHeightPt;
  // Convert top-left Y to bottom-left PDF Y
  let y = trimOriginY + trimHeightPt - ((slot.yPercent + slot.heightPercent) / 100) * trimHeightPt;

  // If full bleed, extend artwork into bleed margins
  if (isFullBleed && bleedMarginPt > 0) {
    x -= bleedMarginPt;
    y -= bleedMarginPt;
    width += bleedMarginPt * 2;
    height += bleedMarginPt * 2;
  }

  // Handle 'contain' fit mode vs 'cover' fit mode
  if (slot.fitMode === 'contain' && photo?.quality) {
    const photoAspect = photo.quality.width / photo.quality.height;
    const slotAspect = width / height;

    if (photoAspect > slotAspect) {
      // Photo is wider than slot: pillarbox top/bottom
      const containedHeight = width / photoAspect;
      y += (height - containedHeight) / 2;
      height = containedHeight;
    } else {
      // Photo is taller than slot: letterbox left/right
      const containedWidth = height * photoAspect;
      x += (width - containedWidth) / 2;
      width = containedWidth;
    }
  }

  return {
    x: Number(x.toFixed(2)),
    y: Number(y.toFixed(2)),
    width: Number(width.toFixed(2)),
    height: Number(height.toFixed(2)),
    effectivePpi: photo ? calculateEffectivePpi(photo, slot, {
      id: 'square-8x8',
      name: '',
      subtitle: '',
      aspectRatioLabel: '',
      dimensions: {
        widthInches: pageGeo.trimWidthPt / 72,
        heightInches: pageGeo.trimHeightPt / 72,
        widthMm: 0,
        heightMm: 0,
        widthPoints: pageGeo.trimWidthPt,
        heightPoints: pageGeo.trimHeightPt,
        widthPixelsAt300Dpi: 0,
        heightPixelsAt300Dpi: 0,
      },
      minPages: 20,
      maxPages: 100,
      recommendedPhotoCountRange: [40, 100],
      bleed: { bleedMarginMm: 3.175, trimSafeMarginMm: 6.35, spineGutterSafetyMm: 8.0 },
    }) : 0,
    isFullBleed,
  };
}
