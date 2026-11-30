'use client';

import React from 'react';
import Image from 'next/image';
import { Plus, ArrowLeft, ArrowRight, BookOpen } from 'lucide-react';
import { PageSpread, DestinationTheme, CuratedPhotoItem } from '@/core/types';
import { AlbumFormatSpecification } from '@/core/types/export';

interface StudioPageFilmstripProps {
  spreads: PageSpread[];
  currentSpreadIndex: number;
  theme: DestinationTheme;
  photoMap?: Map<string, CuratedPhotoItem>;
  formatSpec?: AlbumFormatSpecification;
  onSelectSpread: (spreadIndex: number) => void;
  onMoveSpread: (fromIndex: number, toIndex: number) => void;
  onAddSpread: () => void;
}

export function StudioPageFilmstrip({
  spreads,
  currentSpreadIndex,
  theme,
  photoMap,
  formatSpec,
  onSelectSpread,
  onMoveSpread,
  onAddSpread,
}: StudioPageFilmstripProps) {
  const pageRatio = formatSpec
    ? formatSpec.dimensions.widthInches / formatSpec.dimensions.heightInches
    : 1;
  const thumbWidthPx = Math.round(Math.max(40, Math.min(72, 56 * pageRatio)));

  return (
    <div className="bg-[#FAF8F5] border-t border-[#E8E2D5] px-4 py-3 shrink-0 flex items-center gap-3 overflow-x-auto select-none">
      <div className="flex items-center gap-1.5 text-[10px] uppercase font-bold tracking-wider text-[#8F877E] shrink-0 pr-2 border-r border-[#E8E2D5]">
        <BookOpen className="w-3.5 h-3.5 text-[#8F4832]" />
        <span>Folio Ribbon</span>
      </div>

      <div className="flex items-center gap-3">
        {spreads.map((spread, index) => {
          const isActive = index === currentSpreadIndex;
          const totalSlotsCount = spread.leftPage.slots.length + spread.rightPage.slots.length;
          const hasUserCustom = spread.leftPage.userCustomized || spread.rightPage.userCustomized;

          const leftBgPhoto =
            (spread.leftPage.backgroundPhotoId && photoMap
              ? photoMap.get(spread.leftPage.backgroundPhotoId)
              : undefined) ||
            spread.leftPage.slots
              .map((s) => (s.assignedPhotoId && photoMap ? photoMap.get(s.assignedPhotoId) : undefined))
              .find(Boolean);
          const rightBgPhoto =
            (spread.rightPage.backgroundPhotoId && photoMap
              ? photoMap.get(spread.rightPage.backgroundPhotoId)
              : undefined) ||
            spread.rightPage.slots
              .map((s) => (s.assignedPhotoId && photoMap ? photoMap.get(s.assignedPhotoId) : undefined))
              .find(Boolean);

          return (
            <div
              key={spread.spreadIndex}
              onClick={() => onSelectSpread(index)}
              title={`Spread ${index + 1} (${totalSlotsCount} frame${totalSlotsCount === 1 ? '' : 's'})`}
              className={`cursor-pointer group relative flex flex-col items-center shrink-0 p-1.5 rounded-sm border transition-all ${
                isActive
                  ? 'bg-[#FFFFFF] border-[#191816] shadow-sm ring-1 ring-[#191816]'
                  : 'bg-[#F4EFEA] border-[#D5CCC0] hover:border-[#8F4832]'
              }`}
            >
              {/* Mini Two-Page Thumbnail Representation */}
              <div
                className="h-14 rounded-xs flex overflow-hidden shadow-2xs relative"
                style={{ width: `${thumbWidthPx * 2}px` }}
              >
                {/* Left Mini Page */}
                <div
                  className="flex-1 flex flex-col justify-center items-center relative overflow-hidden"
                  style={{
                    backgroundColor: spread.leftPage.pageBackgroundOverride || theme.palette?.accent || '#252320',
                  }}
                >
                  {leftBgPhoto && (
                    <Image
                      src={leftBgPhoto.previewUrl}
                      alt=""
                      fill
                      sizes="80px"
                      className={
                        spread.leftPage.backgroundMode === 'full-bleed-hero'
                          ? 'object-cover'
                          : 'object-cover blur-xs brightness-75 scale-110'
                      }
                    />
                  )}
                </div>

                {/* Right Mini Page */}
                <div
                  className="flex-1 flex flex-col justify-center items-center relative overflow-hidden"
                  style={{
                    backgroundColor: spread.rightPage.pageBackgroundOverride || theme.palette?.accent || '#252320',
                  }}
                >
                  {rightBgPhoto && (
                    <Image
                      src={rightBgPhoto.previewUrl}
                      alt=""
                      fill
                      sizes="80px"
                      className={
                        spread.rightPage.backgroundMode === 'full-bleed-hero'
                          ? 'object-cover'
                          : 'object-cover blur-xs brightness-75 scale-110'
                      }
                    />
                  )}
                </div>

                {/* Spine Center Line */}
                <div className="absolute left-1/2 top-0 bottom-0 w-px bg-black/15 -translate-x-1/2 pointer-events-none" />

                {/* Opening Spread Tag */}
                {spread.isCoverSpread && (
                  <span className="absolute top-0.5 left-0.5 bg-[#8F4832] text-white text-[7px] font-bold px-1 rounded-xs uppercase">
                    Cover
                  </span>
                )}

                {/* Custom Edit Tag */}
                {hasUserCustom && (
                  <span
                    className="absolute top-0.5 right-0.5 w-1.5 h-1.5 rounded-full bg-[#8F4832]"
                    title="Contains user-authored adjustments"
                  />
                )}
              </div>

              {/* Spread Folio Labels & Reorder Controls */}
              <div className="w-full flex items-center justify-between mt-1 text-[10px] text-[#736B63]">
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    if (index > 0) onMoveSpread(index, index - 1);
                  }}
                  disabled={index === 0}
                  className="cursor-pointer opacity-0 group-hover:opacity-100 disabled:opacity-0 hover:text-[#191816]"
                  title="Move spread left"
                >
                  <ArrowLeft className="w-2.5 h-2.5" />
                </button>

                <span className="font-mono font-medium">
                  {spread.leftPage.pageNumber}-{spread.rightPage.pageNumber}
                </span>

                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    if (index < spreads.length - 1) onMoveSpread(index, index + 1);
                  }}
                  disabled={index === spreads.length - 1}
                  className="cursor-pointer opacity-0 group-hover:opacity-100 disabled:opacity-0 hover:text-[#191816]"
                  title="Move spread right"
                >
                  <ArrowRight className="w-2.5 h-2.5" />
                </button>
              </div>
            </div>
          );
        })}

        {/* Add Spread Button at End */}
        <button
          onClick={onAddSpread}
          className="cursor-pointer flex flex-col items-center justify-center w-24 h-20 border border-dashed border-[#D5CCC0] rounded-sm bg-[#FFFFFF] hover:bg-[#F4EFEA] hover:border-[#8F4832] text-[#8F4832] transition-colors shrink-0"
        >
          <Plus className="w-4 h-4 mb-1" />
          <span className="text-[10px] uppercase font-bold tracking-wider">Add Spread</span>
        </button>
      </div>
    </div>
  );
}
