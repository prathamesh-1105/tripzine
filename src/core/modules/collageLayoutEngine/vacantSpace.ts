/**
 * Vacant Blurred-Background Region Detector
 * Finds the largest collision-free region on a page where AI editorial text
 * can sit cleanly over the blurred photo background without touching photos
 * or the bottom page number.
 */

import { LayoutSlot } from '../../types';

export interface VacantRegion {
  xPercent: number;
  yPercent: number;
  widthPercent: number;
  heightPercent: number;
  align: 'left' | 'center' | 'right';
  placement: 'top-band' | 'bottom-band' | 'corner-pocket';
}

interface Rect {
  x: number;
  y: number;
  w: number;
  h: number;
  align: 'left' | 'center' | 'right';
  placement: VacantRegion['placement'];
}

function rectsOverlap(
  a: { x: number; y: number; w: number; h: number },
  b: { x: number; y: number; w: number; h: number },
  pad = 1.2
): boolean {
  return !(
    a.x + a.w + pad <= b.x ||
    b.x + b.w + pad <= a.x ||
    a.y + a.h + pad <= b.y ||
    b.y + b.h + pad <= a.y
  );
}

/**
 * Finds the best open area on the blurred background of a page.
 * Returns null if the page is full-bleed (no vacant background).
 */
export function findVacantBackgroundRegion(slots: LayoutSlot[]): VacantRegion | null {
  const occupied = slots
    .filter((s) => Boolean(s.assignedPhotoId))
    .map((s) => ({
      x: s.xPercent,
      y: s.yPercent,
      w: s.widthPercent,
      h: s.heightPercent,
    }));

  // If the entire page is covered by a full-bleed photo, skip vacant text
  const hasFullBleed = occupied.some((r) => r.w >= 95 && r.h >= 94);
  if (hasFullBleed) return null;

  // Candidate zones ordered/evaluated by area; y + h <= 92 keeps bottom page number clear
  const candidates: Rect[] = [
    // Wide top bands (great for panoramic-hero, minimal-single-image, chapter-divider, quote-and-landscape)
    { x: 6, y: 4, w: 88, h: 19, align: 'center', placement: 'top-band' },
    { x: 6, y: 4, w: 88, h: 13, align: 'center', placement: 'top-band' },
    { x: 6, y: 3.5, w: 88, h: 8, align: 'center', placement: 'top-band' },

    // Wide bottom bands above the page number pill
    { x: 6, y: 74, w: 88, h: 17, align: 'center', placement: 'bottom-band' },
    { x: 6, y: 80, w: 88, h: 11, align: 'center', placement: 'bottom-band' },
    { x: 6, y: 84, w: 88, h: 7.5, align: 'center', placement: 'bottom-band' },

    // Corner pockets (for asymmetric-diptych, scrapbook-composition, staggered layouts)
    { x: 65, y: 5, w: 30, h: 15, align: 'right', placement: 'corner-pocket' },
    { x: 5, y: 71, w: 38, h: 20, align: 'left', placement: 'corner-pocket' },
    { x: 5, y: 5, w: 34, h: 15, align: 'left', placement: 'corner-pocket' },
    { x: 61, y: 72, w: 34, h: 19, align: 'right', placement: 'corner-pocket' },
  ];

  let best: Rect | null = null;
  let bestScore = -1;

  for (const cand of candidates) {
    const collides = occupied.some((occ) => rectsOverlap(cand, occ));
    if (collides) continue;

    // Prefer wider bands and generous vertical height
    const areaScore = cand.w * cand.h + (cand.w >= 70 ? 250 : 0);
    if (areaScore > bestScore) {
      bestScore = areaScore;
      best = cand;
    }
  }

  if (!best) return null;

  return {
    xPercent: best.x,
    yPercent: best.y,
    widthPercent: best.w,
    heightPercent: best.h,
    align: best.align,
    placement: best.placement,
  };
}
