'use client';

import React, { useEffect } from 'react';
import Image from 'next/image';
import { X, Check, Star, ArrowRightLeft, AlertCircle, ShieldCheck } from 'lucide-react';
import { CuratedPhotoItem } from '@/core/types';

interface DuplicateComparisonModalProps {
  isOpen: boolean;
  candidatePhoto: CuratedPhotoItem | null;
  allPhotos: CuratedPhotoItem[];
  onClose: () => void;
  onSetPreferred: (clusterId: string, representativePhotoId: string) => void;
  onToggleInclude: (photo: CuratedPhotoItem, include: boolean) => void;
}

export function DuplicateComparisonModal({
  isOpen,
  candidatePhoto,
  allPhotos,
  onClose,
  onSetPreferred,
  onToggleInclude,
}: DuplicateComparisonModalProps) {
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    if (isOpen) {
      window.addEventListener('keydown', handleKeyDown);
    }
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, onClose]);

  if (!isOpen || !candidatePhoto) return null;

  // Find the representative photo
  const repId = candidatePhoto.curationDecision.representativePhotoId;
  const representativePhoto =
    allPhotos.find((p) => p.id === repId) ||
    allPhotos.find(
      (p) =>
        p.id !== candidatePhoto.id &&
        p.duplicateClusterId &&
        p.duplicateClusterId === candidatePhoto.duplicateClusterId &&
        p.curationDecision.isRepresentative
    ) ||
    allPhotos.find(
      (p) =>
        p.id !== candidatePhoto.id &&
        p.duplicateClusterId &&
        p.duplicateClusterId === candidatePhoto.duplicateClusterId
    );

  const clusterId = candidatePhoto.duplicateClusterId || '';
  const isCandidateCurrentlyRepresentative = candidatePhoto.curationDecision.isRepresentative;
  const classification = candidatePhoto.curationDecision.classification || 'similar-photo';
  const distance = candidatePhoto.curationDecision.similarityDistance ?? 0;

  return (
    <div className="fixed inset-0 z-50 overflow-y-auto bg-[#191816]/70 backdrop-blur-xs flex items-center justify-center p-4 sm:p-6">
      <div
        className="relative w-full max-w-4xl bg-[#FBF9F5] rounded-sm border border-[#E8E2D5] shadow-2xl overflow-hidden transition-all"
        role="dialog"
        aria-modal="true"
      >
        {/* Header Bar */}
        <div className="flex items-center justify-between border-b border-[#E8E2D5] px-6 py-4 bg-[#F7F4EE]">
          <div className="flex items-center gap-2.5">
            <ArrowRightLeft className="w-4 h-4 text-[#8F4832]" />
            <div>
              <h3 className="font-editorial-serif text-xl font-semibold text-[#191816]">
                Duplicate & Similarity Comparison View
              </h3>
              <p className="text-[11px] text-[#736B63]">
                Compare candidate with the system-recommended representative photo
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="cursor-pointer p-1.5 text-[#736B63] hover:text-[#191816] rounded-sm hover:bg-[#EFE9E0] transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Informational Diagnostic Banner */}
        <div className="px-6 py-3 bg-[#FAF8F5] border-b border-[#E8E2D5] flex flex-wrap items-center justify-between gap-4 text-xs">
          <div className="flex items-center gap-2">
            <span className="font-semibold text-[#191816] uppercase text-[10px] tracking-wider">
              Category:
            </span>
            <span
              className={`px-2.5 py-0.5 rounded-full text-[11px] font-semibold ${
                classification === 'exact-duplicate'
                  ? 'bg-[#F4ECE7] text-[#8F4832]'
                  : classification === 'likely-visual-duplicate'
                  ? 'bg-[#F5EEDB] text-[#8D6519]'
                  : 'bg-[#EAECE9] text-[#2E4C38]'
              }`}
            >
              {classification.replace(/-/g, ' ').toUpperCase()}
            </span>
          </div>

          <div className="flex items-center gap-4 text-[11px] text-[#5C564E]">
            {classification === 'exact-duplicate' ? (
              <span className="font-mono text-[#8F4832] font-semibold">
                SHA-256 Byte-Identical Copy (Distance: 0)
              </span>
            ) : (
              <span className="font-mono">
                Hamming Distance: <strong>{distance} bits</strong> difference ({Math.max(0, 100 - Math.round((distance / 64) * 100))}% visual similarity)
              </span>
            )}
            <span className="text-[#D5CCC0]">|</span>
            <span className="flex items-center gap-1 text-[#2B5B75]">
              <ShieldCheck className="w-3.5 h-3.5" /> Non-destructive: Originals safe
            </span>
          </div>
        </div>

        {/* Side-by-Side Comparison Grid */}
        <div className="p-6 grid grid-cols-1 md:grid-cols-2 gap-6">
          {/* LEFT: CANDIDATE PHOTO */}
          <div className="border border-[#E8E2D5] rounded-sm bg-[#FFFFFF] overflow-hidden flex flex-col justify-between shadow-2xs">
            <div>
              <div className="p-3 bg-[#FAF8F5] border-b border-[#E8E2D5] flex items-center justify-between">
                <span className="text-xs font-semibold text-[#191816] truncate">
                  Candidate: {candidatePhoto.fileName}
                </span>
                {isCandidateCurrentlyRepresentative && (
                  <span className="text-[10px] uppercase tracking-wider font-semibold bg-[#2E4C38] text-[#FBF9F5] px-2 py-0.5 rounded-xs">
                    Current Preferred
                  </span>
                )}
              </div>

              <div className="relative aspect-[4/3] bg-[#EAE5DE]">
                <Image
                  src={candidatePhoto.previewUrl}
                  alt={candidatePhoto.fileName}
                  fill
                  className="object-contain"
                />
              </div>

              {/* Metrics */}
              <div className="p-4 space-y-2 text-xs">
                <div className="flex justify-between border-b border-[#E8E2D5]/50 pb-1.5">
                  <span className="text-[#736B63]">Dimensions:</span>
                  <span className="font-mono text-[#191816]">
                    {candidatePhoto.quality?.width || 0} × {candidatePhoto.quality?.height || 0} ({candidatePhoto.quality?.megapixelCount || 0} MP)
                  </span>
                </div>

                <div className="flex justify-between border-b border-[#E8E2D5]/50 pb-1.5">
                  <span className="text-[#736B63]">Sharpness Score:</span>
                  <span className="font-semibold text-[#191816]">
                    {candidatePhoto.quality?.sharpnessScore || 50} / 100
                  </span>
                </div>

                <div className="flex justify-between border-b border-[#E8E2D5]/50 pb-1.5">
                  <span className="text-[#736B63]">Effective Print PPI:</span>
                  <span className="font-mono text-[#191816]">
                    {candidatePhoto.quality?.effectivePrintPpi || 300} PPI
                  </span>
                </div>

                <div className="flex justify-between">
                  <span className="text-[#736B63]">Inclusion Status:</span>
                  <span
                    className={`font-semibold ${
                      candidatePhoto.curationDecision.status === 'included'
                        ? 'text-[#2E4C38]'
                        : 'text-[#8F4832]'
                    }`}
                  >
                    {candidatePhoto.curationDecision.status.toUpperCase()}
                  </span>
                </div>
              </div>
            </div>

            <div className="p-3 bg-[#FAF8F5] border-t border-[#E8E2D5] flex items-center justify-between">
              <button
                onClick={() =>
                  onToggleInclude(
                    candidatePhoto,
                    candidatePhoto.curationDecision.status !== 'included'
                  )
                }
                className="cursor-pointer text-xs font-semibold text-[#191816] hover:text-[#8F4832] transition-colors"
              >
                {candidatePhoto.curationDecision.status === 'included'
                  ? 'Soft-Exclude Candidate'
                  : 'Include in Album'}
              </button>

              {!isCandidateCurrentlyRepresentative && (
                <button
                  onClick={() => onSetPreferred(clusterId, candidatePhoto.id)}
                  className="cursor-pointer inline-flex items-center gap-1.5 px-3 py-1.5 rounded-sm bg-[#191816] text-[#FBF9F5] text-xs font-semibold hover:bg-[#8F4832] transition-colors"
                >
                  <Star className="w-3.5 h-3.5" />
                  <span>Set As Preferred</span>
                </button>
              )}
            </div>
          </div>

          {/* RIGHT: REPRESENTATIVE PHOTO */}
          {representativePhoto ? (
            <div className="border border-[#E8E2D5] rounded-sm bg-[#FFFFFF] overflow-hidden flex flex-col justify-between shadow-2xs">
              <div>
                <div className="p-3 bg-[#FAF8F5] border-b border-[#E8E2D5] flex items-center justify-between">
                  <span className="text-xs font-semibold text-[#191816] truncate">
                    Representative: {representativePhoto.fileName}
                  </span>
                  <span className="text-[10px] uppercase tracking-wider font-semibold bg-[#2E4C38] text-[#FBF9F5] px-2 py-0.5 rounded-xs flex items-center gap-1">
                    <Check className="w-3 h-3" /> Recommended
                  </span>
                </div>

                <div className="relative aspect-[4/3] bg-[#EAE5DE]">
                  <Image
                    src={representativePhoto.previewUrl}
                    alt={representativePhoto.fileName}
                    fill
                    className="object-contain"
                  />
                </div>

                {/* Metrics */}
                <div className="p-4 space-y-2 text-xs">
                  <div className="flex justify-between border-b border-[#E8E2D5]/50 pb-1.5">
                    <span className="text-[#736B63]">Dimensions:</span>
                    <span className="font-mono text-[#191816]">
                      {representativePhoto.quality?.width || 0} × {representativePhoto.quality?.height || 0} ({representativePhoto.quality?.megapixelCount || 0} MP)
                    </span>
                  </div>

                  <div className="flex justify-between border-b border-[#E8E2D5]/50 pb-1.5">
                    <span className="text-[#736B63]">Sharpness Score:</span>
                    <span className="font-semibold text-[#2E4C38]">
                      {representativePhoto.quality?.sharpnessScore || 50} / 100
                    </span>
                  </div>

                  <div className="flex justify-between border-b border-[#E8E2D5]/50 pb-1.5">
                    <span className="text-[#736B63]">Effective Print PPI:</span>
                    <span className="font-mono text-[#191816]">
                      {representativePhoto.quality?.effectivePrintPpi || 300} PPI
                    </span>
                  </div>

                  <div className="flex justify-between">
                    <span className="text-[#736B63]">Inclusion Status:</span>
                    <span className="font-semibold text-[#2E4C38]">INCLUDED</span>
                  </div>
                </div>
              </div>

              <div className="p-3 bg-[#FAF8F5] border-t border-[#E8E2D5] flex items-center justify-between">
                <span className="text-[11px] text-[#736B63]">Preferred choice for album layout</span>
                <button
                  onClick={() =>
                    onToggleInclude(
                      representativePhoto,
                      representativePhoto.curationDecision.status !== 'included'
                    )
                  }
                  className="cursor-pointer text-xs font-semibold text-[#736B63] hover:text-[#8F4832] transition-colors"
                >
                  {representativePhoto.curationDecision.status === 'included'
                    ? 'Soft-Exclude'
                    : 'Restore'}
                </button>
              </div>
            </div>
          ) : (
            <div className="border border-dashed border-[#D5CCC0] rounded-sm p-8 text-center flex flex-col items-center justify-center bg-[#FAF8F5]">
              <AlertCircle className="w-8 h-8 text-[#8F877E] mb-2" />
              <p className="text-xs text-[#5C564E]">
                No separate representative found for this group.
              </p>
            </div>
          )}
        </div>

        {/* Footer Actions */}
        <div className="border-t border-[#E8E2D5] px-6 py-4 bg-[#F7F4EE] flex items-center justify-between">
          <span className="text-[11px] text-[#736B63]">
            Changes automatically update album spreads and preserve original files.
          </span>
          <button
            onClick={onClose}
            className="cursor-pointer px-5 py-2 rounded-sm bg-[#191816] text-[#FBF9F5] text-xs font-semibold uppercase tracking-wider hover:bg-[#8F4832] transition-colors"
          >
            Done Reviewing
          </button>
        </div>
      </div>
    </div>
  );
}
