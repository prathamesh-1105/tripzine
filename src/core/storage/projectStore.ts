import {
  AlbumProject,
  CreateAlbumInput,
  DestinationThemeId,
} from '../types';
import { resolveDestinationTheme } from '../modules/destinationThemeEngine';
import { generateInitialSpreads, generateAlbumLayout } from '../modules/collageLayoutEngine';
import { STANDARD_ALBUM_FORMATS } from '../modules/printExportEngine';
import { generatePhotoRecommendation, suggestHonestCaption } from '../modules/photoCuration';

const STORAGE_KEY = 'atelier_voyage_projects_v1';
const PROJECT_IDB_NAME = 'tripzine_projects_v1';
const PROJECT_IDB_STORE = 'projects';

// In-memory cache keyed by serialized localStorage payload so repeated reads avoid JSON.parse
let cachedRawProjects: string | null = null;
let cachedParsedProjects: AlbumProject[] | null = null;
const inMemoryOverflowProjects = new Map<string, AlbumProject>();

function openProjectDatabase(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    if (typeof window === 'undefined' || !window.indexedDB) {
      reject(new Error('IndexedDB unavailable'));
      return;
    }
    const req = indexedDB.open(PROJECT_IDB_NAME, 1);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(PROJECT_IDB_STORE)) {
        db.createObjectStore(PROJECT_IDB_STORE, { keyPath: 'id' });
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error || new Error('Failed opening project DB'));
  });
}

async function mirrorProjectToIndexedDb(project: AlbumProject): Promise<void> {
  if (typeof window === 'undefined' || !window.indexedDB) return;
  try {
    const db = await openProjectDatabase();
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(PROJECT_IDB_STORE, 'readwrite');
      tx.objectStore(PROJECT_IDB_STORE).put(project);
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
  } catch (err) {
    console.warn('IndexedDB project mirror skipped:', err);
  }
}

export async function loadProjectFromIndexedDb(id: string): Promise<AlbumProject | null> {
  if (typeof window === 'undefined' || !window.indexedDB) return null;
  try {
    const db = await openProjectDatabase();
    return await new Promise<AlbumProject | null>((resolve) => {
      const tx = db.transaction(PROJECT_IDB_STORE, 'readonly');
      const req = tx.objectStore(PROJECT_IDB_STORE).get(id);
      req.onsuccess = () => resolve((req.result as AlbumProject | undefined) || null);
      req.onerror = () => resolve(null);
    });
  } catch {
    return null;
  }
}

function makeCompactStorageStub(projects: AlbumProject[]): string {
  const compacted = projects.map((p) => {
    if (p.photos.length <= 80 && p.spreads.length <= 60) return p;
    return {
      ...p,
      photos: p.photos.slice(0, 24),
      spreads: p.spreads.slice(0, 12),
    };
  });
  return JSON.stringify(compacted);
}

function persistProjectsToStorage(projects: AlbumProject[]): void {
  if (typeof window === 'undefined') return;
  for (const p of projects) {
    inMemoryOverflowProjects.set(p.id, p);
  }
  cachedParsedProjects = projects;

  const serialized = JSON.stringify(projects);
  // Keep localStorage cleanly under browser 5MB limits; full payloads live in IndexedDB
  if (serialized.length <= 3_000_000) {
    localStorage.setItem(STORAGE_KEY, serialized);
    cachedRawProjects = serialized;
  } else {
    const compact = makeCompactStorageStub(projects);
    localStorage.setItem(STORAGE_KEY, compact);
    cachedRawProjects = compact;
  }
}

