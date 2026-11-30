'use client';

import React, { useState } from 'react';
import { Layers, ShieldCheck, Printer } from 'lucide-react';
import { STANDARD_ALBUM_FORMATS, calculateBookSpineThickness } from '@/core/modules/printExportEngine';
import { AlbumFormatId } from '@/core/types';

export function PrintStandardsSection() {
  const [selectedFormat, setSelectedFormat] = useState<AlbumFormatId>('square-8x8');
  const [pageCount, setPageCount] = useState<number>(32);

  const format = STANDARD_ALBUM_FORMATS[selectedFormat];
  const spineCalc = calculateBookSpineThickness(pageCount);

  return (
    <section id="standards" className="py-24 bg-[#F4EFEA] border-b border-[#E8E2D5]">
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <div className="max-w-3xl mb-14">
          <div className="inline-flex items-center gap-1.5 text-xs uppercase tracking-[0.2em] font-semibold text-[#8F4832] mb-3">
            <Layers className="w-3.5 h-3.5" /> Physical Print Specifications
          </div>
          <h2 className="font-editorial-serif text-3xl sm:text-5xl font-normal text-[#191816]">
            Engineered for physical bookbinding.
          </h2>
          <p className="mt-4 text-sm sm:text-base text-[#5C564E] leading-relaxed">
            Every album is constructed according to physical print metrics. We calculate exact
            millimeter bleed margins, spine thickness based on paper weight, and guarantee 300 DPI
            resolution compliance.
          </p>
        </div>

        {/* Interactive Format & Spine Calculator */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
          {/* Format Picker */}
          <div className="lg:col-span-7 bg-[#FFFFFF] border border-[#E8E2D5] rounded-sm p-6 sm:p-8 space-y-6 shadow-2xs">
            <h3 className="text-xs uppercase tracking-[0.15em] font-semibold text-[#191816]">
              Select Album Format
            </h3>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {Object.values(STANDARD_ALBUM_FORMATS).map((fmt) => {
                const isSelected = fmt.id === selectedFormat;
                return (
                  <button
                    key={fmt.id}
                    onClick={() => setSelectedFormat(fmt.id)}
                    className={`cursor-pointer p-4 rounded-sm border text-left transition-all ${
                      isSelected
                        ? 'bg-[#FBF9F5] border-[#191816] ring-1 ring-[#191816] shadow-xs'
                        : 'bg-[#FFFFFF] border-[#E8E2D5] hover:border-[#191816]'
                    }`}
                  >
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-semibold text-[#191816]">{fmt.name}</span>
                      {fmt.isPopular && (
                        <span className="text-[10px] font-semibold uppercase tracking-wider text-[#8F4832] bg-[#F4ECE7] px-2 py-0.5 rounded-xs">
                          Popular
                        </span>
                      )}
                    </div>
                    <div className="text-[11px] text-[#736B63] mt-1">{fmt.subtitle}</div>
                    <div className="mt-3 text-[10px] text-[#8F877E] font-mono">
                      {fmt.dimensions.widthInches}&quot; × {fmt.dimensions.heightInches}&quot; •{' '}
                      {fmt.dimensions.widthMm} × {fmt.dimensions.heightMm} mm
                    </div>
                  </button>
                );
              })}
            </div>

            {/* Dynamic Metric Breakdown for Selected Format */}
            <div className="pt-4 border-t border-[#E8E2D5] space-y-4">
              <h4 className="text-xs uppercase tracking-[0.15em] font-semibold text-[#191816]">
                Technical Dimensions & Pixel Density
              </h4>

              <div className="grid grid-cols-2 sm:grid-cols-3 gap-3 text-xs">
                <div className="p-3 rounded-xs bg-[#FBF9F5] border border-[#E8E2D5]">
                  <span className="text-[10px] uppercase text-[#8F877E] block">Target Resolution</span>
                  <span className="font-semibold text-[#191816]">
                    {format.dimensions.widthPixelsAt300Dpi} × {format.dimensions.heightPixelsAt300Dpi} px
                  </span>
                  <span className="text-[10px] text-[#2E4C38] block mt-0.5">300 DPI Native</span>
                </div>

                <div className="p-3 rounded-xs bg-[#FBF9F5] border border-[#E8E2D5]">
                  <span className="text-[10px] uppercase text-[#8F877E] block">Bleed Allowance</span>
                  <span className="font-semibold text-[#191816]">
                    {format.bleed.bleedMarginMm} mm (0.125&quot;)
                  </span>
                  <span className="text-[10px] text-[#736B63] block mt-0.5">External Trim Box</span>
                </div>

                <div className="p-3 rounded-xs bg-[#FBF9F5] border border-[#E8E2D5]">
                  <span className="text-[10px] uppercase text-[#8F877E] block">Safe Zone Margin</span>
                  <span className="font-semibold text-[#191816]">
                    {format.bleed.trimSafeMarginMm} mm (0.25&quot;)
                  </span>
                  <span className="text-[10px] text-[#736B63] block mt-0.5">Inside Cut Line</span>
                </div>
              </div>
            </div>
          </div>

          {/* Right Column: Spine Calculation Model */}
          <div className="lg:col-span-5 bg-[#FFFFFF] border border-[#E8E2D5] rounded-sm p-6 sm:p-8 space-y-6 shadow-2xs">
            <div className="flex items-center gap-2">
              <Printer className="w-4 h-4 text-[#8F4832]" />
              <h3 className="text-xs uppercase tracking-[0.15em] font-semibold text-[#191816]">
                Dynamic Spine Thickness Calculator
              </h3>
            </div>

            <div>
              <div className="flex items-center justify-between text-xs mb-2">
                <span className="text-[#5C564E] font-medium">Page Count:</span>
                <span className="font-bold text-[#191816] font-mono">{pageCount} Pages</span>
              </div>
              <input
                type="range"
                min={format.minPages}
                max={format.maxPages}
                step={2}
                value={pageCount}
                onChange={(e) => setPageCount(Number(e.target.value))}
                className="w-full accent-[#191816] cursor-pointer"
              />
              <div className="flex justify-between text-[10px] text-[#8F877E] mt-1 font-mono">
                <span>{format.minPages} pages</span>
                <span>{format.maxPages} pages</span>
              </div>
            </div>

            {/* Calculated Spine Specs */}
            <div className="p-4 rounded-xs bg-[#FBF9F5] border border-[#E8E2D5] space-y-2.5 text-xs">
              <div className="flex items-center justify-between">
                <span className="text-[#736B63]">Paper Stock:</span>
                <span className="font-medium text-[#191816]">{spineCalc.paperType.name}</span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-[#736B63]">Sheet Count (Leaves):</span>
                <span className="font-medium text-[#191816]">{spineCalc.sheetCount} sheets</span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-[#736B63]">Calculated Spine Width:</span>
                <span className="font-bold text-[#8F4832] font-mono text-sm">
                  {spineCalc.spineWidthMm} mm ({spineCalc.spineWidthPoints} pt)
                </span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-[#736B63]">Hardcover Wrap Margin:</span>
                <span className="font-medium text-[#191816]">{spineCalc.wrapMarginMm} mm turn-in</span>
              </div>
            </div>

            <div className="flex items-start gap-2.5 text-[11px] text-[#736B63] bg-[#F7F4EE] p-3 rounded-xs border border-[#E8E2D5]">
              <ShieldCheck className="w-4 h-4 text-[#2E4C38] shrink-0 mt-0.5" />
              <span>
                Calculated in real-time according to ISO 12647-2 standards for offset and fine-art
                digital presses.
              </span>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
