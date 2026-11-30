'use client';

import React, { useState, useEffect, useMemo, useRef } from 'react';
import {
  Printer,
  Download,
  AlertTriangle,
  CheckCircle2,
  X,
  FileText,
  Sliders,
  Loader2,
  ImagePlus,
  Trash2,
  ExternalLink,
} from 'lucide-react';
import { AlbumProject, CuratedPhotoItem } from '@/core/types';
import {
  AlbumFormatId,
  AlbumFormatSpecification,
  ExportMode,
  ExportValidationReport,
  PdfGenerationProgress,
  PrintExportJobConfig,
} from '@/core/types/export';
import {
  DEFAULT_PAPER_SPECIFICATION,
  STANDARD_ALBUM_FORMATS,
  generateAlbumPdf,
  getAlbumFormatSpec,
  validateAlbumForPrint,
} from '@/core/modules/printExportEngine';
import { selectBestCoverPhoto } from '@/core/modules/collageLayoutEngine/photoSelector';
import {
  getPhotoBlob,
  savePhotoBlob,
  getOrCreatePhotoObjectUrl,
} from '@/core/storage/photoBlobStore';
import { PageSizeSpreadPreview } from '@/components/PageSizeSpreadPreview';

interface PrintExportModalProps {
  isOpen: boolean;
  onClose: () => void;
  album: AlbumProject;
  photos: CuratedPhotoItem[];
  onUpdateCoverPhoto?: (coverPhotoId: string | undefined, addedPhoto?: CuratedPhotoItem) => void;
  onChangeFormatId?: (formatId: AlbumFormatId) => void;
}