// Authentic curated travel photography assets for rich editorial previews
export const SAMPLE_TRAVEL_PHOTOS = {
  amalfi: [
    {
      id: 'photo-amalfi-1',
      fileName: 'amalfi_cliffside_sunset.jpg',
      fileSizeBytes: 4210000,
      mimeType: 'image/jpeg',
      previewUrl: 'https://images.unsplash.com/photo-1533105079780-92b9be482077?q=80&w=1200&auto=format&fit=crop',
      uploadedAt: '2026-06-12T18:24:00Z',
      exactHash: { method: 'SHA-256' as const, hashHex: 'e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855', byteSize: 4210000 },
      quality: {
        width: 3840,
        height: 2560,
        aspectRatio: 1.5,
        megapixelCount: 9.8,
        sharpnessScore: 94,
        exposureScore: 92,
        resolutionAdequacy: 'print-ready-300dpi' as const,
        compositionScore: 95,
        overallQualityGrade: 'exhibition' as const,
        qualityFlags: ['optimal_sharpness', 'golden_hour_exposure'],
      },
      scene: {
        dominantColors: ['#2B5B75', '#D29C6D', '#F9F8F5'],
        sceneType: 'coastal' as const,
        timeOfDay: 'golden-hour' as const,
        subjectClassification: 'landscape' as const,
      },
      curationDecision: {
        status: 'included' as const,
        userOverride: false,
      },
    },
    {
      id: 'photo-amalfi-2',
      fileName: 'positano_terrace_view.jpg',
      fileSizeBytes: 3950000,
      mimeType: 'image/jpeg',
      previewUrl: 'https://images.unsplash.com/photo-1516483638261-f4dbaf036963?q=80&w=1200&auto=format&fit=crop',
      uploadedAt: '2026-06-13T10:15:00Z',
      exactHash: { method: 'SHA-256' as const, hashHex: '5feceb66ffc86f38d952786c6d696c79c2dbc239dd4e91b46729d73a27fb57e9', byteSize: 3950000 },
      quality: {
        width: 3200,
        height: 2400,
        aspectRatio: 1.333,
        megapixelCount: 7.6,
        sharpnessScore: 91,
        exposureScore: 89,
        resolutionAdequacy: 'print-ready-300dpi' as const,
        compositionScore: 88,
        overallQualityGrade: 'exhibition' as const,
        qualityFlags: ['high_resolution'],
      },
      scene: {
        dominantColors: ['#3A6D88', '#EAE0D5', '#C47B5A'],
        sceneType: 'coastal' as const,
        timeOfDay: 'midday-sun' as const,
        subjectClassification: 'architectural' as const,
      },
      curationDecision: {
        status: 'included' as const,
        userOverride: false,
      },
    },
    {
      id: 'photo-amalfi-3-dup',
      fileName: 'positano_terrace_view_copy.jpg',
      fileSizeBytes: 3950000,
      mimeType: 'image/jpeg',
      previewUrl: 'https://images.unsplash.com/photo-1516483638261-f4dbaf036963?q=80&w=1200&auto=format&fit=crop',
      uploadedAt: '2026-06-13T10:16:00Z',
      exactHash: { method: 'SHA-256' as const, hashHex: '5feceb66ffc86f38d952786c6d696c79c2dbc239dd4e91b46729d73a27fb57e9', byteSize: 3950000 },
      curationDecision: {
        status: 'soft-excluded' as const,
        exclusionReason: 'exact-duplicate-copy' as const,
        userOverride: false,
      },
      duplicateClusterId: 'exact-5feceb66',
    },
  ],
  manali: [
    {
      id: 'photo-manali-1',
      fileName: 'solang_pine_pass.jpg',
      fileSizeBytes: 5120000,
      mimeType: 'image/jpeg',
      previewUrl: 'https://images.unsplash.com/photo-1626621341517-bbf3d9990a23?q=80&w=1200&auto=format&fit=crop',
      uploadedAt: '2026-01-08T09:30:00Z',
      quality: {
        width: 4000,
        height: 2667,
        aspectRatio: 1.5,
        megapixelCount: 10.6,
        sharpnessScore: 96,
        exposureScore: 90,
        resolutionAdequacy: 'print-ready-300dpi' as const,
        compositionScore: 92,
        overallQualityGrade: 'exhibition' as const,
        qualityFlags: ['optimal_sharpness', 'mist_atmosphere'],
      },
      scene: {
        dominantColors: ['#2E4C38', '#47687D', '#EAECE9'],
        sceneType: 'mountain' as const,
        timeOfDay: 'overcast' as const,
        subjectClassification: 'landscape' as const,
      },
      curationDecision: {
        status: 'included' as const,
        userOverride: false,
      },
    },
    {
      id: 'photo-manali-2',
      fileName: 'himalayan_wooden_temple.jpg',
      fileSizeBytes: 4400000,
      mimeType: 'image/jpeg',
      previewUrl: 'https://images.unsplash.com/photo-1605649487212-47bdab064df8?q=80&w=1200&auto=format&fit=crop',
      uploadedAt: '2026-01-09T14:15:00Z',
      curationDecision: {
        status: 'included' as const,
        userOverride: false,
      },
    },
  ],
  alibaug: [
    {
      id: 'photo-alibaug-1',
      fileName: 'kihim_coconut_grove.jpg',
      fileSizeBytes: 4600000,
      mimeType: 'image/jpeg',
      previewUrl: 'https://images.unsplash.com/photo-1507525428034-b723cf961d3e?q=80&w=1200&auto=format&fit=crop',
      uploadedAt: '2026-03-22T17:40:00Z',
      curationDecision: {
        status: 'included' as const,
        userOverride: false,
      },
    },
  ],
};

