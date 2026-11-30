'use client';

import React, { useState, useMemo } from 'react';
import dynamic from 'next/dynamic';
import Link from 'next/link';
import Image from 'next/image';
import {
  BookOpen,
  Plus,
  Calendar,
  MapPin,
  Trash2,
  ExternalLink,
  RotateCcw,
  Layers,
  Sparkles,
  Search,
  ArrowUpDown,
  Download,
  Copy,
  Edit2,
  Share2,
  FileArchive,
  Check,
} from 'lucide-react';
import { Navbar } from '@/components/Navbar';
import { Footer } from '@/components/Footer';
import { AlbumProject } from '@/core/types';
import {
  listProjects,
  deleteProject,
  resetToSampleProjects,
  duplicateProject,
  renameProject,
} from '@/core/storage/projectStore';
import {
  exportProjectBackup,
  shareProject,
} from '@/core/modules/projectPortability';
import { useIsMounted } from '@/core/hooks/useIsMounted';

const CreateAlbumModal = dynamic(
  () => import('@/components/CreateAlbumModal').then((m) => m.CreateAlbumModal),
  { ssr: false }
);

const ImportBackupModal = dynamic(
  () => import('@/components/ImportBackupModal').then((m) => m.ImportBackupModal),
  { ssr: false }
);

type SortOption = 'updated-desc' | 'created-desc' | 'title-asc';

