'use client';

import React, { useState, useEffect } from 'react';
import {
  Sparkles,
  X,
  Compass,
  Send,
  AlertCircle,
  HelpCircle,
  CheckCircle2,
  RefreshCw,
} from 'lucide-react';
import {
  AiProviderStatus,
  EditorialArtBrief,
  AiDesignProposal,
  ArtDirectionStyle,
} from '@/core/types/aiIntelligence';
import { PageSpread, CuratedPhotoItem, DestinationTheme } from '@/core/types';
import {
  buildEditRequestContext,
  validateProposalAgainstAlbum,
} from '@/core/modules/aiDesignIntelligence/naturalLanguageCommandPipeline';
import {
  generateLocalArtBrief,
  ALTERNATIVE_ART_DIRECTIONS,
} from '@/core/modules/aiDesignIntelligence/localArtDirector';
import { parseLocalDesignCommand } from '@/core/modules/aiDesignIntelligence/localIntentParser';

interface AiDesignAssistantPanelProps {
  isOpen: boolean;
  onClose: () => void;
  albumId: string;
  destination: string;
  albumTitle: string;
  spreads: PageSpread[];
  photos: CuratedPhotoItem[];
  theme: DestinationTheme;
  activeSpreadIndex: number;
  onApplyProposal: (proposal: AiDesignProposal) => void;
  onApplyArtDirection: (styleId: ArtDirectionStyle) => void;
}

