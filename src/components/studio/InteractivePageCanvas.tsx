'use client';

import React, { useRef, useState, useEffect } from 'react';
import Image from 'next/image';
import {
  ImagePlus,
  AlertTriangle,
  Trash2,
  Scissors,
  X,
  RotateCw,
  RotateCcw,
} from 'lucide-react';
import { AlbumPage, LayoutSlot, CuratedPhotoItem, DestinationTheme, DoodleStyle } from '@/core/types';
import { AlbumFormatSpecification } from '@/core/types/export';
import { getStickerPreviewUrl } from '@/core/modules/printExportEngine/canvasImageHelpers';
import { findVacantBackgroundRegion } from '@/core/modules/collageLayoutEngine/vacantSpace';
import { StudioSelection, ResizeHandle, SlotGeometryUpdate } from '@/core/types/studio';
import {
  computeDraggedSlotGeometry,
  computeResizedSlotGeometry,
  checkSafeMarginViolation,
} from '@/core/modules/studioEditor/geometryHelpers';

function StickerCutoutImage({ src, alt }: { src: string; alt: string }) {
  const [stickerUrl, setStickerUrl] = useState<string>(src);

  useEffect(() => {
    let active = true;
    getStickerPreviewUrl(src).then((url) => {
      if (active && url) setStickerUrl(url);
    });
    return () => {
      active = false;
    };
  }, [src]);

  return (
    // eslint-disable-next-line @next/next/no-img-element
    <img
      src={stickerUrl}
      alt={alt}
      className="w-full h-full object-contain pointer-events-none select-none drop-shadow-xl"
    />
  );
}

function DoodleAccentOverlay({
  doodle,
  accentHex,
  isLeft,
}: {
  doodle?: DoodleStyle;
  accentHex: string;
  isLeft: boolean;
}) {
  if (!doodle || doodle === 'none') return null;

  const cornerCls = isLeft ? 'top-3 right-3' : 'top-3 left-3';

  return (
    <div
      className={`absolute ${cornerCls} z-20 pointer-events-none opacity-85 drop-shadow-sm`}
      style={{ color: accentHex }}
    >
      {doodle === 'sun' && (
        <svg width="36" height="36" viewBox="0 0 36 36" fill="none" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round">
          <circle cx="18" cy="18" r="6" />
          <path d="M18 3v5M18 28v5M3 18h5M28 18h5M7.5 7.5l3.5 3.5M25 25l3.5 3.5M28.5 7.5L25 11M11 25l-3.5 3.5" />
        </svg>
      )}
      {doodle === 'compass' && (
        <svg width="38" height="38" viewBox="0 0 38 38" fill="none" stroke="currentColor" strokeWidth="1.3">
          <circle cx="19" cy="19" r="14" strokeDasharray="3 2" />
          <polygon points="19,8 22,19 19,30 16,19" fill="currentColor" fillOpacity="0.22" />
          <circle cx="19" cy="19" r="2" fill="currentColor" />
        </svg>
      )}
      {doodle === 'postmark' && (
        <svg width="52" height="34" viewBox="0 0 52 34" fill="none" stroke="currentColor" strokeWidth="1.2">
          <circle cx="16" cy="17" r="11" />
          <circle cx="16" cy="17" r="8" strokeDasharray="2 2" />
          <path d="M29 12c4-2 8 2 12 0s6-2 9 0M29 18c4-2 8 2 12 0s6-2 9 0M29 24c4-2 8 2 12 0s6-2 9 0" />
        </svg>
      )}
      {doodle === 'botanical' && (
        <svg width="36" height="38" viewBox="0 0 36 38" fill="none" stroke="currentColor" strokeWidth="1.3" strokeLinecap="round">
          <path d="M10 34C14 22 20 12 29 5" />
          <path d="M15 24c-5-1-8-4-9-8 4 0 8 2 9 8z" fill="currentColor" fillOpacity="0.18" />
          <path d="M21 17c5 1 9-2 10-6-4 0-8 2-10 6z" fill="currentColor" fillOpacity="0.18" />
          <path d="M24 10c-4-2-6-5-6-8 3 1 6 3 6 8z" fill="currentColor" fillOpacity="0.18" />
        </svg>
      )}
      {doodle === 'tape' && (
        <div
          className="w-14 h-4 -rotate-6 border border-white/30"
          style={{ backgroundColor: `${accentHex}44` }}
        />
      )}
    </div>
  );
}