export default function ProjectsPage() {
  const mounted = useIsMounted();
  const [projects, setProjects] = useState<AlbumProject[]>(() =>
    typeof window !== 'undefined' ? listProjects() : []
  );
  const [createModalOpen, setCreateModalOpen] = useState(false);
  const [importModalOpen, setImportModalOpen] = useState(false);

  // Search & Sorting state
  const [searchQuery, setSearchQuery] = useState('');
  const [sortBy, setSortBy] = useState<SortOption>('updated-desc');

  // Feedback banner state
  const [toastMessage, setToastMessage] = useState<string | null>(null);

  const showToast = (msg: string) => {
    setToastMessage(msg);
    setTimeout(() => setToastMessage(null), 3500);
  };

  const reloadProjects = () => {
    setProjects(listProjects());
  };

  const handleDelete = (id: string, e: React.MouseEvent) => {
    e.stopPropagation();
    e.preventDefault();
    if (confirm('Are you sure you want to remove this album project? Photographs in IndexedDB can be re-imported via backup.')) {
      deleteProject(id);
      reloadProjects();
      showToast('Project removed.');
    }
  };

  const handleDuplicate = (id: string, e: React.MouseEvent) => {
    e.stopPropagation();
    e.preventDefault();
    const copy = duplicateProject(id);
    if (copy) {
      reloadProjects();
      showToast(`Duplicated "${copy.title}" successfully.`);
    }
  };

  const handleRename = (id: string, currentTitle: string, e: React.MouseEvent) => {
    e.stopPropagation();
    e.preventDefault();
    const newTitle = prompt('Enter new album title:', currentTitle);
    if (newTitle && newTitle.trim() && newTitle.trim() !== currentTitle) {
      renameProject(id, newTitle);
      reloadProjects();
      showToast(`Renamed to "${newTitle.trim()}".`);
    }
  };

  const handleExportBackup = async (proj: AlbumProject, e: React.MouseEvent) => {
    e.stopPropagation();
    e.preventDefault();
    try {
      showToast(`Packaging .atelier backup for "${proj.title}"...`);
      const { archiveBlob, fileName } = await exportProjectBackup(proj);
      const url = URL.createObjectURL(archiveBlob);
      const a = document.createElement('a');
      a.href = url;
      a.download = fileName;
      a.click();
      URL.revokeObjectURL(url);
      showToast(`Exported ${fileName}`);
    } catch (err: unknown) {
      alert(`Export failed: ${(err as Error).message}`);
    }
  };

  const handleShare = async (proj: AlbumProject, e: React.MouseEvent) => {
    e.stopPropagation();
    e.preventDefault();
    const res = await shareProject(proj);
    if (res.success && 'message' in res) {
      showToast(res.message);
    } else if (res.success) {
      showToast('Shared successfully!');
    }
  };

  const handleResetSamples = () => {
    if (confirm('Reset to default sample albums?')) {
      const fresh = resetToSampleProjects();
      setProjects(fresh);
      showToast('Sample albums restored.');
    }
  };

  // Filter and sort projects
  const filteredProjects = useMemo(() => {
    let list = [...projects];

    if (searchQuery.trim()) {
      const q = searchQuery.toLowerCase().trim();
      list = list.filter(
        (p) =>
          p.title.toLowerCase().includes(q) ||
          p.destination.toLowerCase().includes(q)
      );
    }

    list.sort((a, b) => {
      if (sortBy === 'updated-desc') {
        return new Date(b.updatedAt || 0).getTime() - new Date(a.updatedAt || 0).getTime();
      }
      if (sortBy === 'created-desc') {
        return new Date(b.createdAt || 0).getTime() - new Date(a.createdAt || 0).getTime();
      }
      if (sortBy === 'title-asc') {
        return a.title.localeCompare(b.title);
      }
      return 0;
    });

    return list;
  }, [projects, searchQuery, sortBy]);

  if (!mounted) {
    return (
      <div className="min-h-screen bg-[#FBF9F5] flex items-center justify-center">
        <div className="text-xs uppercase tracking-[0.2em] text-[#8F877E] animate-pulse">
          Loading Monographs...
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen flex flex-col bg-[#FBF9F5] text-[#191816]">
      <Navbar onCreateClick={() => setCreateModalOpen(true)} />

      {/* Toast Notification */}
      {toastMessage && (
        <div className="fixed bottom-6 right-6 z-50 bg-[#191816] text-[#FBF9F5] px-4 py-2.5 rounded-xs text-xs shadow-xl flex items-center gap-2 animate-fade-in border border-[#3E3832]">
          <Check className="w-4 h-4 text-[#8F4832]" />
          <span>{toastMessage}</span>
        </div>
      )}

      <main className="flex-1 py-10 md:py-12">
        <div className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8">
          {/* Header Row */}
          <div className="flex flex-col sm:flex-row sm:items-end justify-between pb-6 mb-6 border-b border-[#E8E2D5] gap-4">
            <div>
              <h1 className="font-editorial-serif text-3xl sm:text-4xl font-normal text-[#191816]">
                My Albums
              </h1>
              <p className="mt-1 text-xs sm:text-sm text-[#5C564E]">
                {projects.length} album{projects.length !== 1 ? 's' : ''} saved locally in your browser.
              </p>
            </div>

            <div className="flex items-center gap-2.5 flex-wrap">
              <button
                onClick={() => setImportModalOpen(true)}
                className="cursor-pointer inline-flex items-center gap-1.5 px-3 py-2 rounded-xs border border-[#D5CCC0] bg-[#FFFFFF] text-xs font-medium text-[#5C564E] hover:text-[#191816] transition-colors"
                title="Import an .atelier project backup"
              >
                <FileArchive className="w-3.5 h-3.5 text-[#8F4832]" />
                <span>Import</span>
              </button>

              <button
                onClick={handleResetSamples}
                className="cursor-pointer inline-flex items-center gap-1.5 px-3 py-2 rounded-xs border border-[#D5CCC0] bg-[#FFFFFF] text-xs font-medium text-[#5C564E] hover:text-[#191816] transition-colors"
                title="Restore sample albums"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                <span>Samples</span>
              </button>

              <button
                onClick={() => setCreateModalOpen(true)}
                className="cursor-pointer inline-flex items-center gap-1.5 px-4 py-2 rounded-xs bg-[#191816] text-[#FBF9F5] text-xs font-semibold tracking-wider uppercase hover:bg-[#8F4832] transition-colors"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>New Album</span>
              </button>
            </div>
          </div>

          {/* Search & Filter Toolbar */}
          <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-4 mb-8">
            <div className="relative flex-1 max-w-md">
              <Search className="w-4 h-4 text-[#8F877E] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="text"
                placeholder="Search by album title or destination..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="w-full pl-9 pr-4 py-2 bg-[#FFFFFF] border border-[#D5CCC0] rounded-xs text-xs text-[#191816] placeholder-[#8F877E] focus:outline-hidden focus:border-[#8F4832]"
              />
            </div>

            <div className="flex items-center gap-2 text-xs">
              <ArrowUpDown className="w-3.5 h-3.5 text-[#736B63]" />
              <span className="text-[#736B63]">Sort by:</span>
              <select
                value={sortBy}
                onChange={(e) => setSortBy(e.target.value as SortOption)}
                className="bg-[#FFFFFF] border border-[#D5CCC0] rounded-xs px-2.5 py-1.5 text-xs text-[#191816] focus:outline-hidden"
              >
                <option value="updated-desc">Recently Edited</option>
                <option value="created-desc">Creation Date</option>
                <option value="title-asc">Alphabetical (A–Z)</option>
              </select>
            </div>
          </div>

          {/* Empty State */}
          {filteredProjects.length === 0 ? (
            <div className="my-16 max-w-md mx-auto text-center p-12 bg-[#FFFFFF] border border-[#E8E2D5] rounded-sm shadow-xs">
              <div className="w-14 h-14 mx-auto rounded-full bg-[#F4EFEA] flex items-center justify-center text-[#8F4832] mb-4">
                <BookOpen className="w-7 h-7 stroke-[1.5]" />
              </div>
              <h3 className="font-editorial-serif text-2xl font-semibold text-[#191816]">
                {searchQuery ? 'No Matches Found' : 'No Albums Created Yet'}
              </h3>
              <p className="mt-2 text-xs text-[#5C564E] leading-relaxed">
                {searchQuery
                  ? `No monograph matching "${searchQuery}". Clear your search or create a new album.`
                  : 'Start crafting your first destination-aware monograph, or restore demonstration projects to inspect the layout engine.'}
              </p>

              <div className="mt-6 flex flex-col gap-2.5">
                {searchQuery ? (
                  <button
                    onClick={() => setSearchQuery('')}
                    className="cursor-pointer w-full py-2.5 px-4 rounded-sm border border-[#D5CCC0] text-xs font-medium text-[#5C564E] hover:text-[#191816] transition-colors"
                  >
                    Clear Search
                  </button>
                ) : (
                  <>
                    <button
                      onClick={() => setCreateModalOpen(true)}
                      className="cursor-pointer w-full py-3 px-4 rounded-sm bg-[#191816] text-[#FBF9F5] text-xs font-semibold tracking-wider uppercase hover:bg-[#8F4832] transition-colors shadow-xs"
                    >
                      Create Your First Album
                    </button>
                    <button
                      onClick={handleResetSamples}
                      className="cursor-pointer w-full py-2.5 px-4 rounded-sm border border-[#D5CCC0] text-xs font-medium text-[#5C564E] hover:text-[#191816] transition-colors"
                    >
                      Load Sample Showcases
                    </button>
                  </>
                )}
              </div>
            </div>
          ) : (
            /* Album Grid */
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-8">
              {filteredProjects.map((proj) => {
                const coverPhoto =
                  proj.photos.find((p) => p.id === proj.cover.coverPhotoId) || proj.photos[0];

                return (
                  <div
                    key={proj.id}
                    className="group bg-[#FFFFFF] border border-[#E8E2D5] rounded-sm overflow-hidden flex flex-col justify-between shadow-2xs hover:border-[#191816] transition-all hover:shadow-md"
                  >
                    <div>
                      {/* Album Cover Thumbnail Frame */}
                      <Link
                        href={`/albums/${proj.id}`}
                        className="block relative aspect-[4/3] bg-[#EAE5DE] overflow-hidden"
                      >
                        {coverPhoto ? (
                          <Image
                            src={coverPhoto.previewUrl}
                            alt={proj.title}
                            fill
                            className="object-cover group-hover:scale-102 transition-transform duration-500"
                            sizes="(max-width: 768px) 100vw, (max-width: 1200px) 50vw, 33vw"
                          />
                        ) : (
                          <div className="w-full h-full flex flex-col items-center justify-center p-6 text-center bg-[#F7F4EE]">
                            <BookOpen className="w-8 h-8 text-[#A0988E] mb-2 stroke-[1.2]" />
                            <span className="font-editorial-serif text-lg text-[#191816] font-medium">
                              {proj.title}
                            </span>
                            <span className="text-[11px] text-[#736B63] mt-1">
                              Awaiting photo upload
                            </span>
                          </div>
                        )}

                        {/* Top Badge: Theme & Format */}
                        <div className="absolute top-3 left-3 right-3 flex items-center justify-between pointer-events-none">
                          <span
                            className="text-[10px] uppercase tracking-wider font-semibold px-2 py-0.5 rounded-xs shadow-xs"
                            style={{
                              backgroundColor: proj.theme?.palette?.surface || '#FFFFFF',
                              color: proj.theme?.palette?.textPrimary || '#191816',
                            }}
                          >
                            {proj.theme?.name || 'Theme'}
                          </span>

                          <span className="text-[10px] uppercase tracking-wider font-semibold bg-[#191816]/85 text-[#FBF9F5] px-2 py-0.5 rounded-xs">
                            {proj.formatId.replace('square-', '').replace('portrait-', '')}
                          </span>
                        </div>
                      </Link>

                      {/* Content Details */}
                      <div className="p-6">
                        <div className="flex items-center gap-1.5 text-[11px] text-[#8F4832] font-semibold uppercase tracking-wider mb-1.5">
                          <MapPin className="w-3 h-3" />
                          <span>{proj.destination}</span>
                        </div>

                        <Link href={`/albums/${proj.id}`}>
                          <h3 className="font-editorial-serif text-xl sm:text-2xl font-semibold text-[#191816] group-hover:text-[#8F4832] transition-colors leading-snug">
                            {proj.title}
                          </h3>
                        </Link>

                        {proj.dates?.displayLabel && (
                          <div className="flex items-center gap-1.5 text-xs text-[#736B63] mt-2">
                            <Calendar className="w-3.5 h-3.5 text-[#8F877E]" />
                            <span>{proj.dates.displayLabel}</span>
                          </div>
                        )}

                        <div className="mt-4 pt-4 border-t border-[#E8E2D5] flex items-center justify-between text-xs text-[#5C564E]">
                          <span className="flex items-center gap-1">
                            <Layers className="w-3.5 h-3.5 text-[#8F877E]" />
                            {(proj.spreads || []).length * 2} Pages ({proj.spreads?.length || 0} Spreads)
                          </span>
                          <span className="flex items-center gap-1">
                            <Sparkles className="w-3.5 h-3.5 text-[#8F877E]" />
                            {proj.photos?.length || 0} Photos
                          </span>
                        </div>
                      </div>
                    </div>

                    {/* Card Actions Footer */}
                    <div className="px-6 py-3 bg-[#FAF8F5] border-t border-[#E8E2D5] flex items-center justify-between gap-2 flex-wrap text-xs">
                      <div className="flex items-center gap-3">
                        {/* Rename */}
                        <button
                          onClick={(e) => handleRename(proj.id, proj.title, e)}
                          className="cursor-pointer text-[#736B63] hover:text-[#191816] transition-colors"
                          title="Rename album"
                        >
                          <Edit2 className="w-3.5 h-3.5" />
                        </button>

                        {/* Duplicate */}
                        <button
                          onClick={(e) => handleDuplicate(proj.id, e)}
                          className="cursor-pointer text-[#736B63] hover:text-[#191816] transition-colors"
                          title="Duplicate as new project copy"
                        >
                          <Copy className="w-3.5 h-3.5" />
                        </button>

                        {/* Export .atelier backup */}
                        <button
                          onClick={(e) => handleExportBackup(proj, e)}
                          className="cursor-pointer text-[#736B63] hover:text-[#8F4832] transition-colors"
                          title="Export portable .atelier backup"
                        >
                          <Download className="w-3.5 h-3.5" />
                        </button>

                        {/* Share */}
                        <button
                          onClick={(e) => handleShare(proj, e)}
                          className="cursor-pointer text-[#736B63] hover:text-[#2E4C38] transition-colors"
                          title="Share monograph summary"
                        >
                          <Share2 className="w-3.5 h-3.5" />
                        </button>

                        {/* Delete */}
                        <button
                          onClick={(e) => handleDelete(proj.id, e)}
                          className="cursor-pointer text-[#736B63] hover:text-[#8F4832] transition-colors"
                          title="Delete project"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>

                      <Link
                        href={`/albums/${proj.id}`}
                        className="inline-flex items-center gap-1.5 font-semibold text-[#191816] hover:text-[#8F4832] transition-colors"
                      >
                        <span>Open</span>
                        <ExternalLink className="w-3.5 h-3.5" />
                      </Link>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </main>

      <Footer />

      {createModalOpen && (
        <CreateAlbumModal
          isOpen={createModalOpen}
          onClose={() => {
            setCreateModalOpen(false);
            reloadProjects();
          }}
        />
      )}

      {importModalOpen && (
        <ImportBackupModal
          isOpen={importModalOpen}
          onClose={() => setImportModalOpen(false)}
          onImportSuccess={(restored) => {
            reloadProjects();
            showToast(`Restored "${restored.title}" successfully.`);
          }}
        />
      )}
    </div>
  );
}
