'use client';

import React, { useState } from 'react';
import dynamic from 'next/dynamic';
import { Navbar } from '@/components/Navbar';
import { HeroSection } from '@/components/HeroSection';
import { ThreeStepWorkflow } from '@/components/ThreeStepWorkflow';
import { ThemeShowcase } from '@/components/ThemeShowcase';
import { Footer } from '@/components/Footer';
import { DestinationThemeId } from '@/core/types';

const CreateAlbumModal = dynamic(
  () => import('@/components/CreateAlbumModal').then((m) => m.CreateAlbumModal),
  { ssr: false }
);

export default function LandingPage() {
  const [createModalOpen, setCreateModalOpen] = useState(false);
  const [selectedTheme, setSelectedTheme] = useState<DestinationThemeId | 'auto'>('auto');

  const handleOpenCreateModal = () => {
    setSelectedTheme('auto');
    setCreateModalOpen(true);
  };

  const handleSelectThemeForAlbum = (themeId: string) => {
    setSelectedTheme(themeId as DestinationThemeId);
    setCreateModalOpen(true);
  };

  return (
    <div className="min-h-screen flex flex-col bg-[#FBF9F5] text-[#191816]">
      <Navbar onCreateClick={handleOpenCreateModal} />

      <main className="flex-1">
        <HeroSection onCreateClick={handleOpenCreateModal} />
        <ThreeStepWorkflow onCreateClick={handleOpenCreateModal} />
        <ThemeShowcase onSelectThemeForAlbum={handleSelectThemeForAlbum} />
      </main>

      <Footer />

      {createModalOpen && (
        <CreateAlbumModal
          isOpen={createModalOpen}
          initialThemeId={selectedTheme}
          onClose={() => setCreateModalOpen(false)}
        />
      )}
    </div>
  );
}