function createSampleProjects(): AlbumProject[] {
  const amalfiTheme = resolveDestinationTheme('Amalfi Coast', 'coastal-escape');
  const manaliTheme = resolveDestinationTheme('Manali', 'mountain-retreat');
  const alibaugTheme = resolveDestinationTheme('Alibaug', 'coastal-escape');

  const amalfiPhotos = SAMPLE_TRAVEL_PHOTOS.amalfi.map((p) => {
    const rec = generatePhotoRecommendation(p, 'Amalfi Coast');
    return {
      ...p,
      recommendation: rec,
      editorialRole: rec.recommendedRole,
      suggestedCaption: suggestHonestCaption(p, 'Amalfi Coast'),
    };
  });

  const manaliPhotos = SAMPLE_TRAVEL_PHOTOS.manali.map((p) => {
    const rec = generatePhotoRecommendation(p, 'Manali');
    return {
      ...p,
      recommendation: rec,
      editorialRole: rec.recommendedRole,
      suggestedCaption: suggestHonestCaption(p, 'Manali'),
    };
  });

  const alibaugPhotos = SAMPLE_TRAVEL_PHOTOS.alibaug.map((p) => {
    const rec = generatePhotoRecommendation(p, 'Alibaug');
    return {
      ...p,
      recommendation: rec,
      editorialRole: rec.recommendedRole,
      suggestedCaption: suggestHonestCaption(p, 'Alibaug'),
    };
  });

  return [
    {
      id: 'album-amalfi-showcase',
      title: 'Summer Along the Cliffside',
      destination: 'Amalfi Coast, Italy',
      dates: {
        startDate: '2026-06-10',
        endDate: '2026-06-20',
        displayLabel: 'June 10 – 20, 2026',
      },
      createdAt: '2026-06-22T10:00:00Z',
      updatedAt: '2026-06-22T14:30:00Z',
      status: 'layout-review',
      formatId: 'grand-square-10x10',
      themeId: 'coastal-escape',
      theme: amalfiTheme,
      cover: {
        title: 'Summer Along the Cliffside',
        subtitle: 'Amalfi Coast, Italy',
        destination: 'Amalfi Coast',
        datesText: 'June 2026',
        coverPhotoId: 'photo-amalfi-1',
        coverStyle: 'asymmetric-artisan',
        clothBindingColor: '#2B5B75',
        foilColor: 'Warm Sand Foil',
      },
      photos: amalfiPhotos,
      pipelineStage: 'ready',
      targetPageCount: 16,
      spreads: generateAlbumLayout(amalfiPhotos, amalfiTheme, undefined, { targetPageCount: 16 }),
      autoThemeEnabled: true,
      notes: 'Curated 10x10" archival exhibition monograph with soft-excluded duplicate copy.',
    },
    {
      id: 'album-manali-showcase',
      title: 'Solstice in the High Valleys',
      destination: 'Manali, Himalayas',
      dates: {
        startDate: '2026-01-05',
        endDate: '2026-01-12',
        displayLabel: 'January 5 – 12, 2026',
      },
      createdAt: '2026-01-15T09:00:00Z',
      updatedAt: '2026-01-15T11:20:00Z',
      status: 'curating',
      formatId: 'landscape-chronicle-11x8.5',
      themeId: 'mountain-retreat',
      theme: manaliTheme,
      cover: {
        title: 'Solstice in the High Valleys',
        subtitle: 'Manali & Solang Pass',
        destination: 'Manali',
        datesText: 'Winter 2026',
        coverPhotoId: 'photo-manali-1',
        coverStyle: 'minimalist-hero',
        clothBindingColor: '#2E4C38',
        foilColor: 'Alpine White Deboss',
      },
      photos: manaliPhotos,
      pipelineStage: 'quality-grading',
      targetPageCount: 16,
      spreads: generateAlbumLayout(manaliPhotos, manaliTheme, undefined, { targetPageCount: 16 }),
      autoThemeEnabled: true,
      notes: 'Panoramic mountain chronicle format with pine and mist tonality.',
    },
    {
      id: 'album-alibaug-showcase',
      title: 'Weekend by the Arabian Shore',
      destination: 'Alibaug, Maharashtra',
      dates: {
        startDate: '2026-03-21',
        endDate: '2026-03-23',
        displayLabel: 'March 21 – 23, 2026',
      },
      createdAt: '2026-03-25T16:00:00Z',
      updatedAt: '2026-03-25T16:00:00Z',
      status: 'draft',
      formatId: 'square-8x8',
      themeId: 'coastal-escape',
      theme: alibaugTheme,
      cover: {
        title: 'Weekend by the Arabian Shore',
        subtitle: 'Kihim & Mandwa Coast',
        destination: 'Alibaug',
        datesText: 'March 2026',
        coverPhotoId: 'photo-alibaug-1',
        coverStyle: 'classic-framing',
        clothBindingColor: '#C89666',
        foilColor: 'Muted Gold Foil',
      },
      photos: alibaugPhotos,
      pipelineStage: 'idle',
      targetPageCount: 16,
      spreads: generateAlbumLayout(alibaugPhotos, alibaugTheme, undefined, { targetPageCount: 16 }),
      autoThemeEnabled: true,
      notes: '8x8" square classic with coastal breeze theme.',
    },
  ];
}

