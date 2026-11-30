/**
 * IndexedDB Binary Photo Storage Service for Atelier Voyage
 * Safely persists raw image blobs and generated thumbnails locally in the browser
 * without polluting or overflowing localStorage limits.
 */

const DB_NAME = 'atelier_voyage_media_v1';
const DB_VERSION = 1;
const STORE_NAME = 'photo_blobs';

export interface StoredPhotoRecord {
  photoId: string;
  projectId: string;
  blob: Blob;
  thumbnailBlob?: Blob;
  mimeType: string;
  createdAt: string;
}

// In-memory cache of object URLs to prevent memory leaks and handle proper disposal
const objectUrlCache = new Map<string, string>();

function openDatabase(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    if (typeof window === 'undefined' || !window.indexedDB) {
      reject(new Error('IndexedDB is not supported in this runtime environment.'));
      return;
    }

    const request = indexedDB.open(DB_NAME, DB_VERSION);

    request.onupgradeneeded = (event) => {
      const db = (event.target as IDBOpenDBRequest).result;
      if (!db.objectStoreNames.contains(STORE_NAME)) {
        const store = db.createObjectStore(STORE_NAME, { keyPath: 'photoId' });
        store.createIndex('by_project', 'projectId', { unique: false });
      }
    };

    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error || new Error('Failed to open photo IndexedDB.'));
  });
}

/**
 * Stores full-resolution photo blob and an optional downscaled thumbnail in IndexedDB.
 */
export async function savePhotoBlob(
  photoId: string,
  projectId: string,
  blob: Blob,
  thumbnailBlob?: Blob
): Promise<void> {
  const db = await openDatabase();

  return new Promise((resolve, reject) => {
    try {
      const transaction = db.transaction(STORE_NAME, 'readwrite');
      const store = transaction.objectStore(STORE_NAME);

      const record: StoredPhotoRecord = {
        photoId,
        projectId,
        blob,
        thumbnailBlob: thumbnailBlob || blob,
        mimeType: blob.type || 'image/jpeg',
        createdAt: new Date().toISOString(),
      };

      const request = store.put(record);
      request.onsuccess = () => resolve();
      request.onerror = () => {
        const err = request.error;
        if (err && err.name === 'QuotaExceededError') {
          reject(new Error('Browser storage quota exceeded. Please remove some photos or free up device space.'));
        } else {
          reject(err || new Error(`Failed saving photo blob for ${photoId}`));
        }
      };
    } catch (err) {
      reject(err);
    }
  });
}

/**
 * Retrieves the full-resolution Blob for a given photo ID.
 */
export async function getPhotoBlob(photoId: string): Promise<Blob | null> {
  const db = await openDatabase();

  return new Promise((resolve, reject) => {
    try {
      const transaction = db.transaction(STORE_NAME, 'readonly');
      const store = transaction.objectStore(STORE_NAME);
      const request = store.get(photoId);

      request.onsuccess = () => {
        const result = request.result as StoredPhotoRecord | undefined;
        resolve(result?.blob || null);
      };
      request.onerror = () => reject(request.error);
    } catch (err) {
      reject(err);
    }
  });
}

/**
 * Retrieves the thumbnail or preview Blob for a given photo ID.
 */
export async function getPhotoThumbnailBlob(photoId: string): Promise<Blob | null> {
  const db = await openDatabase();

  return new Promise((resolve, reject) => {
    try {
      const transaction = db.transaction(STORE_NAME, 'readonly');
      const store = transaction.objectStore(STORE_NAME);
      const request = store.get(photoId);

      request.onsuccess = () => {
        const result = request.result as StoredPhotoRecord | undefined;
        resolve(result?.thumbnailBlob || result?.blob || null);
      };
      request.onerror = () => reject(request.error);
    } catch (err) {
      reject(err);
    }
  });
}

/**
 * Creates and caches a managed Object URL for displaying an IndexedDB image.
 * If already cached, returns the active URL without re-allocating memory.
 */
export async function getOrCreatePhotoObjectUrl(
  photoId: string,
  preferThumbnail: boolean = true
): Promise<string | null> {
  const cacheKey = `${photoId}_${preferThumbnail ? 'thumb' : 'full'}`;
  if (objectUrlCache.has(cacheKey)) {
    return objectUrlCache.get(cacheKey)!;
  }

  try {
    const blob = preferThumbnail
      ? await getPhotoThumbnailBlob(photoId)
      : await getPhotoBlob(photoId);

    if (!blob) return null;

    const url = URL.createObjectURL(blob);
    objectUrlCache.set(cacheKey, url);
    return url;
  } catch (err) {
    console.warn(`Failed resolving object URL for photo ${photoId}:`, err);
    return null;
  }
}

/**
 * Revokes an object URL when no longer required to prevent browser memory leaks.
 */
export function revokePhotoObjectUrl(photoId: string): void {
  for (const suffix of ['_thumb', '_full']) {
    const key = `${photoId}${suffix}`;
    const url = objectUrlCache.get(key);
    if (url) {
      URL.revokeObjectURL(url);
      objectUrlCache.delete(key);
    }
  }
}

/**
 * Revokes all cached Object URLs.
 */
export function revokeAllPhotoObjectUrls(): void {
  for (const url of objectUrlCache.values()) {
    URL.revokeObjectURL(url);
  }
  objectUrlCache.clear();
}

/**
 * Deletes a single photo blob from IndexedDB.
 */
export async function deletePhotoBlob(photoId: string): Promise<void> {
  revokePhotoObjectUrl(photoId);
  const db = await openDatabase();

  return new Promise((resolve, reject) => {
    try {
      const transaction = db.transaction(STORE_NAME, 'readwrite');
      const store = transaction.objectStore(STORE_NAME);
      const request = store.delete(photoId);
      request.onsuccess = () => resolve();
      request.onerror = () => reject(request.error);
    } catch (err) {
      reject(err);
    }
  });
}

/**
 * Deletes all photo blobs associated with a project.
 */
export async function deleteProjectPhotoBlobs(projectId: string): Promise<void> {
  const db = await openDatabase();

  return new Promise((resolve, reject) => {
    try {
      const transaction = db.transaction(STORE_NAME, 'readwrite');
      const store = transaction.objectStore(STORE_NAME);
      const index = store.index('by_project');
      const request = index.getAllKeys(projectId);

      request.onsuccess = () => {
        const keys = request.result;
        for (const key of keys) {
          store.delete(key);
          revokePhotoObjectUrl(String(key));
        }
        resolve();
      };
      request.onerror = () => reject(request.error);
    } catch (err) {
      reject(err);
    }
  });
}
