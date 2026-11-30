'use client';

import React from 'react';
import Image from 'next/image';
import {
  Crop,
  Type,
  Maximize2,
  Trash2,
  ArrowRightLeft,
  RotateCw,
  RotateCcw,
  LayoutTemplate,
  Layers,
  Palette,
  X,
  Plus,
  Copy,
  ChevronRight,
  Scissors,
  Sparkles,
} from 'lucide-react';
import {
  AlbumPage,
  CuratedPhotoItem,
  DestinationTheme,
  SpreadLayoutType,
  CaptionPlacement,
  PageBackgroundMode,
  DoodleStyle,
} from '@/core/types';
import { StudioSelection, SlotGeometryUpdate, TextElementUpdate } from '@/core/types/studio';
import { CORE_LAYOUT_TYPES, EDITORIAL_BLUEPRINTS } from '@/core/modules/collageLayoutEngine/blueprints';

interface StudioPropertiesPanelProps {
  selection: StudioSelection;
  page: AlbumPage | null;
  photoMap: Map<string, CuratedPhotoItem>;
  photos?: CuratedPhotoItem[];
  theme: DestinationTheme;
  onCloseSelection: () => void;
  onUpdateSlotGeometry: (pageNumber: number, slotId: string, updates: SlotGeometryUpdate) => void;
  onUpdatePageText: (pageNumber: number, updates: TextElementUpdate) => void;
  onUpdatePageBackground: (
    pageNumber: number,
    bgOverride: string | undefined,
    extra?: {
      backgroundMode?: PageBackgroundMode;
      backgroundPhotoId?: string | null;
      doodleAccent?: DoodleStyle;
    }
  ) => void;
  onSwitchPageLayout: (pageNumber: number, newLayout: SpreadLayoutType) => void;
  onOpenPhotoPicker: (pageNumber: number, slotId: string) => void;
  onRemovePhotoFromSlot: (pageNumber: number, slotId: string) => void;
  onDeletePhotoFromAlbum?: (photoId: string) => void;
  onDuplicateSpread: () => void;
  onDeleteSpread: () => void;
  onAddSpread: () => void;
}

