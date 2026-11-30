'use client';

import React, { useState, useRef } from 'react';
import { useRouter } from 'next/navigation';
import { X, Sparkles, Calendar, MapPin, Book, Compass, Check, ArrowRight, ImagePlus, Trash2 } from 'lucide-react';
import { AlbumFormatId, CuratedPhotoItem, DestinationThemeId } from '@/core/types';
import { getAvailableThemes } from '@/core/modules/destinationThemeEngine';
import { STANDARD_ALBUM_FORMATS } from '@/core/modules/printExportEngine';
import { createProject } from '@/core/storage/projectStore';
import { savePhotoBlob, getOrCreatePhotoObjectUrl } from '@/core/storage/photoBlobStore';
import { PageSizeSpreadPreview } from '@/components/PageSizeSpreadPreview';

interface CreateAlbumModalProps {
  isOpen: boolean;
  onClose: () => void;
  initialThemeId?: DestinationThemeId | 'auto';
}

const QUICK_DESTINATIONS = [
  { name: 'Alibaug', state: 'Coastal Escape' },
  { name: 'Paris', state: 'Parisian Romance' },
  { name: 'Manali', state: 'Mountain Retreat' },
  { name: 'Jaipur', state: 'Heritage Journey' },
  { name: 'Amalfi Coast', state: 'Coastal Escape' },
  { name: 'Tokyo', state: 'Modern Minimalist' },
];

