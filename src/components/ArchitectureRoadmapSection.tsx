'use client';

import React from 'react';
import {
  Sparkles,
  CheckCircle2,
  Clock,
  Fingerprint,
  Layers,
  Camera,
  Cpu,
  BookOpen,
  FileCheck,
  Printer,
  Shield,
} from 'lucide-react';

export function ArchitectureRoadmapSection() {
  const pipelineSteps = [
    {
      step: '01',
      title: 'Architectural Foundation & Theme Engine',
      status: 'Implemented in Step 1',
      icon: Layers,
      isDone: true,
      description:
        'TypeScript core schemas, modular destinationThemeEngine, physical print specifications, and editorial design tokens.',
      methodology: 'Strict domain models, token resolvers, and physical dimension matrix.',
    },
    {
      step: '02',
      title: 'Photo Upload & Client Ingestion',
      status: 'Planned Step 2',
      icon: Camera,
      isDone: false,
      description:
        'High-throughput client-side file reader supporting JPEG, HEIC, and RAW image formats with browser canvas previews.',
      methodology: 'Local Web Workers and memory-conscious blob handling.',
    },
    {
      step: '03',
      title: 'Exact Duplicate Detection (Cryptographic)',
      status: 'Planned Step 3',
      icon: Fingerprint,
      isDone: false,
      description:
        'Identifies exact identical copies, duplicate file renames, and redundant backup imports without deleting originals.',
      methodology: 'Web Cryptography SHA-256 bit-for-bit file hashing.',
    },
    {
      step: '04',
      title: 'Near-Duplicate & Burst Shot Grouping',
      status: 'Planned Step 4',
      icon: Cpu,
      isDone: false,
      description:
        'Clusters rapid-fire burst sequences, repeated poses, and minor angle shifts to avoid redundant spreads.',
      methodology: 'Perceptual hashing (dHash/pHash) and Hamming distance matrices.',
    },
    {
      step: '05',
      title: 'Image Quality Assessment (IQA)',
      status: 'Planned Step 5',
      icon: FileCheck,
      isDone: false,
      description:
        'Ranks burst candidates by sharpness, flags motion blur, analyzes exposure balance, and verifies 300 DPI print readiness.',
      methodology: 'Laplacian edge variance and luminance histogram analysis.',
    },
    {
      step: '06',
      title: 'Scene, Subject & Atmosphere Extraction',
      status: 'Planned Step 6',
      icon: Sparkles,
      isDone: false,
      description:
        'Extracts dominant color palettes, classifies landscapes vs portraits, and identifies landmark or sunset cues.',
      methodology: 'Local color quantization and computer vision classification.',
    },
    {
      step: '07',
      title: 'Curatorial Selection & Sequencing',
      status: 'Planned Step 7',
      icon: BookOpen,
      isDone: false,
      description:
        'Constructs a balanced narrative arc over time, interweaving breathtaking panoramic anchors with intimate macro details.',
      methodology: 'Chronological clustering and visual pacing algorithms.',
    },
    {
      step: '08',
      title: 'Dynamic Collage & Spread Synthesis',
      status: 'Planned Step 8',
      icon: Layers,
      isDone: false,
      description:
        'Assigns photos into golden-ratio editorial grids matching orientation (portrait/landscape) and visual gravity.',
      methodology: 'Constraint-based layout solver and editorial blueprints.',
    },
    {
      step: '09',
      title: 'Interactive Editorial Album Studio',
      status: 'Planned Step 9',
      icon: BookOpen,
      isDone: false,
      description:
        'Direct manipulation workspace: swap spreads, rewrite journal folios, fine-tune margins, and override exclusions.',
      methodology: 'Reactive state management with undo/redo history.',
    },
    {
      step: '10',
      title: 'Press-Ready 300 DPI PDF Export',
      status: 'Planned Step 10',
      icon: Printer,
      isDone: false,
      description:
        'Generates physical dimensions, crop marks, 3.175mm bleed margins, and calibrated spine thickness for fine-art bookbinding.',
      methodology: 'Vector PDF generation conforming to ISO print standards.',
    },
  ];

  return (
    <section id="pipeline" className="py-24 bg-[#FBF9F5] border-b border-[#E8E2D5]">
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <div className="max-w-3xl mb-16">
          <div className="inline-flex items-center gap-1.5 text-xs uppercase tracking-[0.2em] font-semibold text-[#8F4832] mb-3">
            <Cpu className="w-3.5 h-3.5" /> Engineering Architecture
          </div>
          <h2 className="font-editorial-serif text-3xl sm:text-5xl font-normal text-[#191816]">
            The 10-Stage Photo Intelligence Pipeline.
          </h2>
          <p className="mt-4 text-sm sm:text-base text-[#5C564E] leading-relaxed">
            We are building a genuinely intelligent application, not a disposable prototype. Below
            is our transparent architectural roadmap. Step 1 establishes the rock-solid foundation,
            domain models, and modular engines.
          </p>
        </div>

        {/* Technical Principles Banner */}
        <div className="p-6 bg-[#FFFFFF] border border-[#E8E2D5] rounded-sm mb-12 shadow-2xs">
          <div className="flex items-start gap-4">
            <div className="w-9 h-9 rounded-sm bg-[#F4EFEA] flex items-center justify-center text-[#8F4832] shrink-0">
              <Shield className="w-5 h-5 stroke-[1.5]" />
            </div>
            <div className="space-y-1.5">
              <h4 className="text-sm font-semibold uppercase tracking-wider text-[#191816]">
                Our Technical Commitments & Privacy Architecture
              </h4>
              <p className="text-xs text-[#5C564E] leading-relaxed">
                <strong className="text-[#191816]">1. Strict Integrity:</strong> Cryptographic file
                hashing (SHA-256) is used for exact duplicate copies; perceptual visual similarity
                algorithms (pHash/dHash) are used for near-duplicates and burst shots. We never conflate
                them.
                <br />
                <strong className="text-[#191816]">2. Non-Destructive Curation:</strong> The system
                never deletes your original photos. Deduplication recommends exclusions while
                preserving every original memory and enabling instant restoration.
                <br />
                <strong className="text-[#191816]">3. Zero Cloud Lock-In:</strong> Digital design
                tool only. No hidden subscriptions or physical printing upcharges. Export your 300 DPI
                PDF and print wherever you prefer.
              </p>
            </div>
          </div>
        </div>

        {/* 10 Pipeline Stages Grid */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {pipelineSteps.map((step) => {
            const Icon = step.icon;
            return (
              <div
                key={step.step}
                className={`p-5 rounded-sm border transition-all ${
                  step.isDone
                    ? 'bg-[#FFFFFF] border-[#191816] shadow-xs'
                    : 'bg-[#F9F7F3] border-[#E8E2D5]'
                }`}
              >
                <div className="flex items-center justify-between mb-3">
                  <div className="flex items-center gap-2.5">
                    <div className="w-7 h-7 rounded-sm bg-[#F4EFEA] flex items-center justify-center text-[#8F4832] shrink-0">
                      <Icon className="w-3.5 h-3.5 stroke-[1.5]" />
                    </div>
                    <div>
                      <span className="font-mono text-[10px] text-[#8F877E] block leading-none mb-0.5">STEP {step.step}</span>
                      <h3 className="text-sm font-semibold text-[#191816]">{step.title}</h3>
                    </div>
                  </div>
                  {step.isDone ? (
                    <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#2E4C38] bg-[#EAECE9] px-2.5 py-0.5 rounded-full">
                      <CheckCircle2 className="w-3.5 h-3.5" /> Active
                    </span>
                  ) : (
                    <span className="inline-flex items-center gap-1 text-[11px] font-medium text-[#736B63] bg-[#EFE9E0] px-2.5 py-0.5 rounded-full">
                      <Clock className="w-3.5 h-3.5" /> {step.status}
                    </span>
                  )}
                </div>

                <p className="text-xs text-[#5C564E] leading-relaxed mb-3">
                  {step.description}
                </p>

                <div className="pt-2 border-t border-[#E8E2D5] text-[11px] text-[#736B63]">
                  <strong className="text-[#191816]">Method:</strong> {step.methodology}
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </section>
  );
}
