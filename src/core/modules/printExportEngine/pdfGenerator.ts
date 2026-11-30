/**
 * Tripzine High-Fidelity PDF Generation Engine
 * Built on pdf-lib for pure vector text/rules and embedded high-resolution photography.
 * Features:
 * - Optional Cover Page (with optional user cover photo or styled title cover)
 * - Blurred full-bleed photo background on every page (zero white background)
 * - Borderless edge-to-edge photos resized/cropped cleanly per selected page size (A4, 8x8, etc.)
 */

import { PDFDocument, StandardFonts, rgb, PDFImage } from 'pdf-lib';
import { AlbumPage, AlbumProject, CuratedPhotoItem } from '../../types';
import {
  AlbumFormatSpecification,
  PdfGenerationProgress,
  PrintExportJobConfig,
} from '../../types/export';
import { calculatePlacedImageCoordinates } from './imageProcessor';
import { computePageGeometry, generateCropMarksCoordinates } from './pageGeometry';
import {
  hexToPdfRgb,
  renderPageFolio,
  renderWrappedText,
  sanitizeTextForPdf,
} from './typographyRenderer';
import {
  renderBlurredBackgroundJpeg,
  renderCoverCroppedJpeg,
  renderStickerCutoutPng,
} from './canvasImageHelpers';
import { selectBestCoverPhoto } from '../collageLayoutEngine/photoSelector';
import { findVacantBackgroundRegion } from '../collageLayoutEngine/vacantSpace';

export type PhotoDataResolver = (
  photoId: string
) => Promise<Uint8Array | ArrayBuffer | string | null>;

export interface GeneratePdfOptions {
  album: AlbumProject;
  format: AlbumFormatSpecification;
  config: PrintExportJobConfig;
  photosMap: Map<string, CuratedPhotoItem>;
  photoDataResolver: PhotoDataResolver;
  onProgress?: (progress: PdfGenerationProgress) => void;
  abortSignal?: AbortSignal;
}

/**
 * Converts a base64 string, data URI, or binary buffer into a Uint8Array.
 */
export function toUint8Array(data: Uint8Array | ArrayBuffer | string): Uint8Array {
  if (data instanceof Uint8Array) return data;
  if (data instanceof ArrayBuffer) return new Uint8Array(data);

  if (typeof data === 'string') {
    const base64Index = data.indexOf(';base64,');
    const base64String = base64Index !== -1 ? data.substring(base64Index + 8) : data;

    if (typeof atob !== 'undefined') {
      const binaryString = atob(base64String);
      const bytes = new Uint8Array(binaryString.length);
      for (let i = 0; i < binaryString.length; i++) {
        bytes[i] = binaryString.charCodeAt(i);
      }
      return bytes;
    } else if (typeof Buffer !== 'undefined') {
      return new Uint8Array(Buffer.from(base64String, 'base64'));
    }
  }

  return new Uint8Array(0);
}

/**
 * Embeds an image buffer safely into pdf-lib (auto-detects PNG vs JPEG).
 */
export async function embedImageSafely(
  doc: PDFDocument,
  rawBytes: Uint8Array
): Promise<PDFImage | null> {
  if (!rawBytes || rawBytes.length === 0) return null;

  try {
    const isPng =
      rawBytes[0] === 0x89 &&
      rawBytes[1] === 0x50 &&
      rawBytes[2] === 0x4e &&
      rawBytes[3] === 0x47;

    if (isPng) {
      return await doc.embedPng(rawBytes);
    } else {
      return await doc.embedJpg(rawBytes);
    }
  } catch (err) {
    try {
      return await doc.embedPng(rawBytes);
    } catch {
      console.warn('PDF Generator: Image embedding error, skipping asset.', err);
      return null;
    }
  }
}

/**
 * Master PDF document generator.
 * Produces complete borderless, blurred-background print-ready or digital PDF monograph.
 */
