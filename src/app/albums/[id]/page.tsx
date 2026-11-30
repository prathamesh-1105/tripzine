'use client';

import React, { useState, Suspense, useMemo, useEffect } from 'react';
import dynamic from 'next/dynamic';
import { useParams, useRouter } from 'next/navigation';
import Link from 'next/link';
import Image from 'next/image';
import {
  ArrowLeft,
  Compass,
  Layers,
  BookOpen,
  Calendar,
  MapPin,
  Printer,
  Search,
  ArrowUpDown,
  CheckSquare,
  Square,
  Eye,
  ArrowRightLeft,
  Star,
  Sparkles,
} from 'lucide-react';
import { Navbar } from '@/components/Navbar';
import { Footer } from '@/components/Footer';
import { AlbumProject, CuratedPhotoItem, TravelMood, PageSpread, EditorialPhotoRole, AlbumFormatId } from '@/core/types';
import { getProject, saveProject, loadProjectFromIndexedDb } from '@/core/storage/projectStore';
import { getOrCreatePhotoObjectUrl, deletePhotoBlob } from '@/core/storage/photoBlobStore';
import { generateAlbumLayout } from '@/core/modules/collageLayoutEngine';
import { executeSafeRegeneration } from '@/core/modules/studioEditor/safeRegeneration';
import {
  getCurationSummary,
  assignEditorialRole,
  updateUserCaption,
} from '@/core/modules/photoCuration';
import { getAlbumFormatSpec } from '@/core/modules/printExportEngine';
import {
  togglePhotoInclusion,
  setClusterRepresentative,
} from '@/core/modules/duplicateDetection';
import { resolveDestinationTheme } from '@/core/modules/destinationThemeEngine';
import { ExtractedPhotoPalette } from '@/core/modules/photoColorAnalysis';
import { useIsMounted } from '@/core/hooks/useIsMounted';
import { PhotoUploadDropzone } from '@/components/PhotoUploadDropzone';

const DuplicateComparisonModal = dynamic(
  () => import('@/components/DuplicateComparisonModal').then((m) => m.DuplicateComparisonModal),
  { ssr: false }
);

const PhotoDetailInspectorModal = dynamic(
  () => import('@/components/PhotoDetailInspectorModal').then((m) => m.PhotoDetailInspectorModal),
  { ssr: false }
);

const PrintExportModal = dynamic(
  () => import('@/components/studio/PrintExportModal').then((m) => m.PrintExportModal),
  { ssr: false }
);

const EditorialStudioWorkspace = dynamic(
  () =>
    import('@/components/studio/EditorialStudioWorkspace').then(
      (m) => m.EditorialStudioWorkspace
    ),
  {
    ssr: false,
    loading: () => (
      <div className="bg-[#FFFFFF] border border-[#E8E2D5] rounded-sm p-12 text-center text-xs uppercase tracking-[0.2em] text-[#8F877E]">
        Loading Studio...
      </div>
    ),
  }
);

type FilterCategory =
  | 'all'
  | 'included'
  | 'exact-duplicates'
  | 'similar-photos'
  | 'heroes'
  | 'portraits'
  | 'landscapes'
  | 'details'
  | 'soft-excluded';
type SortKey = 'upload-order' | 'filename' | 'megapixels' | 'sharpness';