export function AiDesignAssistantPanel({
  isOpen,
  onClose,
  albumId,
  destination,
  albumTitle,
  spreads,
  photos,
  theme,
  activeSpreadIndex,
  onApplyProposal,
  onApplyArtDirection,
}: AiDesignAssistantPanelProps) {
  const [activeTab, setActiveTab] = useState<'assistant' | 'brief'>('assistant');
  const [providerStatus, setProviderStatus] = useState<AiProviderStatus | null>(null);
  const [prompt, setPrompt] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  // Active proposal waiting for user approval
  const [activeProposal, setActiveProposal] = useState<AiDesignProposal | null>(null);
  const [appliedProposalId, setAppliedProposalId] = useState<string | null>(null);

  // Art director brief state initialized directly
  const [artBrief, setArtBrief] = useState<EditorialArtBrief | null>(() =>
    generateLocalArtBrief(destination, albumTitle, theme, photos)
  );

  const handleRegenerateBrief = () => {
    setArtBrief(generateLocalArtBrief(destination, albumTitle, theme, photos));
  };

  useEffect(() => {
    if (!isOpen) return;

    let ignore = false;
    fetch('/api/ai/status')
      .then((res) => (res.ok ? res.json() : null))
      .then((data: AiProviderStatus | null) => {
        if (!ignore && data) {
          setProviderStatus(data);
        }
      })
      .catch(() => {
        // default fallback
      });

    return () => {
      ignore = true;
    };
  }, [isOpen]);

  // Submit natural language prompt
  const handleCommandSubmit = async (customPrompt?: string) => {
    const textToSubmit = (customPrompt || prompt).trim();
    if (!textToSubmit) return;

    setIsLoading(true);
    setErrorMessage(null);
    setAppliedProposalId(null);

    const requestContext = buildEditRequestContext(
      albumId,
      destination,
      albumTitle,
      spreads,
      activeSpreadIndex,
      theme,
      textToSubmit
    );

    try {
      const res = await fetch('/api/ai/design-assistant', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(requestContext),
      });

      if (res.ok) {
        const data = await res.json();
        const proposal: AiDesignProposal = data.proposal;

        // Runtime validate against album
        const validation = validateProposalAgainstAlbum(proposal, spreads);
        if (validation.isValid) {
          setActiveProposal({
            ...proposal,
            actions: validation.sanitizedActions,
          });
        } else {
          setErrorMessage(
            'The AI proposal could not be safely mapped to current album pages. Please try rephrasing your request.'
          );
        }
      } else {
        // Fallback to local parser
        const localProposal = parseLocalDesignCommand(requestContext);
        const validation = validateProposalAgainstAlbum(localProposal, spreads);
        if (validation.isValid) {
          setActiveProposal(localProposal);
        } else {
          setErrorMessage('Could not process this design request. Try a suggested command chip.');
        }
      }
    } catch {
      // Local fallback
      const localProposal = parseLocalDesignCommand(requestContext);
      setActiveProposal(localProposal);
    } finally {
      setIsLoading(false);
    }
  };

  const handleApplyCurrentProposal = () => {
    if (!activeProposal) return;
    onApplyProposal(activeProposal);
    setAppliedProposalId(activeProposal.proposalId);
    setActiveProposal(null);
    setPrompt('');
  };

  const handleCancelProposal = () => {
    setActiveProposal(null);
  };

  if (!isOpen) return null;

  return (
    <div className="fixed inset-y-0 right-0 z-50 w-full max-w-lg bg-[#FBF9F5] border-l border-[#D5CCC0] shadow-2xl flex flex-col overflow-hidden animate-in slide-in-from-right duration-200">
      {/* 1. Header Bar with Luxury Editorial Typography */}
      <div className="p-4 sm:p-5 border-b border-[#E8E2D5] bg-[#FFFFFF] shrink-0">
        <div className="flex items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <span className="p-1.5 rounded-xs bg-[#8F4832]/10 text-[#8F4832]">
              <Sparkles className="w-4 h-4" />
            </span>
            <div>
              <h2 className="font-editorial-serif text-lg font-semibold text-[#191816]">
                Editorial Art Director
              </h2>
              <p className="text-[11px] text-[#736B63]">
                AI-assisted layout styling, visual rhythm & natural commands
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="cursor-pointer p-1.5 rounded-xs text-[#736B63] hover:text-[#191816] hover:bg-[#F4EFEA] transition-colors"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Provider Status Pill */}
        <div className="mt-3.5 pt-3 border-t border-[#F0EBE1] flex items-center justify-between text-xs">
          <div className="flex items-center gap-2">
            <span
              className={`w-2 h-2 rounded-full ${
                providerStatus?.isConfigured ? 'bg-[#2E4C38] animate-pulse' : 'bg-[#B5852A]'
              }`}
            />
            <span className="font-medium text-[#191816]">
              {providerStatus?.isConfigured
                ? 'Google Gemini 2.0 Flash Active'
                : 'Cloud AI: Not Configured'}
            </span>
            <span className="text-[10px] text-[#8F877E]">
              ({providerStatus?.isConfigured ? 'Live Multimodal Vision' : 'Local Deterministic Rules'})
            </span>
          </div>

          <button
            onClick={() => {
              void fetch('/api/ai/status')
                .then((res) => (res.ok ? res.json() : null))
                .then((data: AiProviderStatus | null) => {
                  if (data) setProviderStatus(data);
                });
            }}
            title="Refresh AI Provider Status"
            className="cursor-pointer text-[#8F877E] hover:text-[#191816] p-1 rounded-xs transition-colors"
          >
            <RefreshCw className="w-3 h-3" />
          </button>
        </div>

        {/* Tab Switcher */}
        <div className="mt-4 flex items-center gap-2 border-b border-[#E8E2D5] -mb-5">
          <button
            onClick={() => setActiveTab('assistant')}
            className={`cursor-pointer pb-2.5 text-xs font-semibold tracking-wider uppercase border-b-2 transition-colors flex items-center gap-1.5 ${
              activeTab === 'assistant'
                ? 'border-[#191816] text-[#191816]'
                : 'border-transparent text-[#736B63] hover:text-[#191816]'
            }`}
          >
            <Sparkles className="w-3.5 h-3.5" /> Design Assistant
          </button>
          <button
            onClick={() => setActiveTab('brief')}
            className={`cursor-pointer pb-2.5 text-xs font-semibold tracking-wider uppercase border-b-2 transition-colors flex items-center gap-1.5 ${
              activeTab === 'brief'
                ? 'border-[#191816] text-[#191816]'
                : 'border-transparent text-[#736B63] hover:text-[#191816]'
            }`}
          >
            <Compass className="w-3.5 h-3.5" /> Art Direction Brief
          </button>
        </div>
      </div>

      {/* 2. Scrollable Body Content */}
      <div className="flex-1 overflow-y-auto p-4 sm:p-5 space-y-6">
        {/* Error message banner */}
        {errorMessage && (
          <div className="p-3 bg-[#FDF4F2] border border-[#F5D5CE] rounded-xs text-xs text-[#8F4832] flex items-start gap-2">
            <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
            <div className="flex-1">
              <span>{errorMessage}</span>
              <button
                onClick={() => setErrorMessage(null)}
                className="cursor-pointer ml-2 underline text-[11px] font-semibold"
              >
                Dismiss
              </button>
            </div>
          </div>
        )}

        {/* Successful applied banner */}
        {appliedProposalId && (
          <div className="p-3 bg-[#F0F5F2] border border-[#C5DACF] rounded-xs text-xs text-[#2E4C38] flex items-center justify-between">
            <div className="flex items-center gap-2">
              <CheckCircle2 className="w-4 h-4 shrink-0" />
              <span>Proposed changes applied to studio spreads and saved to history!</span>
            </div>
            <span className="text-[10px] font-mono text-[#5C564E]">Ctrl+Z to Undo</span>
          </div>
        )}

        {/* TAB 1: DESIGN ASSISTANT (NATURAL LANGUAGE) */}
        {activeTab === 'assistant' && (
          <div className="space-y-6">
            {/* Input Box for Natural Language Commands */}
            <div className="bg-[#FFFFFF] border border-[#E8E2D5] rounded-sm p-4 shadow-2xs space-y-3">
              <label className="text-[11px] font-bold uppercase tracking-wider text-[#5C564E] block">
                Direct Your Art Director
              </label>

              <div className="relative">
                <textarea
                  value={prompt}
                  onChange={(e) => setPrompt(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' && !e.shiftKey) {
                      e.preventDefault();
                      handleCommandSubmit();
                    }
                  }}
                  rows={3}
                  placeholder="e.g. &ldquo;Make the opening spread more cinematic&rdquo;, &ldquo;Add more whitespace on this page&rdquo;, &ldquo;Give this album a warm travel journal look&rdquo;..."
                  className="w-full text-xs p-3 rounded-xs border border-[#D5CCC0] bg-[#FAF8F5] focus:outline-hidden focus:border-[#191816] focus:bg-[#FFFFFF] transition-all resize-none text-[#191816]"
                />
              </div>

              <div className="flex items-center justify-between pt-1">
                <span className="text-[10px] text-[#8F877E]">Press Enter to submit request</span>
                <button
                  onClick={() => handleCommandSubmit()}
                  disabled={isLoading || !prompt.trim()}
                  className="cursor-pointer inline-flex items-center gap-1.5 px-4 py-2 rounded-xs bg-[#191816] text-[#FBF9F5] text-xs font-semibold uppercase tracking-wider hover:bg-[#8F4832] disabled:opacity-30 disabled:cursor-not-allowed transition-colors"
                >
                  {isLoading ? (
                    <>
                      <RefreshCw className="w-3.5 h-3.5 animate-spin" />
                      <span>Thinking...</span>
                    </>
                  ) : (
                    <>
                      <Send className="w-3.5 h-3.5" />
                      <span>Propose Edit</span>
                    </>
                  )}
                </button>
              </div>
            </div>

            {/* Quick Inspiration Chips */}
            <div className="space-y-2">
              <span className="text-[10px] font-semibold uppercase tracking-wider text-[#736B63]">
                Quick Editorial Commands
              </span>
              <div className="flex flex-wrap gap-1.5">
                {[
                  'Make the opening spread more cinematic',
                  'Add more whitespace on this page',
                  'Give this album a warm travel journal look',
                  'Make the captions shorter',
                  'Apply minimal fine-art aesthetic',
                  'Switch to asymmetric diptych',
                  'Create a calm closing page',
                ].map((chip) => (
                  <button
                    key={chip}
                    onClick={() => {
                      setPrompt(chip);
                      handleCommandSubmit(chip);
                    }}
                    className="cursor-pointer text-[11px] px-2.5 py-1 rounded-full bg-[#FAF8F5] hover:bg-[#F0EBE1] border border-[#E8E2D5] text-[#5C564E] hover:text-[#191816] transition-colors text-left"
                  >
                    {chip}
                  </button>
                ))}
              </div>
            </div>

            {/* ACTIVE PROPOSAL PREVIEW CARD (STEP 5 & 6) */}
            {activeProposal && (
              <div className="bg-[#FFFFFF] border-2 border-[#8F4832] rounded-sm p-4 sm:p-5 shadow-md space-y-4 animate-in fade-in zoom-in-95 duration-150">
                <div className="flex items-start justify-between gap-2 border-b border-[#E8E2D5] pb-3">
                  <div>
                    <span className="text-[9px] font-bold uppercase tracking-[0.2em] px-2 py-0.5 rounded-xs bg-[#8F4832]/10 text-[#8F4832]">
                      Proposed Album Refinement
                    </span>
                    <h3 className="font-editorial-serif text-base font-semibold text-[#191816] mt-1">
                      {activeProposal.interpretedIntent}
                    </h3>
                  </div>
                  <span className="text-[10px] text-[#8F877E] shrink-0 font-mono">
                    {activeProposal.isModelGenerated ? 'Gemini 2.0' : 'Local AI'}
                  </span>
                </div>

                <p className="text-xs text-[#5C564E] leading-relaxed italic">
                  &ldquo;{activeProposal.rationale}&rdquo;
                </p>

                {/* Clarification prompt if present */}
                {activeProposal.clarificationQuestion && (
                  <div className="p-2.5 bg-[#FAF8F5] border border-[#E8E2D5] rounded-xs text-xs text-[#736B63] flex items-start gap-2">
                    <HelpCircle className="w-4 h-4 text-[#8F4832] shrink-0 mt-0.5" />
                    <span>{activeProposal.clarificationQuestion}</span>
                  </div>
                )}

                {/* Allowlisted Actions Summary */}
                <div className="space-y-2">
                  <span className="text-[10px] uppercase font-bold tracking-wider text-[#736B63] block">
                    Allowlisted Operations ({activeProposal.actions.length})
                  </span>
                  <div className="space-y-1.5">
                    {activeProposal.actions.map((act, idx) => (
                      <div
                        key={idx}
                        className="p-2 rounded-xs bg-[#FBF9F5] border border-[#E8E2D5] text-[11px] flex items-center justify-between"
                      >
                        <div className="flex items-center gap-2">
                          <span className="font-mono text-[#8F4832] text-[10px]">
                            {act.type.replace(/_/g, ' ')}
                          </span>
                          {'pageNumber' in act && (
                            <span className="text-[#191816] font-semibold">
                              Page {act.pageNumber}
                            </span>
                          )}
                        </div>
                        {act.rationale && (
                          <span className="text-[10px] text-[#736B63] truncate max-w-[180px]">
                            {act.rationale}
                          </span>
                        )}
                      </div>
                    ))}
                  </div>
                </div>

                {/* Explicit Apply or Cancel Action Controls */}
                <div className="flex items-center justify-end gap-2.5 pt-3 border-t border-[#E8E2D5]">
                  <button
                    onClick={handleCancelProposal}
                    className="cursor-pointer px-4 py-2 rounded-xs border border-[#D5CCC0] text-xs font-semibold text-[#5C564E] hover:text-[#191816] hover:bg-[#FAF8F5] transition-colors"
                  >
                    Cancel
                  </button>
                  <button
                    onClick={handleApplyCurrentProposal}
                    className="cursor-pointer inline-flex items-center gap-1.5 px-5 py-2 rounded-xs bg-[#2E4C38] text-[#FBF9F5] text-xs font-semibold uppercase tracking-wider hover:bg-[#1E3325] shadow-xs transition-colors"
                  >
                    <CheckCircle2 className="w-3.5 h-3.5" />
                    <span>Apply Changes</span>
                  </button>
                </div>
              </div>
            )}
          </div>
        )}

        {/* TAB 2: EDITORIAL ART DIRECTION BRIEF */}
        {activeTab === 'brief' && artBrief && (
          <div className="space-y-6">
            {/* Executive Summary Card */}
            <div className="bg-[#FFFFFF] border border-[#E8E2D5] rounded-sm p-5 shadow-2xs space-y-3">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-[0.2em] text-[#8F4832]">
                  <Compass className="w-3.5 h-3.5" />
                  <span>Editorial Thesis</span>
                </div>
                <button
                  onClick={handleRegenerateBrief}
                  title="Regenerate Art Brief"
                  className="cursor-pointer text-xs text-[#736B63] hover:text-[#191816] flex items-center gap-1 transition-colors"
                >
                  <RefreshCw className="w-3 h-3" />
                  <span>Regenerate</span>
                </button>
              </div>
              <h3 className="font-editorial-serif text-xl font-normal text-[#191816]">
                {artBrief.title}
              </h3>
              <p className="text-xs text-[#5C564E] leading-relaxed">
                {artBrief.executiveSummary}
              </p>
            </div>

            {/* Visual Rhythm & Whitespace */}
            <div className="bg-[#FFFFFF] border border-[#E8E2D5] rounded-sm p-4 shadow-2xs space-y-2.5 text-xs">
              <h4 className="font-semibold text-[#191816] uppercase text-[10px] tracking-wider">
                Visual Rhythm & Whitespace
              </h4>
              <p className="text-[#5C564E]">{artBrief.visualRhythmStrategy.paceDescription}</p>
              <p className="text-[11px] text-[#736B63] italic">
                &ldquo;{artBrief.visualRhythmStrategy.whitespacePhilosophy}&rdquo;
              </p>
            </div>

            {/* Typography & Color Strategy */}
            <div className="grid grid-cols-2 gap-3">
              <div className="bg-[#FFFFFF] border border-[#E8E2D5] rounded-sm p-3.5 shadow-2xs space-y-1.5">
                <span className="text-[10px] font-bold uppercase tracking-wider text-[#736B63]">
                  Color Strategy
                </span>
                <div className="flex items-center gap-1.5 pt-1">
                  <span
                    className="w-4 h-4 rounded-full border border-black/10 shadow-xs"
                    style={{ backgroundColor: artBrief.colorStrategy.primaryAccent }}
                  />
                  <span
                    className="w-4 h-4 rounded-full border border-black/10 shadow-xs"
                    style={{ backgroundColor: artBrief.colorStrategy.secondaryAccent }}
                  />
                  <span
                    className="w-4 h-4 rounded-full border border-black/10 shadow-xs"
                    style={{ backgroundColor: artBrief.colorStrategy.backgroundWash }}
                  />
                </div>
                <p className="text-[10px] text-[#736B63] pt-1">
                  {artBrief.colorStrategy.rationale}
                </p>
              </div>

              <div className="bg-[#FFFFFF] border border-[#E8E2D5] rounded-sm p-3.5 shadow-2xs space-y-1.5">
                <span className="text-[10px] font-bold uppercase tracking-wider text-[#736B63]">
                  Typography Scale
                </span>
                <p className="text-[11px] font-medium text-[#191816]">
                  {artBrief.typographyDirection.titleScale}
                </p>
                <p className="text-[10px] text-[#736B63]">
                  {artBrief.typographyDirection.captionTreatment}
                </p>
              </div>
            </div>

            {/* 6 Alternative Art Direction Cards */}
            <div className="space-y-3">
              <h4 className="font-semibold text-xs text-[#191816] uppercase tracking-wider">
                Alternative Art Directions
              </h4>
              <p className="text-[11px] text-[#736B63]">
                Switch the visual thesis of the monograph. Theme colors pass all WCAG AA print accessibility checks.
              </p>

              <div className="space-y-2.5">
                {ALTERNATIVE_ART_DIRECTIONS.map((direction) => (
                  <div
                    key={direction.id}
                    className="bg-[#FFFFFF] border border-[#E8E2D5] rounded-sm p-4 hover:border-[#8F4832] transition-colors shadow-2xs space-y-2"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <h5 className="font-editorial-serif text-sm font-semibold text-[#191816]">
                          {direction.title}
                        </h5>
                        <span className="text-[10px] text-[#8F4832] font-medium block">
                          {direction.tagline}
                        </span>
                      </div>
                      <button
                        onClick={() => onApplyArtDirection(direction.id)}
                        className="cursor-pointer px-3 py-1.5 rounded-xs bg-[#FAF8F5] hover:bg-[#191816] text-[#191816] hover:text-[#FBF9F5] border border-[#D5CCC0] text-[10px] font-semibold uppercase tracking-wider transition-colors shrink-0"
                      >
                        Apply Direction
                      </button>
                    </div>

                    <p className="text-xs text-[#5C564E] leading-relaxed">
                      {direction.description}
                    </p>

                    <div className="pt-2 border-t border-[#F0EBE1] flex items-center justify-between text-[10px] text-[#8F877E]">
                      <span>Typography: {direction.typographyPairing.headingFont}</span>
                      <span className="capitalize">Density: {direction.suggestedDensity}</span>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        )}
      </div>

      {/* 3. Footer Bar with Environment Instructions when Unconfigured */}
      {!providerStatus?.isConfigured && (
        <div className="p-3.5 bg-[#FAF8F5] border-t border-[#E8E2D5] text-[11px] text-[#736B63] space-y-1">
          <div className="flex items-center gap-1.5 text-[#8D6519] font-medium">
            <AlertCircle className="w-3.5 h-3.5 shrink-0" />
            <span>To enable live Google Gemini 2.0 Flash:</span>
          </div>
          <p className="text-[10px] text-[#8F877E]">
            Add <code className="bg-[#EAE4DC] px-1 py-0.5 rounded-xs text-[#191816]">GEMINI_API_KEY=your_key</code> to <code className="text-[#191816]">.env.local</code> and restart dev server.
          </p>
        </div>
      )}
    </div>
  );
}