interface InteractivePageCanvasProps {
  page: AlbumPage;
  photoMap: Map<string, CuratedPhotoItem>;
  theme: DestinationTheme;
  formatSpec?: AlbumFormatSpecification;
  selection: StudioSelection;
  showSafeMargins: boolean;
  onSelectSlot: (pageNumber: number, slotId: string) => void;
  onSelectPage: (pageNumber: number) => void;
  onUpdateSlotGeometry: (pageNumber: number, slotId: string, updates: SlotGeometryUpdate) => void;
  onOpenPhotoPicker: (pageNumber: number, slotId: string) => void;
  onRemovePhotoFromSlot?: (pageNumber: number, slotId: string) => void;
  onDeletePhotoFromAlbum?: (photoId: string) => void;
}

export function InteractivePageCanvas({
  page,
  photoMap,
  theme,
  formatSpec,
  selection,
  showSafeMargins,
  onSelectSlot,
  onSelectPage,
  onUpdateSlotGeometry,
  onOpenPhotoPicker,
  onRemovePhotoFromSlot,
  onDeletePhotoFromAlbum,
}: InteractivePageCanvasProps) {
  const containerRef = useRef<HTMLDivElement>(null);

  // Active drag/resize interaction state
  const [activeInteraction, setActiveInteraction] = useState<{
    type: 'drag' | 'resize';
    slotId: string;
    initialSlot: LayoutSlot;
    startX: number;
    startY: number;
    handle?: ResizeHandle;
    currentGeometry: {
      xPercent: number;
      yPercent: number;
      widthPercent: number;
      heightPercent: number;
    };
  } | null>(null);

  const isPageSelected = selection?.type === 'page' && selection.pageNumber === page.pageNumber;

  // Global pointer move / up listener during drag/resize
  useEffect(() => {
    if (!activeInteraction) return;

    const handlePointerMove = (e: PointerEvent) => {
      if (!containerRef.current || !activeInteraction) return;

      const rect = containerRef.current.getBoundingClientRect();
      if (rect.width === 0 || rect.height === 0) return;

      const deltaXPercent = ((e.clientX - activeInteraction.startX) / rect.width) * 100;
      const deltaYPercent = ((e.clientY - activeInteraction.startY) / rect.height) * 100;

      if (activeInteraction.type === 'drag') {
        const dragged = computeDraggedSlotGeometry(
          activeInteraction.initialSlot,
          deltaXPercent,
          deltaYPercent,
          page.safeMargins
        );

        setActiveInteraction((prev) =>
          prev
            ? {
                ...prev,
                currentGeometry: {
                  ...prev.currentGeometry,
                  xPercent: dragged.xPercent,
                  yPercent: dragged.yPercent,
                },
              }
            : null
        );
      } else if (activeInteraction.type === 'resize' && activeInteraction.handle) {
        const resized = computeResizedSlotGeometry(
          activeInteraction.initialSlot,
          activeInteraction.handle,
          deltaXPercent,
          deltaYPercent
        );

        setActiveInteraction((prev) =>
          prev
            ? {
                ...prev,
                currentGeometry: resized,
              }
            : null
        );
      }
    };

    const handlePointerUp = () => {
      if (activeInteraction) {
        const init = activeInteraction.initialSlot;
        const cur = activeInteraction.currentGeometry;
        const moved =
          Math.abs(cur.xPercent - init.xPercent) > 0.25 ||
          Math.abs(cur.yPercent - init.yPercent) > 0.25 ||
          Math.abs(cur.widthPercent - init.widthPercent) > 0.25 ||
          Math.abs(cur.heightPercent - init.heightPercent) > 0.25;

        if (moved) {
          onUpdateSlotGeometry(page.pageNumber, activeInteraction.slotId, {
            xPercent: cur.xPercent,
            yPercent: cur.yPercent,
            widthPercent: cur.widthPercent,
            heightPercent: cur.heightPercent,
          });
        }
      }
      setActiveInteraction(null);
    };

    window.addEventListener('pointermove', handlePointerMove);
    window.addEventListener('pointerup', handlePointerUp);

    return () => {
      window.removeEventListener('pointermove', handlePointerMove);
      window.removeEventListener('pointerup', handlePointerUp);
    };
  }, [activeInteraction, onUpdateSlotGeometry, page.pageNumber, page.safeMargins]);

  // Start slot dragging
  const handleStartDrag = (e: React.PointerEvent, slot: LayoutSlot) => {
    if (e.button !== 0) return; // primary button only
    e.stopPropagation();
    onSelectSlot(page.pageNumber, slot.slotId);

    setActiveInteraction({
      type: 'drag',
      slotId: slot.slotId,
      initialSlot: slot,
      startX: e.clientX,
      startY: e.clientY,
      currentGeometry: {
        xPercent: slot.xPercent,
        yPercent: slot.yPercent,
        widthPercent: slot.widthPercent,
        heightPercent: slot.heightPercent,
      },
    });
  };

  // Start slot resizing
  const handleStartResize = (e: React.PointerEvent, slot: LayoutSlot, handle: ResizeHandle) => {
    if (e.button !== 0) return;
    e.stopPropagation();

    setActiveInteraction({
      type: 'resize',
      slotId: slot.slotId,
      initialSlot: slot,
      startX: e.clientX,
      startY: e.clientY,
      handle,
      currentGeometry: {
        xPercent: slot.xPercent,
        yPercent: slot.yPercent,
        widthPercent: slot.widthPercent,
        heightPercent: slot.heightPercent,
      },
    });
  };

  const safeMargins = page.safeMargins || { top: 5, bottom: 6, left: 6, right: 6 };

  // Background photo: either explicitly selected backgroundPhotoId or first slot photo
  const bgPhoto =
    (page.backgroundPhotoId ? photoMap.get(page.backgroundPhotoId) : undefined) ||
    page.slots
      .map((s) => (s.assignedPhotoId ? photoMap.get(s.assignedPhotoId) : undefined))
      .find((p): p is CuratedPhotoItem => Boolean(p));

  const isSharpFullBleed = page.backgroundMode === 'full-bleed-hero';
  const fallbackBg = page.pageBackgroundOverride || theme.palette?.accent || '#252320';
  const aspectRatio = formatSpec
    ? `${formatSpec.dimensions.widthInches} / ${formatSpec.dimensions.heightInches}`
    : '1 / 1';
  const vacantRegion = findVacantBackgroundRegion(page.slots);
  const themeAccentText = theme.palette?.accentSecondary || '#EFE4D4';
  const bgFocalX = (bgPhoto?.scene?.focalPoint?.x ?? 0.5) * 100;
  const bgFocalY = (bgPhoto?.scene?.focalPoint?.y ?? 0.5) * 100;

  return (
    <div
      onClick={() => onSelectPage(page.pageNumber)}
      className={`relative w-full transition-shadow select-none overflow-hidden ${
        isPageSelected ? 'ring-2 ring-[#8F4832] shadow-xl' : 'shadow-md'
      }`}
      style={{
        aspectRatio,
        backgroundColor: fallbackBg,
      }}
    >
      {/* Page Content Container with Relative Normalized Coordinate Space */}
      <div ref={containerRef} className="absolute inset-0 overflow-hidden">
        {/* Full-bleed Photo Background: either Complete Sharp Unblurred Hero OR Ambient Blurred */}
        {bgPhoto && (
          <div className="absolute inset-0 pointer-events-none overflow-hidden">
            <Image
              src={bgPhoto.previewUrl}
              alt=""
              fill
              sizes="50vw"
              style={{
                objectPosition: `${bgFocalX}% ${bgFocalY}%`,
              }}
              className={
                isSharpFullBleed
                  ? 'object-cover'
                  : 'object-cover scale-125 blur-2xl brightness-90 saturate-125'
              }
            />
            <div
              className={
                isSharpFullBleed
                  ? 'absolute inset-0 bg-gradient-to-b from-black/25 via-transparent to-black/30'
                  : 'absolute inset-0 bg-[#191816]/25'
              }
            />
          </div>
        )}

        {/* Theme-aligned Travel Doodle Accent */}
        <DoodleAccentOverlay
          doodle={page.doodleAccent}
          accentHex={themeAccentText}
          isLeft={page.isLeftSpread}
        />

        {/* Safe Margins Overlay (Dashed Guides) */}
        {showSafeMargins && (
          <div
            className="absolute border border-dashed border-[#FFFFFF]/55 pointer-events-none z-20"
            style={{
              top: `${safeMargins.top}%`,
              bottom: `${safeMargins.bottom}%`,
              left: `${safeMargins.left}%`,
              right: `${safeMargins.right}%`,
            }}
          >
            <span className="absolute top-1 left-1 text-[9px] uppercase tracking-wider text-white/85 font-mono">
              Safe Print Zone
            </span>
          </div>
        )}

        {/* AI Editorial Text themed cleanly to this page & destination theme */}
        {vacantRegion && (page.pageTitle || page.narrativeQuote) && (
          <div
            className={`absolute z-10 pointer-events-none flex flex-col justify-center px-3 ${
              vacantRegion.align === 'left'
                ? 'items-start text-left'
                : vacantRegion.align === 'right'
                ? 'items-end text-right'
                : 'items-center text-center'
            }`}
            style={{
              left: `${vacantRegion.xPercent}%`,
              top: `${vacantRegion.yPercent}%`,
              width: `${vacantRegion.widthPercent}%`,
              height: `${vacantRegion.heightPercent}%`,
            }}
          >
            <div
              className="rounded-sm px-2.5 py-1.5 backdrop-blur-[2px]"
              style={{
                backgroundColor: isSharpFullBleed ? 'rgba(20, 18, 16, 0.42)' : 'rgba(20, 18, 16, 0.18)',
                borderLeft: vacantRegion.align === 'left' ? `2px solid ${themeAccentText}` : undefined,
                borderRight: vacantRegion.align === 'right' ? `2px solid ${themeAccentText}` : undefined,
              }}
            >
              {page.pageTitle && (
                <div
                  className="text-[9px] sm:text-[10px] uppercase tracking-[0.22em] font-semibold drop-shadow-sm leading-tight"
                  style={{ color: themeAccentText }}
                >
                  {page.pageTitle}
                </div>
              )}
              {page.narrativeQuote && vacantRegion.heightPercent >= 10 && (
                <p className="mt-1 font-editorial-serif italic text-[11px] sm:text-xs text-[#FBF9F5] drop-shadow-sm leading-snug line-clamp-3">
                  {page.narrativeQuote}
                </p>
              )}
            </div>
          </div>
        )}

        {/* Layout Photo Slots */}
        {page.slots.map((slot) => {
          const isSlotSelected =
            selection?.type === 'slot' &&
            selection.pageNumber === page.pageNumber &&
            selection.slotId === slot.slotId;

          const isCurrentlyInteracting =
            activeInteraction && activeInteraction.slotId === slot.slotId;

          // Use live geometry if dragging/resizing, else committed slot geometry
          const geom = isCurrentlyInteracting
            ? activeInteraction.currentGeometry
            : {
                xPercent: slot.xPercent,
                yPercent: slot.yPercent,
                widthPercent: slot.widthPercent,
                heightPercent: slot.heightPercent,
              };

          const photo = slot.assignedPhotoId ? photoMap.get(slot.assignedPhotoId) : null;
          const violations = checkSafeMarginViolation(slot, page.safeMargins);

          const focalX = (slot.focalPosition?.x ?? 0.5) * 100;
          const focalY = (slot.focalPosition?.y ?? 0.5) * 100;
          const zoom = slot.zoomLevel || 1.0;
          const rotation = slot.rotationDeg || 0;

          return (
            <div
              key={slot.slotId}
              style={{
                left: `${geom.xPercent}%`,
                top: `${geom.yPercent}%`,
                width: `${geom.widthPercent}%`,
                height: `${geom.heightPercent}%`,
                zIndex: isSlotSelected ? 25 : (slot.zIndex || 5),
              }}
              onPointerDown={(e) => handleStartDrag(e, slot)}
              onClick={(e) => {
                e.stopPropagation();
                onSelectSlot(page.pageNumber, slot.slotId);
              }}
              className={`absolute cursor-move transition-shadow ${
                isSlotSelected
                  ? 'ring-2 ring-[#191816] shadow-xl z-30'
                  : 'hover:ring-1 hover:ring-[#8F4832]/60'
              }`}
            >
              {/* Inner Frame (Clean / Polaroid / Sticker Cutout / Double-Spread Panorama) */}
              <div
                className={`w-full h-full relative ${
                  slot.slotStyle === 'polaroid'
                    ? 'bg-[#FBF9F5] p-2 pb-5 shadow-2xl'
                    : slot.slotStyle === 'sticker-cutout'
                    ? 'overflow-visible'
                    : slot.widthPercent < 98
                    ? 'overflow-hidden shadow-xl rounded-xs'
                    : 'overflow-hidden'
                }`}
                style={{
                  borderRadius: slot.borderRadius || (slot.widthPercent < 98 && slot.slotStyle !== 'sticker-cutout' ? '2px' : '0px'),
                  transform: slot.slotStyle === 'polaroid' && rotation ? `rotate(${rotation}deg)` : undefined,
                  transition: isCurrentlyInteracting ? 'none' : 'transform 0.15s ease-out',
                }}
              >
                {photo ? (
                  slot.slotStyle === 'sticker-cutout' ? (
                    <div
                      className="w-full h-full relative"
                      style={{
                        transform: `scale(${zoom}) rotate(${rotation}deg)`,
                        transformOrigin: `${focalX}% ${focalY}%`,
                      }}
                    >
                      <StickerCutoutImage src={photo.previewUrl} alt={photo.fileName} />
                    </div>
                  ) : slot.panoramicHalf ? (
                    <div className="w-full h-full relative overflow-hidden">
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img
                        src={photo.previewUrl}
                        alt={photo.fileName}
                        className="absolute top-0 h-full object-cover pointer-events-none select-none"
                        style={{
                          width: '200%',
                          maxWidth: 'none',
                          left: slot.panoramicHalf === 'left' ? '0%' : '-100%',
                        }}
                      />
                    </div>
                  ) : (
                    <div
                      className="w-full h-full relative overflow-hidden"
                      style={{
                        transform: `scale(${zoom}) rotate(${slot.slotStyle === 'polaroid' ? 0 : rotation}deg)`,
                        transformOrigin: `${focalX}% ${focalY}%`,
                        transition: isCurrentlyInteracting ? 'none' : 'transform 0.15s ease-out',
                      }}
                    >
                      <Image
                        src={photo.previewUrl}
                        alt={photo.fileName}
                        fill
                        sizes="50vw"
                        style={{
                          objectFit: slot.fitMode || 'cover',
                          objectPosition: `${focalX}% ${focalY}%`,
                        }}
                        className="pointer-events-none"
                      />
                    </div>
                  )
                ) : (
                  /* Empty Slot Prompt */
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      onOpenPhotoPicker(page.pageNumber, slot.slotId);
                    }}
                    className="cursor-pointer w-full h-full flex flex-col items-center justify-center p-3 text-center bg-black/20 hover:bg-black/30 transition-colors"
                  >
                    <ImagePlus className="w-5 h-5 text-white mb-1.5" />
                    <span className="text-[10px] font-semibold uppercase tracking-wider text-white">
                      Assign Photo
                    </span>
                    <span className="text-[9px] text-white/75">Click to pick from library</span>
                  </button>
                )}

                {/* Safe Margin Warning Badge inside Slot */}
                {violations.hasAnyViolation && isSlotSelected && (
                  <div
                    className="absolute top-1 left-1 bg-[#8F4832] text-[#FBF9F5] px-1.5 py-0.5 rounded-xs text-[9px] font-semibold flex items-center gap-1 shadow-xs pointer-events-none z-40"
                    title="This placement extends outside recommended print safe margins"
                  >
                    <AlertTriangle className="w-2.5 h-2.5" />
                    <span>Margin Warning</span>
                  </div>
                )}
              </div>

              {/* Caption Placement */}
              {slot.caption && slot.captionPlacement !== 'none' && (
                <div
                  className={`mt-1 text-[11px] font-editorial-serif italic text-white/90 drop-shadow-xs pointer-events-none ${
                    slot.captionAlignment === 'center'
                      ? 'text-center'
                      : slot.captionAlignment === 'right'
                      ? 'text-right'
                      : 'text-left'
                  }`}
                  style={{ fontSize: slot.captionFontSize ? `${slot.captionFontSize}px` : undefined }}
                >
                  {slot.caption}
                </div>
              )}

              {/* 8 Resize Handles (Rendered when Slot is Selected) */}
              {isSlotSelected && (
                <>
                  {/* Northwest Handle */}
                  <div
                    onPointerDown={(e) => handleStartResize(e, slot, 'nw')}
                    className="cursor-nwse-resize absolute -top-1.5 -left-1.5 w-3 h-3 bg-[#FFFFFF] border-2 border-[#191816] rounded-xs shadow-xs z-50"
                  />
                  {/* North Handle */}
                  <div
                    onPointerDown={(e) => handleStartResize(e, slot, 'n')}
                    className="cursor-ns-resize absolute -top-1.5 left-1/2 -translate-x-1/2 w-3 h-3 bg-[#FFFFFF] border-2 border-[#191816] rounded-xs shadow-xs z-50"
                  />
                  {/* Northeast Handle */}
                  <div
                    onPointerDown={(e) => handleStartResize(e, slot, 'ne')}
                    className="cursor-nesw-resize absolute -top-1.5 -right-1.5 w-3 h-3 bg-[#FFFFFF] border-2 border-[#191816] rounded-xs shadow-xs z-50"
                  />
                  {/* East Handle */}
                  <div
                    onPointerDown={(e) => handleStartResize(e, slot, 'e')}
                    className="cursor-ew-resize absolute top-1/2 -translate-y-1/2 -right-1.5 w-3 h-3 bg-[#FFFFFF] border-2 border-[#191816] rounded-xs shadow-xs z-50"
                  />
                  {/* Southeast Handle */}
                  <div
                    onPointerDown={(e) => handleStartResize(e, slot, 'se')}
                    className="cursor-nwse-resize absolute -bottom-1.5 -right-1.5 w-3 h-3 bg-[#FFFFFF] border-2 border-[#191816] rounded-xs shadow-xs z-50"
                  />
                  {/* South Handle */}
                  <div
                    onPointerDown={(e) => handleStartResize(e, slot, 's')}
                    className="cursor-ns-resize absolute -bottom-1.5 left-1/2 -translate-x-1/2 w-3 h-3 bg-[#FFFFFF] border-2 border-[#191816] rounded-xs shadow-xs z-50"
                  />
                  {/* Southwest Handle */}
                  <div
                    onPointerDown={(e) => handleStartResize(e, slot, 'sw')}
                    className="cursor-nesw-resize absolute -bottom-1.5 -left-1.5 w-3 h-3 bg-[#FFFFFF] border-2 border-[#191816] rounded-xs shadow-xs z-50"
                  />
                  {/* West Handle */}
                  <div
                    onPointerDown={(e) => handleStartResize(e, slot, 'w')}
                    className="cursor-ew-resize absolute top-1/2 -translate-y-1/2 -left-1.5 w-3 h-3 bg-[#FFFFFF] border-2 border-[#191816] rounded-xs shadow-xs z-50"
                  />

                  {/* In-Frame Floating Quick Actions (Always inside bounds, never clipped) */}
                  <div
                    onPointerDown={(e) => e.stopPropagation()}
                    className="absolute top-1.5 right-1.5 flex items-center gap-1 bg-[#191816]/95 text-[#FBF9F5] px-1.5 py-1 rounded-sm shadow-lg z-50 border border-white/15"
                  >
                    {photo && (
                      <>
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            onUpdateSlotGeometry(page.pageNumber, slot.slotId, {
                              rotationDeg: (slot.rotationDeg || 0) - 90,
                            });
                          }}
                          className="cursor-pointer p-1 rounded-xs hover:bg-white/15"
                          title="Rotate 90° Left"
                        >
                          <RotateCcw className="w-3 h-3" />
                        </button>
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            onUpdateSlotGeometry(page.pageNumber, slot.slotId, {
                              rotationDeg: (slot.rotationDeg || 0) + 90,
                            });
                          }}
                          className="cursor-pointer p-1 rounded-xs hover:bg-white/15"
                          title="Rotate 90° Right"
                        >
                          <RotateCw className="w-3 h-3" />
                        </button>
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            onUpdateSlotGeometry(page.pageNumber, slot.slotId, {
                              slotStyle: slot.slotStyle === 'sticker-cutout' ? 'clean' : 'sticker-cutout',
                            });
                          }}
                          className={`cursor-pointer p-1 rounded-xs transition-colors flex items-center gap-0.5 text-[10px] font-semibold ${
                            slot.slotStyle === 'sticker-cutout'
                              ? 'bg-[#8F4832] text-white'
                              : 'hover:bg-white/15'
                          }`}
                          title="Toggle Background-Removed Cutout Sticker"
                        >
                          <Scissors className="w-3 h-3" />
                        </button>
                      </>
                    )}

                    {photo && onRemovePhotoFromSlot && (
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          onRemovePhotoFromSlot(page.pageNumber, slot.slotId);
                        }}
                        className="cursor-pointer p-1 rounded-xs hover:bg-white/15 text-[#EAE0D5]"
                        title="Empty this frame (keep photo in library)"
                      >
                        <X className="w-3 h-3" />
                      </button>
                    )}

                    {photo && onDeletePhotoFromAlbum && (
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          onDeletePhotoFromAlbum(photo.id);
                        }}
                        className="cursor-pointer p-1 rounded-xs bg-[#B93822] hover:bg-[#992916] text-white"
                        title="Delete image permanently from album"
                      >
                        <Trash2 className="w-3 h-3" />
                      </button>
                    )}
                  </div>

                  {/* Dimension pill */}
                  <div className="absolute bottom-1.5 left-1/2 -translate-x-1/2 bg-[#191816]/90 text-[#FBF9F5] text-[9px] font-mono px-1.5 py-0.5 rounded-xs shadow-xs pointer-events-none whitespace-nowrap">
                    {Math.round(geom.widthPercent)}% × {Math.round(geom.heightPercent)}%
                  </div>
                </>
              )}
            </div>
          );
        })}

        {/* Centered Page Number at Very Bottom */}
        <div className="absolute bottom-2 left-1/2 -translate-x-1/2 z-20 pointer-events-none">
          <span className="px-2.5 py-0.5 rounded-full bg-black/45 text-white/95 text-[10px] font-mono tracking-wider">
            {page.pageNumber}
          </span>
        </div>
      </div>
    </div>
  );
}
