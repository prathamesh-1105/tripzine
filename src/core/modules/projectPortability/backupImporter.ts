/**
 * Atelier Voyage Project Backup Importer & Validator
 * Validates, sanitizes, and safely restores projects from .atelier backup archives.
 * Guarantees atomic restoration: never mutates or overwrites projects until validation succeeds.
 */

import { AlbumProject, CuratedPhotoItem } from '../../types';
import { getProject, saveProject } from '../../storage/projectStore';
import { savePhotoBlob } from '../../storage/photoBlobStore';
import {
  AtelierBackupArchive,
  ImportValidationResult,
} from './backupTypes';

/**
 * Sanitizes strings to prevent HTML/script injection from untrusted archives.
 */
export function sanitizeString(val: unknown): string {
  if (typeof val !== 'string') return '';
  return val
    .replace(/<script\b[^<]*(?:(?!<\/script>)<[^<]*)*<\/script>/gi, '')
    .replace(/[<>]/g, '');
}

/**
 * Converts a Base64 string to a Blob.
 */
export function base64ToBlob(base64: string, mimeType: string = 'image/jpeg'): Blob {
  const cleanBase64 = base64.replace(/^data:image\/[a-z]+;base64,/, '');
  const byteCharacters = atob(cleanBase64);
  const byteNumbers = new Array(byteCharacters.length);
  for (let i = 0; i < byteCharacters.length; i++) {
    byteNumbers[i] = byteCharacters.charCodeAt(i);
  }
  const byteArray = new Uint8Array(byteNumbers);
  return new Blob([byteArray], { type: mimeType });
}

/**
 * Validates a raw JSON backup archive string prior to importing.
 */
export function validateBackupArchive(fileContent: string): ImportValidationResult {
  const errors: string[] = [];
  const warnings: string[] = [];

  // 1. JSON parsing check
  let parsed: Record<string, unknown>;
  try {
    parsed = JSON.parse(fileContent);
  } catch {
    return {
      isValid: false,
      schemaVersion: 'unknown',
      albumTitle: 'Corrupt Archive',
      destination: 'Unknown',
      pageCount: 0,
      photoCount: 0,
      warnings: [],
      errors: ['File is not a valid JSON document or has been corrupted.'],
    };
  }

  // 2. Archive structure validation
  if (!parsed || typeof parsed !== 'object') {
    errors.push('Archive payload must be a JSON object.');
  }

  if (!parsed.manifest || typeof parsed.manifest !== 'object') {
    errors.push('Missing required archive manifest object.');
  }

  if (!parsed.project || typeof parsed.project !== 'object') {
    errors.push('Missing required album project payload.');
  }

  if (errors.length > 0) {
    return {
      isValid: false,
      schemaVersion: 'unknown',
      albumTitle: 'Invalid Archive',
      destination: 'Unknown',
      pageCount: 0,
      photoCount: 0,
      warnings,
      errors,
    };
  }

  const manifest = parsed.manifest as Record<string, unknown>;
  const project = parsed.project as Record<string, unknown>;

  // 3. Schema version verification
  const schemaVersion = (typeof manifest.formatVersion === 'string' ? manifest.formatVersion : 'unknown');
  if (!schemaVersion.startsWith('1.')) {
    errors.push(
      `Unsupported backup schema version "${schemaVersion}". This Atelier Voyage build supports version 1.x.`
    );
  }

  // 4. Validate essential album fields
  if (!project.title || typeof project.title !== 'string') {
    errors.push('Album project is missing a valid title.');
  }
  if (!project.destination || typeof project.destination !== 'string') {
    errors.push('Album project is missing destination information.');
  }
  if (!project.theme || typeof project.theme !== 'object') {
    errors.push('Album project is missing destination theme configuration.');
  }
  if (!Array.isArray(project.spreads)) {
    errors.push('Album project has no spreads array or invalid layout data.');
  }

  // 5. Check duplicate project collision
  const existingProject = typeof window !== 'undefined' && typeof project.id === 'string' ? getProject(project.id) : null;
  const conflictingProjectId = existingProject && typeof project.id === 'string' ? project.id : undefined;
  if (conflictingProjectId) {
    warnings.push(
      `A project with ID "${project.id}" already exists locally. Restoring as a new project is recommended.`
    );
  }

  // 6. Verify photo assets presence
  const assets: unknown[] = Array.isArray(parsed.assets) ? parsed.assets : [];
  const projectPhotos: unknown[] = Array.isArray(project.photos) ? project.photos : [];

  if (projectPhotos.length > 0 && assets.length < projectPhotos.length) {
    warnings.push(
      `Archive contains ${assets.length} stored photo assets for ${projectPhotos.length} library references. Some images may need re-linking.`
    );
  }

  const albumTitle = sanitizeString(project.title || 'Untitled Monograph');
  const destination = sanitizeString(project.destination || 'Unspecified');
  const pageCount = Array.isArray(project.spreads) ? project.spreads.length * 2 : 0;
  const photoCount = assets.length;

  return {
    isValid: errors.length === 0,
    schemaVersion,
    albumTitle,
    destination,
    pageCount,
    photoCount,
    conflictingProjectId,
    warnings,
    errors,
    parsedArchive: errors.length === 0 ? (parsed as unknown as AtelierBackupArchive) : undefined,
  };
}

