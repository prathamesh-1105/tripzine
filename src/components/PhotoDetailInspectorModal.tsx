'use client';

import React, { useEffect, useState } from 'react';
import Image from 'next/image';
import {
  X,
  Copy,
  Check,
  ArrowRightLeft,
  FileCheck,
  Sparkles,
  Compass,
  MessageSquare,
} from 'lucide-react';
import { CuratedPhotoItem, EditorialPhotoRole } from '@/core/types';

interface PhotoDetailInspectorModalProps {
  isOpen: boolean;
  photo: CuratedPhotoItem | null;
  destination?: string;
  onClose: () => void;
  onToggleInclude: (photo: CuratedPhotoItem, include: boolean) => void;
  onOpenCompare?: (photo: CuratedPhotoItem) => void;
  onAssignRole?: (photo: CuratedPhotoItem, role: EditorialPhotoRole) => void;
  onUpdateCaption?: (photo: CuratedPhotoItem, caption: string) => void;
}

export function PhotoDetailInspectorModal({
  isOpen,
  photo,
  onClose,
  onToggleInclude,
  onOpenCompare,
  onAssignRole,
  onUpdateCaption,
}: PhotoDetailInspectorModalProps) {
  const [copiedHash, setCopiedHash] = useState(false);
  const [captionDraft, setCaptionDraft] = useState<string | null>(null);
  const [prevPhotoId, setPrevPhotoId] = useState<string | null>(null);
  const [captionSaved, setCaptionSaved] = useState(false);

  // Sync draft caption state during render without cascading useEffect renders
  if (photo && photo.id !== prevPhotoId) {
    setPrevPhotoId(photo.id);
    setCaptionDraft(null);
    setCaptionSaved(false);
  }

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    if (isOpen) {
      window.addEventListener('keydown', handleKeyDown);
    }
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, onClose]);

  if (!isOpen || !photo) return null;

  const activeCaption =
    captionDraft !== null ? captionDraft : (photo.userCaption || photo.suggestedCaption || '');

  const handleCopySha256 = () => {
    if (photo.exactHash?.hashHex) {
      navigator.clipboard.writeText(photo.exactHash.hashHex);
      setCopiedHash(true);
      setTimeout(() => setCopiedHash(false), 2000);
    }
  };

  const handleSaveCaption = () => {
    if (onUpdateCaption) {
      onUpdateCaption(photo, activeCaption);
      setCaptionSaved(true);
      setTimeout(() => setCaptionSaved(false), 2000);
    }
  };

  const isIncluded = photo.curationDecision.status === 'included';
  const classification = photo.curationDecision.classification || 'unique';
  const hasDuplicateGroup = Boolean(photo.duplicateClusterId);
  const recommendation = photo.recommendation;
  const currentRole = photo.editorialRole || recommendation?.recommendedRole || 'unassigned';

  const roleOptions: Array<{ id: EditorialPhotoRole; label: string }> = [
    { id: 'cover', label: 'Cover Image' },
    { id: 'opening-hero', label: 'Opening Hero' },
    { id: 'supporting-detail', label: 'Supporting Detail' },
    { id: 'portrait-focused', label: 'Portrait Focused' },
    { id: 'landscape-panoramic', label: 'Landscape / Panoramic' },
    { id: 'closing-coda', label: 'Closing Coda' },
    { id: 'unassigned', label: 'Unassigned' },
  ];

  return (
    <div className="fixed inset-0 z-50 overflow-y-auto bg-[#191816]/75 backdrop-blur-xs flex items-center justify-center p-4 sm:p-6">
      <div
        className="relative w-full max-w-4xl bg-[#FBF9F5] rounded-sm border border-[#E8E2D5] shadow-2xl overflow-hidden transition-all max-h-[90vh] flex flex-col"
        role="dialog"
        aria-modal="true"
      >
        {/* Header Bar */}
        <div className="flex items-center justify-between border-b border-[#E8E2D5] px-6 py-4 bg-[#F7F4EE] shrink-0">
          <div className="flex items-center gap-2.5 truncate pr-4">
            <FileCheck className="w-4 h-4 text-[#8F4832] shrink-0" />
            <h3 className="font-editorial-serif text-xl font-semibold text-[#191816] truncate">
              {photo.fileName}
            </h3>
            <span className="text-[10px] uppercase font-semibold px-2 py-0.5 rounded-xs bg-[#EAE5DE] text-[#5C564E] shrink-0">
              {classification.replace(/-/g, ' ')}
            </span>
          </div>
          <button
            onClick={onClose}
            className="cursor-pointer p-1.5 text-[#736B63] hover:text-[#191816] rounded-sm hover:bg-[#EFE9E0] transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Modal Body */}
        <div className="overflow-y-auto grid grid-cols-1 md:grid-cols-12 gap-6 p-6">
          {/* Left Column: Image Preview & Captioning */}
          <div className="md:col-span-7 space-y-4">
            <div className="relative aspect-[4/3] bg-[#EAE5DE] rounded-xs overflow-hidden border border-[#D5CCC0] shadow-inner">
              <Image
                src={photo.previewUrl}
                alt={photo.fileName}
                fill
                className="object-contain"
                sizes="(max-width: 768px) 100vw, 50vw"
              />
            </div>

            {/* Quick Actions Bar */}
            <div className="flex items-center justify-between pt-1">
              <button
                onClick={() => onToggleInclude(photo, !isIncluded)}
                className={`cursor-pointer px-4 py-2 rounded-sm text-xs font-semibold uppercase tracking-wider transition-colors ${
                  isIncluded
                    ? 'bg-[#F4ECE7] text-[#8F4832] hover:bg-[#EADFD8]'
                    : 'bg-[#191816] text-[#FBF9F5] hover:bg-[#8F4832]'
                }`}
              >
                {isIncluded ? 'Soft-Exclude From Album' : 'Restore / Include in Album'}
              </button>

              {hasDuplicateGroup && onOpenCompare && (
                <button
                  onClick={() => onOpenCompare(photo)}
                  className="cursor-pointer inline-flex items-center gap-1.5 px-4 py-2 rounded-sm border border-[#191816] bg-[#FFFFFF] text-xs font-semibold text-[#191816] hover:bg-[#F4EFEA] transition-colors"
                >
                  <ArrowRightLeft className="w-3.5 h-3.5" />
                  <span>Compare Candidate</span>
                </button>
              )}
            </div>

            {/* Editorial Caption Box */}
            <div className="p-4 rounded-xs bg-[#FFFFFF] border border-[#E8E2D5] space-y-2">
              <div className="flex items-center justify-between">
                <span className="text-[10px] uppercase font-semibold text-[#8F877E] tracking-wider flex items-center gap-1">
                  <MessageSquare className="w-3.5 h-3.5 text-[#8F4832]" />
                  Editorial Caption & Context
                </span>
                {photo.userEditedCaption && (
                  <span className="text-[10px] text-[#2E4C38] font-medium">User Verified</span>
                )}
              </div>

              <textarea
                value={activeCaption}
                onChange={(e) => setCaptionDraft(e.target.value)}
                placeholder="Write or edit photo caption..."
                rows={2}
                className="w-full text-xs font-editorial-serif italic text-[#191816] p-2 bg-[#FAF8F5] border border-[#D5CCC0] rounded-xs focus:outline-hidden focus:border-[#191816]"
              />

              <div className="flex items-center justify-between pt-1">
                {photo.suggestedCaption && photo.suggestedCaption !== activeCaption && (
                  <button
                    onClick={() => setCaptionDraft(photo.suggestedCaption!)}
                    className="cursor-pointer text-[11px] text-[#8F4832] hover:underline"
                  >
                    Use Suggested: &ldquo;{photo.suggestedCaption}&rdquo;
                  </button>
                )}

                <button
                  onClick={handleSaveCaption}
                  className="cursor-pointer ml-auto px-3 py-1 rounded-xs bg-[#191816] text-white text-xs font-medium hover:bg-[#8F4832] transition-colors flex items-center gap-1"
                >
                  {captionSaved ? <Check className="w-3 h-3 text-emerald-400" /> : null}
                  <span>{captionSaved ? 'Saved' : 'Save Caption'}</span>
                </button>
              </div>
            </div>
          </div>

          {/* Right Column: Curation & Technical Metadata Inspector */}
          <div className="md:col-span-5 space-y-4 text-xs">
            {/* 1. Intelligent Curation Recommendation */}
            <div className="p-3.5 rounded-sm bg-[#FFFFFF] border border-[#E8E2D5] space-y-2.5">
              <div className="flex items-center justify-between">
                <div className="text-[10px] uppercase font-semibold text-[#8F877E] tracking-wider flex items-center gap-1">
                  <Sparkles className="w-3 h-3 text-[#8F4832]" />
                  Editorial Role Recommendation
                </div>
                {recommendation && (
                  <span className="font-mono text-[10px] font-bold px-1.5 py-0.5 rounded-xs bg-[#FAF8F5] border border-[#E5DDD0] text-[#191816]">
                    {recommendation.suitabilityScore}% match
                  </span>
                )}
              </div>

              {recommendation ? (
                <div className="space-y-2">
                  <div className="flex items-center justify-between p-2 rounded-xs bg-[#F4EFEA] border border-[#E5DDD0]">
                    <span className="font-semibold text-[#191816] capitalize">
                      {recommendation.recommendedRole.replace(/-/g, ' ')}
                    </span>
                    <span className="text-[10px] text-[#8F4832] font-semibold uppercase">
                      Status: {recommendation.status}
                    </span>
                  </div>

                  {/* Transparent Rationales */}
                  <div className="space-y-1 pt-1">
                    <span className="text-[10px] uppercase font-semibold text-[#736B63] block">
                      Curatorial Rationale:
                    </span>
                    <ul className="list-disc pl-4 space-y-0.5 text-[11px] text-[#5C564E]">
                      {recommendation.rationales.map((r, i) => (
                        <li key={i}>{r}</li>
                      ))}
                    </ul>
                  </div>

                  {/* Role Assignment Selector */}
                  <div className="pt-2 border-t border-[#E8E2D5]">
                    <label className="block text-[10px] uppercase tracking-wider font-semibold text-[#736B63] mb-1">
                      Override Editorial Role:
                    </label>
                    <select
                      value={currentRole}
                      onChange={(e) => onAssignRole && onAssignRole(photo, e.target.value as EditorialPhotoRole)}
                      className="w-full text-xs bg-[#FAF8F5] border border-[#D5CCC0] rounded-xs p-1.5 text-[#191816]"
                    >
                      {roleOptions.map((opt) => (
                        <option key={opt.id} value={opt.id}>
                          {opt.label}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>
              ) : (
                <p className="text-[#736B63] text-xs">No recommendation calculated yet.</p>
              )}
            </div>

            {/* 2. Scene Category & Local Understanding */}
            <div className="p-3.5 rounded-sm bg-[#FFFFFF] border border-[#E8E2D5] space-y-2">
              <div className="text-[10px] uppercase font-semibold text-[#8F877E] tracking-wider flex items-center gap-1">
                <Compass className="w-3 h-3 text-[#8F4832]" />
                Local Scene Understanding
              </div>

              <div className="flex justify-between">
                <span className="text-[#736B63]">Inferred Scene:</span>
                <span className="font-semibold text-[#191816] capitalize">
                  {photo.scene?.sceneType?.replace(/-/g, ' ') || 'General Travel'}
                </span>
              </div>

              {photo.scene?.timeOfDay && (
                <div className="flex justify-between">
                  <span className="text-[#736B63]">Time of Day:</span>
                  <span className="font-medium text-[#191816] capitalize">
                    {photo.scene.timeOfDay.replace(/-/g, ' ')}
                  </span>
                </div>
              )}

              {photo.scene?.facePresence !== undefined && (
                <div className="flex justify-between">
                  <span className="text-[#736B63]">Detected Faces:</span>
                  <span className="font-medium text-[#191816]">
                    {photo.scene.facePresence ? `${photo.scene.detectedFacesCount || 1} face(s)` : 'None detected'}
                  </span>
                </div>
              )}

              {photo.scene?.localAnalysisFlags && photo.scene.localAnalysisFlags.length > 0 && (
                <div className="pt-1 border-t border-[#E8E2D5]/50">
                  <span className="text-[10px] text-[#8F877E] block mb-0.5">Observations:</span>
                  <ul className="list-disc pl-4 space-y-0.5 text-[10px] text-[#736B63]">
                    {photo.scene.localAnalysisFlags.map((flag, idx) => (
                      <li key={idx}>{flag}</li>
                    ))}
                  </ul>
                </div>
              )}
            </div>

            {/* 3. Quality Metrics */}
            <div className="p-3.5 rounded-sm bg-[#FFFFFF] border border-[#E8E2D5] space-y-2">
              <div className="text-[10px] uppercase font-semibold text-[#8F877E] tracking-wider">
                Measurable Quality & Print Resolution
              </div>

              <div className="flex justify-between">
                <span className="text-[#736B63]">Dimensions:</span>
                <span className="font-mono font-medium text-[#191816]">
                  {photo.quality?.width || 0} × {photo.quality?.height || 0} px
                </span>
              </div>

              <div className="flex justify-between">
                <span className="text-[#736B63]">Effective Print PPI:</span>
                <span
                  className={`font-semibold font-mono ${
                    (photo.quality?.effectivePrintPpi || 300) >= 300
                      ? 'text-[#2E4C38]'
                      : 'text-[#8D6519]'
                  }`}
                >
                  {photo.quality?.effectivePrintPpi || 300} PPI
                </span>
              </div>

              <div className="flex justify-between">
                <span className="text-[#736B63]">Edge Sharpness:</span>
                <span className="font-medium text-[#191816]">
                  {photo.quality?.sharpnessScore || 50} / 100
                </span>
              </div>

              <div className="flex justify-between">
                <span className="text-[#736B63]">Grade:</span>
                <span className="font-semibold text-[#191816] uppercase text-[10px]">
                  {photo.quality?.overallQualityGrade || 'standard'}
                </span>
              </div>
            </div>

            {/* 4. Fingerprints */}
            <div className="p-3.5 rounded-sm bg-[#FFFFFF] border border-[#E8E2D5] space-y-2">
              <div className="text-[10px] uppercase font-semibold text-[#8F877E] tracking-wider">
                Fingerprints & Deduplication
              </div>

              <div>
                <div className="flex items-center justify-between text-[11px] text-[#736B63] mb-0.5">
                  <span>SHA-256:</span>
                  {photo.exactHash && (
                    <button
                      onClick={handleCopySha256}
                      className="cursor-pointer text-[10px] text-[#8F4832] hover:underline flex items-center gap-0.5"
                    >
                      {copiedHash ? <Check className="w-3 h-3 text-[#2E4C38]" /> : <Copy className="w-3 h-3" />}
                      <span>{copiedHash ? 'Copied' : 'Copy'}</span>
                    </button>
                  )}
                </div>
                <div className="font-mono text-[10px] bg-[#FAF8F5] p-1.5 rounded-xs border border-[#E8E2D5] text-[#191816] break-all">
                  {photo.exactHash?.hashHex || 'Pending'}
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
