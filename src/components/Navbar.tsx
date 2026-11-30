'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import Image from 'next/image';
import { Plus, Menu, X } from 'lucide-react';

interface NavbarProps {
  onCreateClick?: () => void;
}

export function Navbar({ onCreateClick }: NavbarProps) {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  return (
    <header className="sticky top-0 z-40 w-full border-b border-[#E8E2D5] bg-[#FBF9F5]">
      <div className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8">
        <div className="flex h-16 items-center justify-between">
          {/* Brand */}
          <Link href="/" className="flex items-center gap-2.5 group">
            <Image
              src="/tripzine-logo.png"
              alt="Tripzine logo"
              width={36}
              height={36}
              priority
              className="w-9 h-9 object-contain transition-transform group-hover:scale-105"
            />
            <span className="font-editorial-serif text-xl font-semibold tracking-wider text-[#191816] uppercase">
              Tripzine
            </span>
          </Link>

          {/* Desktop Navigation */}
          <nav className="hidden md:flex items-center gap-7 text-sm font-medium text-[#5C564E]">
            <Link href="/#themes" className="hover:text-[#191816] transition-colors">
              Themes
            </Link>
            <Link
              href="/projects"
              className="hover:text-[#191816] transition-colors text-[#191816] font-semibold"
            >
              My Albums
            </Link>
            {onCreateClick && (
              <button
                onClick={onCreateClick}
                className="cursor-pointer inline-flex items-center gap-1.5 px-4 py-2 rounded-sm bg-[#191816] text-[#FBF9F5] text-xs font-semibold tracking-wider uppercase hover:bg-[#8F4832] transition-colors"
              >
                <Plus className="w-3.5 h-3.5" />
                New Album
              </button>
            )}
          </nav>

          {/* Mobile Menu Button */}
          <div className="flex md:hidden">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
              className="p-2 text-[#191816] hover:text-[#8F4832] focus:outline-hidden"
              aria-label="Toggle menu"
            >
              {mobileMenuOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
            </button>
          </div>
        </div>
      </div>

      {/* Mobile Drawer */}
      {mobileMenuOpen && (
        <div className="md:hidden border-b border-[#E8E2D5] bg-[#FBF9F5] px-4 pt-2 pb-4 space-y-3">
          <div className="flex flex-col space-y-2 text-sm font-medium text-[#5C564E]">
            <Link
              href="/#themes"
              onClick={() => setMobileMenuOpen(false)}
              className="py-1.5 hover:text-[#191816]"
            >
              Themes
            </Link>
            <Link
              href="/projects"
              onClick={() => setMobileMenuOpen(false)}
              className="py-1.5 font-semibold text-[#191816]"
            >
              My Albums
            </Link>
          </div>
          {onCreateClick && (
            <button
              onClick={() => {
                setMobileMenuOpen(false);
                onCreateClick();
              }}
              className="w-full inline-flex items-center justify-center gap-1.5 px-4 py-2.5 rounded-sm bg-[#191816] text-[#FBF9F5] text-xs font-semibold tracking-wider uppercase hover:bg-[#8F4832] transition-colors"
            >
              <Plus className="w-3.5 h-3.5" />
              New Album
            </button>
          )}
        </div>
      )}
    </header>
  );
}