export async function generateAlbumPdf({
  album,
  format,
  config,
  photosMap,
  photoDataResolver,
  onProgress,
  abortSignal,
}: GeneratePdfOptions): Promise<Uint8Array> {
  if (abortSignal?.aborted) {
    throw new Error('PDF Export was cancelled by user.');
  }

  const pages: AlbumPage[] = [];
  if (album.spreads && album.spreads.length > 0) {
    for (const spread of album.spreads) {
      if (spread.leftPage) pages.push(spread.leftPage);
      if (spread.rightPage) pages.push(spread.rightPage);
    }
  }

  const includeCoverPage = config.includeCoverPage ?? false;
  const totalPages = pages.length + (includeCoverPage ? 1 : 0);

  onProgress?.({
    currentPage: 0,
    totalPages,
    phase: 'preparing',
    percent: 5,
    statusText: 'Preparing pages and resizing images...',
  });

  const doc = await PDFDocument.create();

  const timesRoman = await doc.embedFont(StandardFonts.TimesRoman);
  const timesItalic = await doc.embedFont(StandardFonts.TimesRomanItalic);
  const helvetica = await doc.embedFont(StandardFonts.Helvetica);
  const helveticaBold = await doc.embedFont(StandardFonts.HelveticaBold);

  const isPrintReady = config.exportMode === 'print-ready';
  const includeBleed = isPrintReady && config.includeBleedArea;
  const includeCropMarks = isPrintReady && config.includeCropMarks;

  const theme = album.theme;
  const palette = theme?.palette;
  const fallbackBgColor = hexToPdfRgb(palette?.accent || '#252320', rgb(0.15, 0.14, 0.13));
  const lightTextColor = rgb(0.98, 0.97, 0.95);
  const mutedLightColor = rgb(0.86, 0.84, 0.8);

  // Cache raw fetched image bytes & blurred background PDFImages within this export run
  const rawBytesCache = new Map<string, Uint8Array | null>();
  const blurredBgCache = new Map<string, PDFImage | null>();

  async function resolveRawBytes(photoId: string): Promise<Uint8Array | null> {
    if (rawBytesCache.has(photoId)) {
      return rawBytesCache.get(photoId) || null;
    }
    try {
      const data = await photoDataResolver(photoId);
      const bytes = data ? toUint8Array(data) : null;
      rawBytesCache.set(photoId, bytes);
      return bytes;
    } catch {
      rawBytesCache.set(photoId, null);
      return null;
    }
  }

  async function resolveBlurredBg(
    photoId: string,
    drawW: number,
    drawH: number
  ): Promise<PDFImage | null> {
    const cacheKey = `${photoId}-${Math.round(drawW)}x${Math.round(drawH)}`;
    if (blurredBgCache.has(cacheKey)) {
      return blurredBgCache.get(cacheKey) || null;
    }
    const raw = await resolveRawBytes(photoId);
    if (!raw || raw.length === 0) {
      blurredBgCache.set(cacheKey, null);
      return null;
    }
    const blurredBytes = await renderBlurredBackgroundJpeg(raw, drawW, drawH);
    const embedded = await embedImageSafely(doc, blurredBytes);
    blurredBgCache.set(cacheKey, embedded);
    return embedded;
  }

  // Optional Cover Page (Page 1)
  if (includeCoverPage) {
    if (abortSignal?.aborted) {
      throw new Error('PDF Export was cancelled by user.');
    }

    onProgress?.({
      currentPage: 1,
      totalPages,
      phase: 'rendering-pages',
      percent: 8,
      statusText: 'Rendering cover page...',
    });

    const geo = computePageGeometry(format, {
      includeBleed,
      includeCropMarks,
      isLeftSpread: false,
    });

    const coverPdfPage = doc.addPage([geo.pageWidthPt, geo.pageHeightPt]);
    if (includeBleed) {
      coverPdfPage.setBleedBox(
        geo.slugMarginPt,
        geo.slugMarginPt,
        geo.trimWidthPt + geo.bleedMarginPt * 2,
        geo.trimHeightPt + geo.bleedMarginPt * 2
      );
      coverPdfPage.setTrimBox(geo.trimOriginX, geo.trimOriginY, geo.trimWidthPt, geo.trimHeightPt);
    }

    const bgDrawX = includeBleed ? geo.slugMarginPt : geo.trimOriginX;
    const bgDrawY = includeBleed ? geo.slugMarginPt : geo.trimOriginY;
    const bgDrawW = includeBleed ? geo.trimWidthPt + geo.bleedMarginPt * 2 : geo.trimWidthPt;
    const bgDrawH = includeBleed ? geo.trimHeightPt + geo.bleedMarginPt * 2 : geo.trimHeightPt;

    coverPdfPage.drawRectangle({
      x: bgDrawX,
      y: bgDrawY,
      width: bgDrawW,
      height: bgDrawH,
      color: fallbackBgColor,
    });

    const explicitCoverId =
      album.cover?.coverPhotoId ||
      selectBestCoverPhoto(album.photos || [])?.id;
    const firstAlbumPhotoId = album.photos?.[0]?.id;
    let coverBgDrawn = false;

    if (explicitCoverId) {
      const rawCover = await resolveRawBytes(explicitCoverId);
      if (rawCover && rawCover.length > 0) {
        const fittedCover = await renderCoverCroppedJpeg(rawCover, bgDrawW, bgDrawH, {
          targetDpi: config.targetDpi,
          darkScrimAlpha: 0.32,
        });
        const embeddedCover = await embedImageSafely(doc, fittedCover);
        if (embeddedCover) {
          coverPdfPage.drawImage(embeddedCover, {
            x: bgDrawX,
            y: bgDrawY,
            width: bgDrawW,
            height: bgDrawH,
          });
          coverBgDrawn = true;
        }
      }
    }

    if (!coverBgDrawn && firstAlbumPhotoId) {
      const blurredCover = await resolveBlurredBg(firstAlbumPhotoId, bgDrawW, bgDrawH);
      if (blurredCover) {
        coverPdfPage.drawImage(blurredCover, {
          x: bgDrawX,
          y: bgDrawY,
          width: bgDrawW,
          height: bgDrawH,
        });
      }
    }

    if (includeCropMarks) {
      const marks = generateCropMarksCoordinates(geo);
      for (const mark of marks) {
        coverPdfPage.drawLine({
          start: { x: mark.x1, y: mark.y1 },
          end: { x: mark.x2, y: mark.y2 },
          thickness: 0.35,
          color: rgb(0, 0, 0),
        });
      }
    }

    // Cover Typography
    const textMargin = 42;
    const maxTitleW = Math.max(120, geo.trimWidthPt - textMargin * 2);
    const destText = sanitizeTextForPdf((album.destination || '').toUpperCase());
    if (destText) {
      renderWrappedText(coverPdfPage, {
        text: destText,
        x: geo.trimOriginX + textMargin,
        y: geo.trimOriginY + geo.trimHeightPt * 0.28,
        maxWidth: maxTitleW,
        fontSize: 10,
        font: helveticaBold,
        color: mutedLightColor,
        align: 'center',
      });
    }

    renderWrappedText(coverPdfPage, {
      text: album.title || 'Travel Monograph',
      x: geo.trimOriginX + textMargin,
      y: geo.trimOriginY + geo.trimHeightPt * 0.22,
      maxWidth: maxTitleW,
      fontSize: 28,
      font: timesRoman,
      color: lightTextColor,
      align: 'center',
      maxLines: 3,
    });

    if (album.dates?.displayLabel) {
      renderWrappedText(coverPdfPage, {
        text: album.dates.displayLabel,
        x: geo.trimOriginX + textMargin,
        y: geo.trimOriginY + geo.trimHeightPt * 0.11,
        maxWidth: maxTitleW,
        fontSize: 10,
        font: timesItalic,
        color: mutedLightColor,
        align: 'center',
      });
    }
  }

  // Interior Pages
  for (let i = 0; i < pages.length; i++) {
    if (abortSignal?.aborted) {
      throw new Error('PDF Export was cancelled by user.');
    }

    const page = pages[i];
    const pageNum = page.pageNumber || i + 1;
    const progressIndex = i + 1 + (includeCoverPage ? 1 : 0);
    const isLeftSpread = page.isLeftSpread ?? i % 2 === 0;

    const geo = computePageGeometry(format, {
      includeBleed,
      includeCropMarks,
      isLeftSpread,
    });

    onProgress?.({
      currentPage: progressIndex,
      totalPages,
      phase: 'rendering-pages',
      percent: Math.round(10 + (progressIndex / Math.max(1, totalPages)) * 80),
      statusText: `Rendering page ${progressIndex} of ${totalPages}...`,
    });

    const pdfPage = doc.addPage([geo.pageWidthPt, geo.pageHeightPt]);

    if (includeBleed) {
      const bleedX = geo.slugMarginPt;
      const bleedY = geo.slugMarginPt;
      const bleedW = geo.trimWidthPt + geo.bleedMarginPt * 2;
      const bleedH = geo.trimHeightPt + geo.bleedMarginPt * 2;

      pdfPage.setBleedBox(bleedX, bleedY, bleedW, bleedH);
      pdfPage.setTrimBox(geo.trimOriginX, geo.trimOriginY, geo.trimWidthPt, geo.trimHeightPt);
    }

    const bgDrawX = includeBleed ? geo.slugMarginPt : geo.trimOriginX;
    const bgDrawY = includeBleed ? geo.slugMarginPt : geo.trimOriginY;
    const bgDrawW = includeBleed ? geo.trimWidthPt + geo.bleedMarginPt * 2 : geo.trimWidthPt;
    const bgDrawH = includeBleed ? geo.trimHeightPt + geo.bleedMarginPt * 2 : geo.trimHeightPt;

    // Fallback base fill (never white if blurred photo exists)
    pdfPage.drawRectangle({
      x: bgDrawX,
      y: bgDrawY,
      width: bgDrawW,
      height: bgDrawH,
      color: fallbackBgColor,
    });

    // 1. Page background: either Complete Sharp Full-Bleed Photo OR Ambient Blurred Photo
    const bgPhotoId =
      page.backgroundPhotoId ||
      page.slots?.find((s) => Boolean(s.assignedPhotoId))?.assignedPhotoId ||
      album.cover?.coverPhotoId;
    const isSharpFullBleedBg = page.backgroundMode === 'full-bleed-hero';
    let hasBlurredBg = false;

    if (bgPhotoId) {
      if (isSharpFullBleedBg) {
        const rawFullBg = await resolveRawBytes(bgPhotoId);
        if (rawFullBg && rawFullBg.length > 0) {
          const bgMeta = photosMap.get(bgPhotoId);
          const fittedSharpBg = await renderCoverCroppedJpeg(rawFullBg, bgDrawW, bgDrawH, {
            targetDpi: config.targetDpi,
            focalX: bgMeta?.scene?.focalPoint?.x ?? 0.5,
            focalY: bgMeta?.scene?.focalPoint?.y ?? 0.5,
            darkScrimAlpha: 0.14,
          });
          const embeddedSharp = await embedImageSafely(doc, fittedSharpBg);
          if (embeddedSharp) {
            pdfPage.drawImage(embeddedSharp, {
              x: bgDrawX,
              y: bgDrawY,
              width: bgDrawW,
              height: bgDrawH,
            });
            hasBlurredBg = true;
          }
        }
      } else {
        const blurredBg = await resolveBlurredBg(bgPhotoId, bgDrawW, bgDrawH);
        if (blurredBg) {
          pdfPage.drawImage(blurredBg, {
            x: bgDrawX,
            y: bgDrawY,
            width: bgDrawW,
            height: bgDrawH,
          });
          hasBlurredBg = true;
        }
      }
    }

    // 1b. Optional Theme-Aligned Aesthetic Travel Doodle Accent
    if (page.doodleAccent && page.doodleAccent !== 'none') {
      const doodleColor = hexToPdfRgb(palette?.accentSecondary || '#EFE4D4', rgb(0.94, 0.89, 0.82));
      const dCx = isLeftSpread ? geo.trimOriginX + geo.trimWidthPt - 34 : geo.trimOriginX + 34;
      const dCy = geo.trimOriginY + geo.trimHeightPt - 34;

      if (page.doodleAccent === 'sun') {
        pdfPage.drawCircle({ x: dCx, y: dCy, size: 7, borderWidth: 1.1, borderColor: doodleColor });
        for (let a = 0; a < 8; a++) {
          const ang = (a * Math.PI) / 4;
          pdfPage.drawLine({
            start: { x: dCx + Math.cos(ang) * 10, y: dCy + Math.sin(ang) * 10 },
            end: { x: dCx + Math.cos(ang) * 15, y: dCy + Math.sin(ang) * 15 },
            thickness: 1.0,
            color: doodleColor,
          });
        }
      } else if (page.doodleAccent === 'compass' || page.doodleAccent === 'postmark') {
        pdfPage.drawCircle({ x: dCx, y: dCy, size: 13, borderWidth: 0.9, borderColor: doodleColor });
        pdfPage.drawCircle({ x: dCx, y: dCy, size: 9, borderWidth: 0.6, borderColor: doodleColor });
        pdfPage.drawLine({
          start: { x: dCx - 16, y: dCy },
          end: { x: dCx + 16, y: dCy },
          thickness: 0.6,
          color: doodleColor,
        });
      } else if (page.doodleAccent === 'tape') {
        pdfPage.drawRectangle({
          x: dCx - 18,
          y: dCy - 5,
          width: 36,
          height: 10,
          color: doodleColor,
          opacity: 0.28,
        });
      } else if (page.doodleAccent === 'botanical') {
        pdfPage.drawLine({
          start: { x: dCx - 8, y: dCy - 12 },
          end: { x: dCx + 8, y: dCy + 12 },
          thickness: 1.1,
          color: doodleColor,
        });
        pdfPage.drawCircle({ x: dCx + 2, y: dCy + 3, size: 4, borderWidth: 0.8, borderColor: doodleColor });
      }
    }

    // 2. Optional Crop Marks outside trim edge
    if (includeCropMarks) {
      const marks = generateCropMarksCoordinates(geo);
      for (const mark of marks) {
        pdfPage.drawLine({
          start: { x: mark.x1, y: mark.y1 },
          end: { x: mark.x2, y: mark.y2 },
          thickness: 0.35,
          color: rgb(0, 0, 0),
        });
      }
    }

    // 3. Render Borderless Edge-to-Edge / Merged Photo Slots sorted by zIndex
    const orderedSlots = [...(page.slots || [])].sort(
      (a, b) => (a.zIndex || 1) - (b.zIndex || 1)
    );

    for (const slot of orderedSlots) {
      if (!slot.assignedPhotoId) continue;

      const placed = calculatePlacedImageCoordinates(
        slot,
        geo,
        photosMap.get(slot.assignedPhotoId)
      );

      try {
        const rawBytes = await resolveRawBytes(slot.assignedPhotoId);
        if (rawBytes && rawBytes.length > 0) {
          if (slot.slotStyle === 'sticker-cutout') {
            const stickerBytes = await renderStickerCutoutPng(rawBytes);
            if (stickerBytes) {
              const embeddedSticker = await embedImageSafely(doc, stickerBytes);
              if (embeddedSticker) {
                const imgDims = embeddedSticker.scale(1);
                const imgAspect = imgDims.width / Math.max(1, imgDims.height);
                const slotAspect = placed.width / Math.max(1, placed.height);
                let drawW = placed.width;
                let drawH = placed.height;
                let drawX = placed.x;
                let drawY = placed.y;
                if (imgAspect > slotAspect) {
                  drawH = drawW / imgAspect;
                  drawY += (placed.height - drawH) / 2;
                } else {
                  drawW = drawH * imgAspect;
                  drawX += (placed.width - drawW) / 2;
                }
                pdfPage.drawImage(embeddedSticker, {
                  x: drawX,
                  y: drawY,
                  width: drawW,
                  height: drawH,
                });
              }
            }
          } else {
            // Optional Polaroid white backing frame
            if (slot.slotStyle === 'polaroid') {
              const pad = 5;
              const bottomExtra = 10;
              pdfPage.drawRectangle({
                x: placed.x - pad,
                y: placed.y - pad - bottomExtra,
                width: placed.width + pad * 2,
                height: placed.height + pad * 2 + bottomExtra,
                color: rgb(0.985, 0.975, 0.96),
              });
            }

            const fittedBytes = await renderCoverCroppedJpeg(
              rawBytes,
              placed.width,
              placed.height,
              {
                targetDpi: config.targetDpi,
                focalX: slot.focalPosition?.x ?? 0.5,
                focalY: slot.focalPosition?.y ?? 0.5,
                zoom: slot.zoomLevel || 1.0,
                panoramicHalf: slot.panoramicHalf,
                rotationDeg: slot.rotationDeg,
              }
            );
            const embedded = await embedImageSafely(doc, fittedBytes);
            if (embedded) {
              pdfPage.drawImage(embedded, {
                x: placed.x,
                y: placed.y,
                width: placed.width,
                height: placed.height,
              });
            }
          }
        }
      } catch (err) {
        console.warn(`Failed to render photo ${slot.assignedPhotoId} on page ${pageNum}:`, err);
      }

      // Draw caption if present
      const photo = photosMap.get(slot.assignedPhotoId);
      const captionText = slot.caption || photo?.userCaption || photo?.suggestedCaption;
      if (captionText && !placed.isFullBleed && slot.captionPlacement !== 'none') {
        const captionY = placed.y - 10;
        if (captionY > geo.trimOriginY + 18) {
          renderWrappedText(pdfPage, {
            text: captionText,
            x: placed.x,
            y: captionY,
            maxWidth: placed.width,
            fontSize: 8.5,
            font: timesItalic,
            color: hasBlurredBg ? lightTextColor : rgb(0.95, 0.94, 0.92),
            maxLines: 2,
          });
        }
      }
    }

    // 4. Render Theme-Matched AI Editorial Text inside Vacant Space (collision-free)
    const vacantRegion = findVacantBackgroundRegion(page.slots || []);
    if (vacantRegion && (page.pageTitle || page.narrativeQuote)) {
      const vx = geo.trimOriginX + (vacantRegion.xPercent / 100) * geo.trimWidthPt;
      const vw = (vacantRegion.widthPercent / 100) * geo.trimWidthPt;
      const vh = (vacantRegion.heightPercent / 100) * geo.trimHeightPt;
      const vTopY = geo.trimOriginY + geo.trimHeightPt - (vacantRegion.yPercent / 100) * geo.trimHeightPt;
      const vBottomY = vTopY - vh;

      const themeHeadlineColor = hexToPdfRgb(
        palette?.accentSecondary || '#EFE4D4',
        rgb(0.94, 0.89, 0.82)
      );

      // Soft theme-matched contrast scrim behind text block (subtle vignette for readability)
      pdfPage.drawRectangle({
        x: Math.max(geo.trimOriginX, vx - 4),
        y: Math.max(geo.trimOriginY, vBottomY + 2),
        width: Math.min(geo.trimWidthPt, vw + 8),
        height: Math.max(18, vh - 4),
        color: rgb(0.08, 0.07, 0.06),
        opacity: isSharpFullBleedBg ? 0.36 : 0.16,
      });

      const showQuote = Boolean(page.narrativeQuote && vacantRegion.heightPercent >= 10);
      const titleFontSize = 8;
      const quoteFontSize = 9.5;
      const blockHeight = (page.pageTitle ? 12 : 0) + (showQuote ? 24 : 0);
      let cursorY = vBottomY + Math.max(10, (vh + blockHeight) / 2) - 6;

      if (page.pageTitle) {
        renderWrappedText(pdfPage, {
          text: page.pageTitle.toUpperCase(),
          x: vx,
          y: cursorY,
          maxWidth: vw,
          fontSize: titleFontSize,
          font: helveticaBold,
          color: themeHeadlineColor,
          align: vacantRegion.align,
          maxLines: 1,
        });
        cursorY -= 13;
      }

      if (showQuote && page.narrativeQuote) {
        renderWrappedText(pdfPage, {
          text: page.narrativeQuote,
          x: vx,
          y: cursorY,
          maxWidth: vw,
          fontSize: quoteFontSize,
          font: timesItalic,
          color: lightTextColor,
          align: vacantRegion.align,
          maxLines: 3,
        });
      }
    }

    // 5. Render Page Folio at bottom
    renderPageFolio(
      pdfPage,
      page,
      geo,
      {
        ...theme,
        palette: {
          ...theme.palette,
          textSecondary: '#EFECE6',
        },
      },
      helvetica,
      isLeftSpread
    );
  }

  onProgress?.({
    currentPage: totalPages,
    totalPages,
    phase: 'finalizing',
    percent: 95,
    statusText: 'Finalizing print PDF...',
  });

  const pdfBytes = await doc.save();

  onProgress?.({
    currentPage: totalPages,
    totalPages,
    phase: 'finalizing',
    percent: 100,
    statusText: 'PDF ready to download and print.',
  });

  return pdfBytes;
}