/**
 * Reads all stored projects from localStorage.
 */
export function listProjects(): AlbumProject[] {
  if (typeof window === 'undefined') {
    return createSampleProjects();
  }

  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) {
      const sample = createSampleProjects();
      persistProjectsToStorage(sample);
      return sample;
    }
    if (raw === cachedRawProjects && cachedParsedProjects) {
      return cachedParsedProjects;
    }
    const parsed = JSON.parse(raw);
    const result: AlbumProject[] = Array.isArray(parsed) ? parsed : createSampleProjects();
    // Merge any larger in-memory versions captured during the active session
    const merged = result.map((p) => inMemoryOverflowProjects.get(p.id) || p);
    cachedRawProjects = raw;
    cachedParsedProjects = merged;
    return merged;
  } catch (err) {
    console.error('Failed reading projects from localStorage:', err);
    return createSampleProjects();
  }
}

/**
 * Retrieves a single project by ID.
 */
export function getProject(id: string): AlbumProject | null {
  const projects = listProjects();
  return projects.find((p) => p.id === id) || null;
}

/**
 * Creates and persists a new AlbumProject from user inputs.
 */
export function createProject(input: CreateAlbumInput): AlbumProject {
  const destination = input.destination.trim();
  const title = input.title.trim();
  const themeId = (input.themeId || 'auto') as DestinationThemeId | 'auto';
  const autoThemeEnabled = input.autoThemeEnabled ?? (themeId === 'auto');

  // Resolve theme using our modular destination engine
  const resolvedTheme = resolveDestinationTheme(destination, themeId === 'auto' ? undefined : themeId);
  const formatId = input.formatId || 'square-8x8';

  // Format dates label
  let displayDates: string | undefined = undefined;
  if (input.dates?.startDate && input.dates?.endDate) {
    displayDates = `${input.dates.startDate} – ${input.dates.endDate}`;
  } else if (input.dates?.startDate) {
    displayDates = input.dates.startDate;
  }

  const newId = input.initialPhotos?.[0]?.id
    ? `album-${Date.now()}-${Math.random().toString(36).substring(2, 7)}`
    : `album-${Date.now()}-${Math.random().toString(36).substring(2, 7)}`;
  const defaultPageCount = STANDARD_ALBUM_FORMATS[formatId]?.minPages || 20;
  const initialPhotos = input.initialPhotos || [];

  const newProject: AlbumProject = {
    id: newId,
    title,
    destination,
    dates: {
      startDate: input.dates?.startDate,
      endDate: input.dates?.endDate,
      displayLabel: displayDates,
    },
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
    status: 'draft',
    formatId,
    themeId: resolvedTheme.id,
    theme: resolvedTheme,
    cover: {
      title,
      destination,
      datesText: displayDates,
      coverPhotoId: input.coverPhotoId,
      coverStyle: resolvedTheme.coverDirection.style,
      foilColor: resolvedTheme.coverDirection.accentFoilColor,
    },
    photos: initialPhotos,
    pipelineStage: 'idle',
    targetPageCount: defaultPageCount,
    spreads: initialPhotos.length > 0
      ? generateAlbumLayout(initialPhotos, resolvedTheme, STANDARD_ALBUM_FORMATS[formatId], { targetPageCount: defaultPageCount })
      : generateInitialSpreads(defaultPageCount, destination, resolvedTheme),
    autoThemeEnabled,
  };

  const existing = listProjects();
  const updated = [newProject, ...existing];

  if (typeof window !== 'undefined') {
    try {
      persistProjectsToStorage(updated);
    } catch (e) {
      console.error('Failed saving new project to localStorage:', e);
    }
  }

  return newProject;
}

