'use client';

import React, { useState, useMemo } from 'react';
import { Sparkles } from 'lucide-react';
import { synthesizeDestinationTheme } from '@/core/modules/destinationThemeEngine';
import { TravelMood } from '@/core/types';

interface ThemeShowcaseProps {
  onSelectThemeForAlbum?: (themeId: string) => void;
}

const SAMPLE_DESTINATIONS = ['Alibaug', 'Paris', 'Manali', 'Jaipur', 'Tokyo', 'Iceland'];

const AVAILABLE_MOODS: Array<{ id: TravelMood; label: string }> = [
  { id: 'auto', label: 'Auto' },
  { id: 'minimal-editorial', label: 'Minimal' },
  { id: 'cinematic-travel', label: 'Cinematic' },
  { id: 'romantic', label: 'Romantic' },
  { id: 'warm-nostalgic', label: 'Warm Nostalgic' },
  { id: 'contemporary', label: 'Contemporary' },
  { id: 'fine-art', label: 'Fine Art' },
];

export function ThemeShowcase({ onSelectThemeForAlbum }: ThemeShowcaseProps) {
  const [destinationInput, setDestinationInput] = useState<string>('Alibaug');
  const [selectedMood, setSelectedMood] = useState<TravelMood>('auto');

  const activeTheme = useMemo(() => {
    return synthesizeDestinationTheme({
      destination: destinationInput || 'Alibaug',
      moodPreference: selectedMood,
    });
  }, [destinationInput, selectedMood]);

  return (
    <section id="themes" className="py-16 bg-[#FBF9F5] border-b border-[#E8E2D5]">
      <div className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8">
        <div className="mb-8">
          <h2 className="font-editorial-serif text-3xl font-normal text-[#191816]">
            Destination Themes
          </h2>
          <p className="mt-1.5 text-sm text-[#5C564E]">
            Preview a palette and typography pairing for any destination.
          </p>
        </div>

        <div className="bg-[#FFFFFF] border border-[#E8E2D5] rounded-sm p-6 space-y-6">
          {/* Controls */}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div className="md:col-span-2">
              <label
                htmlFor="theme-destination-input"
                className="block text-[11px] uppercase tracking-wider font-semibold text-[#5C564E] mb-1.5"
              >
                Destination
              </label>
              <input
                id="theme-destination-input"
                type="text"
                value={destinationInput}
                onChange={(e) => setDestinationInput(e.target.value)}
                placeholder="City, coast, or region (e.g. Alibaug, Paris, Kyoto)..."
                className="w-full px-3.5 py-2 text-sm bg-[#FAF8F5] border border-[#D5CCC0] rounded-xs text-[#191816] focus:outline-none focus:border-[#191816]"
              />
            </div>

            <div>
              <label
                htmlFor="theme-mood-select"
                className="block text-[11px] uppercase tracking-wider font-semibold text-[#5C564E] mb-1.5"
              >
                Mood
              </label>
              <select
                id="theme-mood-select"
                value={selectedMood}
                onChange={(e) => setSelectedMood(e.target.value as TravelMood)}
                className="cursor-pointer w-full px-3 py-2 text-sm bg-[#FAF8F5] border border-[#D5CCC0] rounded-xs text-[#191816] focus:outline-none focus:border-[#191816]"
              >
                {AVAILABLE_MOODS.map((m) => (
                  <option key={m.id} value={m.id}>
                    {m.label}
                  </option>
                ))}
              </select>
            </div>
          </div>

          {/* Quick Chips */}
          <div className="flex items-center gap-2 flex-wrap">
            {SAMPLE_DESTINATIONS.map((name) => {
              const isActive = destinationInput.toLowerCase().trim() === name.toLowerCase();
              return (
                <button
                  key={name}
                  onClick={() => setDestinationInput(name)}
                  className={`cursor-pointer text-xs px-3 py-1 rounded-xs border transition-colors ${
                    isActive
                      ? 'bg-[#191816] text-[#FBF9F5] border-[#191816]'
                      : 'bg-[#FBF9F5] text-[#5C564E] border-[#E8E2D5] hover:border-[#191816]'
                  }`}
                >
                  {name}
                </button>
              );
            })}
          </div>

          {/* Clean Preview Card */}
          <div className="pt-5 border-t border-[#E8E2D5] flex flex-col md:flex-row md:items-center justify-between gap-6">
            <div className="space-y-2">
              <div className="text-[11px] uppercase tracking-wider font-semibold text-[#8F4832]">
                {activeTheme.destinationArchetype}
              </div>
              <h3 className="font-editorial-serif text-2xl font-semibold text-[#191816]">
                {activeTheme.name}
              </h3>
              <p className="text-xs text-[#5C564E] italic font-editorial-serif">
                &ldquo;{activeTheme.tagline}&rdquo;
              </p>

              {/* 4 Color Swatches */}
              <div className="flex items-center gap-2 pt-2">
                {[
                  { label: 'Canvas', color: activeTheme.palette.background },
                  { label: 'Accent', color: activeTheme.palette.accent },
                  { label: 'Secondary', color: activeTheme.palette.accentSecondary },
                  { label: 'Ink', color: activeTheme.palette.textPrimary },
                ].map((swatch) => (
                  <div key={swatch.label} className="flex items-center gap-1.5 text-[11px] text-[#5C564E]">
                    <span
                      className="w-5 h-5 rounded-xs border border-black/10 inline-block"
                      style={{ backgroundColor: swatch.color }}
                      title={`${swatch.label}: ${swatch.color}`}
                    />
                    <span>{swatch.label}</span>
                  </div>
                ))}
              </div>
            </div>

            <button
              onClick={() => onSelectThemeForAlbum?.(activeTheme.id)}
              className="cursor-pointer shrink-0 inline-flex items-center justify-center gap-2 py-2.5 px-5 rounded-sm bg-[#191816] text-[#FBF9F5] text-xs font-semibold tracking-wider uppercase hover:bg-[#8F4832] transition-colors"
            >
              <Sparkles className="w-3.5 h-3.5" />
              Use {activeTheme.name}
            </button>
          </div>
        </div>
      </div>
    </section>
  );
}
