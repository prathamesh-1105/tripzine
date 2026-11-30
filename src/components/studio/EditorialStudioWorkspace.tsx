'use client';

import React, { useState, useEffect, useCallback, useMemo } from 'react';
import dynamic from 'next/dynamic';
import {
  PageSpread,
  CuratedPhotoItem,
  DestinationTheme,
  DestinationThemeId,
  SpreadLayoutType,
  LayoutDensity,
  LayoutSequencingMode,
  PageBackgroundMode,
  DoodleStyle,
} from '@/core/types';
import {
  StudioSelection,
  StudioViewMode,
  StudioZoomLevel,
  SlotGeometryUpdate,
  TextElementUpdate,
} from '@/core/types/studio';
import {
  initHistory,
  pushHistory,
  undoHistory,
  redoHistory,
  canUndo,
  canRedo,
} from '@/core/modules/studioEditor/historyManager';
import {
  updateSlotGeometry,
  updatePageText,
  updatePageBackground,
  switchPageLayout,
  duplicateSpread,
  deleteSpread,
  reorderSpread,
  addNewSpread,
} from '@/core/modules/studioEditor/spreadOperations';
import { executeSafeRegeneration } from '@/core/modules/studioEditor/safeRegeneration';
import {
  generateAlbumLayout,
  getPhotoPlacementCoverage,
  selectBestCoverPhoto,
} from '@/core/modules/collageLayoutEngine';
import { StudioToolbar } from './StudioToolbar';
import { InteractivePageCanvas } from './InteractivePageCanvas';
import { StudioPropertiesPanel } from './StudioPropertiesPanel';
import { StudioPageFilmstrip } from './StudioPageFilmstrip';
import { AlbumProject } from '@/core/types/album';
import { AlbumFormatId } from '@/core/types/export';
import { getAlbumFormatSpec } from '@/core/modules/printExportEngine';

const PhotoReplacementDrawer = dynamic(
  () => import('./PhotoReplacementDrawer').then((m) => m.PhotoReplacementDrawer),
  { ssr: false }
);
const SafeRegenerationConfirmationModal = dynamic(
  () =>
    import('./SafeRegenerationConfirmationModal').then(
      (m) => m.SafeRegenerationConfirmationModal
    ),
  { ssr: false }
);
const AiDesignAssistantPanel = dynamic(
  () => import('./AiDesignAssistantPanel').then((m) => m.AiDesignAssistantPanel),
  { ssr: false }
);
const PrintExportModal = dynamic(
  () => import('./PrintExportModal').then((m) => m.PrintExportModal),
  { ssr: false }
);
import { AiDesignProposal, ArtDirectionStyle } from '@/core/types/aiIntelligence';
import { applyProposalToSpreads } from '@/core/modules/aiDesignIntelligence/naturalLanguageCommandPipeline';
import { applyArtDirectionToTheme } from '@/core/modules/aiDesignIntelligence/localArtDirector';

interface EditorialStudioWorkspaceProps {
  spreads: PageSpread[];
  photos: CuratedPhotoItem[];
  theme: DestinationTheme;
  destination: string;
  albumId?: string;
  albumTitle: string;
  formatId?: AlbumFormatId;
  formatName?: string;
  coverPhotoId?: string;
  onUpdateSpreads: (updatedSpreads: PageSpread[]) => void;
  onUpdateTheme?: (updatedTheme: DestinationTheme) => void;
  onChangeFormatId?: (formatId: AlbumFormatId) => void;
  onUpdateCoverPhotoId?: (coverPhotoId: string | undefined, addedPhoto?: CuratedPhotoItem) => void;
  onDeletePhotoFromAlbum?: (photoId: string) => void;
}