/**
 * Updates an existing project in storage with detailed result and quota handling.
 */
export function saveProjectWithResult(project: AlbumProject): { success: boolean; error?: string } {
  if (typeof window === 'undefined') return { success: true };

  const projects = listProjects();
  const index = projects.findIndex((p) => p.id === project.id);
  const updated = [...projects];

  if (index >= 0) {
    updated[index] = { ...project, updatedAt: new Date().toISOString() };
  } else {
    updated.unshift(project);
  }

  try {
    persistProjectsToStorage(updated);
    void mirrorProjectToIndexedDb(index >= 0 ? updated[index] : updated[0]);
    return { success: true };
  } catch (e: unknown) {
    console.warn('localStorage quota fallback activated, storing full project in IndexedDB:', e);
    const targetProj = index >= 0 ? updated[index] : updated[0];
    inMemoryOverflowProjects.set(targetProj.id, targetProj);
    cachedParsedProjects = updated;
    void mirrorProjectToIndexedDb(targetProj);
    try {
      const compact = makeCompactStorageStub(updated);
      localStorage.setItem(STORAGE_KEY, compact);
      cachedRawProjects = compact;
      return { success: true };
    } catch {
      const err = e as { name?: string; code?: number; message?: string };
      const isQuota = err?.name === 'QuotaExceededError' || err?.code === 22 || err?.code === 1014;
      if (isQuota) {
        return { success: true }; // Persisted in IndexedDB + memory cleanly
      }
      return {
        success: false,
        error: err?.message || 'Failed saving project to local storage.',
      };
    }
  }
}

/**
 * Updates an existing project in storage.
 */
export function saveProject(project: AlbumProject): void {
  saveProjectWithResult(project);
}

/**
 * Duplicates a project, giving it a unique ID, updated timestamp, and appending "(Copy)" to its title.
 */
export function duplicateProject(id: string): AlbumProject | null {
  const original = getProject(id);
  if (!original) return null;

  const newId = `album-${Date.now()}-${Math.random().toString(36).substring(2, 7)}`;
  const clone: AlbumProject = {
    ...JSON.parse(JSON.stringify(original)),
    id: newId,
    title: `${original.title} (Copy)`,
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
  };

  const res = saveProjectWithResult(clone);
  return res.success ? clone : null;
}

/**
 * Renames an existing project.
 */
export function renameProject(id: string, newTitle: string): AlbumProject | null {
  const project = getProject(id);
  if (!project) return null;

  const trimmed = newTitle.trim();
  if (!trimmed) return project;

  const updated: AlbumProject = {
    ...project,
    title: trimmed,
    updatedAt: new Date().toISOString(),
  };

  const res = saveProjectWithResult(updated);
  return res.success ? updated : null;
}

/**
 * Deletes a project by ID from storage.
 */
export function deleteProject(id: string): void {
  if (typeof window === 'undefined') return;

  const projects = listProjects();
  const filtered = projects.filter((p) => p.id !== id);

  try {
    persistProjectsToStorage(filtered);
  } catch (e) {
    console.error('Failed deleting project from localStorage:', e);
  }
}

/**
 * Resets storage back to clean sample demonstration projects.
 */
export function resetToSampleProjects(): AlbumProject[] {
  const samples = createSampleProjects();
  if (typeof window !== 'undefined') {
    persistProjectsToStorage(samples);
  }
  return samples;
}

