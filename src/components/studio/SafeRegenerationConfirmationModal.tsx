'use client';

import React, { useState } from 'react';
import { X, AlertTriangle, Sparkles, ShieldCheck } from 'lucide-react';
import { PageSpread, LayoutDensity, LayoutSequencingMode } from '@/core/types';
import { analyzeRegenerationImpact } from '@/core/modules/studioEditor/safeRegeneration';

interface SafeRegenerationConfirmationModalProps {
  isOpen: boolean;
  spreads: PageSpread[];
  onClose: () => void;
  onConfirmRegenerate: (preserveCustomized: boolean, density: LayoutDensity, mode: LayoutSequencingMode) => void;
}

export function SafeRegenerationConfirmationModal({
  isOpen,
  spreads,
  onClose,
  onConfirmRegenerate,
}: SafeRegenerationConfirmationModalProps) {
  const [preserveCustomized, setPreserveCustomized] = useState(true);
  const [density, setDensity] = useState<LayoutDensity>('balanced');
  const [mode, setMode] = useState<LayoutSequencingMode>('chronological');

  if (!isOpen) return null;

  const impact = analyzeRegenerationImpact(spreads);

  return (
    <div className="fixed inset-0 z-50 overflow-y-auto bg-[#191816]/75 backdrop-blur-xs flex items-center justify-center p-4 sm:p-6">
      <div
        className="relative w-full max-w-lg bg-[#FBF9F5] rounded-sm border border-[#E8E2D5] shadow-2xl overflow-hidden flex flex-col text-xs"
        role="dialog"
        aria-modal="true"
      >
        {/* Header */}
        <div className="flex items-center justify-between border-b border-[#E8E2D5] px-6 py-4 bg-[#F7F4EE]">
          <div className="flex items-center gap-2">
            <Sparkles className="w-4 h-4 text-[#8F4832]" />
            <h3 className="font-editorial-serif text-lg font-semibold text-[#191816]">
              Safe Album Layout Regeneration
            </h3>
          </div>
          <button
            onClick={onClose}
            className="cursor-pointer p-1 text-[#736B63] hover:text-[#191816] rounded-xs hover:bg-[#EFE9E0] transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Content */}
        <div className="p-6 space-y-5">
          {impact.customizedPageCount > 0 ? (
            <div className="p-3.5 rounded-xs bg-[#FAF5EE] border border-[#EADBCE] text-[#8F4832] space-y-1.5">
              <div className="flex items-center gap-1.5 font-semibold text-xs">
                <AlertTriangle className="w-4 h-4 shrink-0 text-[#8F4832]" />
                <span>Customized Pages Detected ({impact.customizedPageCount} pages)</span>
              </div>
              <p className="text-[11px] text-[#5C564E] leading-relaxed">
                You have manually repositioned photos, resized frames, or edited typography on{' '}
                <strong>Folios: {impact.affectedPageNumbers.join(', ')}</strong>.
              </p>
            </div>
          ) : (
            <div className="p-3.5 rounded-xs bg-[#F4EFEA] border border-[#E5DDD0] text-[#2E4C38] flex items-center gap-2">
              <ShieldCheck className="w-4 h-4 text-[#2E4C38]" />
              <span className="text-[11px] font-medium text-[#191816]">
                All pages are currently using automatic defaults.
              </span>
            </div>
          )}

          {/* Preservation Toggle */}
          {impact.customizedPageCount > 0 && (
            <label className="flex items-start gap-3 p-3 bg-[#FFFFFF] border border-[#E8E2D5] rounded-xs cursor-pointer hover:border-[#191816] transition-colors">
              <input
                type="checkbox"
                checked={preserveCustomized}
                onChange={(e) => setPreserveCustomized(e.target.checked)}
                className="mt-0.5 accent-[#191816] cursor-pointer"
              />
              <div className="space-y-0.5">
                <span className="font-semibold text-[#191816] block">
                  Preserve My Customized Pages (Recommended)
                </span>
                <span className="text-[11px] text-[#736B63] block">
                  Re-synthesize only untouched spreads and keep all your manual adjustments safe.
                </span>
              </div>
            </label>
          )}

          {/* Sequencing Rhythm Options */}
          <div className="space-y-3">
            <span className="font-semibold text-[#191816] uppercase tracking-wider text-[10px] block">
              Editorial Rhythm & Pacing
            </span>

            <div className="grid grid-cols-2 gap-2">
              <div>
                <label className="text-[#736B63] block mb-1">Density</label>
                <select
                  value={density}
                  onChange={(e) => setDensity(e.target.value as LayoutDensity)}
                  className="w-full bg-[#FAF8F5] border border-[#D5CCC0] rounded-xs p-1.5 text-xs text-[#191816]"
                >
                  <option value="spacious">Spacious (Gallery)</option>
                  <option value="balanced">Balanced (Editorial)</option>
                  <option value="dense">Dense (Narrative)</option>
                </select>
              </div>

              <div>
                <label className="text-[#736B63] block mb-1">Sequencing</label>
                <select
                  value={mode}
                  onChange={(e) => setMode(e.target.value as LayoutSequencingMode)}
                  className="w-full bg-[#FAF8F5] border border-[#D5CCC0] rounded-xs p-1.5 text-xs text-[#191816]"
                >
                  <option value="chronological">Chronological</option>
                  <option value="editorial-rhythm">Editorial Rhythm</option>
                </select>
              </div>
            </div>
          </div>
        </div>

        {/* Footer Actions */}
        <div className="border-t border-[#E8E2D5] p-4 bg-[#FAF8F5] flex items-center justify-between">
          <button
            onClick={onClose}
            className="cursor-pointer px-4 py-2 text-xs font-medium text-[#736B63] hover:text-[#191816]"
          >
            Cancel
          </button>

          <button
            onClick={() => {
              onConfirmRegenerate(preserveCustomized, density, mode);
              onClose();
            }}
            className="cursor-pointer px-5 py-2 rounded-xs bg-[#191816] text-[#FBF9F5] text-xs font-semibold uppercase tracking-wider hover:bg-[#8F4832] transition-colors flex items-center gap-1.5"
          >
            <Sparkles className="w-3.5 h-3.5" />
            <span>Generate Layout</span>
          </button>
        </div>
      </div>
    </div>
  );
}
