'use client';

import React, { useRef, useState, useEffect } from 'react';
import Image from 'next/image';
import {
  ImagePlus,
  AlertTriangle,
} from 'lucide-react';
import { AlbumPage, LayoutSlot, CuratedPhotoItem, DestinationTheme } from '@/core/types';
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
        onUpdateSlotGeometry(page.pageNumber, activeInteraction.slotId, {
          xPercent: activeInteraction.currentGeometry.xPercent,
          yPercent: activeInteraction.currentGeometry.yPercent,
          widthPercent: activeInteraction.currentGeometry.widthPercent,
          heightPercent: activeInteraction.currentGeometry.heightPercent,
        });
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

  // Use one of the page's photos as a blurred full-bleed background (no white canvas)
  const bgPhoto = page.slots
    .map((s) => (s.assignedPhotoId ? photoMap.get(s.assignedPhotoId) : undefined))
    .find((p): p is CuratedPhotoItem => Boolean(p));

  const fallbackBg = page.pageBackgroundOverride || theme.palette?.accent || '#252320';
  const aspectRatio = formatSpec
    ? `${formatSpec.dimensions.widthInches} / ${formatSpec.dimensions.heightInches}`
    : '1 / 1';
  const vacantRegion = findVacantBackgroundRegion(page.slots);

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
        {/* Full-bleed Blurred Photo Background (No White Background / No Borders) */}
        {bgPhoto && (
          <div className="absolute inset-0 pointer-events-none overflow-hidden">
            <Image
              src={bgPhoto.previewUrl}
              alt=""
              fill
              sizes="50vw"
              className="object-cover scale-125 blur-2xl brightness-90 saturate-125"
            />
            <div className="absolute inset-0 bg-[#191816]/25" />
          </div>
        )}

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

        {/* AI Editorial Text placed inside Vacant Blurred Background Space */}
        {vacantRegion && (page.pageTitle || page.narrativeQuote) && (
          <div
            className={`absolute z-10 pointer-events-none flex flex-col justify-center px-2 ${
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
            {page.pageTitle && (
              <div className="text-[9px] sm:text-[10px] uppercase tracking-[0.22em] font-semibold text-[#EFE4D4] drop-shadow-sm leading-tight">
                {page.pageTitle}
              </div>
            )}
            {page.narrativeQuote && vacantRegion.heightPercent >= 10 && (
              <p className="mt-1 font-editorial-serif italic text-[11px] sm:text-xs text-white/95 drop-shadow-sm leading-snug line-clamp-3">
                {page.narrativeQuote}
              </p>
            )}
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

                  {/* Dimension pill */}
                  <div className="absolute -bottom-6 left-1/2 -translate-x-1/2 bg-[#191816] text-[#FBF9F5] text-[9px] font-mono px-1.5 py-0.5 rounded-xs shadow-xs pointer-events-none whitespace-nowrap">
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
