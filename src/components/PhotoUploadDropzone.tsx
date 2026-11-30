'use client';

import React, { useState, useRef } from 'react';
import {
  UploadCloud,
  AlertCircle,
  X,
  CheckCircle2,
  ShieldCheck,
  FileCheck,
  FolderOpen,
  Images,
  Layers,
} from 'lucide-react';
import { AlbumProject } from '@/core/types';
import {
  ingestPhotosIntoAlbum,
  FileValidationError,
  IngestionProgress,
  MAX_ALBUM_PHOTOS,
} from '@/core/modules/photoIngestion';
import { saveProject } from '@/core/storage/projectStore';

interface PhotoUploadDropzoneProps {
  project: AlbumProject;
  onPhotosIngested: (updatedProject: AlbumProject) => void;
}

export function PhotoUploadDropzone({ project, onPhotosIngested }: PhotoUploadDropzoneProps) {
  const [isDragging, setIsDragging] = useState(false);
  const [isProcessing, setIsProcessing] = useState(false);
  const [progress, setProgress] = useState<IngestionProgress | null>(null);
  const [errors, setErrors] = useState<FileValidationError[]>([]);
  const [summaryMessage, setSummaryMessage] = useState<string | null>(null);
  const [queueMode, setQueueMode] = useState(false);
  const [queuedFiles, setQueuedFiles] = useState<File[]>([]);
  const abortControllerRef = useRef<AbortController | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const folderInputRef = useRef<HTMLInputElement>(null);

  const handleFiles = async (fileList: FileList | File[], forceUploadNow: boolean = false) => {
    const incoming = Array.from(fileList).filter((f) =>
      f.type.startsWith('image/') || /\.(jpe?g|png|webp|gif|bmp|avif|heic|heif)$/i.test(f.name)
    );
    const files = incoming.length > 0 ? incoming : Array.from(fileList);
    if (files.length === 0) return;

    // On devices/WebViews that force single-file picking, Queue Mode lets the user stage picks quickly
    if (queueMode && !forceUploadNow) {
      setQueuedFiles((prev) => [...prev, ...files].slice(0, MAX_ALBUM_PHOTOS));
      if (fileInputRef.current) fileInputRef.current.value = '';
      if (folderInputRef.current) folderInputRef.current.value = '';
      return;
    }

    setIsProcessing(true);
    setErrors([]);
    setSummaryMessage(null);

    const controller = new AbortController();
    abortControllerRef.current = controller;

    try {
      const result = await ingestPhotosIntoAlbum(files, project, {
        concurrency: 8,
        abortSignal: controller.signal,
        onProgress: (p) => setProgress(p),
      });

      if (result.errors.length > 0) {
        setErrors(result.errors);
      }

      saveProject(result.updatedProject);
      onPhotosIngested(result.updatedProject);

      const addedCount = result.ingestedPhotos.length;
      const dupCount = result.exactDuplicatesCount;
      const similarCount = result.likelyVisualDuplicatesCount + result.similarPhotosCount;

      let msg = `Successfully added ${addedCount} photograph${addedCount === 1 ? '' : 's'} & placed all unique shots in Studio.`;
      if (dupCount > 0) {
        msg += ` ${dupCount} exact duplicate${dupCount === 1 ? '' : 's'} skipped.`;
      }
      if (similarCount > 0) {
        msg += ` ${similarCount} similar burst photo${similarCount === 1 ? '' : 's'} grouped for review.`;
      }
      setSummaryMessage(msg);
      if (forceUploadNow) {
        setQueuedFiles([]);
      }
    } catch (err: unknown) {
      console.error('Batch upload error:', err);
    } finally {
      setIsProcessing(false);
      setProgress(null);
      abortControllerRef.current = null;
      if (fileInputRef.current) {
        fileInputRef.current.value = '';
      }
      if (folderInputRef.current) {
        folderInputRef.current.value = '';
      }
    }
  };

  const handlePaste = (e: React.ClipboardEvent) => {
    if (e.clipboardData?.files && e.clipboardData.files.length > 0) {
      e.preventDefault();
      handleFiles(e.clipboardData.files);
    }
  };

  const handleCancel = () => {
    if (abortControllerRef.current) {
      abortControllerRef.current.abort();
      setIsProcessing(false);
      setProgress(null);
    }
  };

  const onDragOver = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(true);
  };

  const onDragLeave = () => {
    setIsDragging(false);
  };

  const onDrop = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(false);
    if (e.dataTransfer.files) {
      handleFiles(e.dataTransfer.files);
    }
  };

  return (
    <div className="space-y-4">
      {/* Drag & Drop Canvas Box */}
      <div
        onDragOver={onDragOver}
        onDragLeave={onDragLeave}
        onDrop={onDrop}
        onPaste={handlePaste}
        tabIndex={0}
        className={`relative border-2 border-dashed rounded-sm p-7 text-center transition-all focus:outline-hidden focus:border-[#191816] ${
          isDragging
            ? 'border-[#8F4832] bg-[#F7F2EC] scale-[1.005]'
            : 'border-[#D5CCC0] bg-[#FFFFFF] hover:border-[#191816]'
        }`}
      >
        {/* Broad image/* accept triggers native multi-select photo gallery on Android/iOS/desktop */}
        <input
          ref={fileInputRef}
          type="file"
          multiple
          accept="image/*"
          onChange={(e) => e.target.files && handleFiles(e.target.files)}
          className="hidden"
          id="photo-batch-input"
          disabled={isProcessing}
        />

        {/* Folder selection input for fast bulk import of hundreds or thousands of photos */}
        <input
          ref={folderInputRef}
          type="file"
          multiple
          accept="image/*"
          {...({ webkitdirectory: '', directory: '' } as React.InputHTMLAttributes<HTMLInputElement>)}
          onChange={(e) => e.target.files && handleFiles(e.target.files)}
          className="hidden"
          id="photo-folder-input"
          disabled={isProcessing}
        />

        <div className="max-w-xl mx-auto space-y-3">
          <div className="w-12 h-12 rounded-full bg-[#F4EFEA] text-[#8F4832] flex items-center justify-center mx-auto transition-transform group-hover:scale-105">
            <UploadCloud className="w-6 h-6 stroke-[1.5]" />
          </div>

          <div>
            <h4 className="font-editorial-serif text-xl font-semibold text-[#191816]">
              Add Photographs to This Monograph
            </h4>
            <p className="text-xs text-[#5C564E] mt-1 leading-relaxed">
              Multi-select from your gallery, pick an entire trip folder, drag &amp; drop, or paste photos. All unique shots are placed automatically in Studio.
            </p>
          </div>

          <div className="pt-2 flex flex-wrap items-center justify-center gap-2.5">
            <label
              htmlFor="photo-batch-input"
              className={`cursor-pointer inline-flex items-center gap-2 px-5 py-2.5 rounded-sm bg-[#191816] text-[#FBF9F5] text-xs font-semibold tracking-wider uppercase hover:bg-[#8F4832] transition-colors shadow-xs ${
                isProcessing ? 'opacity-50 pointer-events-none' : ''
              }`}
            >
              <Images className="w-3.5 h-3.5" />
              <span>Select Multiple Photos</span>
            </label>

            <label
              htmlFor="photo-folder-input"
              className={`cursor-pointer inline-flex items-center gap-2 px-4 py-2.5 rounded-sm bg-[#FAF8F5] border border-[#D5CCC0] text-[#191816] text-xs font-semibold tracking-wider uppercase hover:border-[#191816] transition-colors ${
                isProcessing ? 'opacity-50 pointer-events-none' : ''
              }`}
            >
              <FolderOpen className="w-3.5 h-3.5 text-[#8F4832]" />
              <span>Select Folder</span>
            </label>

            <button
              type="button"
              onClick={() => setQueueMode((v) => !v)}
              disabled={isProcessing}
              className={`cursor-pointer inline-flex items-center gap-1.5 px-3.5 py-2.5 rounded-sm border text-xs font-semibold transition-colors ${
                queueMode
                  ? 'bg-[#8F4832] border-[#8F4832] text-[#FBF9F5]'
                  : 'bg-[#FFFFFF] border-[#D5CCC0] text-[#5C564E] hover:border-[#191816]'
              }`}
              title="Enable if your device only lets you tap one image at a time: stage multiple picks then process together"
            >
              <Layers className="w-3.5 h-3.5" />
              <span>{queueMode ? 'Multi-Pick Queue: ON' : 'Multi-Pick Queue'}</span>
            </button>
          </div>

          {/* Staged Multi-Pick Queue Bar */}
          {(queueMode || queuedFiles.length > 0) && (
            <div className="bg-[#FAF8F5] border border-[#E5DDD0] rounded-sm p-3 text-xs flex flex-wrap items-center justify-between gap-2">
              <span className="text-[#5C564E]">
                {queuedFiles.length === 0
                  ? 'Queue Mode active: tap photos one by one or batches to collect them here.'
                  : `${queuedFiles.length} photograph${queuedFiles.length === 1 ? '' : 's'} queued for batch import.`}
              </span>
              {queuedFiles.length > 0 && (
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => handleFiles(queuedFiles, true)}
                    disabled={isProcessing}
                    className="cursor-pointer px-3 py-1.5 rounded-xs bg-[#2E4C38] text-[#FBF9F5] font-semibold uppercase tracking-wider text-[11px] hover:bg-[#233C2C]"
                  >
                    Upload All ({queuedFiles.length})
                  </button>
                  <button
                    type="button"
                    onClick={() => setQueuedFiles([])}
                    disabled={isProcessing}
                    className="cursor-pointer text-[11px] text-[#8F4832] hover:underline"
                  >
                    Clear Queue
                  </button>
                </div>
              )}
            </div>
          )}

          <div className="pt-3 border-t border-[#E8E2D5] flex flex-wrap items-center justify-center gap-3 text-[11px] text-[#736B63]">
            <span className="flex items-center gap-1">
              <FileCheck className="w-3.5 h-3.5 text-[#2E4C38]" /> Up to {MAX_ALBUM_PHOTOS.toLocaleString()} photos • JPEG, PNG, WebP, AVIF
            </span>
            <span>•</span>
            <span className="flex items-center gap-1">
              <ShieldCheck className="w-3.5 h-3.5 text-[#2B5B75]" /> IndexedDB Local Privacy
            </span>
          </div>
        </div>
      </div>

      {/* Real-time Progress Bar */}
      {isProcessing && progress && (
        <div className="bg-[#FAF8F5] border border-[#E8E2D5] rounded-sm p-4 space-y-2.5">
          <div className="flex items-center justify-between text-xs">
            <span className="font-semibold text-[#191816]">
              Processing photo {progress.current} of {progress.total}:{' '}
              <span className="font-mono text-[#5C564E]">{progress.currentFileName}</span>
            </span>
            <button
              onClick={handleCancel}
              className="cursor-pointer text-xs font-medium text-[#8F4832] hover:underline"
            >
              Cancel Batch
            </button>
          </div>

          <div className="w-full h-2 bg-[#EFE9E0] rounded-full overflow-hidden">
            <div
              className="h-full bg-[#191816] transition-all duration-300"
              style={{ width: `${progress.percent}%` }}
            />
          </div>

          <div className="flex items-center justify-between text-[11px] text-[#736B63]">
            <span className="capitalize">Stage: {progress.stage}...</span>
            <span>{progress.percent}%</span>
          </div>
        </div>
      )}

      {/* Success Summary Toast */}
      {summaryMessage && (
        <div className="bg-[#F2F7F2] border border-[#C5DDC5] text-[#234A23] p-3 rounded-sm text-xs flex items-center justify-between">
          <div className="flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4 text-[#2E4C38] shrink-0" />
            <span>{summaryMessage}</span>
          </div>
          <button
            onClick={() => setSummaryMessage(null)}
            className="cursor-pointer text-[#234A23] hover:text-[#000]"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      )}

      {/* Validation Errors Notice */}
      {errors.length > 0 && (
        <div className="bg-[#FCF2EF] border border-[#F0CEC4] rounded-sm p-4 space-y-2">
          <div className="flex items-center justify-between text-xs font-semibold text-[#8F4832]">
            <span className="flex items-center gap-1.5">
              <AlertCircle className="w-4 h-4" /> {errors.length} file(s) could not be processed:
            </span>
            <button
              onClick={() => setErrors([])}
              className="cursor-pointer text-xs text-[#8F4832] hover:underline"
            >
              Dismiss
            </button>
          </div>
          <ul className="text-[11px] text-[#734032] space-y-1 list-disc list-inside">
            {errors.map((err, idx) => (
              <li key={idx}>
                <strong>{err.fileName}</strong>: {err.message}
              </li>
            ))}
          </ul>
        </div>
      )}
    </div>
  );
}
