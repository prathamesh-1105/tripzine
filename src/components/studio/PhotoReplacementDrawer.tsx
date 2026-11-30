'use client';

import React, { useState } from 'react';
import Image from 'next/image';
import { X, Search, Check, Sparkles } from 'lucide-react';
import { CuratedPhotoItem } from '@/core/types';

interface PhotoReplacementDrawerProps {
  isOpen: boolean;
  photos: CuratedPhotoItem[];
  currentlyAssignedPhotoId?: string;
  onClose: () => void;
  onSelectPhoto: (photoId: string) => void;
}

export function PhotoReplacementDrawer({
  isOpen,
  photos,
  currentlyAssignedPhotoId,
  onClose,
  onSelectPhoto,
}: PhotoReplacementDrawerProps) {
  const [search, setSearch] = useState('');
  const [filterRole, setFilterRole] = useState<'all' | 'heroes' | 'landscapes' | 'portraits' | 'details'>('all');

  if (!isOpen) return null;

  const filteredPhotos = photos.filter((photo) => {
    if (search.trim()) {
      if (!photo.fileName.toLowerCase().includes(search.toLowerCase().trim())) {
        return false;
      }
    }

    const role = photo.editorialRole || photo.recommendation?.recommendedRole;
    const st = photo.scene?.sceneType;

    if (filterRole === 'heroes') {
      return role === 'cover' || role === 'opening-hero';
    }
    if (filterRole === 'portraits') {
      return role === 'portrait-focused' || st === 'portrait' || st === 'group';
    }
    if (filterRole === 'landscapes') {
      return role === 'landscape-panoramic' || st === 'landscape' || st === 'coastal' || st === 'mountain';
    }
    if (filterRole === 'details') {
      return role === 'supporting-detail' || st === 'food-dining' || st === 'urban-architecture' || st === 'street-life' || st === 'macro-detail';
    }

    return true;
  });

  return (
    <div className="fixed inset-0 z-50 overflow-y-auto bg-[#191816]/75 backdrop-blur-xs flex items-center justify-center p-4 sm:p-6">
      <div
        className="relative w-full max-w-3xl bg-[#FBF9F5] rounded-sm border border-[#E8E2D5] shadow-2xl overflow-hidden flex flex-col max-h-[85vh]"
        role="dialog"
        aria-modal="true"
      >
        {/* Header */}
        <div className="flex items-center justify-between border-b border-[#E8E2D5] px-6 py-4 bg-[#F7F4EE] shrink-0">
          <div>
            <h3 className="font-editorial-serif text-lg font-semibold text-[#191816]">
              Select Replacement Photograph
            </h3>
            <p className="text-xs text-[#736B63] mt-0.5">
              Choose an active library photo to place into the selected frame.
            </p>
          </div>
          <button
            onClick={onClose}
            className="cursor-pointer p-1 text-[#736B63] hover:text-[#191816] rounded-xs hover:bg-[#EFE9E0] transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Toolbar: Search & Role Filters */}
        <div className="p-4 border-b border-[#E8E2D5] bg-[#FFFFFF] space-y-3 shrink-0">
          <div className="relative">
            <Search className="w-3.5 h-3.5 absolute left-3 top-1/2 -translate-y-1/2 text-[#8F877E]" />
            <input
              type="text"
              placeholder="Search by filename..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="w-full pl-9 pr-3 py-1.5 bg-[#FAF8F5] border border-[#D5CCC0] rounded-xs text-xs text-[#191816] focus:outline-hidden focus:border-[#191816]"
            />
          </div>

          <div className="flex items-center gap-1.5 flex-wrap text-xs">
            {(['all', 'heroes', 'landscapes', 'portraits', 'details'] as const).map((cat) => (
              <button
                key={cat}
                onClick={() => setFilterRole(cat)}
                className={`cursor-pointer px-2.5 py-1 rounded-full text-[11px] font-semibold tracking-wide transition-colors capitalize ${
                  filterRole === cat
                    ? 'bg-[#191816] text-[#FBF9F5]'
                    : 'bg-[#F4EFEA] text-[#5C564E] hover:text-[#191816]'
                }`}
              >
                {cat}
              </button>
            ))}
          </div>
        </div>

        {/* Photo Grid */}
        <div className="overflow-y-auto p-4 grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-4">
          {filteredPhotos.map((photo) => {
            const isCurrent = photo.id === currentlyAssignedPhotoId;
            const rec = photo.recommendation;

            return (
              <div
                key={photo.id}
                onClick={() => {
                  onSelectPhoto(photo.id);
                  onClose();
                }}
                className={`cursor-pointer group relative bg-[#FFFFFF] border rounded-xs overflow-hidden flex flex-col justify-between transition-all hover:border-[#8F4832] ${
                  isCurrent ? 'ring-2 ring-[#8F4832] border-[#8F4832]' : 'border-[#E8E2D5]'
                }`}
              >
                <div className="relative aspect-[4/3] bg-[#EAE5DE] overflow-hidden">
                  <Image
                    src={photo.previewUrl}
                    alt={photo.fileName}
                    fill
                    className="object-cover group-hover:scale-103 transition-transform"
                    sizes="25vw"
                  />

                  {/* Badges */}
                  <div className="absolute top-1.5 right-1.5 flex flex-col items-end gap-1">
                    {photo.quality && (
                      <span className="text-[8px] uppercase font-bold bg-[#2E4C38] text-white px-1.5 py-0.5 rounded-xs">
                        {photo.quality.effectivePrintPpi || 300} PPI
                      </span>
                    )}
                    {rec && (
                      <span className="text-[8px] uppercase font-semibold bg-[#3A506B] text-white px-1.5 py-0.5 rounded-xs flex items-center gap-0.5">
                        <Sparkles className="w-2 h-2" />
                        {rec.recommendedRole.replace('-', ' ')}
                      </span>
                    )}
                  </div>

                  {isCurrent && (
                    <div className="absolute inset-0 bg-black/40 flex items-center justify-center text-white">
                      <span className="bg-[#8F4832] text-[10px] font-semibold px-2 py-1 rounded-xs flex items-center gap-1">
                        <Check className="w-3 h-3" /> Current
                      </span>
                    </div>
                  )}
                </div>

                <div className="p-2 space-y-0.5">
                  <p className="font-mono text-[10px] font-semibold text-[#191816] truncate">
                    {photo.fileName}
                  </p>
                  <p className="text-[9px] text-[#736B63]">
                    {photo.quality?.width || 0} × {photo.quality?.height || 0} px
                  </p>
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}
