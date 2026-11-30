/**
 * Print Specification Validator & Preflight Inspection Engine
 * Verifies print-readiness of the album prior to PDF generation:
 * - Validates format compatibility and page counts
 * - Audits effective PPI of all assigned photographs
 * - Detects safe margin breaches (text/placements too close to cut line)
 * - Estimates output PDF file size
 */

import { AlbumPage, AlbumProject, CuratedPhotoItem, LayoutSlot } from '../../types';
import {
  AlbumFormatSpecification,
  ExportValidationReport,
  ResolutionAuditItem,
} from '../../types/export';
import { auditSlotResolution } from './imageProcessor';
import { computePageGeometry } from './pageGeometry';

export interface PreflightOptions {
  targetPpi?: number;
  warnOnMissingPhotos?: boolean;
}

/**
 * Runs a comprehensive preflight audit on an album project.
 */
export function validateAlbumForPrint(
  album: AlbumProject,
  format: AlbumFormatSpecification,
  photosMap: Map<string, CuratedPhotoItem>,
  options: PreflightOptions = {}
): ExportValidationReport {
  const targetPpi = options.targetPpi ?? 300;
  const resolutionWarnings: ResolutionAuditItem[] = [];
  const safeMarginViolations: Array<{ pageNumber: number; description: string }> = [];

  // Extract individual physical pages from album spreads
  const pages: AlbumPage[] = [];
  if (album.spreads && album.spreads.length > 0) {
    for (const spread of album.spreads) {
      if (spread.leftPage) pages.push(spread.leftPage);
      if (spread.rightPage) pages.push(spread.rightPage);
    }
  }

  const pageCount = pages.length;

  // 1. Audit page count constraints
  if (pageCount < format.minPages) {
    safeMarginViolations.push({
      pageNumber: 0,
      description: `Album has ${pageCount} pages, which is fewer than the recommended minimum of ${format.minPages} pages for ${format.name}.`,
    });
  }

  // 2. Check each page and its slots
  pages.forEach((page, index) => {
    const pageNum = page.pageNumber || index + 1;
    const isLeft = page.isLeftSpread ?? index % 2 === 0;
    const geo = computePageGeometry(format, { isLeftSpread: isLeft });

    // Validate slots
    (page.slots || []).forEach((slot: LayoutSlot) => {
      const photo = slot.assignedPhotoId ? photosMap.get(slot.assignedPhotoId) : undefined;
      const audit = auditSlotResolution(photo, slot, format, pageNum, targetPpi);

      if (audit.severity !== 'optimal') {
        resolutionWarnings.push(audit);
      }

      // Check safe margin encroachment (unless slot is intentional full bleed >= 98%)
      const isFullBleed = slot.widthPercent >= 98 && slot.heightPercent >= 98;
      if (!isFullBleed) {
        const slotLeftPt = (slot.xPercent / 100) * geo.trimWidthPt;
        const slotRightPt = ((slot.xPercent + slot.widthPercent) / 100) * geo.trimWidthPt;
        const slotTopPt = (slot.yPercent / 100) * geo.trimHeightPt;
        const slotBottomPt = ((slot.yPercent + slot.heightPercent) / 100) * geo.trimHeightPt;

        if (
          slotLeftPt < geo.safeMarginPt ||
          slotRightPt > geo.trimWidthPt - geo.safeMarginPt ||
          slotTopPt < geo.safeMarginPt ||
          slotBottomPt > geo.trimHeightPt - geo.safeMarginPt
        ) {
          safeMarginViolations.push({
            pageNumber: pageNum,
            description: `Photo frame "${slot.slotId}" extends into the ${format.bleed.trimSafeMarginMm}mm safe trimming zone.`,
          });
        }
      }
    });

    // Check custom text notes and titles for safe margins
    if (page.pageTitle && page.pageTitle.length > 50) {
      safeMarginViolations.push({
        pageNumber: pageNum,
        description: `Page title on page ${pageNum} is unusually long and may wrap into margin limits.`,
      });
    }
  });

  // 3. Estimate output file size
  // Approximately 400KB per photo embedded in PDF + ~50KB per vector page
  const assignedPhotoCount = pages.reduce(
    (count, p) => count + (p.slots || []).filter((sl: LayoutSlot) => sl.assignedPhotoId).length,
    0
  );
  const estimatedFileSizeBytes = Math.max(
    1024 * 1024,
    assignedPhotoCount * 450 * 1024 + pageCount * 60 * 1024
  );

  return {
    isValid: safeMarginViolations.length === 0,
    formatId: format.id,
    pageCount,
    targetDpi: targetPpi,
    warnings: resolutionWarnings,
    safeMarginViolations,
    estimatedFileSizeBytes,
  };
}