export function EditorialStudioWorkspace({
  spreads,
  photos,
  theme,
  destination,
  albumId,
  albumTitle,
  formatId = 'a4-portrait',
  formatName = 'A4 Portrait',
  coverPhotoId,
  onUpdateSpreads,
  onUpdateTheme,
  onChangeFormatId,
  onUpdateCoverPhotoId,
  onDeletePhotoFromAlbum,
}: EditorialStudioWorkspaceProps) {
  // History state machine for unlimited undo/redo
  const [history, setHistory] = useState(() => initHistory(spreads));
  const [isSaved, setIsSaved] = useState(true);

  // Active navigation & view state
  const [currentSpreadIndex, setCurrentSpreadIndex] = useState(0);
  const [viewMode, setViewMode] = useState<StudioViewMode>('spread');
  const [zoomLevel, setZoomLevel] = useState<StudioZoomLevel>(1.0);
  const [showSafeMargins, setShowSafeMargins] = useState(false);

  // Active selection state
  const [selection, setSelection] = useState<StudioSelection>(null);

  // Modal states
  const [photoPickerTarget, setPhotoPickerTarget] = useState<{
    pageNumber: number;
    slotId: string;
  } | null>(null);
  const [showRegenModal, setShowRegenModal] = useState(false);
  const [isAiAssistantOpen, setIsAiAssistantOpen] = useState(false);
  const [isExportModalOpen, setIsExportModalOpen] = useState(false);

  // Keep history in sync if external spreads change
  const [prevSpreads, setPrevSpreads] = useState(spreads);
  if (spreads !== prevSpreads) {
    setPrevSpreads(spreads);
    setHistory(initHistory(spreads));
  }

  const currentSpreads = history.present;
  const safeSpreadIndex = Math.max(0, Math.min(currentSpreads.length - 1, currentSpreadIndex));
  const activeSpread = currentSpreads[safeSpreadIndex];

  const formatSpec = useMemo(() => getAlbumFormatSpec(formatId), [formatId]);

  // Synthesize current album project representation for export & preflight
  const currentAlbumProject: AlbumProject = useMemo(() => ({
    id: albumId || 'album-workspace',
    title: albumTitle,
    destination,
    status: 'ready-to-export',
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
    formatId,
    themeId: theme.id as DestinationThemeId,
    theme,
    cover: {
      title: albumTitle,
      destination,
      coverPhotoId,
      coverStyle: theme.coverDirection?.style || 'minimalist-hero',
    },
    photos,
    pipelineStage: 'ready',
    spreads: currentSpreads,
    targetPageCount: currentSpreads.length * 2,
    autoThemeEnabled: false,
  }), [albumId, albumTitle, destination, formatId, coverPhotoId, theme, photos, currentSpreads]);

  // Photo map for O(1) lookup
  const photoMap = useMemo(() => {
    const map = new Map<string, CuratedPhotoItem>();
    for (const p of photos) {
      map.set(p.id, p);
    }
    return map;
  }, [photos]);

  // Commit updated spreads to history and parent project
  const commitSpreads = useCallback(
    (newSpreads: PageSpread[]) => {
      setHistory((prev) => pushHistory(prev, newSpreads));
      setIsSaved(false);
      onUpdateSpreads(newSpreads);
      // Debounced save indicator
      const timer = setTimeout(() => setIsSaved(true), 600);
      return () => clearTimeout(timer);
    },
    [onUpdateSpreads]
  );

  // Undo / Redo Handlers
  const handleUndo = useCallback(() => {
    setHistory((prev) => {
      const undone = undoHistory(prev);
      if (undone) {
        onUpdateSpreads(undone.present);
        return undone;
      }
      return prev;
    });
  }, [onUpdateSpreads]);

  const handleRedo = useCallback(() => {
    setHistory((prev) => {
      const redone = redoHistory(prev);
      if (redone) {
        onUpdateSpreads(redone.present);
        return redone;
      }
      return prev;
    });
  }, [onUpdateSpreads]);

  // Keyboard shortcut listener (Ctrl+Z, Ctrl+Y, Escape, Delete)
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      // Ignore if user is typing in an input, textarea, or contentEditable
      const target = e.target as HTMLElement;
      const isInput =
        target.tagName === 'INPUT' ||
        target.tagName === 'TEXTAREA' ||
        target.tagName === 'SELECT' ||
        target.isContentEditable;

      if (isInput) return;

      // Undo: Ctrl+Z or Cmd+Z
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'z' && !e.shiftKey) {
        e.preventDefault();
        handleUndo();
      }

      // Redo: Ctrl+Y or Ctrl+Shift+Z or Cmd+Shift+Z
      if (
        ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'y') ||
        ((e.ctrlKey || e.metaKey) && e.shiftKey && e.key.toLowerCase() === 'z')
      ) {
        e.preventDefault();
        handleRedo();
      }

      // Deselect on Escape
      if (e.key === 'Escape') {
        setSelection(null);
      }

      // Remove photo from slot on Delete or Backspace
      if ((e.key === 'Delete' || e.key === 'Backspace') && selection?.type === 'slot') {
        e.preventDefault();
        const updated = currentSpreads.map((s) => ({
          ...s,
          leftPage: {
            ...s.leftPage,
            slots: s.leftPage.slots.map((sl) =>
              sl.slotId === selection.slotId ? { ...sl, assignedPhotoId: undefined } : sl
            ),
          },
          rightPage: {
            ...s.rightPage,
            slots: s.rightPage.slots.map((sl) =>
              sl.slotId === selection.slotId ? { ...sl, assignedPhotoId: undefined } : sl
            ),
          },
        }));
        commitSpreads(updated);
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [handleUndo, handleRedo, selection, currentSpreads, commitSpreads]);

  // Slot and Page Manipulation Callbacks
  const handleUpdateSlotGeometry = (pageNumber: number, slotId: string, updates: SlotGeometryUpdate) => {
    const updated = updateSlotGeometry(currentSpreads, pageNumber, slotId, updates);
    commitSpreads(updated);
  };

  const handleUpdatePageText = (pageNumber: number, updates: TextElementUpdate) => {
    const updated = updatePageText(currentSpreads, pageNumber, updates);
    commitSpreads(updated);
  };

  const handleUpdatePageBackground = (
    pageNumber: number,
    bgOverride: string | undefined,
    extra?: {
      backgroundMode?: PageBackgroundMode;
      backgroundPhotoId?: string | null;
      doodleAccent?: DoodleStyle;
    }
  ) => {
    const updated = updatePageBackground(currentSpreads, pageNumber, bgOverride, extra);
    commitSpreads(updated);
  };

  const handleDeletePhotoFromStudio = (photoId: string) => {
    setSelection(null);
    if (onDeletePhotoFromAlbum) {
      onDeletePhotoFromAlbum(photoId);
    }
  };

  const handleSwitchPageLayout = (pageNumber: number, newLayout: SpreadLayoutType) => {
    const updated = switchPageLayout(currentSpreads, pageNumber, newLayout);
    commitSpreads(updated);
  };

  const handleAssignPhotoToSlot = (photoId: string) => {
    if (!photoPickerTarget) return;
    const { pageNumber, slotId } = photoPickerTarget;
    const updated = updateSlotGeometry(currentSpreads, pageNumber, slotId, {
      assignedPhotoId: photoId,
      caption: photoMap.get(photoId)?.userCaption || photoMap.get(photoId)?.suggestedCaption,
    });
    commitSpreads(updated);
    setPhotoPickerTarget(null);
  };

  const handleRemovePhotoFromSlot = (pageNumber: number, slotId: string) => {
    const updated = updateSlotGeometry(currentSpreads, pageNumber, slotId, {
      assignedPhotoId: null,
    });
    commitSpreads(updated);
  };

  // AI Design Assistant Proposal Application
  const handleApplyAiProposal = (proposal: AiDesignProposal) => {
    const updated = applyProposalToSpreads(currentSpreads, proposal);
    commitSpreads(updated);
  };

  const handleApplyArtDirection = (styleId: ArtDirectionStyle) => {
    const updatedTheme = applyArtDirectionToTheme(destination, styleId);
    if (onUpdateTheme) {
      onUpdateTheme(updatedTheme);
    }
  };

  const coverage = useMemo(
    () => getPhotoPlacementCoverage(photos, currentSpreads),
    [photos, currentSpreads]
  );

  // One-click AI creative composition (uses ALL non-duplicate photos + smart cover + 2-page panoramas + 3-4 crisp photos + stickers)
  const handleAiCreativeCompose = () => {
    const composed = generateAlbumLayout(photos, theme, formatSpec, {
      targetPageCount: Math.max(formatSpec.minPages || 20, currentSpreads.length * 2),
      density: 'balanced',
      sequencingMode: 'editorial-rhythm',
      includeChapterDividers: false,
    });
    commitSpreads(composed);
    if (!coverPhotoId && onUpdateCoverPhotoId) {
      const bestCover = selectBestCoverPhoto(photos);
      if (bestCover) {
        onUpdateCoverPhotoId(bestCover.id);
      }
    }
  };

  // Spread-Level Operations
  const handleDuplicateSpread = () => {
    const updated = duplicateSpread(currentSpreads, safeSpreadIndex, destination);
    commitSpreads(updated);
    setCurrentSpreadIndex(safeSpreadIndex + 1);
  };

  const handleDeleteSpread = () => {
    if (currentSpreads.length <= 1) return;
    const updated = deleteSpread(currentSpreads, safeSpreadIndex, destination);
    commitSpreads(updated);
    if (safeSpreadIndex >= updated.length) {
      setCurrentSpreadIndex(Math.max(0, updated.length - 1));
    }
  };

  const handleMoveSpread = (fromIndex: number, toIndex: number) => {
    const updated = reorderSpread(currentSpreads, fromIndex, toIndex, destination);
    commitSpreads(updated);
    setCurrentSpreadIndex(toIndex);
  };

  const handleAddSpread = () => {
    const updated = addNewSpread(currentSpreads, safeSpreadIndex, 'minimal-single-image', 'asymmetric-diptych', destination, theme);
    commitSpreads(updated);
    setCurrentSpreadIndex(safeSpreadIndex + 1);
  };

  // Safe Layout Regeneration
  const handleConfirmRegenerate = (
    preserveCustomized: boolean,
    density: LayoutDensity,
    mode: LayoutSequencingMode
  ) => {
    const { updatedSpreads } = executeSafeRegeneration(currentSpreads, photos, theme, {
      preserveUserCustomizedPages: preserveCustomized,
      density,
      sequencingMode: mode,
      targetPageCount: currentSpreads.length * 2,
    });
    commitSpreads(updatedSpreads);
    setCurrentSpreadIndex(0);
  };

  // Active inspected page
  const inspectedPage = useMemo(() => {
    if (!activeSpread) return null;
    if (selection?.type === 'slot') {
      return selection.pageNumber === activeSpread.leftPage.pageNumber
        ? activeSpread.leftPage
        : activeSpread.rightPage;
    }
    if (selection?.type === 'page') {
      return selection.pageNumber === activeSpread.leftPage.pageNumber
        ? activeSpread.leftPage
        : activeSpread.rightPage;
    }
    return activeSpread.leftPage;
  }, [activeSpread, selection]);

  if (!activeSpread) return null;

  return (
    <div className="space-y-4">
      {/* 1. Top Studio Toolbar */}
      <StudioToolbar
        canUndo={canUndo(history)}
        canRedo={canRedo(history)}
        onUndo={handleUndo}
        onRedo={handleRedo}
        currentSpreadIndex={safeSpreadIndex}
        totalSpreads={currentSpreads.length}
        onPrevSpread={() => safeSpreadIndex > 0 && setCurrentSpreadIndex(safeSpreadIndex - 1)}
        onNextSpread={() => safeSpreadIndex < currentSpreads.length - 1 && setCurrentSpreadIndex(safeSpreadIndex + 1)}
        showSafeMargins={showSafeMargins}
        onToggleSafeMargins={() => setShowSafeMargins(!showSafeMargins)}
        viewMode={viewMode}
        onChangeViewMode={setViewMode}
        zoomLevel={zoomLevel}
        onChangeZoomLevel={setZoomLevel}
        formatId={formatId}
        onChangeFormatId={onChangeFormatId}
        onRequestRegeneration={() => setShowRegenModal(true)}
        isSaved={isSaved}
        albumTitle={albumTitle}
        destination={destination}
        formatName={formatSpec.aspectRatioLabel || formatName}
        onToggleAiAssistant={() => setIsAiAssistantOpen(!isAiAssistantOpen)}
        isAiAssistantOpen={isAiAssistantOpen}
        onAiCreativeCompose={handleAiCreativeCompose}
        onExportPdf={() => setIsExportModalOpen(true)}
      />

      {/* Photo Coverage Indicator Banner */}
      {photos.length > 0 && (
        <div className="bg-[#FFFFFF] border border-[#E8E2D5] rounded-sm px-4 py-2 flex flex-wrap items-center justify-between gap-2 text-xs">
          <div className="flex items-center gap-2 text-[#5C564E]">
            <span className="font-semibold text-[#191816]">
              Studio Photo Coverage: {coverage.placedCount} / {coverage.totalUniqueEligible} unique photos placed
            </span>
            {coverage.duplicatesExcludedCount > 0 && (
              <span className="text-[#8F877E]">
                • {coverage.duplicatesExcludedCount} duplicate/excluded skipped
              </span>
            )}
          </div>
          {coverage.unplacedPhotoIds.length > 0 && (
            <button
              onClick={handleAiCreativeCompose}
              className="cursor-pointer px-3 py-1 rounded-xs bg-[#191816] text-[#FBF9F5] text-[11px] font-semibold uppercase tracking-wider hover:bg-[#8F4832] transition-colors"
            >
              Place {coverage.unplacedPhotoIds.length} Remaining Photo{coverage.unplacedPhotoIds.length === 1 ? '' : 's'}
            </button>
          )}
        </div>
      )}

      {/* 2. Main Studio Canvas & Contextual Inspector Area */}
      <div className="flex flex-col lg:flex-row gap-4 min-h-[640px]">
        {/* Central Interactive Spread Canvas */}
        <div className="flex-1 bg-[#EAE4DC] rounded-sm p-4 sm:p-6 flex items-center justify-center overflow-auto relative">
          <div
            className="w-full max-w-4xl transition-transform duration-150 origin-center"
            style={{ transform: `scale(${zoomLevel})` }}
          >
            {/* Borderless Edge-to-Edge Book Spread Container */}
            <div className="relative shadow-2xl overflow-hidden">
              {/* Spine Center Shadow */}
              {viewMode === 'spread' && (
                <div className="hidden md:block absolute left-1/2 top-0 bottom-0 w-4 bg-gradient-to-r from-black/15 via-black/30 to-black/15 -translate-x-1/2 pointer-events-none z-20" />
              )}

              {/* Spread / Page Display */}
              <div
                className={`grid gap-0 ${
                  viewMode === 'spread'
                    ? 'grid-cols-1 md:grid-cols-2'
                    : 'grid-cols-1 max-w-lg mx-auto'
                }`}
              >
                {/* Left Page (shown if spread or single-left) */}
                {(viewMode === 'spread' || viewMode === 'single-left') && (
                  <InteractivePageCanvas
                    page={activeSpread.leftPage}
                    photoMap={photoMap}
                    theme={theme}
                    formatSpec={formatSpec}
                    selection={selection}
                    showSafeMargins={showSafeMargins}
                    onSelectSlot={(pageNumber, slotId) =>
                      setSelection({ type: 'slot', pageNumber, slotId })
                    }
                    onSelectPage={(pageNumber) => setSelection({ type: 'page', pageNumber })}
                    onUpdateSlotGeometry={handleUpdateSlotGeometry}
                    onOpenPhotoPicker={(pageNumber, slotId) =>
                      setPhotoPickerTarget({ pageNumber, slotId })
                    }
                    onRemovePhotoFromSlot={handleRemovePhotoFromSlot}
                    onDeletePhotoFromAlbum={onDeletePhotoFromAlbum ? handleDeletePhotoFromStudio : undefined}
                  />
                )}

                {/* Right Page (shown if spread or single-right) */}
                {(viewMode === 'spread' || viewMode === 'single-right') && (
                  <InteractivePageCanvas
                    page={activeSpread.rightPage}
                    photoMap={photoMap}
                    theme={theme}
                    formatSpec={formatSpec}
                    selection={selection}
                    showSafeMargins={showSafeMargins}
                    onSelectSlot={(pageNumber, slotId) =>
                      setSelection({ type: 'slot', pageNumber, slotId })
                    }
                    onSelectPage={(pageNumber) => setSelection({ type: 'page', pageNumber })}
                    onUpdateSlotGeometry={handleUpdateSlotGeometry}
                    onOpenPhotoPicker={(pageNumber, slotId) =>
                      setPhotoPickerTarget({ pageNumber, slotId })
                    }
                    onRemovePhotoFromSlot={handleRemovePhotoFromSlot}
                    onDeletePhotoFromAlbum={onDeletePhotoFromAlbum ? handleDeletePhotoFromStudio : undefined}
                  />
                )}
              </div>
            </div>
          </div>
        </div>

        {/* Right Contextual Inspector Properties Panel */}
        <StudioPropertiesPanel
          selection={selection}
          page={inspectedPage}
          photoMap={photoMap}
          photos={photos}
          theme={theme}
          onCloseSelection={() => setSelection(null)}
          onUpdateSlotGeometry={handleUpdateSlotGeometry}
          onUpdatePageText={handleUpdatePageText}
          onUpdatePageBackground={handleUpdatePageBackground}
          onSwitchPageLayout={handleSwitchPageLayout}
          onOpenPhotoPicker={(pageNumber, slotId) => setPhotoPickerTarget({ pageNumber, slotId })}
          onRemovePhotoFromSlot={handleRemovePhotoFromSlot}
          onDeletePhotoFromAlbum={onDeletePhotoFromAlbum ? handleDeletePhotoFromStudio : undefined}
          onDuplicateSpread={handleDuplicateSpread}
          onDeleteSpread={handleDeleteSpread}
          onAddSpread={handleAddSpread}
        />
      </div>

      {/* 3. Bottom Page Filmstrip Ribbon */}
      <StudioPageFilmstrip
        spreads={currentSpreads}
        currentSpreadIndex={safeSpreadIndex}
        theme={theme}
        photoMap={photoMap}
        formatSpec={formatSpec}
        onSelectSpread={setCurrentSpreadIndex}
        onMoveSpread={handleMoveSpread}
        onAddSpread={handleAddSpread}
      />

      {photoPickerTarget && (
        <PhotoReplacementDrawer
          isOpen={true}
          photos={photos}
          currentlyAssignedPhotoId={
            inspectedPage?.slots.find((s) => s.slotId === photoPickerTarget.slotId)
              ?.assignedPhotoId
          }
          onClose={() => setPhotoPickerTarget(null)}
          onSelectPhoto={handleAssignPhotoToSlot}
        />
      )}

      {showRegenModal && (
        <SafeRegenerationConfirmationModal
          isOpen={true}
          spreads={currentSpreads}
          onClose={() => setShowRegenModal(false)}
          onConfirmRegenerate={handleConfirmRegenerate}
        />
      )}

      {isAiAssistantOpen && (
        <AiDesignAssistantPanel
          isOpen={true}
          onClose={() => setIsAiAssistantOpen(false)}
          albumId={albumId || 'active-album'}
          destination={destination}
          albumTitle={albumTitle}
          spreads={currentSpreads}
          photos={photos}
          theme={theme}
          activeSpreadIndex={safeSpreadIndex}
          onApplyProposal={handleApplyAiProposal}
          onApplyArtDirection={handleApplyArtDirection}
        />
      )}

      {isExportModalOpen && (
        <PrintExportModal
          isOpen={true}
          onClose={() => setIsExportModalOpen(false)}
          album={currentAlbumProject}
          photos={photos}
          onUpdateCoverPhoto={onUpdateCoverPhotoId}
          onChangeFormatId={onChangeFormatId}
        />
      )}
    </div>
  );
}
