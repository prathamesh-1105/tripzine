/**
 * Collage & Editorial Page Layout Types
 * Strictly-typed geometry and editorial specifications for multi-page travel albums.
 */

import { AlbumFormatId } from './export';

export type SpreadLayoutType =
  // 10 Core Editorial Layout Archetypes
  | 'hero-full-bleed'         // Single edge-to-edge landscape hero
  | 'asymmetric-diptych'      // Two photos: dominant portrait + secondary landscape/detail
  | 'panoramic-hero'          // Wide landscape hero spread with balanced top/bottom whitespace
  | 'feature-plus-two'        // One large feature photo + two detail frames
  | 'horizon-triptych'        // Three coordinated photos in a horizontal horizon rhythm
  | 'contact-sheet'           // Structured 6-photo editorial grid for travel scenes/street life
  | 'minimal-single-image'    // Single centered photo with ample archival gallery negative space
  | 'scrapbook-composition'   // Artful layered photos with subtle rotations and shadow
  | 'photo-mosaic'            // Modular arrangement of mixed aspect ratios and sizes
  | 'chapter-divider'         // Visually distinct milestone section opener with title & vignette
  // Backward-compatible aliases from Steps 1-3
  | 'classic-single-framed'   // Maps to minimal-single-image
  | 'triptych-horizontal'     // Maps to horizon-triptych
  | 'four-photo-editorial'    // Maps to photo-mosaic
  | 'quote-and-landscape'     // Poetic quote + landscape vista
  | 'minimal-blank-divider';  // Pure typographic divider

export type ImageFitMode = 'cover' | 'contain';

export interface FocalPosition {
  x: number; // 0 (left) to 1 (right), default 0.5
  y: number; // 0 (top) to 1 (bottom), default 0.5
}

export type CaptionPlacement = 'below-photo' | 'margin-note' | 'overlay' | 'none';

export type EdgeFeatherStyle =
  | 'none'
  | 'soft'
  | 'radial'
  | 'fade-left'
  | 'fade-right'
  | 'fade-top'
  | 'fade-bottom';

export type SlotVisualStyle = 'clean' | 'polaroid' | 'sticker-cutout';

export interface LayoutSlot {
  slotId: string;
  xPercent: number;           // 0 to 100 relative to usable page area
  yPercent: number;           // 0 to 100 relative to usable page area
  widthPercent: number;
  heightPercent: number;
  targetAspectRatio?: 'portrait' | 'landscape' | 'square' | 'panoramic';
  assignedPhotoId?: string;
  fitMode?: ImageFitMode;
  focalPosition?: FocalPosition;
  rotationDeg?: number;       // e.g. -2.5 to 3.0 for scrapbook compositions, or 0, 90, 180, 270
  borderRadius?: string;      // e.g. "0px" or "2px"
  borderWidthPx?: number;
  borderColor?: string;
  zIndex?: number;
  edgeFeather?: EdgeFeatherStyle;
  slotStyle?: SlotVisualStyle;
  panoramicHalf?: 'left' | 'right'; // For 2-page continuous landscape spreads
  caption?: string;
  captionPlacement?: CaptionPlacement;
  // Step 6: Interactive studio extensions
  zoomLevel?: number;         // 1.0 to 3.0 for interactive in-frame zoom and crop
  captionAlignment?: 'left' | 'center' | 'right';
  captionFontSize?: number;
}

export type SafeMarginPercentages = {
  top: number;                // e.g. 5%
  bottom: number;             // e.g. 6%
  left: number;               // Outer or spine margin
  right: number;
};

export type PageBackgroundMode = 'blurred' | 'full-bleed-hero';
export type DoodleStyle = 'none' | 'tape' | 'postmark' | 'compass' | 'sun' | 'botanical';

export interface AlbumPage {
  pageNumber: number;         // 1-indexed (Page 1 is typically right-hand title folio)
  isLeftSpread: boolean;
  layoutType: SpreadLayoutType;
  slots: LayoutSlot[];
  headerText?: string;
  folioText?: string;         // e.g. "FOLIO 12 — CAPRI"
  chapterTitle?: string;
  chapterSubtitle?: string;
  narrativeQuote?: string;
  pageBackgroundOverride?: string;
  backgroundMode?: PageBackgroundMode; // 'blurred' (ambient backdrop) or 'full-bleed-hero' (complete unblurred borderless image)
  backgroundPhotoId?: string;          // Photo ID filling the entire page background
  doodleAccent?: DoodleStyle;          // Subtle aesthetic travel doodle/stamp accent
  bleedMarginPercent?: number;// Standard bleed (typically 1.5% - 2%)
  safeMargins?: SafeMarginPercentages;
  userCustomized?: boolean;   // True if user manually altered this page
  pageTitle?: string;
  pageNotes?: string;
}

export interface PageSpread {
  spreadIndex: number;        // 0-indexed spread order
  leftPage: AlbumPage;
  rightPage: AlbumPage;
  themeContextId?: string;
  isCoverSpread?: boolean;
  isPanoramicDoubleSpread?: boolean;
}

export type LayoutDensity = 'spacious' | 'balanced' | 'dense';
export type LayoutSequencingMode = 'chronological' | 'editorial-rhythm';

export interface AlbumLayoutGenerationOptions {
  targetPageCount?: number;
  density?: LayoutDensity;
  sequencingMode?: LayoutSequencingMode;
  includeChapterDividers?: boolean;
  formatId?: AlbumFormatId;
  preserveUserCustomizedPages?: boolean;
  strictPageCount?: boolean;
}

