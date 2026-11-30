'use client';

import React, { useState } from 'react';
import Image from 'next/image';
import { Eye, Layers, Shield } from 'lucide-react';

type PreviewMode = 'asymmetric-diptych' | 'panoramic-hero' | 'feature-details';

export function EditorialSpreadPreview() {
  const [activeMode, setActiveMode] = useState<PreviewMode>('asymmetric-diptych');

  return (
    <section className="py-20 bg-[#F4EFEA] border-b border-[#E8E2D5]">
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        {/* Section Header */}
        <div className="flex flex-col md:flex-row md:items-end justify-between mb-12 gap-6">
          <div>
            <div className="inline-flex items-center gap-1.5 text-xs uppercase tracking-[0.2em] font-semibold text-[#8F4832] mb-3">
              <Eye className="w-3.5 h-3.5" /> Spread Simulation & Page Rhythm
            </div>
            <h2 className="font-editorial-serif text-3xl sm:text-5xl font-normal text-[#191816]">
              Designed with the restraint of an art director.
            </h2>
            <p className="mt-3 text-sm text-[#5C564E] max-w-xl">
              Unlike generic photo collages that crowd every square inch, Atelier Voyage balances
              asymmetrical focal weight, generous margins, and destination-tuned typography.
            </p>
          </div>

          {/* Interactive Layout Switcher */}
          <div className="flex items-center gap-2 p-1.5 bg-[#E8E1D5] rounded-sm self-start md:self-auto">
            <button
              onClick={() => setActiveMode('asymmetric-diptych')}
              className={`cursor-pointer px-3.5 py-2 text-xs font-medium tracking-wide rounded-xs transition-all ${
                activeMode === 'asymmetric-diptych'
                  ? 'bg-[#191816] text-[#FBF9F5] shadow-xs'
                  : 'text-[#5C564E] hover:text-[#191816]'
              }`}
            >
              Asymmetric Diptych
            </button>
            <button
              onClick={() => setActiveMode('panoramic-hero')}
              className={`cursor-pointer px-3.5 py-2 text-xs font-medium tracking-wide rounded-xs transition-all ${
                activeMode === 'panoramic-hero'
                  ? 'bg-[#191816] text-[#FBF9F5] shadow-xs'
                  : 'text-[#5C564E] hover:text-[#191816]'
              }`}
            >
              Panoramic Hero
            </button>
            <button
              onClick={() => setActiveMode('feature-details')}
              className={`cursor-pointer px-3.5 py-2 text-xs font-medium tracking-wide rounded-xs transition-all ${
                activeMode === 'feature-details'
                  ? 'bg-[#191816] text-[#FBF9F5] shadow-xs'
                  : 'text-[#5C564E] hover:text-[#191816]'
              }`}
            >
              Feature & Details
            </button>
          </div>
        </div>

        {/* The Open Photobook Spread Canvas */}
        <div className="relative mx-auto max-w-6xl rounded-sm p-4 sm:p-8 bg-[#EBE4DA] shadow-2xl border border-[#D5CCC0]">
          {/* Simulated Two-Page Spread */}
          <div className="relative grid grid-cols-1 md:grid-cols-2 bg-[#FBF9F5] rounded-xs shadow-inner overflow-hidden border border-[#E0D8CB]">
            {/* Center Book Spine Shadow / Gutter */}
            <div className="hidden md:block absolute top-0 bottom-0 left-1/2 -translate-x-1/2 w-8 z-30 pointer-events-none bg-gradient-to-r from-transparent via-[#000000]/8 to-transparent" />

            {/* LEFT FOLIO PAGE */}
            <div className="relative p-6 sm:p-10 md:p-14 flex flex-col justify-between min-h-[460px] sm:min-h-[560px] border-b md:border-b-0 md:border-r border-[#E8E2D5]">
              {/* Header / Chapter Label */}
              <div className="flex items-center justify-between text-[11px] uppercase tracking-[0.25em] text-[#8F877E] font-medium">
                <span>Atelier Voyage</span>
                <span>Amalfi Monograph — Vol. I</span>
              </div>

              {/* Main Content Area Left Page */}
              <div className="my-auto py-6">
                {activeMode === 'asymmetric-diptych' && (
                  <div className="space-y-4">
                    <div className="relative aspect-[4/5] w-full max-w-md mx-auto overflow-hidden shadow-xs border border-[#191816]/5">
                      <Image
                        src="https://images.unsplash.com/photo-1533105079780-92b9be482077?q=80&w=1200&auto=format&fit=crop"
                        alt="Amalfi Coast cliffside at dusk"
                        fill
                        className="object-cover"
                        sizes="(max-width: 768px) 100vw, 50vw"
                        priority
                      />
                    </div>
                    <p className="text-[11px] text-[#736B63] italic text-center font-editorial-serif tracking-wide">
                      Fig 01. The golden cliffside descending into the Tyrrhenian Sea.
                    </p>
                  </div>
                )}

                {activeMode === 'panoramic-hero' && (
                  <div className="pr-4 md:pr-10 space-y-6">
                    <span className="text-xs uppercase tracking-[0.2em] font-semibold text-[#8F4832]">
                      Chapter II — Sea & Stone
                    </span>
                    <h3 className="font-editorial-serif text-3xl sm:text-4xl text-[#191816] leading-snug font-normal">
                      “Between the steep terraces of lemon groves and the infinite azure horizon,
                      time slowed into an afternoon haze.”
                    </h3>
                    <div className="w-12 h-px bg-[#8F4832]/40" />
                    <p className="text-xs text-[#5C564E] leading-relaxed max-w-sm">
                      Coordinates 40°37′58″N 14°36′07″E. Recorded during midday descent along the
                      Sentiero degli Dei trail, Amalfi Peninsula.
                    </p>
                  </div>
                )}

                {activeMode === 'feature-details' && (
                  <div className="space-y-4">
                    <div className="relative aspect-[16/10] w-full overflow-hidden shadow-xs border border-[#191816]/5">
                      <Image
                        src="https://images.unsplash.com/photo-1516483638261-f4dbaf036963?q=80&w=1200&auto=format&fit=crop"
                        alt="Terraced village of Positano"
                        fill
                        className="object-cover"
                        sizes="(max-width: 768px) 100vw, 50vw"
                      />
                    </div>
                    <div className="flex items-baseline justify-between border-t border-[#E8E2D5] pt-3">
                      <span className="font-editorial-serif text-lg text-[#191816]">
                        Positano Skyline
                      </span>
                      <span className="text-[10px] tracking-widest text-[#8F877E] uppercase">
                        ISO 100 • 35mm
                      </span>
                    </div>
                  </div>
                )}
              </div>

              {/* Page Folio Footer */}
              <div className="flex items-center justify-between text-[11px] tracking-[0.15em] text-[#8F877E]">
                <span>14</span>
                <span className="uppercase">Positano, Italy</span>
              </div>
            </div>

            {/* RIGHT FOLIO PAGE */}
            <div className="relative p-6 sm:p-10 md:p-14 flex flex-col justify-between min-h-[460px] sm:min-h-[560px]">
              {/* Header / Chapter Label */}
              <div className="flex items-center justify-between text-[11px] uppercase tracking-[0.25em] text-[#8F877E] font-medium">
                <span>The Coastal Escape Theme</span>
                <span>Plate 07</span>
              </div>

              {/* Main Content Area Right Page */}
              <div className="my-auto py-6">
                {activeMode === 'asymmetric-diptych' && (
                  <div className="flex flex-col items-center justify-center space-y-6">
                    <div className="relative aspect-[3/2] w-5/6 overflow-hidden shadow-xs border border-[#191816]/5 self-end">
                      <Image
                        src="https://images.unsplash.com/photo-1516483638261-f4dbaf036963?q=80&w=1200&auto=format&fit=crop"
                        alt="Pastel houses of Positano"
                        fill
                        className="object-cover"
                        sizes="(max-width: 768px) 100vw, 50vw"
                      />
                    </div>
                    <div className="w-5/6 self-end pt-2">
                      <p className="font-editorial-serif text-xl text-[#191816] italic leading-relaxed">
                        “The village stacked vertically into the limestone crevices, reflecting the
                        azure water below.”
                      </p>
                      <span className="text-[10px] uppercase tracking-widest text-[#8F877E] mt-2 block">
                        Amalfi Coastline
                      </span>
                    </div>
                  </div>
                )}

                {activeMode === 'panoramic-hero' && (
                  <div className="relative aspect-[16/11] w-full overflow-hidden shadow-xs border border-[#191816]/5">
                    <Image
                      src="https://images.unsplash.com/photo-1533105079780-92b9be482077?q=80&w=1200&auto=format&fit=crop"
                      alt="Full panoramic view of the coastline"
                      fill
                      className="object-cover"
                      sizes="(max-width: 768px) 100vw, 50vw"
                    />
                  </div>
                )}

                {activeMode === 'feature-details' && (
                  <div className="grid grid-cols-2 gap-4">
                    <div className="space-y-2">
                      <div className="relative aspect-square w-full overflow-hidden shadow-xs">
                        <Image
                          src="https://images.unsplash.com/photo-1507525428034-b723cf961d3e?q=80&w=600&auto=format&fit=crop"
                          alt="Coastal surf detail"
                          fill
                          className="object-cover"
                          sizes="(max-width: 768px) 50vw, 25vw"
                        />
                      </div>
                      <p className="text-[10px] text-[#736B63] tracking-wide">
                        Mandwa shoreline morning current.
                      </p>
                    </div>

                    <div className="space-y-2">
                      <div className="relative aspect-square w-full overflow-hidden shadow-xs">
                        <Image
                          src="https://images.unsplash.com/photo-1533105079780-92b9be482077?q=80&w=600&auto=format&fit=crop"
                          alt="Evening glow"
                          fill
                          className="object-cover"
                          sizes="(max-width: 768px) 50vw, 25vw"
                        />
                      </div>
                      <p className="text-[10px] text-[#736B63] tracking-wide">
                        Warm amber limestone reflection.
                      </p>
                    </div>
                  </div>
                )}
              </div>

              {/* Page Folio Footer */}
              <div className="flex items-center justify-between text-[11px] tracking-[0.15em] text-[#8F877E]">
                <span className="uppercase">Archival Matte 200 gsm</span>
                <span>15</span>
              </div>
            </div>
          </div>

          {/* Under-canvas Technical Metadata Bar */}
          <div className="mt-4 pt-3 border-t border-[#D5CCC0] flex flex-wrap items-center justify-between text-xs text-[#5C564E] gap-4">
            <div className="flex items-center gap-4">
              <span className="inline-flex items-center gap-1.5 font-medium text-[#191816]">
                <Layers className="w-3.5 h-3.5 text-[#8F4832]" /> Format: 10&quot; × 10&quot; Grand Exhibition
              </span>
              <span className="text-[#A0988E]">•</span>
              <span>Grid Ratio: Asymmetric Golden Mean</span>
              <span className="text-[#A0988E]">•</span>
              <span>Gutter Safety: 8.0 mm</span>
            </div>

            <div className="flex items-center gap-2 text-[11px] text-[#2B5B75] font-medium">
              <Shield className="w-3.5 h-3.5" />
              <span>Native 300 DPI Rendering Specification Verified</span>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