export function CreateAlbumModal({ isOpen, onClose, initialThemeId = 'auto' }: CreateAlbumModalProps) {
  const router = useRouter();

  const [title, setTitle] = useState('');
  const [destination, setDestination] = useState('');
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');
  const [themeMode, setThemeMode] = useState<'auto' | DestinationThemeId>(initialThemeId);
  const [formatId, setFormatId] = useState<AlbumFormatId>('a4-portrait');
  const [coverFile, setCoverFile] = useState<File | null>(null);
  const [coverPreviewUrl, setCoverPreviewUrl] = useState<string | null>(null);
  const coverInputRef = useRef<HTMLInputElement>(null);
  
  // Validation state
  const [errors, setErrors] = useState<{ title?: string; destination?: string }>({});
  const [isSubmitting, setIsSubmitting] = useState(false);

  if (!isOpen) return null;

  const availableThemes = getAvailableThemes();
  const formats = Object.values(STANDARD_ALBUM_FORMATS);

  const handleCoverFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (coverPreviewUrl) URL.revokeObjectURL(coverPreviewUrl);
    setCoverFile(file);
    setCoverPreviewUrl(URL.createObjectURL(file));
  };

  const handleClearCover = () => {
    if (coverPreviewUrl) URL.revokeObjectURL(coverPreviewUrl);
    setCoverFile(null);
    setCoverPreviewUrl(null);
    if (coverInputRef.current) coverInputRef.current.value = '';
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const newErrors: { title?: string; destination?: string } = {};

    if (!title.trim()) {
      newErrors.title = 'Please provide a title for your travel monograph';
    }
    if (!destination.trim()) {
      newErrors.destination = 'Please enter a destination or region';
    }

    if (Object.keys(newErrors).length > 0) {
      setErrors(newErrors);
      return;
    }

    setIsSubmitting(true);
    setErrors({});

    try {
      let coverPhotoId: string | undefined;
      const initialPhotos: CuratedPhotoItem[] = [];

      if (coverFile) {
        const photoId = `photo-cover-${Date.now()}-${Math.random().toString(36).substring(2, 6)}`;
        const tempProjId = `album-${Date.now()}`;
        await savePhotoBlob(photoId, tempProjId, coverFile, coverFile);
        const objectUrl = (await getOrCreatePhotoObjectUrl(photoId, false)) || URL.createObjectURL(coverFile);

        // Read natural dimensions
        const dims = await new Promise<{ w: number; h: number }>((resolve) => {
          const img = new Image();
          img.onload = () => resolve({ w: img.naturalWidth || 2400, h: img.naturalHeight || 1600 });
          img.onerror = () => resolve({ w: 2400, h: 1600 });
          img.src = objectUrl;
        });

        coverPhotoId = photoId;
        initialPhotos.push({
          id: photoId,
          fileName: coverFile.name,
          originalFileName: coverFile.name,
          fileSizeBytes: coverFile.size,
          mimeType: coverFile.type || 'image/jpeg',
          previewUrl: objectUrl,
          uploadedAt: new Date().toISOString(),
          exactHash: { method: 'SHA-256', hashHex: `cover-${photoId}`, byteSize: coverFile.size },
          quality: {
            width: dims.w,
            height: dims.h,
            aspectRatio: Number((dims.w / dims.h).toFixed(3)),
            megapixelCount: Number(((dims.w * dims.h) / 1_000_000).toFixed(1)),
            sharpnessScore: 90,
            exposureScore: 88,
            resolutionAdequacy: 'print-ready-300dpi',
            compositionScore: 88,
            overallQualityGrade: 'exhibition',
            qualityFlags: [],
          },
          curationDecision: {
            status: 'included',
            classification: 'unique',
            userOverride: false,
          },
          editorialRole: 'cover',
          blobStoredLocally: true,
        });
      }

      const project = createProject({
        title,
        destination,
        dates: {
          startDate: startDate || undefined,
          endDate: endDate || undefined,
        },
        themeId: themeMode,
        autoThemeEnabled: themeMode === 'auto',
        formatId,
        coverPhotoId,
        initialPhotos,
      });

      onClose();
      router.push(`/albums/${project.id}`);
    } catch (err) {
      console.error('Failed to create album project:', err);
      setIsSubmitting(false);
    }
  };

  const handleQuickDestinationSelect = (destName: string) => {
    setDestination(destName);
    if (!title) {
      setTitle(`Journey to ${destName}`);
    }
    if (errors.destination) {
      setErrors((prev) => ({ ...prev, destination: undefined }));
    }
  };

  return (
    <div className="fixed inset-0 z-50 overflow-y-auto bg-[#191816]/60 flex items-center justify-center p-4 sm:p-6">
      <div
        className="relative w-full max-w-2xl bg-[#FBF9F5] rounded-sm border border-[#E8E2D5] shadow-2xl transition-all max-h-[92vh] overflow-y-auto"
        role="dialog"
        aria-modal="true"
        aria-labelledby="modal-headline"
      >
        {/* Header Bar */}
        <div className="flex items-center justify-between border-b border-[#E8E2D5] px-6 py-5 bg-[#F7F4EE]">
          <div className="flex items-center gap-3">
            <div className="w-8 h-8 rounded-sm bg-[#191816] flex items-center justify-center text-[#FBF9F5]">
              <Book className="w-4 h-4 stroke-[1.5]" />
            </div>
            <div>
              <h2
                id="modal-headline"
                className="font-editorial-serif text-2xl font-semibold tracking-wide text-[#191816]"
              >
                Create Your Album Monograph
              </h2>
              <p className="text-xs text-[#736B63] tracking-wide mt-0.5">
                Establish the architectural foundation for your curated travel book
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="cursor-pointer p-2 text-[#736B63] hover:text-[#191816] hover:bg-[#EFE9E0] rounded-sm transition-colors"
            aria-label="Close dialog"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Modal Form */}
        <form onSubmit={handleSubmit} className="px-6 py-6 space-y-6">
          {/* Trip Title Field */}
          <div>
            <label className="block text-xs uppercase tracking-[0.15em] font-semibold text-[#5C564E] mb-2">
              Album Title <span className="text-[#8F4832]">*</span>
            </label>
            <input
              type="text"
              value={title}
              onChange={(e) => {
                setTitle(e.target.value);
                if (errors.title) setErrors((prev) => ({ ...prev, title: undefined }));
              }}
              placeholder="e.g. Summer Along the Cliffside"
              className={`w-full px-4 py-3 bg-[#FFFFFF] border rounded-sm text-sm text-[#191816] placeholder-[#A0988E] focus:outline-hidden transition-colors ${
                errors.title ? 'border-[#8F4832] focus:border-[#8F4832]' : 'border-[#D5CCC0] focus:border-[#191816]'
              }`}
            />
            {errors.title && (
              <p className="mt-1.5 text-xs text-[#8F4832] font-medium">{errors.title}</p>
            )}
          </div>

          {/* Destination & Quick Chips */}
          <div>
            <div className="flex items-center justify-between mb-2">
              <label className="text-xs uppercase tracking-[0.15em] font-semibold text-[#5C564E] flex items-center gap-1.5">
                <MapPin className="w-3.5 h-3.5 text-[#8F877E]" /> Destination / Region{' '}
                <span className="text-[#8F4832]">*</span>
              </label>
              <span className="text-[11px] text-[#736B63]">Informs typography & palette</span>
            </div>
            <input
              type="text"
              value={destination}
              onChange={(e) => {
                setDestination(e.target.value);
                if (errors.destination) setErrors((prev) => ({ ...prev, destination: undefined }));
              }}
              placeholder="e.g. Alibaug, Paris, Manali, Jaipur..."
              className={`w-full px-4 py-3 bg-[#FFFFFF] border rounded-sm text-sm text-[#191816] placeholder-[#A0988E] focus:outline-hidden transition-colors ${
                errors.destination ? 'border-[#8F4832] focus:border-[#8F4832]' : 'border-[#D5CCC0] focus:border-[#191816]'
              }`}
            />
            {errors.destination && (
              <p className="mt-1.5 text-xs text-[#8F4832] font-medium">{errors.destination}</p>
            )}

            {/* Quick Destination Suggestions */}
            <div className="mt-2.5 flex flex-wrap items-center gap-1.5">
              <span className="text-[11px] text-[#736B63] mr-1">Quick Select:</span>
              {QUICK_DESTINATIONS.map((q) => (
                <button
                  key={q.name}
                  type="button"
                  onClick={() => handleQuickDestinationSelect(q.name)}
                  className={`cursor-pointer px-2.5 py-1 text-xs rounded-sm border transition-colors ${
                    destination.toLowerCase() === q.name.toLowerCase()
                      ? 'bg-[#191816] text-[#FBF9F5] border-[#191816]'
                      : 'bg-[#F4EFEA] text-[#5C564E] border-[#E5DDD0] hover:border-[#191816] hover:text-[#191816]'
                  }`}
                >
                  {q.name}
                </button>
              ))}
            </div>
          </div>

          {/* Travel Dates (Optional) */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs uppercase tracking-[0.15em] font-semibold text-[#5C564E] mb-2 flex items-center gap-1.5">
                <Calendar className="w-3.5 h-3.5 text-[#8F877E]" /> Start Date (Optional)
              </label>
              <input
                type="date"
                value={startDate}
                onChange={(e) => setStartDate(e.target.value)}
                className="w-full px-4 py-2.5 bg-[#FFFFFF] border border-[#D5CCC0] rounded-sm text-xs text-[#191816] focus:outline-hidden focus:border-[#191816]"
              />
            </div>
            <div>
              <label className="block text-xs uppercase tracking-[0.15em] font-semibold text-[#5C564E] mb-2 flex items-center gap-1.5">
                <Calendar className="w-3.5 h-3.5 text-[#8F877E]" /> End Date (Optional)
              </label>
              <input
                type="date"
                value={endDate}
                onChange={(e) => setEndDate(e.target.value)}
                className="w-full px-4 py-2.5 bg-[#FFFFFF] border border-[#D5CCC0] rounded-sm text-xs text-[#191816] focus:outline-hidden focus:border-[#191816]"
              />
            </div>
          </div>

          {/* Destination Theme Selection */}
          <div>
            <div className="flex items-center justify-between mb-2">
              <label className="text-xs uppercase tracking-[0.15em] font-semibold text-[#5C564E] flex items-center gap-1.5">
                <Compass className="w-3.5 h-3.5 text-[#8F877E]" /> Destination Theme Strategy
              </label>
              <span className="text-[11px] text-[#2B5B75] font-medium flex items-center gap-1">
                <Sparkles className="w-3 h-3" /> Adaptive Engine
              </span>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
              {/* Auto Option */}
              <button
                type="button"
                onClick={() => setThemeMode('auto')}
                className={`cursor-pointer p-3 text-left rounded-sm border transition-all ${
                  themeMode === 'auto'
                    ? 'border-[#191816] bg-[#FFFFFF] ring-1 ring-[#191816] shadow-xs'
                    : 'border-[#E5DDD0] bg-[#F7F4EE] hover:bg-[#FFFFFF]'
                }`}
              >
                <div className="flex items-center justify-between">
                  <span className="text-xs font-semibold text-[#191816]">Automatic AI</span>
                  {themeMode === 'auto' && <Check className="w-3.5 h-3.5 text-[#191816]" />}
                </div>
                <p className="text-[11px] text-[#736B63] mt-1 leading-snug">
                  Infers palette and serif rules from destination & photos
                </p>
              </button>

              {/* Archetype options */}
              {availableThemes.slice(0, 5).map((t) => (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => setThemeMode(t.id)}
                  className={`cursor-pointer p-3 text-left rounded-sm border transition-all ${
                    themeMode === t.id
                      ? 'border-[#191816] bg-[#FFFFFF] ring-1 ring-[#191816] shadow-xs'
                      : 'border-[#E5DDD0] bg-[#F7F4EE] hover:bg-[#FFFFFF]'
                  }`}
                >
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-semibold text-[#191816] truncate">{t.name}</span>
                    {themeMode === t.id && <Check className="w-3.5 h-3.5 text-[#191816]" />}
                  </div>
                  <div className="flex items-center gap-1.5 mt-2">
                    <span
                      className="w-3 h-3 rounded-full border border-black/10 inline-block"
                      style={{ backgroundColor: t.palette.accent }}
                    />
                    <span
                      className="w-3 h-3 rounded-full border border-black/10 inline-block"
                      style={{ backgroundColor: t.palette.backgroundSubtle }}
                    />
                    <span className="text-[10px] text-[#736B63] truncate">
                      {t.destinationArchetype}
                    </span>
                  </div>
                </button>
              ))}
            </div>
          </div>

          {/* Optional Cover Image */}
          <div>
            <div className="flex items-center justify-between mb-2">
              <label className="text-xs uppercase tracking-[0.15em] font-semibold text-[#5C564E] flex items-center gap-1.5">
                <ImagePlus className="w-3.5 h-3.5 text-[#8F877E]" /> Cover Page Image (Optional)
              </label>
              <span className="text-[11px] text-[#736B63]">You can skip or change this later</span>
            </div>
            <input
              ref={coverInputRef}
              type="file"
              accept="image/jpeg,image/png,image/webp"
              onChange={handleCoverFileChange}
              className="hidden"
              id="create-album-cover-input"
            />
            {coverPreviewUrl ? (
              <div className="flex items-center gap-4 p-3 bg-[#FFFFFF] border border-[#D5CCC0] rounded-sm">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={coverPreviewUrl}
                  alt="Cover preview"
                  className="w-16 h-16 object-cover rounded-xs shrink-0"
                />
                <div className="flex-1 min-w-0">
                  <div className="text-xs font-medium text-[#191816] truncate">
                    {coverFile?.name}
                  </div>
                  <div className="text-[11px] text-[#736B63]">
                    Will be used full-bleed on the cover page
                  </div>
                </div>
                <button
                  type="button"
                  onClick={handleClearCover}
                  className="cursor-pointer p-1.5 text-[#8F4832] hover:bg-[#FAF8F5] rounded-xs"
                  title="Remove cover image"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>
            ) : (
              <label
                htmlFor="create-album-cover-input"
                className="cursor-pointer flex items-center justify-center gap-2 p-3 border border-dashed border-[#D5CCC0] bg-[#FFFFFF] hover:border-[#191816] rounded-sm text-xs text-[#5C564E] transition-colors"
              >
                <ImagePlus className="w-4 h-4 text-[#8F4832]" />
                <span>Upload an optional cover image (or skip for title cover)</span>
              </label>
            )}
          </div>

          {/* Physical Print Format */}
          <div>
            <div className="flex items-center justify-between mb-2">
              <label className="text-xs uppercase tracking-[0.15em] font-semibold text-[#5C564E] flex items-center gap-1.5">
                <Book className="w-3.5 h-3.5 text-[#8F877E]" /> Page Size (300 DPI)
              </label>
              <span className="text-[11px] text-[#736B63]">Images resize automatically</span>
            </div>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
              {formats.map((fmt) => (
                <button
                  key={fmt.id}
                  type="button"
                  onClick={() => setFormatId(fmt.id)}
                  className={`cursor-pointer p-2.5 text-left rounded-sm border transition-all ${
                    formatId === fmt.id
                      ? 'border-[#191816] bg-[#FFFFFF] ring-1 ring-[#191816] shadow-xs'
                      : 'border-[#E5DDD0] bg-[#F7F4EE] hover:bg-[#FFFFFF]'
                  }`}
                >
                  <div className="text-xs font-semibold text-[#191816] truncate">{fmt.aspectRatioLabel}</div>
                  <div className="text-[10px] text-[#736B63]">
                    {fmt.dimensions.widthMm} × {fmt.dimensions.heightMm} mm
                  </div>
                </button>
              ))}
            </div>

            <div className="mt-3">
              <PageSizeSpreadPreview
                formatId={formatId}
                albumTitle={title}
                destination={destination}
                previewImageUrls={coverPreviewUrl ? [coverPreviewUrl] : undefined}
              />
            </div>
          </div>

          {/* Actions */}
          <div className="border-t border-[#E8E2D5] pt-5 flex items-center justify-between">
            <button
              type="button"
              onClick={onClose}
              className="cursor-pointer text-xs uppercase tracking-[0.1em] text-[#736B63] hover:text-[#191816] font-medium"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={isSubmitting}
              className="cursor-pointer inline-flex items-center gap-2 px-6 py-3 rounded-sm bg-[#191816] text-[#FBF9F5] text-xs font-semibold tracking-[0.12em] uppercase hover:bg-[#8F4832] transition-colors shadow-xs disabled:opacity-50"
            >
              <span>{isSubmitting ? 'Initializing Album...' : 'Create Album Workspace'}</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
