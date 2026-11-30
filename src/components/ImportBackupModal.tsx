'use client';

import React, { useState, useRef } from 'react';
import {
  UploadCloud,
  FileArchive,
  AlertTriangle,
  X,
  Loader2,
  Copy,
} from 'lucide-react';
import { AlbumProject } from '@/core/types';
import {
  ImportValidationResult,
  restoreProjectFromBackup,
  validateBackupArchive,
} from '@/core/modules/projectPortability';

interface ImportBackupModalProps {
  isOpen: boolean;
  onClose: () => void;
  onImportSuccess: (project: AlbumProject) => void;
}

export function ImportBackupModal({
  isOpen,
  onClose,
  onImportSuccess,
}: ImportBackupModalProps) {
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const [rawContent, setRawContent] = useState<string | null>(null);
  const [fileName, setFileName] = useState<string>('');
  const [validation, setValidation] = useState<ImportValidationResult | null>(null);
  const [restoreAsNew, setRestoreAsNew] = useState<boolean>(true);

  const [isRestoring, setIsRestoring] = useState(false);
  const [restoreProgress, setRestoreProgress] = useState<{ percent: number; status: string } | null>(
    null
  );
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  if (!isOpen) return null;

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    setFileName(file.name);
    setErrorMessage(null);

    const reader = new FileReader();
    reader.onload = (event) => {
      const text = event.target?.result as string;
      setRawContent(text);
      const result = validateBackupArchive(text);
      setValidation(result);
    };
    reader.onerror = () => {
      setErrorMessage('Could not read the selected backup file.');
    };
    reader.readAsText(file);
  };

  const handleExecuteRestore = async () => {
    if (!validation?.isValid || !validation.parsedArchive) return;

    setIsRestoring(true);
    setErrorMessage(null);

    try {
      const restored = await restoreProjectFromBackup(
        validation.parsedArchive,
        restoreAsNew,
        (percent, status) => {
          setRestoreProgress({ percent, status });
        }
      );
      onImportSuccess(restored);
      onClose();
    } catch (err: unknown) {
      console.error('Project restore error:', err);
      setErrorMessage((err as Error)?.message || 'Failed restoring project from archive.');
    } finally {
      setIsRestoring(false);
      setRestoreProgress(null);
    }
  };

  const resetSelection = () => {
    setRawContent(null);
    setFileName('');
    setValidation(null);
    setErrorMessage(null);
    if (fileInputRef.current) fileInputRef.current.value = '';
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-center justify-center p-4 overflow-y-auto animate-fade-in">
      <div className="bg-[#FAF8F5] border border-[#D5CCC0] rounded-sm max-w-xl w-full shadow-2xl overflow-hidden flex flex-col my-6">
        {/* Header */}
        <div className="bg-[#FFFFFF] border-b border-[#E8E2D5] px-6 py-4 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xs bg-[#F4EFEA] border border-[#E5DDD0] flex items-center justify-center text-[#8F4832]">
              <FileArchive className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-base font-serif font-semibold text-[#191816]">
                Import Project Backup
              </h2>
              <p className="text-xs text-[#736B63]">
                Restore an album monograph from a portable .atelier archive
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            disabled={isRestoring}
            className="cursor-pointer p-1.5 rounded-xs text-[#736B63] hover:text-[#191816] hover:bg-[#FAF8F5] transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Body */}
        <div className="p-6 space-y-5 text-xs text-[#191816]">
          {!rawContent ? (
            /* File Drop / Select Area */
            <div
              onClick={() => fileInputRef.current?.click()}
              className="border-2 border-dashed border-[#D5CCC0] hover:border-[#8F4832] rounded-xs p-8 text-center bg-[#FFFFFF] cursor-pointer transition-colors space-y-3"
            >
              <input
                ref={fileInputRef}
                type="file"
                accept=".atelier,.json"
                onChange={handleFileChange}
                className="hidden"
              />
              <div className="w-12 h-12 rounded-full bg-[#F4EFEA] border border-[#E8E2D5] flex items-center justify-center mx-auto text-[#8F4832]">
                <UploadCloud className="w-6 h-6" />
              </div>
              <div>
                <p className="font-semibold text-sm text-[#191816]">
                  Select an .atelier or .json project archive
                </p>
                <p className="text-[11px] text-[#736B63] mt-1">
                  Compatible with Atelier Voyage schema v1.0.0
                </p>
              </div>
            </div>
          ) : (
            /* Validation & Preview Card */
            <div className="space-y-4">
              <div className="flex items-center justify-between bg-[#FFFFFF] p-3 rounded-xs border border-[#E8E2D5]">
                <div className="flex items-center gap-2 truncate">
                  <FileArchive className="w-4 h-4 text-[#8F4832] shrink-0" />
                  <span className="font-mono text-xs truncate">{fileName}</span>
                </div>
                <button
                  onClick={resetSelection}
                  disabled={isRestoring}
                  className="cursor-pointer text-[11px] text-[#8F4832] hover:underline shrink-0 ml-2"
                >
                  Change File
                </button>
              </div>

              {validation && (
                <div className="bg-[#FFFFFF] border border-[#E8E2D5] rounded-xs p-4 space-y-3">
                  <div className="flex items-center justify-between">
                    <span className="font-semibold uppercase tracking-wider text-[11px] text-[#736B63]">
                      Archive Inspection
                    </span>
                    <span
                      className={`px-2 py-0.5 rounded-xs text-[10px] font-semibold uppercase ${
                        validation.isValid
                          ? 'bg-[#2E4C38]/10 text-[#2E4C38]'
                          : 'bg-[#8F4832]/10 text-[#8F4832]'
                      }`}
                    >
                      {validation.isValid ? 'Valid Archive' : 'Invalid Archive'}
                    </span>
                  </div>

                  {validation.isValid ? (
                    <div className="space-y-3">
                      <div className="grid grid-cols-2 gap-3 text-xs pt-1">
                        <div className="bg-[#FAF8F5] p-2.5 rounded-xs border border-[#E8E2D5]">
                          <span className="text-[10px] uppercase text-[#736B63] block">Monograph</span>
                          <span className="font-semibold text-[#191816] truncate block">
                            {validation.albumTitle}
                          </span>
                          <span className="text-[10px] text-[#8F4832] block">
                            {validation.destination}
                          </span>
                        </div>
                        <div className="bg-[#FAF8F5] p-2.5 rounded-xs border border-[#E8E2D5]">
                          <span className="text-[10px] uppercase text-[#736B63] block">Contents</span>
                          <span className="font-semibold font-mono text-[#191816] block">
                            {validation.pageCount} Pages • {validation.photoCount} Photos
                          </span>
                          <span className="text-[10px] text-[#736B63] block">
                            Schema v{validation.schemaVersion}
                          </span>
                        </div>
                      </div>

                      {/* Conflict / Restore Mode Selection */}
                      <div className="bg-[#FAF8F5] p-3 rounded-xs border border-[#E8E2D5] space-y-2">
                        <label className="flex items-start gap-2.5 cursor-pointer">
                          <input
                            type="checkbox"
                            checked={restoreAsNew}
                            onChange={(e) => setRestoreAsNew(e.target.checked)}
                            className="accent-[#8F4832] w-4 h-4 rounded-xs mt-0.5"
                          />
                          <div>
                            <span className="font-semibold text-xs text-[#191816] flex items-center gap-1.5">
                              <Copy className="w-3.5 h-3.5 text-[#8F4832]" /> Restore as a New Project
                              (Recommended)
                            </span>
                            <p className="text-[11px] text-[#736B63] leading-relaxed">
                              Assigns fresh IDs to ensure existing albums are never overwritten or
                              corrupted.
                            </p>
                          </div>
                        </label>
                      </div>

                      {validation.warnings.length > 0 && (
                        <div className="space-y-1">
                          {validation.warnings.map((warn, i) => (
                            <div
                              key={i}
                              className="text-[11px] text-[#8F4832] bg-[#8F4832]/5 p-2 rounded-xs border border-[#8F4832]/20 flex items-center gap-1.5"
                            >
                              <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
                              <span>{warn}</span>
                            </div>
                          ))}
                        </div>
                      )}
                    </div>
                  ) : (
                    <div className="space-y-1.5">
                      {validation.errors.map((err, i) => (
                        <div
                          key={i}
                          className="text-xs text-[#8F4832] bg-[#8F4832]/10 p-2.5 rounded-xs border border-[#8F4832]/20 flex items-center gap-2"
                        >
                          <AlertTriangle className="w-4 h-4 shrink-0" />
                          <span>{err}</span>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              )}
            </div>
          )}

          {/* Restoration Progress */}
          {isRestoring && restoreProgress && (
            <div className="bg-[#FFFFFF] border border-[#8F4832]/30 p-4 rounded-xs space-y-2">
              <div className="flex items-center justify-between text-xs">
                <span className="font-medium text-[#191816] flex items-center gap-2">
                  <Loader2 className="w-3.5 h-3.5 animate-spin text-[#8F4832]" />
                  {restoreProgress.status}
                </span>
                <span className="font-mono font-semibold text-[#8F4832]">
                  {restoreProgress.percent}%
                </span>
              </div>
              <div className="w-full h-1.5 bg-[#FAF8F5] rounded-full overflow-hidden border border-[#E8E2D5]">
                <div
                  className="h-full bg-[#8F4832] transition-all duration-200"
                  style={{ width: `${restoreProgress.percent}%` }}
                />
              </div>
            </div>
          )}

          {errorMessage && (
            <div className="text-xs text-[#8F4832] bg-[#8F4832]/10 p-3 rounded-xs border border-[#8F4832]/30 flex items-center gap-2">
              <AlertTriangle className="w-4 h-4 shrink-0" />
              <span>{errorMessage}</span>
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="bg-[#FFFFFF] border-t border-[#E8E2D5] px-6 py-4 flex items-center justify-between">
          <span className="text-[11px] text-[#736B63]">Atomic restoration • Local only</span>
          <div className="flex items-center gap-3">
            <button
              onClick={onClose}
              disabled={isRestoring}
              className="cursor-pointer px-4 py-2 rounded-xs border border-[#D5CCC0] text-[#5C564E] hover:text-[#191816] text-xs font-semibold uppercase tracking-wider"
            >
              Cancel
            </button>
            <button
              onClick={handleExecuteRestore}
              disabled={!validation?.isValid || isRestoring}
              className="cursor-pointer px-5 py-2 rounded-xs bg-[#8F4832] hover:bg-[#723624] disabled:opacity-40 text-[#FFFFFF] font-semibold text-xs uppercase tracking-wider flex items-center gap-2 shadow-sm transition-colors"
            >
              {isRestoring ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" /> Restoring...
                </>
              ) : (
                <>
                  <FileArchive className="w-4 h-4" /> Restore Monograph
                </>
              )}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
