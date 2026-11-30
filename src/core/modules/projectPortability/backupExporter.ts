/**
 * Atelier Voyage Project Backup Exporter
 * Bundles complete album document, themes, layouts, custom captions, and full-resolution
 * photo blobs into a versioned, portable .atelier archive.
 */

import { AlbumProject } from '../../types';
import { getPhotoBlob, getPhotoThumbnailBlob } from '../../storage/photoBlobStore';
import {
  ATELIER_BACKUP_SCHEMA_VERSION,
  AtelierBackupArchive,
  AtelierBackupManifest,
  AtelierSerializedAsset,
} from './backupTypes';

/**
 * Converts a Blob to a Base64 string.
 */
export async function blobToBase64(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onloadend = () => {
      const dataUrl = reader.result as string;
      const commaIdx = dataUrl.indexOf(',');
      resolve(commaIdx !== -1 ? dataUrl.substring(commaIdx + 1) : dataUrl);
    };
    reader.onerror = reject;
    reader.readAsDataURL(blob);
  });
}

/**
 * Sanitizes an AlbumProject to exclude any runtime state, machine paths, or external tokens.
 */
export function sanitizeProjectForExport(project: AlbumProject): AlbumProject {
  const clone = JSON.parse(JSON.stringify(project)) as AlbumProject;

  // Ensure no API keys or system tokens are ever serialized
  const cloneRecord = clone as unknown as Record<string, unknown>;
  delete cloneRecord.apiKey;
  delete cloneRecord.geminiApiKey;
  delete cloneRecord.secret;

  // Clean local filesystem paths from photo items if present
  if (Array.isArray(clone.photos)) {
    clone.photos = clone.photos.map((p) => {
      const sanitized = { ...p };
      const photoRecord = sanitized as unknown as Record<string, unknown>;
      delete photoRecord.localAbsolutePath;
      delete photoRecord.devicePath;
      return sanitized;
    });
  }

  return clone;
}

/**
 * Exports an AlbumProject into a portable .atelier archive.
 */
export async function exportProjectBackup(
  project: AlbumProject,
  onProgress?: (percent: number, status: string) => void
): Promise<{ archiveBlob: Blob; fileName: string; sizeBytes: number }> {
  onProgress?.(10, 'Preparing album manifest and layouts...');

  const sanitizedProject = sanitizeProjectForExport(project);
  const assets: AtelierSerializedAsset[] = [];

  const photosToExport = sanitizedProject.photos || [];
  const totalPhotos = photosToExport.length;

  for (let i = 0; i < totalPhotos; i++) {
    const photo = photosToExport[i];
    onProgress?.(
      Math.round(15 + (i / Math.max(1, totalPhotos)) * 75),
      `Packaging photo ${i + 1} of ${totalPhotos} (${photo.fileName})...`
    );

    try {
      const fullBlob = await getPhotoBlob(photo.id);
      const thumbBlob = await getPhotoThumbnailBlob(photo.id);

      if (fullBlob) {
        const fullBase64 = await blobToBase64(fullBlob);
        const thumbBase64 = thumbBlob ? await blobToBase64(thumbBlob) : undefined;

        assets.push({
          photoId: photo.id,
          fileName: photo.fileName,
          mimeType: photo.mimeType || fullBlob.type || 'image/jpeg',
          dataBase64: fullBase64,
          thumbnailBase64: thumbBase64,
        });
      }
    } catch (err) {
      console.warn(`Could not export blob for photo ${photo.id}:`, err);
    }
  }

  onProgress?.(92, 'Generating final compressed archive stream...');

  const manifest: AtelierBackupManifest = {
    formatVersion: ATELIER_BACKUP_SCHEMA_VERSION,
    application: 'Atelier Voyage',
    exportedAt: new Date().toISOString(),
    albumTitle: sanitizedProject.title,
    destination: sanitizedProject.destination,
    formatId: sanitizedProject.formatId || 'square-8x8',
    pageCount: (sanitizedProject.spreads || []).length * 2,
    photoCount: assets.length,
    estimatedSizeBytes: 0,
  };

  const archiveData: AtelierBackupArchive = {
    manifest,
    project: sanitizedProject,
    assets,
  };

  const jsonString = JSON.stringify(archiveData, null, 2);
  const sizeBytes = new Blob([jsonString]).size;
  archiveData.manifest.estimatedSizeBytes = sizeBytes;

  const archiveBlob = new Blob([jsonString], {
    type: 'application/json',
  });

  const sanitizedTitle = (project.title || 'Monograph')
    .toLowerCase()
    .replace(/[^a-z0-9_-]/g, '_');
  const fileName = `${sanitizedTitle}_backup.atelier`;

  onProgress?.(100, 'Backup package created successfully.');

  return {
    archiveBlob,
    fileName,
    sizeBytes,
  };
}
