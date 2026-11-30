'use client';

import React from 'react';
import { AlbumFormatId } from '@/core/types/export';
import { getAlbumFormatSpec } from '@/core/modules/printExportEngine';

interface PageSizeSpreadPreviewProps {
  formatId: AlbumFormatId;
  albumTitle?: string;
  destination?: string;
  previewImageUrls?: string[];
}

const DEFAULT_SAMPLE_IMAGES = [
  'https://images.unsplash.com/photo-1533105079780-92b9be482077?q=70&w=600&auto=format&fit=crop',
  'https://images.unsplash.com/photo-1516483638261-f4dbaf036963?q=70&w=600&auto=format&fit=crop',
  'https://images.unsplash.com/photo-1507525428034-b723cf961d3e?q=70&w=600&auto=format&fit=crop',
];

export function PageSizeSpreadPreview({
  formatId,
  albumTitle,
  destination,
  previewImageUrls,
}: PageSizeSpreadPreviewProps) {
  const format = getAlbumFormatSpec(formatId);
  const ratio = format.dimensions.widthInches / format.dimensions.heightInches;

  // Keep preview bounded cleanly in height while accurately reflecting width/height ratio
  const pageHeightPx = ratio > 1.15 ? 116 : 144;
  const pageWidthPx = Math.round(pageHeightPx * ratio);

  const imgA = previewImageUrls?.[0] || DEFAULT_SAMPLE_IMAGES[0];
  const imgB = previewImageUrls?.[1] || previewImageUrls?.[0] || DEFAULT_SAMPLE_IMAGES[1];
  const imgC = previewImageUrls?.[2] || previewImageUrls?.[0] || DEFAULT_SAMPLE_IMAGES[2];

  const displayTitle = (albumTitle || destination || 'Your Travel Story').trim();

  return (
    <div className="bg-[#EFE9E0] border border-[#DDD4C7] rounded-sm p-4 flex flex-col items-center gap-3">
      <div className="w-full flex items-center justify-between text-[11px]">
        <span className="font-semibold uppercase tracking-wider text-[#5C564E]">
          Live Page Preview — {format.aspectRatioLabel}
        </span>
        <span className="font-mono text-[#736B63]">
          {format.dimensions.widthMm} × {format.dimensions.heightMm} mm
        </span>
      </div>

      {/* Interactive Two-Page Book Spread */}
      <div className="flex items-center justify-center py-1">
        <div className="relative flex shadow-xl overflow-hidden transition-all duration-300">
          {/* LEFT PAGE: 3-photo story over blurred background */}
          <div
            className="relative overflow-hidden transition-all duration-300 bg-[#2B3A42]"
            style={{ width: `${pageWidthPx}px`, height: `${pageHeightPx}px` }}
          >
            {/* Blurred photo backdrop */}
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={imgA}
              alt=""
              className="absolute inset-0 w-full h-full object-cover blur-md scale-125 brightness-75"
            />
            <div className="absolute inset-0 bg-black/20" />

            {/* Vacant top AI text preview */}
            <div className="absolute top-[5%] left-[6%] right-[6%] text-center pointer-events-none">
              <div className="text-[7px] uppercase tracking-[0.2em] text-[#EFE4D4] font-semibold truncate">
                {displayTitle}
              </div>
            </div>

            {/* 3 crisp photos over blurred background */}
            <div
              className="absolute shadow-md overflow-hidden"
              style={{ left: '6%', top: '16%', width: '53%', height: '68%' }}
            >
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={imgA} alt="" className="w-full h-full object-cover" />
            </div>
            <div
              className="absolute shadow-md overflow-hidden"
              style={{ left: '62%', top: '16%', width: '32%', height: '32%' }}
            >
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={imgB} alt="" className="w-full h-full object-cover" />
            </div>
            <div
              className="absolute shadow-md overflow-hidden"
              style={{ left: '62%', top: '52%', width: '32%', height: '32%' }}
            >
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={imgC} alt="" className="w-full h-full object-cover" />
            </div>

            {/* Bottom centered page number */}
            <div className="absolute bottom-1.5 left-1/2 -translate-x-1/2">
              <span className="px-1.5 py-0.5 rounded-full bg-black/45 text-white text-[7px] font-mono">
                1
              </span>
            </div>
          </div>

          {/* Center Book Spine Shadow */}
          <div className="w-1.5 bg-gradient-to-r from-black/25 via-black/40 to-black/25 shrink-0 z-10" />

          {/* RIGHT PAGE: Hero card + polaroid sticker over blurred background */}
          <div
            className="relative overflow-hidden transition-all duration-300 bg-[#2B3A42]"
            style={{ width: `${pageWidthPx}px`, height: `${pageHeightPx}px` }}
          >
            {/* Blurred photo backdrop */}
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={imgB}
              alt=""
              className="absolute inset-0 w-full h-full object-cover blur-md scale-125 brightness-75"
            />
            <div className="absolute inset-0 bg-black/20" />

            {/* Crisp scenic frame */}
            <div
              className="absolute shadow-md overflow-hidden"
              style={{ left: '7%', top: '12%', width: '86%', height: '62%' }}
            >
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={imgB} alt="" className="w-full h-full object-cover" />
            </div>

            {/* Small die-cut / polaroid accent */}
            <div
              className="absolute bg-white p-0.5 pb-1.5 shadow-lg -rotate-3"
              style={{ left: '62%', top: '54%', width: '30%', height: '28%' }}
            >
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={imgC} alt="" className="w-full h-full object-cover" />
            </div>

            {/* Bottom AI quote hint */}
            <div className="absolute bottom-[13%] left-[8%] right-[38%]">
              <div className="text-[7px] italic font-editorial-serif text-white/90 truncate">
                Golden light along the coast...
              </div>
            </div>

            {/* Bottom centered page number */}
            <div className="absolute bottom-1.5 left-1/2 -translate-x-1/2">
              <span className="px-1.5 py-0.5 rounded-full bg-black/45 text-white text-[7px] font-mono">
                2
              </span>
            </div>
          </div>
        </div>
      </div>

      {/* Exact Physical Dimensions Footer */}
      <div className="flex items-center gap-3 text-[10px] text-[#5C564E] flex-wrap justify-center">
        <span>
          <strong>{format.name}</strong>
        </span>
        <span>•</span>
        <span className="font-mono">
          {format.dimensions.widthInches}&quot; × {format.dimensions.heightInches}&quot;
        </span>
        <span>•</span>
        <span className="font-mono text-[#2E4C38]">
          {format.dimensions.widthPixelsAt300Dpi} × {format.dimensions.heightPixelsAt300Dpi} px (300 DPI)
        </span>
      </div>
    </div>
  );
}
