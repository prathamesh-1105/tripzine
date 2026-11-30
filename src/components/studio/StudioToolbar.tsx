'use client';

import React from 'react';
import {
  Undo2,
  Redo2,
  ShieldCheck,
  Sparkles,
  ChevronLeft,
  ChevronRight,
  ZoomIn,
  BookOpen,
  RefreshCw,
  Printer,
  Wand2,
} from 'lucide-react';
import { StudioViewMode, StudioZoomLevel } from '@/core/types/studio';
import { AlbumFormatId } from '@/core/types/export';
import { STANDARD_ALBUM_FORMATS } from '@/core/modules/printExportEngine';

interface StudioToolbarProps {
  canUndo: boolean;
  canRedo: boolean;
  onUndo: () => void;
  onRedo: () => void;
  currentSpreadIndex: number;
  totalSpreads: number;
  onPrevSpread: () => void;
  onNextSpread: () => void;
  showSafeMargins: boolean;
  onToggleSafeMargins: () => void;
  viewMode: StudioViewMode;
  onChangeViewMode: (mode: StudioViewMode) => void;
  zoomLevel: StudioZoomLevel;
  onChangeZoomLevel: (zoom: StudioZoomLevel) => void;
  formatId?: AlbumFormatId;
  onChangeFormatId?: (formatId: AlbumFormatId) => void;
  onRequestRegeneration: () => void;
  isSaved: boolean;
  albumTitle: string;
  destination: string;
  formatName?: string;
  onToggleAiAssistant?: () => void;
  isAiAssistantOpen?: boolean;
  onAiCreativeCompose?: () => void;
  onExportPdf?: () => void;
}

