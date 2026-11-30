'use client';

import React from 'react';
import Link from 'next/link';
import { ArrowRight, BookOpen } from 'lucide-react';

interface HeroSectionProps {
  onCreateClick: () => void;
  onExploreStylesClick?: () => void;
}

export function HeroSection({ onCreateClick }: HeroSectionProps) {
  return (
    <section className="py-16 md:py-24 bg-[#FBF9F5] border-b border-[#E8E2D5]">
      <div className="mx-auto max-w-4xl px-4 sm:px-6 lg:px-8 text-center">
        <h1 className="font-editorial-serif text-4xl sm:text-6xl font-normal tracking-tight text-[#191816] leading-[1.1]">
          Turn travel photos into{' '}
          <span className="italic font-light text-[#8F4832]">print-ready</span> photo books.
        </h1>

        <p className="mt-5 text-base sm:text-lg text-[#5C564E] max-w-xl mx-auto font-light leading-relaxed">
          Upload your trip photos, remove duplicates automatically, customize spreads in a clean
          studio, and export a 300 DPI PDF.
        </p>

        <div className="mt-8 flex flex-col sm:flex-row items-center justify-center gap-3">
          <button
            onClick={onCreateClick}
            className="cursor-pointer w-full sm:w-auto inline-flex items-center justify-center gap-2 px-7 py-3.5 rounded-sm bg-[#191816] text-[#FBF9F5] text-xs font-semibold tracking-[0.15em] uppercase hover:bg-[#8F4832] transition-colors"
          >
            <span>Create Album</span>
            <ArrowRight className="w-4 h-4" />
          </button>

          <Link
            href="/projects"
            className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-7 py-3.5 rounded-sm bg-[#FFFFFF] border border-[#D5CCC0] text-[#191816] text-xs font-semibold tracking-[0.15em] uppercase hover:border-[#191816] transition-colors"
          >
            <BookOpen className="w-4 h-4 text-[#736B63]" />
            <span>Open My Albums</span>
          </Link>
        </div>
      </div>
    </section>
  );
}