export function PrintExportModal({
  isOpen,
  onClose,
  album,
  photos,
  onUpdateCoverPhoto,
  onChangeFormatId,
}: PrintExportModalProps) {
  const [selectedFormatId, setSelectedFormatId] = useState<AlbumFormatId>(
    album.formatId || 'a4-portrait'
  );
  const [exportMode, setExportMode] = useState<ExportMode>('print-ready');
  const [includeCropMarks, setIncludeCropMarks] = useState(false);
  const [includeBleed, setIncludeBleed] = useState(false);
  const [targetDpi, setTargetDpi] = useState(300);
  const [includeCoverPage, setIncludeCoverPage] = useState(true);
  const [selectedCoverId, setSelectedCoverId] = useState<string | undefined>(
    album.cover?.coverPhotoId
  );

  // Generation state
  const [isGenerating, setIsGenerating] = useState(false);
  const [progress, setProgress] = useState<PdfGenerationProgress | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [downloadUrl, setDownloadUrl] = useState<string | null>(null);
  const [generatedBytesCount, setGeneratedBytesCount] = useState<number>(0);

  const abortControllerRef = useRef<AbortController | null>(null);
  const coverInputRef = useRef<HTMLInputElement>(null);

  const formatSpec: AlbumFormatSpecification = useMemo(
    () => getAlbumFormatSpec(selectedFormatId),
    [selectedFormatId]
  );

  const photosMap = useMemo(() => {
    const map = new Map<string, CuratedPhotoItem>();
    for (const p of photos) {
      map.set(p.id, p);
    }
    return map;
  }, [photos]);

  const aiBestCover = useMemo(() => selectBestCoverPhoto(photos), [photos]);
  const coverPhoto = selectedCoverId ? photosMap.get(selectedCoverId) : aiBestCover ?? undefined;

  const validationReport: ExportValidationReport = useMemo(
    () =>
      validateAlbumForPrint(album, formatSpec, photosMap, {
        targetPpi: targetDpi,
      }),
    [album, formatSpec, photosMap, targetDpi]
  );

  useEffect(() => {
    return () => {
      if (downloadUrl) {
        URL.revokeObjectURL(downloadUrl);
      }
    };
  }, [downloadUrl]);

  if (!isOpen) return null;

  const pdfFileName = `${(album.title || 'Album').replace(/\s+/g, '_')}_${formatSpec.id}.pdf`;

  const triggerDownload = (url: string) => {
    const a = document.createElement('a');
    a.href = url;
    a.download = pdfFileName;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
  };

  const handleUploadCoverImage = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    const photoId = `photo-cover-${Date.now()}-${Math.random().toString(36).substring(2, 6)}`;
    await savePhotoBlob(photoId, album.id, file, file);
    const previewUrl = (await getOrCreatePhotoObjectUrl(photoId, false)) || URL.createObjectURL(file);

    const dims = await new Promise<{ w: number; h: number }>((resolve) => {
      const img = new Image();
      img.onload = () => resolve({ w: img.naturalWidth || 2400, h: img.naturalHeight || 1600 });
      img.onerror = () => resolve({ w: 2400, h: 1600 });
      img.src = previewUrl;
    });

    const newPhoto: CuratedPhotoItem = {
      id: photoId,
      fileName: file.name,
      originalFileName: file.name,
      fileSizeBytes: file.size,
      mimeType: file.type || 'image/jpeg',
      previewUrl,
      uploadedAt: new Date().toISOString(),
      exactHash: { method: 'SHA-256', hashHex: `cover-${photoId}`, byteSize: file.size },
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
    };

    setSelectedCoverId(photoId);
    setDownloadUrl(null);
    onUpdateCoverPhoto?.(photoId, newPhoto);
    if (coverInputRef.current) coverInputRef.current.value = '';
  };

  const handleCancelExport = () => {
    if (abortControllerRef.current) {
      abortControllerRef.current.abort();
      abortControllerRef.current = null;
    }
    setIsGenerating(false);
    setProgress(null);
  };

  const handleStartExport = async () => {
    setIsGenerating(true);
    setErrorMessage(null);
    if (downloadUrl) {
      URL.revokeObjectURL(downloadUrl);
      setDownloadUrl(null);
    }

    const controller = new AbortController();
    abortControllerRef.current = controller;

    const config: PrintExportJobConfig = {
      formatId: selectedFormatId,
      exportMode,
      targetDpi,
      colorProfile: 'sRGB',
      includeCropMarks: exportMode === 'print-ready' && includeCropMarks,
      includeBleedArea: exportMode === 'print-ready' && includeBleed,
      includeCoverPage,
      paperStock: DEFAULT_PAPER_SPECIFICATION,
    };

    const albumForExport: AlbumProject = {
      ...album,
      formatId: selectedFormatId,
      cover: {
        ...album.cover,
        coverPhotoId: selectedCoverId,
      },
    };

    try {
      const photoResolver = async (photoId: string) => {
        const localBlob = await getPhotoBlob(photoId);
        if (localBlob) {
          const buffer = await localBlob.arrayBuffer();
          return new Uint8Array(buffer);
        }

        const photo = photosMap.get(photoId);
        if (photo?.previewUrl) {
          try {
            const resp = await fetch(photo.previewUrl);
            if (resp.ok) {
              const buf = await resp.arrayBuffer();
              return new Uint8Array(buf);
            }
          } catch {
            // Fall through if network preview fails
          }
        }
        return null;
      };

      const pdfBytes = await generateAlbumPdf({
        album: albumForExport,
        format: formatSpec,
        config,
        photosMap,
        photoDataResolver: photoResolver,
        onProgress: setProgress,
        abortSignal: controller.signal,
      });

      setGeneratedBytesCount(pdfBytes.byteLength);
      const blob = new Blob([pdfBytes as unknown as BlobPart], { type: 'application/pdf' });
      const url = URL.createObjectURL(blob);
      setDownloadUrl(url);

      // Direct automatic download
      triggerDownload(url);
    } catch (err: unknown) {
      if (controller.signal.aborted) {
        setErrorMessage('Export was cancelled.');
      } else {
        console.error('PDF export error:', err);
        setErrorMessage((err as Error)?.message || 'Failed to generate PDF.');
      }
    } finally {
      setIsGenerating(false);
      abortControllerRef.current = null;
    }
  };

  const formattedFileSize = (bytes: number) => {
    if (bytes < 1024 * 1024) {
      return `${(bytes / 1024).toFixed(1)} KB`;
    }
    return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/60 flex items-center justify-center p-4 overflow-y-auto">
      <div className="bg-[#FAF8F5] border border-[#D5CCC0] rounded-sm max-w-3xl w-full shadow-2xl overflow-hidden flex flex-col my-6 max-h-[92vh]">
        {/* Header */}
        <div className="bg-[#FFFFFF] border-b border-[#E8E2D5] px-6 py-4 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-xs bg-[#F4EFEA] flex items-center justify-center text-[#8F4832]">
              <Printer className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-base font-serif font-semibold text-[#191816]">
                Download Printable PDF
              </h2>
              <p className="text-xs text-[#736B63]">
                {album.title} • {formatSpec.aspectRatioLabel} • Borderless Full-Bleed
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            disabled={isGenerating}
            className="cursor-pointer p-1.5 rounded-xs text-[#736B63] hover:text-[#191816]"
            title="Close"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Body */}
        <div className="p-6 overflow-y-auto space-y-5 flex-1 text-xs text-[#191816]">
          {/* Page Size Selector */}
          <div className="bg-[#FFFFFF] border border-[#E8E2D5] rounded-xs p-4 space-y-3">
            <div className="flex items-center justify-between flex-wrap gap-2">
              <span className="font-semibold uppercase tracking-wider text-[11px] text-[#5C564E] flex items-center gap-1.5">
                <Sliders className="w-3.5 h-3.5" /> Page Size (Images Resize Automatically)
              </span>
              <span className="font-mono text-[11px] text-[#736B63]">
                {formatSpec.dimensions.widthMm} × {formatSpec.dimensions.heightMm} mm
              </span>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
              {Object.values(STANDARD_ALBUM_FORMATS).map((fmt) => (
                <button
                  key={fmt.id}
                  type="button"
                  onClick={() => {
                    setSelectedFormatId(fmt.id);
                    setDownloadUrl(null);
                    onChangeFormatId?.(fmt.id);
                  }}
                  className={`cursor-pointer p-2.5 text-left rounded-xs border transition-colors ${
                    selectedFormatId === fmt.id
                      ? 'bg-[#191816] text-[#FBF9F5] border-[#191816]'
                      : 'bg-[#FAF8F5] text-[#191816] border-[#E8E2D5] hover:border-[#191816]'
                  }`}
                >
                  <div className="font-semibold truncate">{fmt.aspectRatioLabel}</div>
                  <div
                    className={`text-[10px] ${
                      selectedFormatId === fmt.id ? 'text-[#D5CCC0]' : 'text-[#736B63]'
                    }`}
                  >
                    {fmt.dimensions.widthMm} × {fmt.dimensions.heightMm} mm
                  </div>
                </button>
              ))}
            </div>

            <PageSizeSpreadPreview
              formatId={selectedFormatId}
              albumTitle={album.title}
              destination={album.destination}
              previewImageUrls={photos.slice(0, 3).map((p) => p.previewUrl)}
            />
          </div>

          {/* Optional Cover Page Image */}
          <div className="bg-[#FFFFFF] border border-[#E8E2D5] rounded-xs p-4 space-y-3">
            <div className="flex items-center justify-between">
              <label className="flex items-center gap-2 font-semibold uppercase tracking-wider text-[11px] text-[#5C564E] cursor-pointer">
                <input
                  type="checkbox"
                  checked={includeCoverPage}
                  onChange={(e) => {
                    setIncludeCoverPage(e.target.checked);
                    setDownloadUrl(null);
                  }}
                  className="accent-[#8F4832] w-3.5 h-3.5"
                />
                <span>Include Cover Page (Cover Image Optional)</span>
              </label>
            </div>

            {includeCoverPage && (
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pt-1">
                <div className="flex items-center gap-3">
                  {coverPhoto ? (
                    <>
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img
                        src={coverPhoto.previewUrl}
                        alt={coverPhoto.fileName}
                        className="w-12 h-12 object-cover rounded-xs"
                      />
                      <div>
                        <div className="font-medium text-[#191816] truncate max-w-[200px]">
                          {coverPhoto.fileName}
                        </div>
                        <div className="text-[11px] text-[#736B63]">
                          {selectedCoverId ? 'Custom cover image' : 'AI auto-selected best cover image'}
                        </div>
                      </div>
                    </>
                  ) : (
                    <div className="text-[11px] text-[#736B63]">
                      No cover photo selected — will use a blurred title cover.
                    </div>
                  )}
                </div>

                <div className="flex items-center gap-2 flex-wrap">
                  <input
                    ref={coverInputRef}
                    type="file"
                    accept="image/jpeg,image/png,image/webp"
                    onChange={handleUploadCoverImage}
                    className="hidden"
                    id="export-cover-upload"
                  />
                  <label
                    htmlFor="export-cover-upload"
                    className="cursor-pointer inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xs border border-[#D5CCC0] bg-[#FAF8F5] hover:border-[#191816] text-xs font-medium"
                  >
                    <ImagePlus className="w-3.5 h-3.5 text-[#8F4832]" />
                    <span>Upload Cover Photo</span>
                  </label>

                  {photos.length > 0 && (
                    <select
                      value={selectedCoverId || ''}
                      onChange={(e) => {
                        const val = e.target.value || undefined;
                        setSelectedCoverId(val);
                        setDownloadUrl(null);
                        onUpdateCoverPhoto?.(val);
                      }}
                      className="cursor-pointer bg-[#FAF8F5] border border-[#D5CCC0] rounded-xs px-2.5 py-1.5 text-xs max-w-[160px]"
                    >
                      <option value="">None (Optional)</option>
                      {photos.map((p) => (
                        <option key={p.id} value={p.id}>
                          {p.fileName}
                        </option>
                      ))}
                    </select>
                  )}

                  {selectedCoverId && (
                    <button
                      type="button"
                      onClick={() => {
                        setSelectedCoverId(undefined);
                        setDownloadUrl(null);
                        onUpdateCoverPhoto?.(undefined);
                      }}
                      className="cursor-pointer p-1.5 text-[#8F4832] hover:bg-[#FAF8F5] rounded-xs"
                      title="Remove cover image"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  )}
                </div>
              </div>
            )}
          </div>

          {/* Quality & Press Options */}
          <div className="bg-[#FFFFFF] border border-[#E8E2D5] rounded-xs p-4 space-y-3">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <button
                type="button"
                onClick={() => {
                  setExportMode('print-ready');
                  setTargetDpi(300);
                  setDownloadUrl(null);
                }}
                className={`cursor-pointer p-3 rounded-xs border text-left transition-colors ${
                  exportMode === 'print-ready'
                    ? 'bg-[#FAF8F5] border-[#8F4832]'
                    : 'bg-[#FFFFFF] border-[#E8E2D5]'
                }`}
              >
                <div className="font-semibold text-[#191816] flex items-center gap-1.5">
                  <Printer className="w-3.5 h-3.5 text-[#8F4832]" /> High-Quality Print (300 DPI)
                </div>
                <div className="text-[11px] text-[#736B63] mt-0.5">
                  Full-bleed borderless pages ready to print directly.
                </div>
              </button>

              <button
                type="button"
                onClick={() => {
                  setExportMode('digital-monograph');
                  setIncludeBleed(false);
                  setIncludeCropMarks(false);
                  setTargetDpi(150);
                  setDownloadUrl(null);
                }}
                className={`cursor-pointer p-3 rounded-xs border text-left transition-colors ${
                  exportMode === 'digital-monograph'
                    ? 'bg-[#FAF8F5] border-[#2E4C38]'
                    : 'bg-[#FFFFFF] border-[#E8E2D5]'
                }`}
              >
                <div className="font-semibold text-[#191816] flex items-center gap-1.5">
                  <FileText className="w-3.5 h-3.5 text-[#2E4C38]" /> Compact Sharing PDF (150 DPI)
                </div>
                <div className="text-[11px] text-[#736B63] mt-0.5">
                  Smaller file size for quick sharing and screen viewing.
                </div>
              </button>
            </div>

            {exportMode === 'print-ready' && (
              <div className="pt-2 border-t border-[#E8E2D5] flex items-center gap-5 flex-wrap text-[11px] text-[#5C564E]">
                <label className="flex items-center gap-1.5 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={includeBleed}
                    onChange={(e) => {
                      setIncludeBleed(e.target.checked);
                      setDownloadUrl(null);
                    }}
                    className="accent-[#8F4832]"
                  />
                  <span>Add commercial bleed (+3.175 mm)</span>
                </label>
                <label className="flex items-center gap-1.5 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={includeCropMarks}
                    onChange={(e) => {
                      setIncludeCropMarks(e.target.checked);
                      setDownloadUrl(null);
                    }}
                    className="accent-[#8F4832]"
                  />
                  <span>Add outer crop marks</span>
                </label>
              </div>
            )}
          </div>

          {/* Progress / Error / Download Ready */}
          {isGenerating && progress && (
            <div className="bg-[#FFFFFF] border border-[#8F4832]/30 p-4 rounded-xs space-y-2">
              <div className="flex items-center justify-between text-xs">
                <span className="font-medium text-[#191816] flex items-center gap-2">
                  <Loader2 className="w-3.5 h-3.5 animate-spin text-[#8F4832]" />
                  {progress.statusText}
                </span>
                <span className="font-mono font-semibold text-[#8F4832]">{progress.percent}%</span>
              </div>
              <div className="w-full h-1.5 bg-[#FAF8F5] rounded-full overflow-hidden border border-[#E8E2D5]">
                <div
                  className="h-full bg-[#8F4832] transition-all duration-200"
                  style={{ width: `${progress.percent}%` }}
                />
              </div>
            </div>
          )}

          {errorMessage && (
            <div className="flex items-center gap-2 text-[#8F4832] bg-[#8F4832]/10 border border-[#8F4832]/30 p-3 rounded-xs">
              <AlertTriangle className="w-4 h-4 shrink-0" />
              <span>{errorMessage}</span>
            </div>
          )}

          {downloadUrl && (
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-[#2E4C38]/10 border border-[#2E4C38]/30 p-3.5 rounded-xs text-[#2E4C38]">
              <div className="flex items-center gap-2">
                <CheckCircle2 className="w-5 h-5 shrink-0" />
                <div>
                  <span className="font-semibold block">PDF Downloaded ({formattedFileSize(generatedBytesCount)})</span>
                  <span className="text-[11px] text-[#2E4C38]/80">
                    Ready to print directly at {formatSpec.aspectRatioLabel}.
                  </span>
                </div>
              </div>
              <div className="flex items-center gap-2">
                <a
                  href={downloadUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="cursor-pointer px-3 py-2 rounded-xs border border-[#2E4C38] text-[#2E4C38] font-semibold hover:bg-[#2E4C38]/10 flex items-center gap-1.5 text-xs"
                >
                  <ExternalLink className="w-3.5 h-3.5" /> Open / Print
                </a>
                <a
                  href={downloadUrl}
                  download={pdfFileName}
                  className="cursor-pointer px-4 py-2 rounded-xs bg-[#2E4C38] text-[#FFFFFF] font-semibold hover:bg-[#1E3626] flex items-center gap-1.5 text-xs"
                >
                  <Download className="w-3.5 h-3.5" /> Download Again
                </a>
              </div>
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="bg-[#FFFFFF] border-t border-[#E8E2D5] px-6 py-4 flex items-center justify-between">
          <span className="text-[11px] text-[#736B63]">
            {validationReport.pageCount + (includeCoverPage ? 1 : 0)} total PDF pages
          </span>

          <div className="flex items-center gap-3">
            {isGenerating ? (
              <button
                onClick={handleCancelExport}
                className="cursor-pointer px-4 py-2 rounded-xs border border-[#D5CCC0] text-[#5C564E] text-xs font-semibold uppercase tracking-wider"
              >
                Cancel
              </button>
            ) : (
              <button
                onClick={onClose}
                className="cursor-pointer px-4 py-2 rounded-xs border border-[#D5CCC0] text-[#5C564E] text-xs font-semibold uppercase tracking-wider"
              >
                Close
              </button>
            )}

            <button
              onClick={handleStartExport}
              disabled={isGenerating}
              className="cursor-pointer px-5 py-2 rounded-xs bg-[#8F4832] hover:bg-[#723624] disabled:opacity-50 text-[#FFFFFF] font-semibold text-xs uppercase tracking-wider flex items-center gap-2 transition-colors"
            >
              {isGenerating ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" /> Generating PDF...
                </>
              ) : (
                <>
                  <Download className="w-4 h-4" /> Download Print PDF
                </>
              )}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