export function StudioPropertiesPanel({
  selection,
  page,
  photoMap,
  photos = [],
  theme,
  onCloseSelection,
  onUpdateSlotGeometry,
  onUpdatePageText,
  onUpdatePageBackground,
  onSwitchPageLayout,
  onOpenPhotoPicker,
  onRemovePhotoFromSlot,
  onDeletePhotoFromAlbum,
  onDuplicateSpread,
  onDeleteSpread,
  onAddSpread,
}: StudioPropertiesPanelProps) {
  if (!page) {
    return (
      <aside className="w-80 bg-[#FFFFFF] border-l border-[#E8E2D5] p-5 text-center text-xs text-[#736B63]">
        <Layers className="w-6 h-6 text-[#A0988E] mx-auto mb-2" />
        <p className="font-semibold text-[#191816]">No Page Selected</p>
        <p className="text-[11px] mt-1 text-[#8F877E]">
          Click on any photo frame or page on the canvas to inspect and refine properties.
        </p>
      </aside>
    );
  }

  // Find selected slot if slot is selected
  const selectedSlot =
    selection?.type === 'slot'
      ? page.slots.find((s) => s.slotId === selection.slotId)
      : null;

  const assignedPhoto = selectedSlot?.assignedPhotoId
    ? photoMap.get(selectedSlot.assignedPhotoId)
    : null;

  return (
    <aside
      className={`w-full lg:w-88 bg-[#FFFFFF] border border-[#E8E2D5] rounded-sm flex flex-col h-full overflow-y-auto text-xs shrink-0 transition-all ${
        selectedSlot ? 'ring-2 ring-[#8F4832] shadow-lg' : 'shadow-xs'
      }`}
    >
      {/* 1. Contextual Header */}
      <div
        className={`p-4 border-b border-[#E8E2D5] flex items-center justify-between ${
          selectedSlot ? 'bg-[#FDF6F0]' : 'bg-[#FAF8F5]'
        }`}
      >
        <div>
          <span className="text-[10px] uppercase font-bold tracking-[0.15em] text-[#8F4832] block">
            {selectedSlot ? 'Photo Editor Open' : 'Page & Layout Inspector'}
          </span>
          <h3 className="font-editorial-serif text-base font-semibold text-[#191816]">
            {selectedSlot
              ? `Editing Photo on Page ${page.pageNumber}`
              : `Folio ${page.pageNumber} (${page.isLeftSpread ? 'Left Page' : 'Right Page'})`}
          </h3>
        </div>

        {selectedSlot && (
          <button
            onClick={onCloseSelection}
            className="cursor-pointer p-1 text-[#736B63] hover:text-[#191816] rounded-xs hover:bg-[#EAE5DE] transition-colors"
            title="Deselect Frame"
          >
            <X className="w-4 h-4" />
          </button>
        )}
      </div>

      <div className="p-4 space-y-6">
        {/* ============================================================ */}
        {/* CASE A: A PHOTO SLOT IS CURRENTLY SELECTED                   */}
        {/* ============================================================ */}
        {selectedSlot ? (
          <>
            {/* Photo Attachment & Quick Actions */}
            <div className="space-y-3 p-3 bg-[#FAF8F5] rounded-xs border border-[#E8E2D5]">
              <span className="text-[10px] uppercase font-bold tracking-wider text-[#8F877E] block">
                Assigned Photograph
              </span>

              {assignedPhoto ? (
                <div className="space-y-2.5">
                  <div className="flex items-center gap-3">
                    <div className="relative w-12 h-12 bg-[#EAE5DE] rounded-xs overflow-hidden shrink-0 border border-[#D5CCC0]">
                      <Image
                        src={assignedPhoto.previewUrl}
                        alt={assignedPhoto.fileName}
                        fill
                        className="object-cover"
                      />
                    </div>
                    <div className="min-w-0 flex-1">
                      <p className="font-mono text-xs font-semibold text-[#191816] truncate">
                        {assignedPhoto.fileName}
                      </p>
                      <p className="text-[10px] text-[#736B63]">
                        {assignedPhoto.quality?.width || 0} × {assignedPhoto.quality?.height || 0} px •{' '}
                        <strong className="text-[#2E4C38]">
                          {assignedPhoto.quality?.effectivePrintPpi || 300} PPI
                        </strong>
                      </p>
                    </div>
                  </div>

                  {/* Actions: Replace / Remove / Delete */}
                  <div className="grid grid-cols-2 gap-2 pt-1">
                    <button
                      onClick={() => onOpenPhotoPicker(page.pageNumber, selectedSlot.slotId)}
                      className="cursor-pointer px-2.5 py-1.5 rounded-xs bg-[#191816] text-[#FBF9F5] text-[11px] font-semibold hover:bg-[#8F4832] transition-colors flex items-center justify-center gap-1.5"
                    >
                      <ArrowRightLeft className="w-3 h-3" />
                      <span>Replace</span>
                    </button>
                    <button
                      onClick={() => onRemovePhotoFromSlot(page.pageNumber, selectedSlot.slotId)}
                      className="cursor-pointer px-2.5 py-1.5 rounded-xs bg-[#FFFFFF] border border-[#D5CCC0] text-[#5C564E] text-[11px] font-medium hover:text-[#191816] transition-colors flex items-center justify-center gap-1.5"
                      title="Empty this frame while keeping the photo in your library"
                    >
                      <X className="w-3 h-3" />
                      <span>Empty Frame</span>
                    </button>
                  </div>

                  {onDeletePhotoFromAlbum && (
                    <button
                      type="button"
                      onClick={() => onDeletePhotoFromAlbum(assignedPhoto.id)}
                      className="cursor-pointer w-full px-2.5 py-1.5 rounded-xs bg-[#FDF4F2] border border-[#E5B8AF] text-[#8F4832] text-[11px] font-semibold hover:bg-[#8F4832] hover:text-[#FBF9F5] transition-colors flex items-center justify-center gap-1.5"
                    >
                      <Trash2 className="w-3 h-3" />
                      <span>Delete Image From Album</span>
                    </button>
                  )}

                  {/* Quick Rotate Right Next to Delete & Replace */}
                  <div className="pt-2 border-t border-[#E8E2D5] space-y-1.5">
                    <div className="flex items-center justify-between text-[10px] uppercase font-bold tracking-wider text-[#8F877E]">
                      <span className="flex items-center gap-1">
                        <RotateCw className="w-3 h-3 text-[#8F4832]" />
                        Quick Rotate
                      </span>
                      <span className="font-mono text-[#191816]">{selectedSlot.rotationDeg || 0}°</span>
                    </div>
                    <div className="grid grid-cols-4 gap-1">
                      <button
                        type="button"
                        onClick={() =>
                          onUpdateSlotGeometry(page.pageNumber, selectedSlot.slotId, {
                            rotationDeg: (selectedSlot.rotationDeg || 0) - 90,
                          })
                        }
                        className="cursor-pointer py-1 rounded-xs font-mono text-[10px] font-semibold bg-[#FFFFFF] border border-[#D5CCC0] hover:border-[#191816] text-[#191816] flex items-center justify-center gap-0.5"
                      >
                        <RotateCcw className="w-2.5 h-2.5" /> 90°
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          onUpdateSlotGeometry(page.pageNumber, selectedSlot.slotId, {
                            rotationDeg: (selectedSlot.rotationDeg || 0) + 90,
                          })
                        }
                        className="cursor-pointer py-1 rounded-xs font-mono text-[10px] font-semibold bg-[#FFFFFF] border border-[#D5CCC0] hover:border-[#191816] text-[#191816] flex items-center justify-center gap-0.5"
                      >
                        <RotateCw className="w-2.5 h-2.5" /> 90°
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          onUpdateSlotGeometry(page.pageNumber, selectedSlot.slotId, {
                            rotationDeg: 180,
                          })
                        }
                        className={`cursor-pointer py-1 rounded-xs font-mono text-[10px] font-semibold border ${
                          (selectedSlot.rotationDeg || 0) === 180
                            ? 'bg-[#191816] text-[#FBF9F5] border-[#191816]'
                            : 'bg-[#FFFFFF] border-[#D5CCC0] text-[#5C564E] hover:border-[#191816]'
                        }`}
                      >
                        180°
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          onUpdateSlotGeometry(page.pageNumber, selectedSlot.slotId, {
                            rotationDeg: 0,
                          })
                        }
                        className={`cursor-pointer py-1 rounded-xs font-mono text-[10px] font-semibold border ${
                          (selectedSlot.rotationDeg || 0) === 0
                            ? 'bg-[#191816] text-[#FBF9F5] border-[#191816]'
                            : 'bg-[#FFFFFF] border-[#D5CCC0] text-[#5C564E] hover:border-[#191816]'
                        }`}
                      >
                        0°
                      </button>
                    </div>
                  </div>

                  {/* Frame Visual Style: Clean / Polaroid / Cutout Sticker */}
                  <div className="pt-2 border-t border-[#E8E2D5]">
                    <span className="flex items-center gap-1 text-[10px] uppercase font-bold tracking-wider text-[#8F877E] mb-1.5">
                      <Scissors className="w-3 h-3 text-[#8F4832]" />
                      AI Frame & Sticker Cutout
                    </span>
                    <div className="grid grid-cols-3 gap-1">
                      {(
                        [
                          { id: 'clean', label: 'Clean' },
                          { id: 'polaroid', label: 'Polaroid' },
                          { id: 'sticker-cutout', label: 'Sticker' },
                        ] as const
                      ).map((st) => (
                        <button
                          key={st.id}
                          type="button"
                          onClick={() =>
                            onUpdateSlotGeometry(page.pageNumber, selectedSlot.slotId, {
                              slotStyle: st.id,
                            })
                          }
                          className={`cursor-pointer py-1 px-1.5 rounded-xs text-[10px] font-semibold border transition-colors ${
                            (selectedSlot.slotStyle || 'clean') === st.id
                              ? 'bg-[#191816] text-[#FBF9F5] border-[#191816]'
                              : 'bg-[#FFFFFF] border-[#D5CCC0] text-[#5C564E] hover:border-[#8F4832]'
                          }`}
                        >
                          {st.label}
                        </button>
                      ))}
                    </div>
                  </div>
                </div>
              ) : (
                <button
                  onClick={() => onOpenPhotoPicker(page.pageNumber, selectedSlot.slotId)}
                  className="cursor-pointer w-full py-3 px-3 bg-[#FFFFFF] border border-dashed border-[#8F4832] rounded-xs text-[#8F4832] hover:bg-[#FDF4F2] text-xs font-semibold uppercase tracking-wider flex items-center justify-center gap-2 transition-colors"
                >
                  <Plus className="w-4 h-4" />
                  <span>Choose Photo from Library</span>
                </button>
              )}
            </div>

            {/* In-Frame Crop & Zoom */}
            <div className="space-y-3">
              <div className="flex items-center gap-1.5 text-[10px] uppercase font-bold tracking-wider text-[#8F877E]">
                <Crop className="w-3.5 h-3.5 text-[#8F4832]" />
                <span>In-Frame Crop & Zoom</span>
              </div>

              {/* Zoom Slider */}
              <div>
                <div className="flex items-center justify-between text-[11px] text-[#5C564E] mb-1">
                  <span>Zoom Scale</span>
                  <span className="font-mono font-semibold text-[#191816]">
                    {(selectedSlot.zoomLevel || 1.0).toFixed(1)}×
                  </span>
                </div>
                <input
                  type="range"
                  min="1.0"
                  max="3.0"
                  step="0.1"
                  value={selectedSlot.zoomLevel || 1.0}
                  onChange={(e) =>
                    onUpdateSlotGeometry(page.pageNumber, selectedSlot.slotId, {
                      zoomLevel: parseFloat(e.target.value),
                    })
                  }
                  className="w-full accent-[#191816] cursor-pointer"
                />
              </div>

              {/* Fit Mode Toggle */}
              <div>
                <span className="block text-[11px] text-[#5C564E] mb-1.5">Image Fit Mode</span>
                <div className="grid grid-cols-2 gap-1.5 bg-[#FAF8F5] border border-[#D5CCC0] p-0.5 rounded-xs">
                  <button
                    onClick={() =>
                      onUpdateSlotGeometry(page.pageNumber, selectedSlot.slotId, {
                        fitMode: 'cover',
                      })
                    }
                    className={`cursor-pointer py-1 text-[11px] font-semibold rounded-xs transition-colors ${
                      (selectedSlot.fitMode || 'cover') === 'cover'
                        ? 'bg-[#191816] text-[#FBF9F5]'
                        : 'text-[#736B63] hover:text-[#191816]'
                    }`}
                  >
                    Cover (Fill Frame)
                  </button>
                  <button
                    onClick={() =>
                      onUpdateSlotGeometry(page.pageNumber, selectedSlot.slotId, {
                        fitMode: 'contain',
                      })
                    }
                    className={`cursor-pointer py-1 text-[11px] font-semibold rounded-xs transition-colors ${
                      selectedSlot.fitMode === 'contain'
                        ? 'bg-[#191816] text-[#FBF9F5]'
                        : 'text-[#736B63] hover:text-[#191816]'
                    }`}
                  >
                    Contain (Show Whole)
                  </button>
                </div>
              </div>

              {/* 9-Point Focal Position Grid */}
              <div>
                <span className="block text-[11px] text-[#5C564E] mb-1.5">Focal Point Pan</span>
                <div className="grid grid-cols-3 gap-1 w-24 bg-[#FAF8F5] border border-[#D5CCC0] p-1 rounded-xs">
                  {[
                    { label: 'TL', x: 0.1, y: 0.1 },
                    { label: 'TC', x: 0.5, y: 0.1 },
                    { label: 'TR', x: 0.9, y: 0.1 },
                    { label: 'CL', x: 0.1, y: 0.5 },
                    { label: 'C', x: 0.5, y: 0.5 },
                    { label: 'CR', x: 0.9, y: 0.5 },
                    { label: 'BL', x: 0.1, y: 0.9 },
                    { label: 'BC', x: 0.5, y: 0.9 },
                    { label: 'BR', x: 0.9, y: 0.9 },
                  ].map((pt) => {
                    const isFocalActive =
                      Math.abs((selectedSlot.focalPosition?.x ?? 0.5) - pt.x) < 0.25 &&
                      Math.abs((selectedSlot.focalPosition?.y ?? 0.5) - pt.y) < 0.25;

                    return (
                      <button
                        key={pt.label}
                        onClick={() =>
                          onUpdateSlotGeometry(page.pageNumber, selectedSlot.slotId, {
                            focalPosition: { x: pt.x, y: pt.y },
                          })
                        }
                        className={`cursor-pointer w-7 h-7 rounded-xs text-[9px] font-mono font-semibold transition-colors flex items-center justify-center ${
                          isFocalActive
                            ? 'bg-[#8F4832] text-[#FBF9F5]'
                            : 'bg-[#FFFFFF] border border-[#E8E2D5] text-[#736B63] hover:bg-[#F4EFEA]'
                        }`}
                        title={`Focus ${pt.label}`}
                      >
                        {pt.label}
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>

            {/* Frame Dimensions & Margins */}
            <div className="space-y-2.5">
              <div className="flex items-center gap-1.5 text-[10px] uppercase font-bold tracking-wider text-[#8F877E]">
                <Maximize2 className="w-3.5 h-3.5 text-[#8F4832]" />
                <span>Frame Geometry (%)</span>
              </div>

              <div className="grid grid-cols-2 gap-2 text-[11px]">
                <div>
                  <label className="text-[#736B63] block mb-0.5">X Position</label>
                  <input
                    type="number"
                    min="0"
                    max="90"
                    value={Math.round(selectedSlot.xPercent)}
                    onChange={(e) =>
                      onUpdateSlotGeometry(page.pageNumber, selectedSlot.slotId, {
                        xPercent: parseFloat(e.target.value) || 0,
                      })
                    }
                    className="w-full font-mono bg-[#FAF8F5] border border-[#D5CCC0] rounded-xs px-2 py-1 text-[#191816]"
                  />
                </div>
                <div>
                  <label className="text-[#736B63] block mb-0.5">Y Position</label>
                  <input
                    type="number"
                    min="0"
                    max="90"
                    value={Math.round(selectedSlot.yPercent)}
                    onChange={(e) =>
                      onUpdateSlotGeometry(page.pageNumber, selectedSlot.slotId, {
                        yPercent: parseFloat(e.target.value) || 0,
                      })
                    }
                    className="w-full font-mono bg-[#FAF8F5] border border-[#D5CCC0] rounded-xs px-2 py-1 text-[#191816]"
                  />
                </div>
                <div>
                  <label className="text-[#736B63] block mb-0.5">Width (%)</label>
                  <input
                    type="number"
                    min="15"
                    max="100"
                    value={Math.round(selectedSlot.widthPercent)}
                    onChange={(e) =>
                      onUpdateSlotGeometry(page.pageNumber, selectedSlot.slotId, {
                        widthPercent: parseFloat(e.target.value) || 15,
                      })
                    }
                    className="w-full font-mono bg-[#FAF8F5] border border-[#D5CCC0] rounded-xs px-2 py-1 text-[#191816]"
                  />
                </div>
                <div>
                  <label className="text-[#736B63] block mb-0.5">Height (%)</label>
                  <input
                    type="number"
                    min="15"
                    max="100"
                    value={Math.round(selectedSlot.heightPercent)}
                    onChange={(e) =>
                      onUpdateSlotGeometry(page.pageNumber, selectedSlot.slotId, {
                        heightPercent: parseFloat(e.target.value) || 15,
                      })
                    }
                    className="w-full font-mono bg-[#FAF8F5] border border-[#D5CCC0] rounded-xs px-2 py-1 text-[#191816]"
                  />
                </div>
              </div>
            </div>

            {/* Frame Styling & Corner Radius */}
            <div className="space-y-2.5">
              <span className="text-[10px] uppercase font-bold tracking-wider text-[#8F877E] block">
                Corner Radius & Border
              </span>

              <div className="flex items-center gap-1.5 flex-wrap">
                {['0px', '4px', '8px', '16px'].map((rad) => (
                  <button
                    key={rad}
                    onClick={() =>
                      onUpdateSlotGeometry(page.pageNumber, selectedSlot.slotId, {
                        borderRadius: rad,
                      })
                    }
                    className={`cursor-pointer px-2.5 py-1 text-[11px] font-mono rounded-xs border transition-colors ${
                      (selectedSlot.borderRadius || '0px') === rad
                        ? 'bg-[#191816] text-[#FBF9F5] border-[#191816]'
                        : 'bg-[#FAF8F5] border-[#D5CCC0] text-[#5C564E]'
                    }`}
                  >
                    {rad}
                  </button>
                ))}
              </div>
            </div>

            {/* Caption & Editorial Text */}
            <div className="space-y-2.5">
              <div className="flex items-center gap-1.5 text-[10px] uppercase font-bold tracking-wider text-[#8F877E]">
                <Type className="w-3.5 h-3.5 text-[#8F4832]" />
                <span>Photo Caption</span>
              </div>

              <textarea
                value={selectedSlot.caption || ''}
                onChange={(e) =>
                  onUpdateSlotGeometry(page.pageNumber, selectedSlot.slotId, {
                    caption: e.target.value,
                    captionPlacement: selectedSlot.captionPlacement === 'none' ? 'below-photo' : selectedSlot.captionPlacement,
                  })
                }
                placeholder="Enter caption for this frame..."
                rows={2}
                className="w-full text-xs font-editorial-serif italic text-[#191816] p-2 bg-[#FAF8F5] border border-[#D5CCC0] rounded-xs focus:outline-hidden focus:border-[#191816]"
              />

              <div className="grid grid-cols-2 gap-2 text-[11px]">
                <div>
                  <label className="text-[#736B63] block mb-0.5">Placement</label>
                  <select
                    value={selectedSlot.captionPlacement || 'below-photo'}
                    onChange={(e) =>
                      onUpdateSlotGeometry(page.pageNumber, selectedSlot.slotId, {
                        captionPlacement: e.target.value as CaptionPlacement,
                      })
                    }
                    className="w-full bg-[#FAF8F5] border border-[#D5CCC0] rounded-xs p-1 text-[#191816]"
                  >
                    <option value="below-photo">Below Photo</option>
                    <option value="margin-note">Margin Note</option>
                    <option value="overlay">Overlay</option>
                    <option value="none">Hidden</option>
                  </select>
                </div>

                <div>
                  <label className="text-[#736B63] block mb-0.5">Alignment</label>
                  <select
                    value={selectedSlot.captionAlignment || 'left'}
                    onChange={(e) =>
                      onUpdateSlotGeometry(page.pageNumber, selectedSlot.slotId, {
                        captionAlignment: e.target.value as 'left' | 'center' | 'right',
                      })
                    }
                    className="w-full bg-[#FAF8F5] border border-[#D5CCC0] rounded-xs p-1 text-[#191816]"
                  >
                    <option value="left">Left</option>
                    <option value="center">Center</option>
                    <option value="right">Right</option>
                  </select>
                </div>
              </div>
            </div>
          </>
        ) : (
          /* ============================================================ */
          /* CASE B: PAGE-LEVEL INSPECTOR (NO SLOT SELECTED)              */
          /* ============================================================ */
          <>
            {/* Page Layout Archetype Switcher */}
            <div className="space-y-3">
              <div className="flex items-center gap-1.5 text-[10px] uppercase font-bold tracking-wider text-[#8F877E]">
                <LayoutTemplate className="w-3.5 h-3.5 text-[#8F4832]" />
                <span>Page Layout Archetype</span>
              </div>

              <div className="grid grid-cols-1 gap-2">
                {CORE_LAYOUT_TYPES.map((type) => {
                  const blueprint = EDITORIAL_BLUEPRINTS[type];
                  const isCurrent = page.layoutType === type;

                  return (
                    <button
                      key={type}
                      onClick={() => onSwitchPageLayout(page.pageNumber, type)}
                      className={`cursor-pointer p-2.5 rounded-xs border text-left transition-all flex items-center justify-between ${
                        isCurrent
                          ? 'bg-[#191816] text-[#FBF9F5] border-[#191816] shadow-xs'
                          : 'bg-[#FAF8F5] border-[#E8E2D5] text-[#191816] hover:border-[#8F4832]'
                      }`}
                    >
                      <div>
                        <p className="font-semibold text-xs capitalize">
                          {type.replace(/-/g, ' ')}
                        </p>
                        <p className={`text-[10px] mt-0.5 ${isCurrent ? 'text-[#D5CCC0]' : 'text-[#736B63]'}`}>
                          {blueprint?.description || `${blueprint?.slots.length || 1} photo frames`}
                        </p>
                      </div>
                      <ChevronRight className={`w-3.5 h-3.5 ${isCurrent ? 'text-white' : 'text-[#A0988E]'}`} />
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Page Background Mode & Photo */}
            <div className="space-y-3">
              <div className="flex items-center gap-1.5 text-[10px] uppercase font-bold tracking-wider text-[#8F877E]">
                <Palette className="w-3.5 h-3.5 text-[#8F4832]" />
                <span>Full-Bleed Page Background</span>
              </div>

              <div className="grid grid-cols-2 gap-1.5 bg-[#FAF8F5] border border-[#D5CCC0] p-0.5 rounded-xs">
                <button
                  type="button"
                  onClick={() =>
                    onUpdatePageBackground(page.pageNumber, page.pageBackgroundOverride, {
                      backgroundMode: 'blurred',
                    })
                  }
                  className={`cursor-pointer py-1.5 px-2 text-[11px] font-semibold rounded-xs transition-colors ${
                    (page.backgroundMode || 'blurred') === 'blurred'
                      ? 'bg-[#191816] text-[#FBF9F5]'
                      : 'text-[#5C564E] hover:text-[#191816]'
                  }`}
                >
                  Blurred Ambient
                </button>
                <button
                  type="button"
                  onClick={() =>
                    onUpdatePageBackground(page.pageNumber, page.pageBackgroundOverride, {
                      backgroundMode: 'full-bleed-hero',
                    })
                  }
                  className={`cursor-pointer py-1.5 px-2 text-[11px] font-semibold rounded-xs transition-colors ${
                    page.backgroundMode === 'full-bleed-hero'
                      ? 'bg-[#191816] text-[#FBF9F5]'
                      : 'text-[#5C564E] hover:text-[#191816]'
                  }`}
                >
                  Full Sharp Image
                </button>
              </div>

              {photos.length > 0 && (
                <div>
                  <label className="text-[11px] text-[#736B63] block mb-1">Background Source Photo</label>
                  <select
                    value={page.backgroundPhotoId || ''}
                    onChange={(e) =>
                      onUpdatePageBackground(page.pageNumber, page.pageBackgroundOverride, {
                        backgroundPhotoId: e.target.value || null,
                      })
                    }
                    className="w-full bg-[#FAF8F5] border border-[#D5CCC0] rounded-xs px-2 py-1.5 text-[11px] text-[#191816]"
                  >
                    <option value="">Auto (First photo on page)</option>
                    {photos.slice(0, 120).map((p) => (
                      <option key={p.id} value={p.id}>
                        {p.fileName}
                      </option>
                    ))}
                  </select>
                </div>
              )}

              <div>
                <span className="flex items-center gap-1 text-[10px] uppercase font-bold tracking-wider text-[#8F877E] mb-1.5">
                  <Sparkles className="w-3 h-3 text-[#8F4832]" />
                  Travel Doodle Stamp
                </span>
                <div className="grid grid-cols-3 gap-1.5">
                  {(
                    [
                      { id: 'none', label: 'None' },
                      { id: 'sun', label: 'Sunburst' },
                      { id: 'postmark', label: 'Postmark' },
                      { id: 'compass', label: 'Compass' },
                      { id: 'botanical', label: 'Botanical' },
                      { id: 'tape', label: 'Tape' },
                    ] as const
                  ).map((d) => (
                    <button
                      key={d.id}
                      type="button"
                      onClick={() =>
                        onUpdatePageBackground(page.pageNumber, page.pageBackgroundOverride, {
                          doodleAccent: d.id,
                        })
                      }
                      className={`cursor-pointer py-1 px-2 rounded-xs text-[10px] font-semibold border transition-colors ${
                        (page.doodleAccent || 'none') === d.id
                          ? 'bg-[#191816] text-[#FBF9F5] border-[#191816]'
                          : 'bg-[#FAF8F5] border-[#D5CCC0] text-[#5C564E] hover:border-[#8F4832]'
                      }`}
                    >
                      {d.label}
                    </button>
                  ))}
                </div>
              </div>

              <div className="grid grid-cols-2 gap-2 pt-1">
                {[
                  { label: 'Theme Default', value: undefined, hex: theme.palette?.background || '#FBF9F5' },
                  { label: 'Studio White', value: '#FFFFFF', hex: '#FFFFFF' },
                  { label: 'Warm Parchment', value: '#F7F4EE', hex: '#F7F4EE' },
                  { label: 'Deep Charcoal', value: '#191816', hex: '#191816' },
                ].map((bg) => (
                  <button
                    key={bg.label}
                    onClick={() => onUpdatePageBackground(page.pageNumber, bg.value)}
                    className={`cursor-pointer p-2 rounded-xs border text-left flex items-center gap-2 transition-all ${
                      page.pageBackgroundOverride === bg.value
                        ? 'border-[#191816] ring-1 ring-[#191816]'
                        : 'border-[#D5CCC0] hover:border-[#8F4832]'
                    }`}
                  >
                    <span
                      className="w-4 h-4 rounded-full border border-black/15 shrink-0"
                      style={{ backgroundColor: bg.hex }}
                    />
                    <span className="text-[11px] font-medium text-[#191816] truncate">
                      {bg.label}
                    </span>
                  </button>
                ))}
              </div>
            </div>

            {/* Folio & Page Typography */}
            <div className="space-y-3">
              <div className="flex items-center gap-1.5 text-[10px] uppercase font-bold tracking-wider text-[#8F877E]">
                <Type className="w-3.5 h-3.5 text-[#8F4832]" />
                <span>Folio & Milestone Typography</span>
              </div>

              <div className="space-y-2 text-[11px]">
                <div>
                  <label className="text-[#736B63] block mb-0.5">Chapter Milestone Title</label>
                  <input
                    type="text"
                    value={page.chapterTitle || ''}
                    onChange={(e) =>
                      onUpdatePageText(page.pageNumber, { chapterTitle: e.target.value })
                    }
                    placeholder="e.g. Chapter I: The High Coast"
                    className="w-full bg-[#FAF8F5] border border-[#D5CCC0] rounded-xs px-2.5 py-1 text-xs text-[#191816]"
                  />
                </div>

                <div>
                  <label className="text-[#736B63] block mb-0.5">Chapter Subtitle</label>
                  <input
                    type="text"
                    value={page.chapterSubtitle || ''}
                    onChange={(e) =>
                      onUpdatePageText(page.pageNumber, { chapterSubtitle: e.target.value })
                    }
                    placeholder="e.g. Dawn arrival in Capri harbor"
                    className="w-full bg-[#FAF8F5] border border-[#D5CCC0] rounded-xs px-2.5 py-1 text-xs text-[#191816]"
                  />
                </div>

                <div>
                  <label className="text-[#736B63] block mb-0.5">Folio Header Text</label>
                  <input
                    type="text"
                    value={page.folioText || ''}
                    onChange={(e) =>
                      onUpdatePageText(page.pageNumber, { folioText: e.target.value })
                    }
                    placeholder="e.g. FOLIO 04 — POSITANO"
                    className="w-full bg-[#FAF8F5] border border-[#D5CCC0] rounded-xs px-2.5 py-1 text-xs text-[#191816]"
                  />
                </div>

                <div>
                  <label className="text-[#736B63] block mb-0.5">Narrative Quote / Travel Note</label>
                  <textarea
                    value={page.narrativeQuote || ''}
                    onChange={(e) =>
                      onUpdatePageText(page.pageNumber, { narrativeQuote: e.target.value })
                    }
                    placeholder="Add an evocative reflection or quote..."
                    rows={2}
                    className="w-full font-editorial-serif italic bg-[#FAF8F5] border border-[#D5CCC0] rounded-xs p-2 text-xs text-[#191816]"
                  />
                </div>
              </div>
            </div>

            {/* Spread-Level Actions */}
            <div className="space-y-2 pt-2 border-t border-[#E8E2D5]">
              <span className="text-[10px] uppercase font-bold tracking-wider text-[#8F877E] block">
                Spread Management
              </span>

              <div className="grid grid-cols-2 gap-2">
                <button
                  onClick={onDuplicateSpread}
                  className="cursor-pointer py-1.5 px-2 bg-[#FAF8F5] border border-[#D5CCC0] rounded-xs text-[#191816] hover:bg-[#EAE5DE] text-[11px] font-semibold flex items-center justify-center gap-1.5 transition-colors"
                >
                  <Copy className="w-3 h-3 text-[#8F4832]" />
                  <span>Duplicate</span>
                </button>
                <button
                  onClick={onAddSpread}
                  className="cursor-pointer py-1.5 px-2 bg-[#191816] text-[#FBF9F5] rounded-xs text-[11px] font-semibold hover:bg-[#8F4832] flex items-center justify-center gap-1.5 transition-colors"
                >
                  <Plus className="w-3 h-3" />
                  <span>Add Spread</span>
                </button>
              </div>

              <button
                onClick={onDeleteSpread}
                className="cursor-pointer w-full py-1.5 px-2 bg-[#FFFFFF] border border-[#D5CCC0] rounded-xs text-[#8F4832] hover:bg-[#FDF4F2] text-[11px] font-medium flex items-center justify-center gap-1.5 transition-colors"
              >
                <Trash2 className="w-3 h-3" />
                <span>Delete Active Spread</span>
              </button>
            </div>
          </>
        )}
      </div>
    </aside>
  );
}
