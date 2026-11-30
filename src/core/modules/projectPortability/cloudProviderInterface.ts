/**
 * Optional Cloud Storage Architecture & Truthful Status Service
 * Defines provider contracts for optional remote synchronization.
 * Truthfully reports when cloud sync is unavailable.
 */

import { AlbumProject } from '../../types';

export interface CloudStorageStatus {
  isConfigured: boolean;
  providerName: string;
  hostedSharingAvailable: boolean;
  storageType: 'local-private' | 'remote-cloud';
  message: string;
}

export interface CloudStorageProvider {
  providerName: string;
  isConfigured: boolean;
  uploadProject: (project: AlbumProject) => Promise<{ shareUrl: string; remoteId: string }>;
  fetchProject: (remoteId: string) => Promise<AlbumProject>;
}

/**
 * Returns current cloud storage configuration status.
 * In this deployment, Atelier Voyage operates in 100% private local storage
 * without mandatory accounts or remote photo hosting.
 */
export function getCloudStorageStatus(): CloudStorageStatus {
  return {
    isConfigured: false,
    providerName: 'Atelier Local Private Storage (IndexedDB + localStorage)',
    hostedSharingAvailable: false,
    storageType: 'local-private',
    message:
      'Cloud synchronization and hosted web share links are unconfigured. Atelier Voyage operates strictly in private browser storage (IndexedDB + localStorage). Photographs remain solely on your device.',
  };
}
