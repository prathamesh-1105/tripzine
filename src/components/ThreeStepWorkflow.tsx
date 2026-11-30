'use client';

import React from 'react';
import { UploadCloud, Sparkles, Printer } from 'lucide-react';

interface ThreeStepWorkflowProps {
  onCreateClick?: () => void;
}

export function ThreeStepWorkflow({}: ThreeStepWorkflowProps) {
  const steps = [
    {
      number: '01',
      title: 'Upload Photos',
      icon: UploadCloud,
      description: 'Drop your trip photos. Exact and near-duplicates are grouped automatically.',
    },
    {
      number: '02',
      title: 'Pick a Style',
      icon: Sparkles,
      description: 'Get a palette, typography, and layout tailored to your destination.',
    },
    {
      number: '03',
      title: 'Edit & Export',
      icon: Printer,
      description: 'Fine-tune pages, add captions, and export a print-ready 300 DPI PDF.',
    },
  ];

  return (
    <section className="py-14 bg-[#F4EFEA] border-b border-[#E8E2D5]">
      <div className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8">
        <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
          {steps.map((s) => {
            const Icon = s.icon;
            return (
              <div
                key={s.number}
                className="bg-[#FFFFFF] border border-[#E8E2D5] rounded-sm p-6 flex flex-col gap-3"
              >
                <div className="flex items-center justify-between">
                  <span className="font-editorial-serif text-2xl text-[#8F4832] font-light">
                    {s.number}
                  </span>
                  <Icon className="w-4 h-4 text-[#5C564E] stroke-[1.5]" />
                </div>
                <h3 className="font-editorial-serif text-xl font-semibold text-[#191816]">
                  {s.title}
                </h3>
                <p className="text-xs text-[#5C564E] leading-relaxed">{s.description}</p>
              </div>
            );
          })}
        </div>
      </div>
    </section>
  );
}
