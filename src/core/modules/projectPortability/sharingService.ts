/**
 * Atelier Voyage Share & Export Service
 * Provides client-side project sharing:
 * - Summary generation for clipboard / messaging
 * - Web Share API integration with automatic fallback
 * - Truthful distinction between local files and hosted cloud links
 */

import { AlbumProject } from '../../types';
import { SharingResult } from './backupTypes';

/**
 * Creates an elegant, editorial plain-text summary of the album for sharing.
 */
export function generateAlbumShareSummary(album: AlbumProject): string {
  const pageCount = (album.spreads || []).length * 2;
  const photoCount = album.photos ? album.photos.length : 0;
  const destination = album.destination || 'Unspecified';
  const dates = album.dates?.displayLabel ? ` (${album.dates.displayLabel})` : '';

  return [
    `📖 ATELIER VOYAGE — TRAVEL MONOGRAPH`,
    `Title: "${album.title}"`,
    `Destination: ${destination}${dates}`,
    `Editorial Pages: ${pageCount} Pages`,
    `Curated Photography: ${photoCount} Photographs`,
    `Theme: ${album.theme?.name || 'Archival Editorial'}`,
    ``,
    `Designed with Atelier Voyage — Intelligent Travel Albums & Editorial Monographs.`,
  ].join('\n');
}

/**
 * Shares project details using the browser's native share sheet where available,
 * gracefully falling back to clipboard copy.
 */
export async function shareProject(
  album: AlbumProject,
  pdfFile?: File | Blob
): Promise<SharingResult> {
  const summaryText = generateAlbumShareSummary(album);

  // Attempt Web Share API if supported
  if (typeof navigator !== 'undefined' && typeof navigator.share === 'function') {
    try {
      const shareData: ShareData = {
        title: album.title,
        text: summaryText,
      };

      if (pdfFile && navigator.canShare) {
        const file =
          pdfFile instanceof File
            ? pdfFile
            : new File([pdfFile], `${album.title.replace(/\s+/g, '_')}.pdf`, {
                type: 'application/pdf',
              });

        if (navigator.canShare({ files: [file] })) {
          shareData.files = [file];
        }
      }

      await navigator.share(shareData);
      return { method: 'native-share', success: true };
    } catch (err: unknown) {
      if ((err as Error)?.name === 'AbortError') {
        return { method: 'unsupported', success: false, message: 'Share was dismissed.' };
      }
      // If Web Share throws on file or permission, continue to clipboard fallback
    }
  }

  // Fallback: Copy summary to clipboard
  if (typeof navigator !== 'undefined' && navigator.clipboard?.writeText) {
    try {
      await navigator.clipboard.writeText(summaryText);
      return {
        method: 'clipboard-copy',
        success: true,
        message: 'Monograph summary copied to clipboard! (Local sharing only; no cloud link required)',
      };
    } catch {
      // Clipboard denied
    }
  }

  return {
    method: 'unsupported',
    success: false,
    message: 'Sharing is not supported in this browser environment.',
  };
}