export function StudioToolbar({
  canUndo,
  canRedo,
  onUndo,
  onRedo,
  currentSpreadIndex,
  totalSpreads,
  onPrevSpread,
  onNextSpread,
  showSafeMargins,
  onToggleSafeMargins,
  viewMode,
  onChangeViewMode,
  zoomLevel,
  onChangeZoomLevel,
  formatId,
  onChangeFormatId,
  onRequestRegeneration,
  isSaved,
  albumTitle,
  destination,
  formatName,
  onToggleAiAssistant,
  isAiAssistantOpen = false,
  onAiCreativeCompose,
  onExportPdf,
}: StudioToolbarProps) {
  return (
    <header className="bg-[#FFFFFF] border border-[#E8E2D5] rounded-sm p-3.5 shadow-2xs flex flex-col md:flex-row items-stretch md:items-center justify-between gap-3 text-xs">
      {/* Left Section: Document Identity, Undo/Redo & Save Status */}
      <div className="flex items-center gap-3 flex-wrap">
        {/* Undo / Redo Button Group */}
        <div className="flex items-center bg-[#FAF8F5] border border-[#D5CCC0] rounded-xs p-0.5">
          <button
            onClick={onUndo}
            disabled={!canUndo}
            className="cursor-pointer p-1.5 rounded-xs text-[#5C564E] hover:text-[#191816] disabled:opacity-30 disabled:cursor-not-allowed transition-colors"
            title="Undo (Ctrl+Z)"
            aria-label="Undo"
          >
            <Undo2 className="w-3.5 h-3.5" />
          </button>
          <span className="w-px h-3.5 bg-[#D5CCC0]" />
          <button
            onClick={onRedo}
            disabled={!canRedo}
            className="cursor-pointer p-1.5 rounded-xs text-[#5C564E] hover:text-[#191816] disabled:opacity-30 disabled:cursor-not-allowed transition-colors"
            title="Redo (Ctrl+Y)"
            aria-label="Redo"
          >
            <Redo2 className="w-3.5 h-3.5" />
          </button>
        </div>

        {/* Save Status Badge */}
        <div className="flex items-center gap-1.5 text-[11px] text-[#736B63] px-2 py-1 rounded-xs bg-[#FAF8F5] border border-[#E8E2D5]">
          <span
            className={`w-2 h-2 rounded-full ${
              isSaved ? 'bg-[#2E4C38]' : 'bg-[#C89666] animate-pulse'
            }`}
          />
          <span className="font-medium text-[#191816]">
            {isSaved ? 'Studio Saved' : 'Unsaved Changes'}
          </span>
        </div>

        <span className="hidden lg:inline text-[#D5CCC0]">|</span>

        {/* Monograph Breadcrumb Info */}
        <div className="hidden lg:flex items-center gap-2 text-[11px] text-[#736B63]">
          <span className="font-semibold text-[#191816] truncate max-w-[180px]">{albumTitle}</span>
          <span>•</span>
          <span className="text-[#8F4832] font-medium">{destination}</span>
          {formatName && (
            <>
              <span>•</span>
              <span className="text-[#5C564E]">{formatName}</span>
            </>
          )}
        </div>
      </div>

      {/* Center Section: Spread Navigation & View Mode */}
      <div className="flex items-center gap-3 justify-center">
        {/* Spread Navigation Arrows */}
        <div className="flex items-center bg-[#FAF8F5] border border-[#D5CCC0] rounded-xs p-0.5">
          <button
            onClick={onPrevSpread}
            disabled={currentSpreadIndex === 0}
            className="cursor-pointer p-1.5 rounded-xs text-[#5C564E] hover:text-[#191816] disabled:opacity-30 disabled:cursor-not-allowed transition-colors"
            title="Previous Spread"
          >
            <ChevronLeft className="w-4 h-4" />
          </button>
          <span className="text-xs font-mono font-semibold text-[#191816] px-2.5">
            Spread {currentSpreadIndex + 1} of {totalSpreads}
          </span>
          <button
            onClick={onNextSpread}
            disabled={currentSpreadIndex >= totalSpreads - 1}
            className="cursor-pointer p-1.5 rounded-xs text-[#5C564E] hover:text-[#191816] disabled:opacity-30 disabled:cursor-not-allowed transition-colors"
            title="Next Spread"
          >
            <ChevronRight className="w-4 h-4" />
          </button>
        </div>

        {/* View Mode Toggle: Spread vs Left vs Right */}
        <div className="hidden sm:flex items-center bg-[#FAF8F5] border border-[#D5CCC0] rounded-xs p-0.5">
          <button
            onClick={() => onChangeViewMode('spread')}
            className={`cursor-pointer px-2.5 py-1 rounded-xs text-[11px] font-semibold transition-colors flex items-center gap-1 ${
              viewMode === 'spread'
                ? 'bg-[#191816] text-[#FBF9F5]'
                : 'text-[#736B63] hover:text-[#191816]'
            }`}
          >
            <BookOpen className="w-3 h-3" />
            <span>Spread</span>
          </button>
          <button
            onClick={() => onChangeViewMode('single-left')}
            className={`cursor-pointer px-2 py-1 rounded-xs text-[11px] font-semibold transition-colors ${
              viewMode === 'single-left'
                ? 'bg-[#191816] text-[#FBF9F5]'
                : 'text-[#736B63] hover:text-[#191816]'
            }`}
          >
            Left
          </button>
          <button
            onClick={() => onChangeViewMode('single-right')}
            className={`cursor-pointer px-2 py-1 rounded-xs text-[11px] font-semibold transition-colors ${
              viewMode === 'single-right'
                ? 'bg-[#191816] text-[#FBF9F5]'
                : 'text-[#736B63] hover:text-[#191816]'
            }`}
          >
            Right
          </button>
        </div>
      </div>

      {/* Right Section: Page Size, Guides, Zoom & Export */}
      <div className="flex items-center gap-2 justify-end flex-wrap">
        {onChangeFormatId && (
          <select
            value={formatId || 'a4-portrait'}
            onChange={(e) => onChangeFormatId(e.target.value as AlbumFormatId)}
            title="Page Size"
            className="cursor-pointer bg-[#FAF8F5] border border-[#D5CCC0] rounded-xs px-2 py-1 text-[11px] font-medium text-[#191816] focus:outline-hidden"
          >
            {Object.values(STANDARD_ALBUM_FORMATS).map((fmt) => (
              <option key={fmt.id} value={fmt.id}>
                {fmt.aspectRatioLabel}
              </option>
            ))}
          </select>
        )}

        {/* Zoom Selector */}
        <div className="flex items-center gap-1 bg-[#FAF8F5] border border-[#D5CCC0] rounded-xs px-2 py-1">
          <ZoomIn className="w-3 h-3 text-[#8F877E]" />
          <select
            value={zoomLevel}
            onChange={(e) => onChangeZoomLevel(Number(e.target.value) as StudioZoomLevel)}
            className="cursor-pointer bg-transparent text-[11px] font-mono text-[#191816] focus:outline-hidden"
          >
            <option value={0.75}>75%</option>
            <option value={1.0}>100%</option>
            <option value={1.25}>125%</option>
            <option value={1.5}>150%</option>
          </select>
        </div>

        {/* Print Safe Margins Toggle */}
        <button
          onClick={onToggleSafeMargins}
          className={`cursor-pointer px-2.5 py-1.5 rounded-xs text-xs font-medium border flex items-center gap-1.5 transition-colors ${
            showSafeMargins
              ? 'bg-[#191816] text-[#FBF9F5] border-[#191816]'
              : 'bg-[#FAF8F5] text-[#5C564E] border-[#D5CCC0] hover:text-[#191816]'
          }`}
          title="Toggle Print Margin & Bleed Guides"
        >
          <ShieldCheck className="w-3.5 h-3.5 text-[#8F4832]" />
          <span className="hidden md:inline">Guides</span>
        </button>

        {/* One-Click AI Creative Compose */}
        {onAiCreativeCompose && (
          <button
            onClick={onAiCreativeCompose}
            className="cursor-pointer px-3 py-1.5 rounded-xs bg-[#8F4832] hover:bg-[#723624] text-[#FBF9F5] text-xs font-semibold uppercase tracking-wider flex items-center gap-1.5 transition-colors"
            title="Let AI creatively merge harmonious photos across pages"
          >
            <Wand2 className="w-3.5 h-3.5 text-[#FBF9F5]" />
            <span>AI Compose</span>
          </button>
        )}

        {/* AI Art Director Assistant Button */}
        {onToggleAiAssistant && (
          <button
            onClick={onToggleAiAssistant}
            className={`cursor-pointer px-3 py-1.5 rounded-xs text-xs font-semibold uppercase tracking-wider flex items-center gap-1.5 transition-all ${
              isAiAssistantOpen
                ? 'bg-[#8F4832] text-[#FBF9F5] shadow-sm'
                : 'bg-[#191816] hover:bg-[#8F4832] text-[#FBF9F5]'
            }`}
            title="Open AI Art Director & Natural Language Command Assistant"
          >
            <Sparkles className="w-3.5 h-3.5 text-[#FBF9F5]" />
            <span>AI Art Director</span>
          </button>
        )}

        {/* Export PDF Trigger */}
        {onExportPdf && (
          <button
            onClick={onExportPdf}
            className="cursor-pointer px-3 py-1.5 rounded-xs bg-[#2E4C38] hover:bg-[#233C2C] text-[#FBF9F5] text-xs font-semibold uppercase tracking-wider flex items-center gap-1.5 transition-colors shadow-2xs"
            title="Export Print-Ready PDF Monograph"
          >
            <Printer className="w-3.5 h-3.5 text-[#FBF9F5]" />
            <span>Export PDF</span>
          </button>
        )}

        {/* Safe Regeneration Trigger */}
        <button
          onClick={onRequestRegeneration}
          className="cursor-pointer px-3 py-1.5 rounded-xs bg-[#F4EFEA] hover:bg-[#EAE0D5] text-[#8F4832] border border-[#E5DDD0] text-xs font-semibold uppercase tracking-wider flex items-center gap-1.5 transition-colors"
          title="Safely re-synthesize album layout"
        >
          <RefreshCw className="w-3.5 h-3.5" />
          <span className="hidden sm:inline">Regenerate</span>
        </button>
      </div>
    </header>
  );
}
