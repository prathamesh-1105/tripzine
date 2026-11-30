'use client';

import React, { useState } from 'react';
import Image from 'next/image';
import {
  ChevronLeft,
  ChevronRight,
  Sparkles,
  Trash2,
  Plus,
  ShieldCheck,
  Layers,
  BookOpen,
  RotateCcw,
} from 'lucide-react';
import {
  PageSpread,
  AlbumPage,
  CuratedPhotoItem,
  DestinationTheme,
  SpreadLayoutType,
  LayoutDensity,
  LayoutSequencingMode,
} from '@/core/types';
import {
  EDITORIAL_BLUEPRINTS,
  CORE_LAYOUT_TYPES,
  regenerateSinglePageLayout,
  updateSlotAssignment,
  generateAlbumLayout,
} from '@/core/modules/collageLayoutEngine';

interface EditorialSpreadViewerProps {
  spreads: PageSpread[];
  photos: CuratedPhotoItem[];
  theme: DestinationTheme;
  destination: string;
  albumTitle: string;
  formatName?: string;
  onUpdateSpreads: (updatedSpreads: PageSpread[]) => void;
}

export function EditorialSpreadViewer({
  spreads,
  photos,
  theme,
  destination,
  albumTitle,
  formatName = '10x10" Grand Square',
  onUpdateSpreads,
}: EditorialSpreadViewerProps) {
  const [currentSpreadIndex, setCurrentSpreadIndex] = useState(0);
  const [showSafeMargins, setShowSafeMargins] = useState(false);
  const [photoPickerSlot, setPhotoPickerSlot] = useState<{
    pageNumber: number;
    slotId: string;
  } | null>(null);

  // Regeneration modal state
  const [showRegenModal, setShowRegenModal] = useState(false);
  const [regenDensity, setRegenDensity] = useState<LayoutDensity>('balanced');
  const [regenMode, setRegenMode] = useState<LayoutSequencingMode>('chronological');

  const safeSpreadIndex = Math.max(0, Math.min(spreads.length - 1, currentSpreadIndex));
  const currentSpread = spreads[safeSpreadIndex];

  // Photo map for O(1) lookup
  const photoMap = React.useMemo(() => {
    const map = new Map<string, CuratedPhotoItem>();
    for (const p of photos) {
      map.set(p.id, p);
    }
    return map;
  }, [photos]);

  if (!currentSpread) {
    return (
      <div className="p-12 text-center bg-[#FFFFFF] border border-[#E8E2D5] rounded-sm">
        <BookOpen className="w-8 h-8 text-[#A0988E] mx-auto mb-3" />
        <h4 className="font-editorial-serif text-xl text-[#191816]">No Spreads Generated</h4>
        <p className="text-xs text-[#5C564E] mt-1">Click below to synthesize the initial editorial layout.</p>
        <button
          onClick={() => {
            const newSpreads = generateAlbumLayout(photos, theme, undefined, { targetPageCount: 20 });
            onUpdateSpreads(newSpreads);
          }}
          className="mt-4 px-4 py-2 bg-[#191816] text-[#FBF9F5] text-xs uppercase tracking-wider font-semibold rounded-xs hover:bg-[#8F4832] transition-colors"
        >
          Generate Album Layout
        </button>
      </div>
    );
  }

  // Handlers
  const handlePrevSpread = () => {
    if (safeSpreadIndex > 0) {
      setCurrentSpreadIndex(safeSpreadIndex - 1);
    }
  };

  const handleNextSpread = () => {
    if (safeSpreadIndex < spreads.length - 1) {
      setCurrentSpreadIndex(safeSpreadIndex + 1);
    }
  };

  const handleChangeLayout = (pageNumber: number, newLayout: SpreadLayoutType) => {
    const updated = regenerateSinglePageLayout(
      spreads,
      pageNumber,
      newLayout,
      photos,
      theme,
      destination
    );
    onUpdateSpreads(updated);
  };

  const handleRegenerateSinglePage = (pageNumber: number, layoutType: SpreadLayoutType) => {
    const updated = regenerateSinglePageLayout(
      spreads,
      pageNumber,
      layoutType,
      photos,
      theme,
      destination
    );
    onUpdateSpreads(updated);
  };

  const handleRemovePhotoFromSlot = (pageNumber: number, slotId: string) => {
    const updated = updateSlotAssignment(spreads, pageNumber, slotId, undefined);
    onUpdateSpreads(updated);
  };

  const handleAssignPhotoToSlot = (pageNumber: number, slotId: string, photoId: string) => {
    const updated = updateSlotAssignment(spreads, pageNumber, slotId, photoId);
    onUpdateSpreads(updated);
    setPhotoPickerSlot(null);
  };

  const handleExecuteFullRegeneration = () => {
    const newSpreads = generateAlbumLayout(photos, theme, undefined, {
      targetPageCount: spreads.length * 2,
      density: regenDensity,
      sequencingMode: regenMode,
    });
    onUpdateSpreads(newSpreads);
    setShowRegenModal(false);
    setCurrentSpreadIndex(0);
  };

  return (
    <div className="space-y-6">
      {/* 1. Header Toolbar */}
      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 bg-[#FFFFFF] border border-[#E8E2D5] rounded-sm p-4 shadow-2xs">
        <div className="flex items-center gap-3">
          <div className="p-2 rounded-xs bg-[#F4EFEA] text-[#8F4832]">
            <Layers className="w-5 h-5" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <h3 className="font-editorial-serif text-lg font-semibold text-[#191816]">
                Spread {safeSpreadIndex + 1} of {spreads.length}
              </h3>
              <span className="text-xs text-[#8F877E]">
                (Folios {currentSpread.leftPage.pageNumber} & {currentSpread.rightPage.pageNumber})
              </span>
              {currentSpread.isCoverSpread && (
                <span className="text-[10px] uppercase font-bold tracking-wider px-2 py-0.5 rounded-full bg-[#EAE0D5] text-[#8F4832]">
                  Opening Spread
                </span>
              )}
            </div>
            <div className="flex items-center gap-3 text-[11px] text-[#736B63] mt-0.5">
              <span className="font-medium text-[#191816]">{albumTitle}</span>
              <span>•</span>
              <span>Format: {formatName}</span>
              <span>•</span>
              <span>Theme: {theme.name}</span>
            </div>
          </div>
        </div>

        <div className="flex items-center gap-2 w-full sm:w-auto justify-between sm:justify-end">
          {/* Safe Margins Toggle */}
          <button
            onClick={() => setShowSafeMargins(!showSafeMargins)}
            className={`cursor-pointer px-3 py-1.5 rounded-xs text-xs font-medium border flex items-center gap-1.5 transition-colors ${
              showSafeMargins
                ? 'bg-[#191816] text-[#FBF9F5] border-[#191816]'
                : 'bg-[#FAF8F5] text-[#5C564E] border-[#D5CCC0] hover:text-[#191816]'
            }`}
          >
            <ShieldCheck className="w-3.5 h-3.5" />
            <span className="hidden md:inline">Print Margins</span>
          </button>

          {/* Regenerate Album Button */}
          <button
            onClick={() => setShowRegenModal(true)}
            className="cursor-pointer px-3 py-1.5 rounded-xs bg-[#F4EFEA] hover:bg-[#EAE0D5] text-[#8F4832] border border-[#E5DDD0] text-xs font-semibold uppercase tracking-wider flex items-center gap-1.5 transition-colors"
          >
            <Sparkles className="w-3.5 h-3.5" />
            <span>Regenerate Spreads</span>
          </button>

          {/* Navigation Controls */}
          <div className="flex items-center gap-1 bg-[#FAF8F5] border border-[#D5CCC0] rounded-xs p-0.5">
            <button
              onClick={handlePrevSpread}
              disabled={safeSpreadIndex === 0}
              className="cursor-pointer p-1.5 rounded-xs text-[#5C564E] hover:text-[#191816] disabled:opacity-30 disabled:cursor-not-allowed transition-colors"
              title="Previous Spread"
            >
              <ChevronLeft className="w-4 h-4" />
            </button>
            <span className="text-xs font-mono font-medium text-[#191816] px-2">
              {safeSpreadIndex + 1}/{spreads.length}
            </span>
            <button
              onClick={handleNextSpread}
              disabled={safeSpreadIndex === spreads.length - 1}
              className="cursor-pointer p-1.5 rounded-xs text-[#5C564E] hover:text-[#191816] disabled:opacity-30 disabled:cursor-not-allowed transition-colors"
              title="Next Spread"
            >
              <ChevronRight className="w-4 h-4" />
            </button>
          </div>
        </div>
      </div>

      {/* 2. Main Two-Page Spread Canvas */}
      <div
        className="relative rounded-sm p-4 sm:p-8 md:p-12 shadow-md border border-[#D5CCC0] transition-colors"
        style={{
          backgroundColor: theme.palette?.background || '#FBF9F5',
        }}
      >
        {/* Subtle Archival Binding Spine Line in Center */}
        <div className="hidden md:block absolute left-1/2 top-0 bottom-0 w-[2px] bg-gradient-to-b from-black/5 via-black/15 to-black/5 -translate-x-1/2 pointer-events-none z-10 shadow-xs" />

        <div className="grid grid-cols-1 md:grid-cols-2 gap-8 md:gap-12 min-h-[500px]">
          {/* LEFT PAGE */}
          <RenderEditorialPageCanvas
            page={currentSpread.leftPage}
            photoMap={photoMap}
            theme={theme}
            showSafeMargins={showSafeMargins}
            onChangeLayout={(layout) => handleChangeLayout(currentSpread.leftPage.pageNumber, layout)}
            onRegeneratePage={() => handleRegenerateSinglePage(currentSpread.leftPage.pageNumber, currentSpread.leftPage.layoutType)}
            onRemovePhoto={(slotId) => handleRemovePhotoFromSlot(currentSpread.leftPage.pageNumber, slotId)}
            onOpenPhotoPicker={(slotId) => setPhotoPickerSlot({ pageNumber: currentSpread.leftPage.pageNumber, slotId })}
          />

          {/* RIGHT PAGE */}
          <RenderEditorialPageCanvas
            page={currentSpread.rightPage}
            photoMap={photoMap}
            theme={theme}
            showSafeMargins={showSafeMargins}
            onChangeLayout={(layout) => handleChangeLayout(currentSpread.rightPage.pageNumber, layout)}
            onRegeneratePage={() => handleRegenerateSinglePage(currentSpread.rightPage.pageNumber, currentSpread.rightPage.layoutType)}
            onRemovePhoto={(slotId) => handleRemovePhotoFromSlot(currentSpread.rightPage.pageNumber, slotId)}
            onOpenPhotoPicker={(slotId) => setPhotoPickerSlot({ pageNumber: currentSpread.rightPage.pageNumber, slotId })}
          />
        </div>
      </div>

      {/* 3. Filmstrip Spread Thumbnail Bar */}
      <div className="bg-[#FFFFFF] border border-[#E8E2D5] rounded-sm p-4 shadow-2xs space-y-2">
        <div className="flex items-center justify-between text-xs text-[#736B63]">
          <span className="font-semibold text-[#191816] uppercase tracking-wider text-[11px]">
            Monograph Spreads Overview
          </span>
          <span>Click any thumbnail to jump</span>
        </div>

        <div className="flex items-center gap-3 overflow-x-auto pb-2 pt-1 scrollbar-thin">
          {spreads.map((spread, idx) => {
            const isSelected = idx === safeSpreadIndex;
            return (
              <button
                key={spread.spreadIndex}
                onClick={() => setCurrentSpreadIndex(idx)}
                className={`cursor-pointer shrink-0 p-1.5 rounded-xs border text-left transition-all ${
                  isSelected
                    ? 'border-[#191816] ring-2 ring-[#191816]/20 bg-[#F4EFEA]'
                    : 'border-[#E5DDD0] bg-[#FAF8F5] hover:border-[#8F877E]'
                }`}
              >
                <div className="w-28 h-14 bg-white border border-[#E8E2D5] rounded-2xs flex overflow-hidden">
                  <div className="w-1/2 h-full border-r border-[#E8E2D5] p-1 flex flex-col justify-between">
                    <span className="text-[8px] text-[#8F877E]">{spread.leftPage.pageNumber}</span>
                    <span className="text-[8px] font-mono text-[#191816] truncate">
                      {spread.leftPage.layoutType.split('-')[0]}
                    </span>
                  </div>
                  <div className="w-1/2 h-full p-1 flex flex-col justify-between text-right">
                    <span className="text-[8px] text-[#8F877E]">{spread.rightPage.pageNumber}</span>
                    <span className="text-[8px] font-mono text-[#191816] truncate">
                      {spread.rightPage.layoutType.split('-')[0]}
                    </span>
                  </div>
                </div>
                <div className="text-[10px] font-medium text-center text-[#5C564E] mt-1">
                  Spread {idx + 1}
                </div>
              </button>
            );
          })}
        </div>
      </div>

      {/* 4. Slot Photo Picker Modal */}
      {photoPickerSlot && (
        <div className="fixed inset-0 z-50 bg-black/50 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-[#FFFFFF] border border-[#E8E2D5] rounded-sm max-w-2xl w-full p-6 shadow-xl space-y-4 max-h-[85vh] flex flex-col">
            <div className="flex items-center justify-between border-b border-[#E8E2D5] pb-3">
              <div>
                <h4 className="font-editorial-serif text-lg font-semibold text-[#191816]">
                  Assign Photo to Slot
                </h4>
                <p className="text-xs text-[#736B63]">
                  Select an eligible photo from your library to place in Page {photoPickerSlot.pageNumber}.
                </p>
              </div>
              <button
                onClick={() => setPhotoPickerSlot(null)}
                className="cursor-pointer text-xs font-semibold text-[#736B63] hover:text-[#191816]"
              >
                Cancel
              </button>
            </div>

            <div className="overflow-y-auto grid grid-cols-2 sm:grid-cols-3 gap-3 p-1">
              {photos
                .filter((p) => p.curationDecision.status === 'included')
                .map((photo) => (
                  <button
                    key={photo.id}
                    onClick={() =>
                      handleAssignPhotoToSlot(
                        photoPickerSlot.pageNumber,
                        photoPickerSlot.slotId,
                        photo.id
                      )
                    }
                    className="cursor-pointer group relative aspect-4/3 rounded-xs overflow-hidden border border-[#E5DDD0] hover:border-[#191816] hover:shadow-xs transition-all text-left"
                  >
                    <Image
                      src={photo.previewUrl}
                      alt={photo.fileName}
                      fill
                      className="object-cover group-hover:scale-102 transition-transform"
                      sizes="200px"
                    />
                    <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/80 via-black/40 to-transparent p-2 text-white">
                      <p className="text-[11px] font-medium truncate">{photo.fileName}</p>
                      <p className="text-[9px] opacity-80">
                        {photo.quality?.megapixelCount || 0} MP • {photo.quality?.sharpnessScore || 0}% sharp
                      </p>
                    </div>
                  </button>
                ))}
            </div>
          </div>
        </div>
      )}

      {/* 5. Full Album Regeneration Modal */}
      {showRegenModal && (
        <div className="fixed inset-0 z-50 bg-black/50 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-[#FFFFFF] border border-[#E8E2D5] rounded-sm max-w-md w-full p-6 shadow-xl space-y-5">
            <div>
              <div className="inline-flex p-2 rounded-xs bg-[#F4EFEA] text-[#8F4832] mb-2">
                <Sparkles className="w-5 h-5" />
              </div>
              <h4 className="font-editorial-serif text-xl font-semibold text-[#191816]">
                Regenerate Album Spreads
              </h4>
              <p className="text-xs text-[#5C564E] mt-1 leading-relaxed">
                The layout engine will re-sequence all spreads according to your curated photographs, theme preferences, and pacing rules.
              </p>
            </div>

            <div className="space-y-4 text-xs">
              <div>
                <label className="block text-[11px] uppercase tracking-wider font-semibold text-[#5C564E] mb-1.5">
                  Layout Density
                </label>
                <div className="grid grid-cols-3 gap-2">
                  {(['spacious', 'balanced', 'dense'] as LayoutDensity[]).map((d) => (
                    <button
                      key={d}
                      type="button"
                      onClick={() => setRegenDensity(d)}
                      className={`cursor-pointer py-2 px-3 rounded-xs border text-center font-medium capitalize transition-all ${
                        regenDensity === d
                          ? 'border-[#191816] bg-[#191816] text-[#FBF9F5]'
                          : 'border-[#D5CCC0] bg-[#FAF8F5] text-[#5C564E] hover:border-[#191816]'
                      }`}
                    >
                      {d}
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <label className="block text-[11px] uppercase tracking-wider font-semibold text-[#5C564E] mb-1.5">
                  Sequencing Philosophy
                </label>
                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => setRegenMode('chronological')}
                    className={`cursor-pointer p-2.5 rounded-xs border text-left transition-all ${
                      regenMode === 'chronological'
                        ? 'border-[#191816] bg-[#191816] text-[#FBF9F5]'
                        : 'border-[#D5CCC0] bg-[#FAF8F5] text-[#5C564E] hover:border-[#191816]'
                    }`}
                  >
                    <span className="font-semibold block">Chronological</span>
                    <span className="text-[10px] opacity-80 block mt-0.5">Timeline journey via EXIF dates</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => setRegenMode('editorial-rhythm')}
                    className={`cursor-pointer p-2.5 rounded-xs border text-left transition-all ${
                      regenMode === 'editorial-rhythm'
                        ? 'border-[#191816] bg-[#191816] text-[#FBF9F5]'
                        : 'border-[#D5CCC0] bg-[#FAF8F5] text-[#5C564E] hover:border-[#191816]'
                    }`}
                  >
                    <span className="font-semibold block">Editorial Rhythm</span>
                    <span className="text-[10px] opacity-80 block mt-0.5">Alternating vistas & detail moments</span>
                  </button>
                </div>
              </div>
            </div>

            <div className="flex items-center justify-end gap-3 pt-3 border-t border-[#E8E2D5]">
              <button
                type="button"
                onClick={() => setShowRegenModal(false)}
                className="cursor-pointer px-4 py-2 text-xs font-semibold text-[#5C564E] hover:text-[#191816]"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleExecuteFullRegeneration}
                className="cursor-pointer px-5 py-2.5 bg-[#191816] hover:bg-[#8F4832] text-[#FBF9F5] text-xs font-semibold uppercase tracking-wider rounded-xs transition-colors shadow-2xs"
              >
                Synthesize Layouts
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

/**
 * Individual Page Canvas Component
 * Renders normalized slot coordinates, images, typography, folio, and safe margins.
 */
function RenderEditorialPageCanvas({
  page,
  photoMap,
  theme,
  showSafeMargins,
  onChangeLayout,
  onRegeneratePage,
  onRemovePhoto,
  onOpenPhotoPicker,
}: {
  page: AlbumPage;
  photoMap: Map<string, CuratedPhotoItem>;
  theme: DestinationTheme;
  showSafeMargins: boolean;
  onChangeLayout: (layout: SpreadLayoutType) => void;
  onRegeneratePage: () => void;
  onRemovePhoto: (slotId: string) => void;
  onOpenPhotoPicker: (slotId: string) => void;
}) {
  const blueprint = EDITORIAL_BLUEPRINTS[page.layoutType];

  return (
    <div className="flex flex-col justify-between space-y-4">
      {/* 1. Page Header Bar */}
      <div className="flex items-center justify-between text-xs border-b border-black/10 pb-2">
        <div className="flex items-center gap-2">
          <span className="font-editorial-serif font-bold text-sm text-[#191816]">
            Folio {page.pageNumber}
          </span>
          <span className="text-[11px] text-[#736B63] font-mono">
            ({page.isLeftSpread ? 'Verso' : 'Recto'})
          </span>
          {page.userCustomized && (
            <span className="text-[9px] uppercase tracking-wider px-1.5 py-0.5 rounded-2xs bg-[#FAF8F5] border border-[#D5CCC0] text-[#8F4832]">
              Customized
            </span>
          )}
        </div>

        {/* Layout Switcher Dropdown */}
        <div className="flex items-center gap-2">
          <select
            value={page.layoutType}
            onChange={(e) => onChangeLayout(e.target.value as SpreadLayoutType)}
            className="cursor-pointer bg-[#FAF8F5] border border-[#D5CCC0] rounded-xs px-2 py-1 text-[11px] text-[#191816] focus:outline-hidden"
          >
            {CORE_LAYOUT_TYPES.map((type) => (
              <option key={type} value={type}>
                {EDITORIAL_BLUEPRINTS[type]?.title || type}
              </option>
            ))}
          </select>

          <button
            onClick={onRegeneratePage}
            className="cursor-pointer p-1 rounded-xs text-[#736B63] hover:text-[#191816] hover:bg-black/5 transition-colors"
            title="Regenerate this page's photos"
          >
            <RotateCcw className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>

      {/* 2. Scaled Visual Page Frame */}
      <div
        className="relative aspect-square w-full rounded-2xs border border-black/10 shadow-sm overflow-hidden"
        style={{
          backgroundColor: page.pageBackgroundOverride || theme.palette?.background || '#FBF9F5',
        }}
      >
        {/* Safe Margins Visual Guides (if toggled) */}
        {showSafeMargins && (
          <div
            className="absolute border border-dashed border-[#8F4832]/40 pointer-events-none z-20"
            style={{
              top: `${page.safeMargins?.top || 5}%`,
              bottom: `${page.safeMargins?.bottom || 6}%`,
              left: `${page.safeMargins?.left || 6}%`,
              right: `${page.safeMargins?.right || 6}%`,
            }}
          >
            <span className="absolute top-1 left-1 text-[9px] uppercase tracking-wider text-[#8F4832] font-mono bg-white/80 px-1 rounded-2xs">
              Safe Trim Area
            </span>
          </div>
        )}

        {/* Narrative / Chapter Header if present */}
        {page.chapterTitle && (
          <div className="absolute top-6 inset-x-8 text-center z-10">
            <span className="text-[10px] uppercase tracking-widest text-[#8F4832] font-semibold block mb-1">
              {page.chapterSubtitle || 'Travel Monograph'}
            </span>
            <h2 className="font-editorial-serif text-2xl md:text-3xl font-semibold text-[#191816]">
              {page.chapterTitle}
            </h2>
          </div>
        )}

        {/* Narrative Quote if present */}
        {page.narrativeQuote && (
          <div className="absolute bottom-10 inset-x-8 text-center z-10">
            <p className="font-editorial-serif italic text-xs md:text-sm text-[#5C564E] max-w-sm mx-auto leading-relaxed">
              &ldquo;{page.narrativeQuote}&rdquo;
            </p>
          </div>
        )}

        {/* Slots Container */}
        <div className="absolute inset-0">
          {page.slots.map((slot) => {
            const photo = slot.assignedPhotoId ? photoMap.get(slot.assignedPhotoId) : null;

            return (
              <div
                key={slot.slotId}
                className="group absolute transition-all"
                style={{
                  left: `${slot.xPercent}%`,
                  top: `${slot.yPercent}%`,
                  width: `${slot.widthPercent}%`,
                  height: `${slot.heightPercent}%`,
                  transform: slot.rotationDeg ? `rotate(${slot.rotationDeg}deg)` : undefined,
                  zIndex: slot.zIndex || 1,
                }}
              >
                {photo ? (
                  // Filled Photo Frame
                  <div className="relative w-full h-full overflow-hidden shadow-xs hover:shadow-md transition-shadow">
                    <Image
                      src={photo.previewUrl}
                      alt={photo.fileName}
                      fill
                      className="object-cover"
                      style={{
                        borderRadius: slot.borderRadius || '0px',
                        border: slot.borderWidthPx
                          ? `${slot.borderWidthPx}px solid ${slot.borderColor || '#E5DDD0'}`
                          : undefined,
                      }}
                      sizes="(max-width: 768px) 100vw, 50vw"
                    />

                    {/* Overlay Action Buttons on Hover */}
                    <div className="cursor-pointer absolute inset-0 bg-black/40 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center gap-2">
                      <button
                        onClick={() => onOpenPhotoPicker(slot.slotId)}
                        className="cursor-pointer p-1.5 rounded-xs bg-white text-[#191816] hover:bg-[#FAF8F5] shadow-xs text-[10px] font-semibold uppercase tracking-wider"
                        title="Swap Photo"
                      >
                        Swap
                      </button>
                      <button
                        onClick={() => onRemovePhoto(slot.slotId)}
                        className="cursor-pointer p-1.5 rounded-xs bg-[#8F4832] text-white hover:bg-[#703523] shadow-xs text-[10px]"
                        title="Remove photo from slot"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>

                    {/* Caption Overlay (if requested) */}
                    {slot.caption && slot.captionPlacement === 'overlay' && (
                      <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/80 via-black/40 to-transparent p-2 text-white">
                        <p className="text-[10px] italic font-editorial-serif">{slot.caption}</p>
                      </div>
                    )}
                  </div>
                ) : (
                  // Empty Slot Placeholder
                  <button
                    onClick={() => onOpenPhotoPicker(slot.slotId)}
                    className="cursor-pointer w-full h-full border-2 border-dashed border-[#D5CCC0] hover:border-[#191816] rounded-xs bg-black/2 flex flex-col items-center justify-center p-2 text-center transition-all group-hover:bg-black/4"
                  >
                    <Plus className="w-5 h-5 text-[#8F877E] group-hover:text-[#191816] mb-1 transition-colors" />
                    <span className="text-[10px] font-medium text-[#736B63] group-hover:text-[#191816]">
                      Empty Frame
                    </span>
                    <span className="text-[8px] text-[#A0988E]">Click to assign</span>
                  </button>
                )}

                {/* Below Photo Caption */}
                {slot.caption && slot.captionPlacement === 'below-photo' && (
                  <div className="absolute -bottom-4 inset-x-0 text-center">
                    <p className="text-[9px] italic text-[#5C564E] font-editorial-serif truncate">
                      {slot.caption}
                    </p>
                  </div>
                )}
              </div>
            );
          })}
        </div>

        {/* 3. Folio Line at Outer Bottom Corner */}
        <div
          className={`absolute bottom-3 text-[9px] tracking-widest uppercase font-mono text-[#8F877E] z-10 ${
            page.isLeftSpread ? 'left-4' : 'right-4'
          }`}
        >
          {page.folioText}
        </div>
      </div>

      {/* 4. Page Footer Description */}
      <div className="flex items-center justify-between text-[11px] text-[#736B63] pt-1">
        <span className="font-semibold text-[#191816]">{blueprint?.title}</span>
        <span>{page.slots.length} frame(s)</span>
      </div>
    </div>
  );
}