function AlbumWorkspaceContent() {
  const params = useParams();
  const router = useRouter();
  const albumId = Array.isArray(params?.id) ? params.id[0] : (params?.id as string);
  const mounted = useIsMounted();

  const [projectOverride, setProjectOverride] = useState<AlbumProject | null>(null);
  const [activeTab, setActiveTab] = useState<'spreads' | 'photos' | 'theme-spec'>('photos');

  // Photo library UI state
  const [filterCategory, setFilterCategory] = useState<FilterCategory>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [sortKey, setSortKey] = useState<SortKey>('upload-order');
  const [selectedPhotoIds, setSelectedPhotoIds] = useState<Set<string>>(new Set());
  const [multiSelectMode, setMultiSelectMode] = useState(false);
  const [visiblePhotoLimit, setVisiblePhotoLimit] = useState(60);

  // Modal states
  const [inspectingPhoto, setInspectingPhoto] = useState<CuratedPhotoItem | null>(null);
  const [comparingPhoto, setComparingPhoto] = useState<CuratedPhotoItem | null>(null);
  const [exportModalOpen, setExportModalOpen] = useState(false);

  // Theme customizer states
  const [customDestination, setCustomDestination] = useState<string>('');
  const [customMood, setCustomMood] = useState<TravelMood>('auto');

  const storedProject = useMemo(
    () => (mounted && albumId ? getProject(albumId) : null),
    [mounted, albumId]
  );
  const project = projectOverride ?? storedProject;

  // Hydrate full project payload from IndexedDB for massive (100–10,000 photo) albums + refresh blob URLs
  useEffect(() => {
    if (!mounted || !albumId) return;
    let cancelled = false;
    (async () => {
      const idbProj = await loadProjectFromIndexedDb(albumId);
      if (cancelled) return;
      const baseProj = idbProj && (!storedProject || idbProj.photos.length >= storedProject.photos.length)
        ? idbProj
        : storedProject;
      if (!baseProj) return;
      if (idbProj && (!storedProject || idbProj.photos.length > storedProject.photos.length)) {
        setProjectOverride(idbProj);
      }
      // Refresh local blob preview URLs cleanly if stored locally
      const needsHydrate = baseProj.photos.some((p) => p.blobStoredLocally && p.previewUrl?.startsWith('blob:'));
      if (needsHydrate) {
        let changed = false;
        const hydratedPhotos = await Promise.all(
          baseProj.photos.map(async (p) => {
            if (!p.blobStoredLocally) return p;
            const freshUrl = await getOrCreatePhotoObjectUrl(p.id, true);
            if (freshUrl && freshUrl !== p.previewUrl) {
              changed = true;
              return { ...p, previewUrl: freshUrl };
            }
            return p;
          })
        );
        if (!cancelled && changed) {
          setProjectOverride({ ...baseProj, photos: hydratedPhotos });
        }
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [mounted, albumId, storedProject]);

  // Single-pass photo statistics and category counts
  const photoStats = useMemo(() => {
    if (!project) {
      return {
        curationStats: getCurationSummary([]),
        exactDuplicateCount: 0,
        similarPhotosCount: 0,
        heroesCount: 0,
        portraitsCount: 0,
        landscapesCount: 0,
        detailsCount: 0,
      };
    }

    let exactDuplicateCount = 0;
    let similarPhotosCount = 0;
    let heroesCount = 0;
    let portraitsCount = 0;
    let landscapesCount = 0;
    let detailsCount = 0;

    for (const p of project.photos) {
      const cls = p.curationDecision.classification;
      const status = p.curationDecision.status;
      if (cls === 'exact-duplicate') exactDuplicateCount++;
      if (
        cls === 'likely-visual-duplicate' ||
        cls === 'similar-photo' ||
        status === 'awaiting-review'
      ) {
        similarPhotosCount++;
      }

      const role = p.editorialRole || p.recommendation?.recommendedRole;
      const st = p.scene?.sceneType;

      if (role === 'cover' || role === 'opening-hero') heroesCount++;
      if (role === 'portrait-focused' || st === 'portrait' || st === 'group') portraitsCount++;
      if (
        role === 'landscape-panoramic' ||
        st === 'landscape' ||
        st === 'coastal' ||
        st === 'mountain'
      ) {
        landscapesCount++;
      }
      if (
        role === 'supporting-detail' ||
        st === 'food-dining' ||
        st === 'urban-architecture' ||
        st === 'street-life' ||
        st === 'macro-detail'
      ) {
        detailsCount++;
      }
    }

    return {
      curationStats: getCurationSummary(project.photos),
      exactDuplicateCount,
      similarPhotosCount,
      heroesCount,
      portraitsCount,
      landscapesCount,
      detailsCount,
    };
  }, [project]);

  const formatSpec = useMemo(
    () => (project ? getAlbumFormatSpec(project.formatId) : null),
    [project]
  );

  // Compute filtered & sorted photos
  const filteredPhotos = useMemo(() => {
    if (!project) return [];
    const query = searchQuery.toLowerCase().trim();

    return project.photos
      .filter((photo) => {
        if (filterCategory === 'included' && photo.curationDecision.status !== 'included') {
          return false;
        }
        if (
          filterCategory === 'exact-duplicates' &&
          photo.curationDecision.classification !== 'exact-duplicate'
        ) {
          return false;
        }
        if (
          filterCategory === 'similar-photos' &&
          photo.curationDecision.classification !== 'likely-visual-duplicate' &&
          photo.curationDecision.classification !== 'similar-photo' &&
          photo.curationDecision.status !== 'awaiting-review'
        ) {
          return false;
        }
        if (filterCategory === 'heroes') {
          const role = photo.editorialRole || photo.recommendation?.recommendedRole;
          if (role !== 'cover' && role !== 'opening-hero') return false;
        }
        if (filterCategory === 'portraits') {
          const role = photo.editorialRole || photo.recommendation?.recommendedRole;
          const st = photo.scene?.sceneType;
          if (role !== 'portrait-focused' && st !== 'portrait' && st !== 'group') return false;
        }
        if (filterCategory === 'landscapes') {
          const role = photo.editorialRole || photo.recommendation?.recommendedRole;
          const st = photo.scene?.sceneType;
          if (role !== 'landscape-panoramic' && st !== 'landscape' && st !== 'coastal' && st !== 'mountain') return false;
        }
        if (filterCategory === 'details') {
          const role = photo.editorialRole || photo.recommendation?.recommendedRole;
          const st = photo.scene?.sceneType;
          if (
            role !== 'supporting-detail' &&
            st !== 'food-dining' &&
            st !== 'urban-architecture' &&
            st !== 'street-life' &&
            st !== 'macro-detail'
          ) {
            return false;
          }
        }
        if (filterCategory === 'soft-excluded' && photo.curationDecision.status !== 'soft-excluded') {
          return false;
        }

        if (query && !photo.fileName.toLowerCase().includes(query)) {
          return false;
        }

        return true;
      })
      .sort((a, b) => {
        if (sortKey === 'filename') return a.fileName.localeCompare(b.fileName);
        if (sortKey === 'megapixels') {
          return (b.quality?.megapixelCount || 0) - (a.quality?.megapixelCount || 0);
        }
        if (sortKey === 'sharpness') {
          return (b.quality?.sharpnessScore || 0) - (a.quality?.sharpnessScore || 0);
        }
        return new Date(a.uploadedAt).getTime() - new Date(b.uploadedAt).getTime();
      });
  }, [project, filterCategory, searchQuery, sortKey]);

  if (!mounted) {
    return (
      <div className="min-h-screen bg-[#FBF9F5] flex items-center justify-center">
        <div className="text-xs uppercase tracking-[0.2em] text-[#8F877E]">
          Loading Album...
        </div>
      </div>
    );
  }

  if (!project || !formatSpec) {
    return (
      <div className="min-h-screen bg-[#FBF9F5] flex flex-col justify-between">
        <Navbar />
        <div className="max-w-md mx-auto text-center p-8 bg-[#FFFFFF] border border-[#E8E2D5] rounded-sm my-20">
          <BookOpen className="w-10 h-10 text-[#8F4832] mx-auto mb-3 stroke-[1.5]" />
          <h2 className="font-editorial-serif text-2xl font-semibold text-[#191816]">
            Album Not Found
          </h2>
          <p className="text-xs text-[#5C564E] mt-2">
            This album does not exist or was removed.
          </p>
          <button
            onClick={() => router.push('/projects')}
            className="cursor-pointer mt-6 inline-flex items-center gap-2 px-5 py-2.5 rounded-sm bg-[#191816] text-[#FBF9F5] text-xs font-semibold uppercase tracking-wider hover:bg-[#8F4832] transition-colors"
          >
            Back to My Albums
          </button>
        </div>
        <Footer />
      </div>
    );
  }

  const {
    curationStats,
    exactDuplicateCount,
    similarPhotosCount,
    heroesCount,
    portraitsCount,
    landscapesCount,
    detailsCount,
  } = photoStats;

  const syncSpreadsWithCuratedPhotos = (updatedPhotos: CuratedPhotoItem[], baseProj: AlbumProject): PageSpread[] => {
    const hasCustom = (baseProj.spreads || []).some((s) => s.leftPage?.userCustomized || s.rightPage?.userCustomized);
    if (hasCustom) {
      return executeSafeRegeneration(baseProj.spreads || [], updatedPhotos, baseProj.theme, {
        preserveUserCustomizedPages: true,
        formatId: baseProj.formatId,
        density: 'balanced',
        sequencingMode: 'editorial-rhythm',
        includeChapterDividers: false,
      }).updatedSpreads;
    }
    return generateAlbumLayout(updatedPhotos, baseProj.theme, formatSpec || undefined, {
      targetPageCount: baseProj.targetPageCount || 20,
      density: 'balanced',
      sequencingMode: 'editorial-rhythm',
      includeChapterDividers: false,
    });
  };

  const handleToggleRestorePhoto = (photo: CuratedPhotoItem) => {
    const isCurrentlyIncluded = photo.curationDecision.status === 'included';
    const updatedPhoto = togglePhotoInclusion(photo, !isCurrentlyIncluded);
    const updatedPhotos = project.photos.map((p) => (p.id === photo.id ? updatedPhoto : p));
    const updatedSpreads = syncSpreadsWithCuratedPhotos(updatedPhotos, project);
    const updatedProject = { ...project, photos: updatedPhotos, spreads: updatedSpreads };
    setProjectOverride(updatedProject);
    saveProject(updatedProject);
    if (inspectingPhoto?.id === photo.id) {
      setInspectingPhoto(updatedPhoto);
    }
  };

  const handleSetPreferred = (clusterId: string, representativePhotoId: string) => {
    const updatedPhotos = setClusterRepresentative(
      project.photos,
      representativePhotoId,
      clusterId
    );
    const updatedSpreads = syncSpreadsWithCuratedPhotos(updatedPhotos, project);
    const updatedProject = { ...project, photos: updatedPhotos, spreads: updatedSpreads };
    setProjectOverride(updatedProject);
    saveProject(updatedProject);
  };

  const handleBatchSetStatus = (status: 'included' | 'soft-excluded') => {
    if (selectedPhotoIds.size === 0) return;

    const updatedPhotos = project.photos.map((photo) =>
      selectedPhotoIds.has(photo.id) ? togglePhotoInclusion(photo, status === 'included') : photo
    );

    const updatedSpreads = syncSpreadsWithCuratedPhotos(updatedPhotos, project);
    const updatedProject = { ...project, photos: updatedPhotos, spreads: updatedSpreads };
    setProjectOverride(updatedProject);
    saveProject(updatedProject);
    setSelectedPhotoIds(new Set());
  };

  const handleToggleSelectPhoto = (photoId: string, e?: React.MouseEvent) => {
    e?.stopPropagation();
    setSelectedPhotoIds((prev) => {
      const next = new Set(prev);
      if (next.has(photoId)) next.delete(photoId);
      else next.add(photoId);
      return next;
    });
  };

  const handleSelectAllFiltered = () => {
    setSelectedPhotoIds(new Set(filteredPhotos.map((p) => p.id)));
  };

  const handleAssignRole = (photo: CuratedPhotoItem, role: EditorialPhotoRole) => {
    const updatedPhoto = assignEditorialRole(photo, role);
    const updatedPhotos = project.photos.map((p) => (p.id === photo.id ? updatedPhoto : p));
    const updatedProject = {
      ...project,
      photos: updatedPhotos,
      updatedAt: new Date().toISOString(),
    };
    setProjectOverride(updatedProject);
    saveProject(updatedProject);
    if (inspectingPhoto?.id === photo.id) {
      setInspectingPhoto(updatedPhoto);
    }
  };

  const handleUpdateCaption = (photo: CuratedPhotoItem, caption: string) => {
    const updatedPhoto = updateUserCaption(photo, caption);
    const updatedPhotos = project.photos.map((p) => (p.id === photo.id ? updatedPhoto : p));
    const updatedProject = {
      ...project,
      photos: updatedPhotos,
      updatedAt: new Date().toISOString(),
    };
    setProjectOverride(updatedProject);
    saveProject(updatedProject);
    if (inspectingPhoto?.id === photo.id) {
      setInspectingPhoto(updatedPhoto);
    }
  };

  const handleUpdateSpreads = (updatedSpreads: PageSpread[]) => {
    const updatedProject = { ...project, spreads: updatedSpreads, updatedAt: new Date().toISOString() };
    setProjectOverride(updatedProject);
    saveProject(updatedProject);
  };

  const handleUpdateTheme = (newDestination: string, newMood: TravelMood) => {
    const photoPalettes: ExtractedPhotoPalette[] = project.photos
      .filter((p) => p.scene?.dominantColors && p.scene.dominantColors.length > 0)
      .map((p) => ({
        dominantHexColors: p.scene!.dominantColors,
        colorEntries: p.scene!.dominantColors.map((hex: string) => ({
          hex,
          rgb: [0, 0, 0] as [number, number, number],
          weight: 0.2,
          luminance: 0.5,
          saturation: 0.5,
          temperature: 'neutral' as const,
        })),
        lightestNeutral: '#F9F8F5',
        darkestTone: '#191816',
        vibrantAccent: p.scene!.dominantColors[0] || '#2B5B75',
        secondaryAccent: p.scene!.dominantColors[1] || '#C89666',
        averageLuminance: 0.5,
        overallTemperature: 'neutral' as const,
        sampleCount: 1,
      }));

    const dest = (newDestination || project.destination).trim();
    const updatedTheme = resolveDestinationTheme(
      dest,
      newMood,
      photoPalettes,
      {
        widthInches: formatSpec.dimensions.widthInches,
        heightInches: formatSpec.dimensions.heightInches,
      }
    );

    const updatedProject: AlbumProject = {
      ...project,
      destination: dest,
      theme: updatedTheme,
      themeId: updatedTheme.id,
      updatedAt: new Date().toISOString(),
    };

    setProjectOverride(updatedProject);
    saveProject(updatedProject);
  };

  return (
    <div className="min-h-screen flex flex-col bg-[#FBF9F5] text-[#191816]">
      <Navbar />

      {/* Clean Breadcrumb Bar */}
      <div className="border-b border-[#E8E2D5] bg-[#FAF8F5]">
        <div className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8 py-2.5 flex items-center justify-between text-xs">
          <Link
            href="/projects"
            className="flex items-center gap-1.5 text-[#5C564E] hover:text-[#191816] font-medium transition-colors"
          >
            <ArrowLeft className="w-3.5 h-3.5" /> My Albums
          </Link>

          <span className="text-[#736B63] capitalize">
            {project.status.replace('-', ' ')}
          </span>
        </div>
      </div>

      {/* Compact Album Header */}
      <section className="border-b border-[#E8E2D5] bg-[#FFFFFF] pt-6">
        <div className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8">
          <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
            <div className="space-y-1.5">
              <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-[0.15em] text-[#8F4832]">
                <MapPin className="w-3.5 h-3.5" />
                <span>{project.destination}</span>
                <span className="text-[#A0988E]">•</span>
                <span>{project.theme.name}</span>
              </div>

              <h1 className="font-editorial-serif text-3xl sm:text-4xl font-normal text-[#191816]">
                {project.title}
              </h1>

              <div className="flex flex-wrap items-center gap-3 text-xs text-[#736B63]">
                {project.dates?.displayLabel && (
                  <span className="flex items-center gap-1">
                    <Calendar className="w-3.5 h-3.5 text-[#8F877E]" />
                    {project.dates.displayLabel}
                  </span>
                )}
                <span>•</span>
                <span>
                  {formatSpec.dimensions.widthInches}&quot; × {formatSpec.dimensions.heightInches}&quot; (300 DPI)
                </span>
                <span>•</span>
                <span>
                  {curationStats.includedCount}/{project.photos.length} active photos
                </span>
              </div>
            </div>
          </div>

          {/* Navigation View Tabs + Quick PDF Export */}
          <div className="mt-6 flex items-center justify-between gap-4 flex-wrap">
            <div className="flex items-center gap-6">
              <button
                onClick={() => setActiveTab('photos')}
                className={`cursor-pointer pb-3 text-xs uppercase tracking-[0.15em] font-semibold border-b-2 transition-colors flex items-center gap-2 ${
                  activeTab === 'photos'
                    ? 'border-[#191816] text-[#191816]'
                    : 'border-transparent text-[#736B63] hover:text-[#191816]'
                }`}
              >
                <Layers className="w-3.5 h-3.5" /> Photos ({project.photos.length})
              </button>

              <button
                onClick={() => setActiveTab('spreads')}
                className={`cursor-pointer pb-3 text-xs uppercase tracking-[0.15em] font-semibold border-b-2 transition-colors flex items-center gap-2 ${
                  activeTab === 'spreads'
                    ? 'border-[#191816] text-[#191816]'
                    : 'border-transparent text-[#736B63] hover:text-[#191816]'
                }`}
              >
                <BookOpen className="w-3.5 h-3.5" /> Studio ({project.spreads.length})
              </button>

              <button
                onClick={() => setActiveTab('theme-spec')}
                className={`cursor-pointer pb-3 text-xs uppercase tracking-[0.15em] font-semibold border-b-2 transition-colors flex items-center gap-2 ${
                  activeTab === 'theme-spec'
                    ? 'border-[#191816] text-[#191816]'
                    : 'border-transparent text-[#736B63] hover:text-[#191816]'
                }`}
              >
                <Compass className="w-3.5 h-3.5" /> Theme & Print
              </button>
            </div>

            <button
              onClick={() => setExportModalOpen(true)}
              className="cursor-pointer mb-2 inline-flex items-center gap-1.5 px-4 py-2 rounded-xs bg-[#2E4C38] hover:bg-[#233C2C] text-[#FBF9F5] text-xs font-semibold tracking-wider uppercase transition-colors"
            >
              <Printer className="w-3.5 h-3.5" />
              <span>Download PDF</span>
            </button>
          </div>
        </div>
      </section>

      {/* Main Workspace Body */}
      <main className="flex-1 py-8">
        <div className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8">
          {/* TAB 1: PHOTO LIBRARY */}
          {activeTab === 'photos' && (
            <div className="space-y-6">
              <PhotoUploadDropzone
                project={project}
                onPhotosIngested={(updatedProject) => {
                  setProjectOverride(updatedProject);
                }}
              />

              {/* Compact Filter, Search & Sort Bar */}
              <div className="bg-[#FFFFFF] border border-[#E8E2D5] rounded-sm p-4 space-y-3">
                <div className="flex flex-wrap items-center gap-1.5 pb-3 border-b border-[#E8E2D5]">
                  <button
                    onClick={() => setFilterCategory('all')}
                    className={`cursor-pointer px-3 py-1 rounded-full text-xs font-medium transition-colors ${
                      filterCategory === 'all'
                        ? 'bg-[#191816] text-[#FBF9F5]'
                        : 'bg-[#F4EFEA] text-[#5C564E] hover:text-[#191816]'
                    }`}
                  >
                    All ({project.photos.length})
                  </button>

                  <button
                    onClick={() => setFilterCategory('included')}
                    className={`cursor-pointer px-3 py-1 rounded-full text-xs font-medium transition-colors ${
                      filterCategory === 'included'
                        ? 'bg-[#2E4C38] text-[#FBF9F5]'
                        : 'bg-[#EAECE9] text-[#2E4C38]'
                    }`}
                  >
                    Included ({curationStats.includedCount})
                  </button>

                  {heroesCount > 0 && (
                    <button
                      onClick={() => setFilterCategory('heroes')}
                      className={`cursor-pointer px-3 py-1 rounded-full text-xs font-medium transition-colors ${
                        filterCategory === 'heroes'
                          ? 'bg-[#191816] text-[#FBF9F5]'
                          : 'bg-[#F4EFEA] text-[#5C564E]'
                      }`}
                    >
                      Heroes ({heroesCount})
                    </button>
                  )}

                  {portraitsCount > 0 && (
                    <button
                      onClick={() => setFilterCategory('portraits')}
                      className={`cursor-pointer px-3 py-1 rounded-full text-xs font-medium transition-colors ${
                        filterCategory === 'portraits'
                          ? 'bg-[#3A506B] text-[#FBF9F5]'
                          : 'bg-[#EDF2F7] text-[#3A506B]'
                      }`}
                    >
                      Portraits ({portraitsCount})
                    </button>
                  )}

                  {landscapesCount > 0 && (
                    <button
                      onClick={() => setFilterCategory('landscapes')}
                      className={`cursor-pointer px-3 py-1 rounded-full text-xs font-medium transition-colors ${
                        filterCategory === 'landscapes'
                          ? 'bg-[#2E4C38] text-[#FBF9F5]'
                          : 'bg-[#EAECE9] text-[#2E4C38]'
                      }`}
                    >
                      Landscapes ({landscapesCount})
                    </button>
                  )}

                  {detailsCount > 0 && (
                    <button
                      onClick={() => setFilterCategory('details')}
                      className={`cursor-pointer px-3 py-1 rounded-full text-xs font-medium transition-colors ${
                        filterCategory === 'details'
                          ? 'bg-[#8F4832] text-[#FBF9F5]'
                          : 'bg-[#F7EFEA] text-[#8F4832]'
                      }`}
                    >
                      Details ({detailsCount})
                    </button>
                  )}

                  {exactDuplicateCount > 0 && (
                    <button
                      onClick={() => setFilterCategory('exact-duplicates')}
                      className={`cursor-pointer px-3 py-1 rounded-full text-xs font-medium transition-colors ${
                        filterCategory === 'exact-duplicates'
                          ? 'bg-[#8F4832] text-[#FBF9F5]'
                          : 'bg-[#F4ECE7] text-[#8F4832]'
                      }`}
                    >
                      Duplicates ({exactDuplicateCount})
                    </button>
                  )}

                  {similarPhotosCount > 0 && (
                    <button
                      onClick={() => setFilterCategory('similar-photos')}
                      className={`cursor-pointer px-3 py-1 rounded-full text-xs font-medium transition-colors ${
                        filterCategory === 'similar-photos'
                          ? 'bg-[#8D6519] text-[#FBF9F5]'
                          : 'bg-[#F5EEDB] text-[#8D6519]'
                      }`}
                    >
                      Review ({similarPhotosCount})
                    </button>
                  )}

                  <button
                    onClick={() => setFilterCategory('soft-excluded')}
                    className={`cursor-pointer px-3 py-1 rounded-full text-xs font-medium transition-colors ${
                      filterCategory === 'soft-excluded'
                        ? 'bg-[#736B63] text-[#FBF9F5]'
                        : 'bg-[#F4EFEA] text-[#736B63]'
                    }`}
                  >
                    Excluded ({curationStats.softExcludedCount})
                  </button>
                </div>

                {/* Search, Sort & Batch */}
                <div className="flex flex-col sm:flex-row items-center justify-between gap-3">
                  <div className="relative w-full sm:w-64">
                    <Search className="w-3.5 h-3.5 absolute left-3 top-1/2 -translate-y-1/2 text-[#8F877E]" />
                    <input
                      type="text"
                      placeholder="Search filename..."
                      value={searchQuery}
                      onChange={(e) => setSearchQuery(e.target.value)}
                      className="w-full pl-9 pr-3 py-1.5 bg-[#FAF8F5] border border-[#D5CCC0] rounded-sm text-xs text-[#191816] focus:outline-hidden focus:border-[#191816]"
                    />
                  </div>

                  <div className="flex flex-wrap items-center gap-2.5 w-full sm:w-auto justify-between sm:justify-end">
                    <button
                      type="button"
                      onClick={() => setMultiSelectMode((v) => !v)}
                      className={`cursor-pointer inline-flex items-center gap-1.5 px-3 py-1.5 rounded-sm border text-xs font-semibold transition-colors ${
                        multiSelectMode
                          ? 'bg-[#191816] border-[#191816] text-[#FBF9F5]'
                          : 'bg-[#FAF8F5] border-[#D5CCC0] text-[#5C564E] hover:text-[#191816]'
                      }`}
                    >
                      <CheckSquare className="w-3.5 h-3.5" />
                      <span>{multiSelectMode ? 'Multi-Select ON' : 'Multi-Select'}</span>
                    </button>

                    {(multiSelectMode || selectedPhotoIds.size > 0) && filteredPhotos.length > 0 && (
                      <button
                        type="button"
                        onClick={handleSelectAllFiltered}
                        className="cursor-pointer px-2.5 py-1.5 rounded-sm bg-[#F4EFEA] border border-[#E5DDD0] text-xs font-semibold text-[#191816] hover:bg-[#EAE0D5]"
                      >
                        Select All ({filteredPhotos.length})
                      </button>
                    )}

                    <div className="flex items-center gap-1.5 text-xs text-[#5C564E]">
                      <ArrowUpDown className="w-3.5 h-3.5 text-[#8F877E]" />
                      <select
                        value={sortKey}
                        onChange={(e) => setSortKey(e.target.value as SortKey)}
                        className="bg-[#FAF8F5] border border-[#D5CCC0] rounded-sm px-2.5 py-1.5 text-xs text-[#191816] focus:outline-hidden"
                      >
                        <option value="upload-order">Upload Order</option>
                        <option value="filename">Filename (A-Z)</option>
                        <option value="megapixels">Resolution</option>
                        <option value="sharpness">Sharpness</option>
                      </select>
                    </div>

                    {selectedPhotoIds.size > 0 && (
                      <div className="flex items-center gap-2 bg-[#F4EFEA] px-3 py-1 rounded-sm border border-[#E5DDD0] text-xs">
                        <span className="font-semibold">{selectedPhotoIds.size} selected</span>
                        <button
                          onClick={() => handleBatchSetStatus('included')}
                          className="cursor-pointer font-semibold text-[#2E4C38] hover:underline"
                        >
                          Include
                        </button>
                        <button
                          onClick={() => handleBatchSetStatus('soft-excluded')}
                          className="cursor-pointer font-semibold text-[#8F4832] hover:underline"
                        >
                          Exclude
                        </button>
                        <button
                          onClick={() => setSelectedPhotoIds(new Set())}
                          className="cursor-pointer text-[#736B63] hover:underline"
                        >
                          Clear
                        </button>
                      </div>
                    )}
                  </div>
                </div>
              </div>

              {/* Photo Grid */}
              {filteredPhotos.length === 0 ? (
                <div className="p-10 text-center bg-[#FFFFFF] border border-[#E8E2D5] rounded-sm">
                  <Layers className="w-7 h-7 text-[#A0988E] mx-auto mb-2 stroke-[1.2]" />
                  <h4 className="font-editorial-serif text-lg text-[#191816]">
                    No Matching Photos
                  </h4>
                  <p className="text-xs text-[#5C564E] mt-1">
                    Upload photos above or adjust your filter.
                  </p>
                </div>
              ) : (
                <>
                <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-5">
                  {filteredPhotos.slice(0, visiblePhotoLimit).map((photo) => {
                    const isSoftExcluded = photo.curationDecision.status === 'soft-excluded';
                    const isSelected = selectedPhotoIds.has(photo.id);
                    const classification = photo.curationDecision.classification || 'unique';
                    const isRepresentative = photo.curationDecision.isRepresentative;
                    const hasCluster = Boolean(photo.duplicateClusterId);

                    let topBadge: { label: string; cls: string } | null = null;
                    if (classification === 'exact-duplicate') {
                      topBadge = { label: 'Duplicate', cls: 'bg-[#8F4832] text-[#FBF9F5]' };
                    } else if (classification === 'likely-visual-duplicate') {
                      topBadge = { label: 'Similar', cls: 'bg-[#8D6519] text-[#FBF9F5]' };
                    } else if (isRepresentative) {
                      topBadge = { label: 'Preferred', cls: 'bg-[#2E4C38] text-[#FBF9F5]' };
                    } else if (photo.editorialRole) {
                      topBadge = {
                        label: photo.editorialRole.replace(/-/g, ' '),
                        cls: 'bg-[#191816] text-[#FBF9F5]',
                      };
                    }

                    return (
                      <div
                        key={photo.id}
                        className={`bg-[#FFFFFF] border rounded-sm overflow-hidden flex flex-col justify-between transition-colors ${
                          isSelected
                            ? 'ring-2 ring-[#191816] border-[#191816]'
                            : isSoftExcluded
                            ? 'border-[#E8E2D5] opacity-75'
                            : 'border-[#E5DDD0] hover:border-[#191816]'
                        }`}
                      >
                        <div>
                          <div
                            onClick={() =>
                              multiSelectMode
                                ? handleToggleSelectPhoto(photo.id)
                                : setInspectingPhoto(photo)
                            }
                            className="cursor-pointer relative aspect-[4/3] bg-[#EAE5DE] overflow-hidden"
                          >
                            <Image
                              src={photo.previewUrl}
                              alt={photo.fileName}
                              fill
                              className="object-cover"
                              sizes="(max-width: 768px) 100vw, (max-width: 1200px) 50vw, 25vw"
                            />

                            <button
                              type="button"
                              onClick={(e) => handleToggleSelectPhoto(photo.id, e)}
                              className="cursor-pointer absolute top-2 left-2 p-1 rounded-xs bg-[#FFFFFF]/90 text-[#191816]"
                              aria-label="Select photo"
                            >
                              {isSelected ? (
                                <CheckSquare className="w-4 h-4 text-[#8F4832]" />
                              ) : (
                                <Square className="w-4 h-4 text-[#736B63]" />
                              )}
                            </button>

                            {topBadge && (
                              <span
                                className={`absolute top-2 right-2 text-[10px] uppercase font-semibold px-2 py-0.5 rounded-xs inline-flex items-center gap-1 ${topBadge.cls}`}
                              >
                                {isRepresentative && <Star className="w-2.5 h-2.5" />}
                                {topBadge.label}
                              </span>
                            )}
                          </div>

                          <div className="p-3 space-y-1">
                            <h4
                              title={photo.fileName}
                              className="font-mono text-xs font-semibold text-[#191816] truncate"
                            >
                              {photo.fileName}
                            </h4>
                            <div className="flex items-center justify-between text-[11px] text-[#736B63]">
                              <span>
                                {photo.quality?.width || 0} × {photo.quality?.height || 0}
                              </span>
                              <span>
                                {photo.quality?.effectivePrintPpi || 300} PPI
                              </span>
                            </div>
                          </div>
                        </div>

                        <div className="px-3 py-2.5 bg-[#FAF8F5] border-t border-[#E8E2D5] flex items-center justify-between text-xs">
                          <button
                            onClick={() => setInspectingPhoto(photo)}
                            className="cursor-pointer text-[#5C564E] hover:text-[#191816] flex items-center gap-1 font-medium"
                          >
                            <Eye className="w-3.5 h-3.5" />
                            <span>Inspect</span>
                          </button>

                          <div className="flex items-center gap-2.5">
                            {hasCluster && (
                              <button
                                onClick={() => setComparingPhoto(photo)}
                                className="cursor-pointer text-[#8F4832] hover:underline flex items-center gap-0.5 font-medium"
                              >
                                <ArrowRightLeft className="w-3 h-3" />
                                <span>Compare</span>
                              </button>
                            )}

                            <button
                              onClick={() => handleToggleRestorePhoto(photo)}
                              className="cursor-pointer font-semibold text-[#191816] hover:text-[#8F4832]"
                            >
                              {isSoftExcluded ? 'Restore' : 'Exclude'}
                            </button>
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
                {filteredPhotos.length > visiblePhotoLimit && (
                  <div className="flex items-center justify-center gap-3 pt-4">
                    <button
                      type="button"
                      onClick={() => setVisiblePhotoLimit((v) => v + 60)}
                      className="cursor-pointer px-5 py-2.5 rounded-sm bg-[#191816] text-[#FBF9F5] text-xs font-semibold uppercase tracking-wider hover:bg-[#8F4832] transition-colors"
                    >
                      Show More (+{Math.min(60, filteredPhotos.length - visiblePhotoLimit)} of {filteredPhotos.length - visiblePhotoLimit} remaining)
                    </button>
                    <button
                      type="button"
                      onClick={() => setVisiblePhotoLimit(filteredPhotos.length)}
                      className="cursor-pointer px-4 py-2.5 rounded-sm border border-[#D5CCC0] bg-[#FFFFFF] text-xs font-semibold text-[#191816] hover:border-[#191816]"
                    >
                      Show All ({filteredPhotos.length})
                    </button>
                  </div>
                )}
                </>
              )}
            </div>
          )}

          {/* TAB 2: STUDIO */}
          {activeTab === 'spreads' && (
            <EditorialStudioWorkspace
              albumId={project.id}
              spreads={project.spreads}
              photos={project.photos}
              theme={project.theme}
              destination={project.destination}
              albumTitle={project.title}
              formatId={project.formatId}
              formatName={formatSpec?.name}
              coverPhotoId={project.cover.coverPhotoId}
              onUpdateSpreads={handleUpdateSpreads}
              onUpdateTheme={(updatedTheme) => {
                const updatedProject = {
                  ...project,
                  theme: updatedTheme,
                  themeId: updatedTheme.id,
                  updatedAt: new Date().toISOString(),
                };
                setProjectOverride(updatedProject);
                saveProject(updatedProject);
              }}
              onChangeFormatId={(newFormatId: AlbumFormatId) => {
                const updatedProject = {
                  ...project,
                  formatId: newFormatId,
                  updatedAt: new Date().toISOString(),
                };
                setProjectOverride(updatedProject);
                saveProject(updatedProject);
              }}
              onUpdateCoverPhotoId={(newCoverPhotoId, addedPhoto) => {
                const updatedPhotos = addedPhoto
                  ? [addedPhoto, ...project.photos]
                  : project.photos;
                const updatedProject = {
                  ...project,
                  photos: updatedPhotos,
                  cover: {
                    ...project.cover,
                    coverPhotoId: newCoverPhotoId,
                  },
                  updatedAt: new Date().toISOString(),
                };
                setProjectOverride(updatedProject);
                saveProject(updatedProject);
              }}
              onDeletePhotoFromAlbum={(photoIdToDelete) => {
                const remainingPhotos = project.photos.filter((p) => p.id !== photoIdToDelete);
                const scrubPage = (pg: PageSpread['leftPage']) => ({
                  ...pg,
                  backgroundPhotoId:
                    pg.backgroundPhotoId === photoIdToDelete ? undefined : pg.backgroundPhotoId,
                  slots: pg.slots.map((sl) =>
                    sl.assignedPhotoId === photoIdToDelete
                      ? { ...sl, assignedPhotoId: undefined }
                      : sl
                  ),
                });
                const updatedSpreads = project.spreads.map((sp) => ({
                  ...sp,
                  leftPage: scrubPage(sp.leftPage),
                  rightPage: scrubPage(sp.rightPage),
                }));
                const updatedProject: AlbumProject = {
                  ...project,
                  photos: remainingPhotos,
                  spreads: updatedSpreads,
                  cover: {
                    ...project.cover,
                    coverPhotoId:
                      project.cover?.coverPhotoId === photoIdToDelete
                        ? undefined
                        : project.cover?.coverPhotoId,
                  },
                  updatedAt: new Date().toISOString(),
                };
                setProjectOverride(updatedProject);
                saveProject(updatedProject);
                void deletePhotoBlob(photoIdToDelete).catch(() => undefined);
              }}
            />
          )}

          {/* TAB 3: THEME & PRINT */}
          {activeTab === 'theme-spec' && (
            <div className="space-y-6">
              {/* Theme Customizer */}
              <div className="bg-[#FFFFFF] border border-[#E8E2D5] rounded-sm p-6 space-y-4">
                <h3 className="text-xs uppercase tracking-[0.15em] font-semibold text-[#191816]">
                  Destination & Mood
                </h3>

                <div className="grid grid-cols-1 md:grid-cols-12 gap-4 items-end">
                  <div className="md:col-span-5">
                    <label
                      htmlFor="workspace-destination-input"
                      className="block text-[11px] uppercase tracking-wider font-semibold text-[#5C564E] mb-1"
                    >
                      Destination
                    </label>
                    <input
                      id="workspace-destination-input"
                      type="text"
                      defaultValue={project.destination}
                      onChange={(e) => setCustomDestination(e.target.value)}
                      placeholder="e.g. Alibaug, Paris, Manali, Kyoto..."
                      className="w-full px-3.5 py-2 text-xs bg-[#FAF8F5] border border-[#D5CCC0] rounded-xs text-[#191816] focus:outline-none focus:border-[#191816]"
                    />
                  </div>

                  <div className="md:col-span-4">
                    <label
                      htmlFor="workspace-mood-select"
                      className="block text-[11px] uppercase tracking-wider font-semibold text-[#5C564E] mb-1"
                    >
                      Mood
                    </label>
                    <select
                      id="workspace-mood-select"
                      value={customMood}
                      onChange={(e) => setCustomMood(e.target.value as TravelMood)}
                      className="cursor-pointer w-full px-3 py-2 text-xs bg-[#FAF8F5] border border-[#D5CCC0] rounded-xs text-[#191816] focus:outline-none focus:border-[#191816]"
                    >
                      <option value="auto">Auto (From Destination & Photos)</option>
                      <option value="minimal-editorial">Minimal Editorial</option>
                      <option value="cinematic-travel">Cinematic Travel</option>
                      <option value="romantic">Romantic</option>
                      <option value="warm-nostalgic">Warm Nostalgic</option>
                      <option value="contemporary">Contemporary</option>
                      <option value="scrapbook">Scrapbook</option>
                      <option value="fine-art">Fine-Art</option>
                      <option value="playful-adventure">Playful Adventure</option>
                    </select>
                  </div>

                  <div className="md:col-span-3">
                    <button
                      onClick={() =>
                        handleUpdateTheme(customDestination || project.destination, customMood)
                      }
                      className="cursor-pointer w-full py-2.5 px-4 rounded-xs bg-[#191816] hover:bg-[#8F4832] text-[#FBF9F5] text-xs font-semibold tracking-wider uppercase transition-colors flex items-center justify-center gap-1.5"
                    >
                      <Sparkles className="w-3.5 h-3.5" />
                      Apply Theme
                    </button>
                  </div>
                </div>
              </div>

              {/* Active Theme & Print Summary */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                <div className="bg-[#FFFFFF] border border-[#E8E2D5] rounded-sm p-6 space-y-4">
                  <div>
                    <span className="text-[11px] uppercase tracking-wider font-semibold text-[#8F4832]">
                      {project.theme.destinationArchetype}
                    </span>
                    <h3 className="font-editorial-serif text-2xl font-semibold text-[#191816] mt-0.5">
                      {project.theme.name}
                    </h3>
                    <p className="text-xs text-[#5C564E] italic mt-1 font-editorial-serif">
                      &ldquo;{project.theme.tagline}&rdquo;
                    </p>
                  </div>

                  <div className="grid grid-cols-4 gap-2.5 text-xs">
                    {[
                      { label: 'Canvas', color: project.theme.palette.background },
                      { label: 'Accent', color: project.theme.palette.accent },
                      { label: 'Secondary', color: project.theme.palette.accentSecondary },
                      { label: 'Ink', color: project.theme.palette.textPrimary },
                    ].map((swatch) => (
                      <div key={swatch.label} className="p-2 rounded-xs border border-[#E8E2D5] bg-[#FBF9F5]">
                        <div
                          className="w-full h-7 rounded-xs mb-1 border border-black/5"
                          style={{ backgroundColor: swatch.color }}
                        />
                        <span className="font-medium text-[#191816] block text-[11px]">{swatch.label}</span>
                      </div>
                    ))}
                  </div>
                </div>

                <div className="bg-[#FFFFFF] border border-[#E8E2D5] rounded-sm p-6 space-y-3">
                  <div className="flex items-center gap-2">
                    <Printer className="w-4 h-4 text-[#8F4832]" />
                    <h3 className="text-xs uppercase tracking-[0.15em] font-semibold text-[#191816]">
                      Print Specification
                    </h3>
                  </div>

                  <div className="space-y-2 text-xs">
                    <div className="p-2.5 rounded-xs bg-[#FAF8F5] border border-[#E8E2D5] flex justify-between">
                      <span className="text-[#736B63]">Format</span>
                      <span className="font-semibold text-[#191816]">{formatSpec.name}</span>
                    </div>
                    <div className="p-2.5 rounded-xs bg-[#FAF8F5] border border-[#E8E2D5] flex justify-between">
                      <span className="text-[#736B63]">Dimensions</span>
                      <span className="font-semibold text-[#191816]">
                        {formatSpec.dimensions.widthInches}&quot; × {formatSpec.dimensions.heightInches}&quot; ({formatSpec.dimensions.widthMm} × {formatSpec.dimensions.heightMm} mm)
                      </span>
                    </div>
                    <div className="p-2.5 rounded-xs bg-[#FAF8F5] border border-[#E8E2D5] flex justify-between">
                      <span className="text-[#736B63]">Resolution</span>
                      <span className="font-semibold text-[#2E4C38]">
                        300 DPI ({formatSpec.dimensions.widthPixelsAt300Dpi} × {formatSpec.dimensions.heightPixelsAt300Dpi} px)
                      </span>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          )}
        </div>
      </main>

      <Footer />

      {inspectingPhoto && (
        <PhotoDetailInspectorModal
          isOpen={true}
          photo={inspectingPhoto}
          destination={project.destination}
          onClose={() => setInspectingPhoto(null)}
          onToggleInclude={(photo) => handleToggleRestorePhoto(photo)}
          onAssignRole={handleAssignRole}
          onUpdateCaption={handleUpdateCaption}
          onOpenCompare={(photo) => {
            setInspectingPhoto(null);
            setComparingPhoto(photo);
          }}
        />
      )}

      {comparingPhoto && (
        <DuplicateComparisonModal
          isOpen={true}
          candidatePhoto={comparingPhoto}
          allPhotos={project.photos}
          onClose={() => setComparingPhoto(null)}
          onSetPreferred={(clusterId, repId) => {
            handleSetPreferred(clusterId, repId);
            setComparingPhoto(null);
          }}
          onToggleInclude={(photo) => {
            handleToggleRestorePhoto(photo);
            setComparingPhoto(null);
          }}
        />
      )}

      {exportModalOpen && (
        <PrintExportModal
          isOpen={true}
          onClose={() => setExportModalOpen(false)}
          album={project}
          photos={project.photos}
          onChangeFormatId={(newFormatId: AlbumFormatId) => {
            const updatedProject = {
              ...project,
              formatId: newFormatId,
              updatedAt: new Date().toISOString(),
            };
            setProjectOverride(updatedProject);
            saveProject(updatedProject);
          }}
          onUpdateCoverPhoto={(newCoverPhotoId, addedPhoto) => {
            const updatedPhotos = addedPhoto
              ? [addedPhoto, ...project.photos]
              : project.photos;
            const updatedProject = {
              ...project,
              photos: updatedPhotos,
              cover: {
                ...project.cover,
                coverPhotoId: newCoverPhotoId,
              },
              updatedAt: new Date().toISOString(),
            };
            setProjectOverride(updatedProject);
            saveProject(updatedProject);
          }}
        />
      )}
    </div>
  );
}

export default function AlbumWorkspacePage() {
  return (
    <Suspense
      fallback={
        <div className="min-h-screen bg-[#FBF9F5] flex items-center justify-center">
          <div className="text-xs uppercase tracking-[0.2em] text-[#8F877E]">
            Loading Album...
          </div>
        </div>
      }
    >
      <AlbumWorkspaceContent />
    </Suspense>
  );
}
