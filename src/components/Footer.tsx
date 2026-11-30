'use client';

import React from 'react';
import Link from 'next/link';
import Image from 'next/image';

export function Footer() {
  return (
    <footer className="bg-[#191816] text-[#FBF9F5] border-t border-[#2C2926] py-8">
      <div className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8 flex flex-col sm:flex-row items-center justify-between gap-4 text-xs">
        <div className="flex items-center gap-2.5">
          <Image
            src="/tripzine-logo.png"
            alt="Tripzine logo"
            width={24}
            height={24}
            className="w-6 h-6 object-contain"
          />
          <span className="font-editorial-serif text-base tracking-wider uppercase font-semibold">
            Tripzine
          </span>
          <span className="text-[#8F877E]">• Local-first travel photo book studio</span>
        </div>

        <div className="flex items-center gap-6 text-[#A0988E]">
          <Link href="/#themes" className="hover:text-[#FBF9F5] transition-colors">
            Themes
          </Link>
          <Link href="/projects" className="hover:text-[#FBF9F5] transition-colors">
            My Albums
          </Link>
        </div>
      </div>
    </footer>
  );
}