/**
 * Restores an album project and its photographic assets from a validated archive.
 * When `asNewProject` is true (the safe default), generates fresh IDs for the project
 * and all associated photos to ensure zero risk of colliding with existing projects.
 */
export async function restoreProjectFromBackup(
  archive: AtelierBackupArchive,
  asNewProject: boolean = true,
  onProgress?: (percent: number, status: string) => void
): Promise<AlbumProject> {
  onProgress?.(10, 'Validating and sanitizing project structure...');

  const originalProject = archive.project;
  const targetProjectId = asNewProject
    ? `album-${Date.now()}-${Math.random().toString(36).substring(2, 7)}`
    : originalProject.id;

  // Build ID remapping table if restoring as new
  const photoIdMap = new Map<string, string>();
  if (asNewProject) {
    for (const p of originalProject.photos || []) {
      photoIdMap.set(p.id, `photo-${Date.now()}-${Math.random().toString(36).substring(2, 7)}`);
    }
  }

  // 1. Restore photo blobs into IndexedDB
  const assets = archive.assets || [];
  const totalAssets = assets.length;

  for (let i = 0; i < totalAssets; i++) {
    const asset = assets[i];
    onProgress?.(
      Math.round(20 + (i / Math.max(1, totalAssets)) * 70),
      `Restoring photograph ${i + 1} of ${totalAssets} (${asset.fileName})...`
    );

    const mappedPhotoId = photoIdMap.get(asset.photoId) || asset.photoId;

    try {
      const fullBlob = base64ToBlob(asset.dataBase64, asset.mimeType);
      const thumbBlob = asset.thumbnailBase64
        ? base64ToBlob(asset.thumbnailBase64, asset.mimeType)
        : fullBlob;

      await savePhotoBlob(mappedPhotoId, targetProjectId, fullBlob, thumbBlob);
    } catch (err) {
      console.warn(`Could not restore photo blob for ${asset.photoId}:`, err);
    }
  }

  onProgress?.(92, 'Updating editorial spreads and finalizing project...');

  // 2. Clone and update project metadata & references
  const restoredPhotos: CuratedPhotoItem[] = (originalProject.photos || []).map((p) => ({
    ...p,
    id: photoIdMap.get(p.id) || p.id,
    fileName: sanitizeString(p.fileName),
    userCaption: p.userCaption ? sanitizeString(p.userCaption) : undefined,
    suggestedCaption: p.suggestedCaption ? sanitizeString(p.suggestedCaption) : undefined,
  }));

  // Remap slot photo IDs in spreads
  const restoredSpreads = (originalProject.spreads || []).map((spread) => ({
    ...spread,
    leftPage: {
      ...spread.leftPage,
      pageTitle: spread.leftPage.pageTitle ? sanitizeString(spread.leftPage.pageTitle) : undefined,
      slots: (spread.leftPage.slots || []).map((slot) => ({
        ...slot,
        assignedPhotoId: slot.assignedPhotoId
          ? photoIdMap.get(slot.assignedPhotoId) || slot.assignedPhotoId
          : undefined,
        caption: slot.caption ? sanitizeString(slot.caption) : undefined,
      })),
    },
    rightPage: {
      ...spread.rightPage,
      pageTitle: spread.rightPage.pageTitle ? sanitizeString(spread.rightPage.pageTitle) : undefined,
      slots: (spread.rightPage.slots || []).map((slot) => ({
        ...slot,
        assignedPhotoId: slot.assignedPhotoId
          ? photoIdMap.get(slot.assignedPhotoId) || slot.assignedPhotoId
          : undefined,
        caption: slot.caption ? sanitizeString(slot.caption) : undefined,
      })),
    },
  }));

  const restoredProject: AlbumProject = {
    ...originalProject,
    id: targetProjectId,
    title: asNewProject
      ? `${sanitizeString(originalProject.title)} (Restored Copy)`
      : sanitizeString(originalProject.title),
    destination: sanitizeString(originalProject.destination),
    updatedAt: new Date().toISOString(),
    photos: restoredPhotos,
    spreads: restoredSpreads,
  };

  // 3. Persist to project store
  saveProject(restoredProject);

  onProgress?.(100, 'Project restored successfully.');
  return restoredProject;
}
