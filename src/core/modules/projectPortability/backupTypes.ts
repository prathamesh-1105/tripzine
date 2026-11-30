/**
 * Project Portability & Backup Archive Types
 * Documents the open .atelier archive format specification (version 1.0.0).
 */

import { AlbumProject } from '../../types';

export const ATELIER_BACKUP_SCHEMA_VERSION = '1.0.0';

export interface AtelierBackupManifest {
  formatVersion: string;         // '1.0.0'
  application: 'Tripzine' | 'Atelier Voyage';
  exportedAt: string;            // ISO 8601 string
  albumTitle: string;
  destination: string;
  formatId: string;
  pageCount: number;
  photoCount: number;
  estimatedSizeBytes: number;
}

export interface AtelierSerializedAsset {
  photoId: string;
  fileName: string;
  mimeType: string;
  dataBase64: string;            // Full-resolution original photo base64
  thumbnailBase64?: string;      // Thumbnail preview base64
}

export interface AtelierBackupArchive {
  manifest: AtelierBackupManifest;
  project: AlbumProject;
  assets: AtelierSerializedAsset[];
}

export interface ImportValidationResult {
  isValid: boolean;
  schemaVersion: string;
  albumTitle: string;
  destination: string;
  pageCount: number;
  photoCount: number;
  conflictingProjectId?: string;
  warnings: string[];
  errors: string[];
  parsedArchive?: AtelierBackupArchive;
}

export type SharingResult =
  | { method: 'native-share'; success: true }
  | { method: 'clipboard-copy'; success: true; message: string }
  | { method: 'fallback-download'; success: true }
  | { method: 'unsupported'; success: false; message: string };
