import { SpreadLayoutType, ImageFitMode, CaptionPlacement, EdgeFeatherStyle, SlotVisualStyle } from '../../types';

export interface LayoutSlotTemplate {
  slotSuffix: string;
  xPercent: number;
  yPercent: number;
  widthPercent: number;
  heightPercent: number;
  targetAspectRatio?: 'portrait' | 'landscape' | 'square' | 'panoramic';
  fitMode?: ImageFitMode;
  rotationDeg?: number;
  zIndex?: number;
  edgeFeather?: EdgeFeatherStyle;
  slotStyle?: SlotVisualStyle;
  captionPlacement?: CaptionPlacement;
}

export interface EditorialBlueprint {
  type: SpreadLayoutType;
  title: string;
  category: 'hero' | 'multi-photo' | 'narrative' | 'minimal' | 'archival';
  description: string;
  slotCount: number;
  recommendedPhotoOrientation?: 'portrait' | 'landscape' | 'mixed' | 'square';
  slots: LayoutSlotTemplate[];
  hasChapterHeader?: boolean;
  hasNarrativeQuote?: boolean;
}

/**
 * Editorial Blueprint Catalog
 * Art-directed geometric specifications for all 10 core layout archetypes.
 */
export const EDITORIAL_BLUEPRINTS: Record<SpreadLayoutType, EditorialBlueprint> = {
  // A. Full-Bleed Hero
  'hero-full-bleed': {
    type: 'hero-full-bleed',
    title: 'Full-Bleed Panoramic Hero',
    category: 'hero',
    description: 'Immersive edge-to-edge photograph honoring expansive landscapes, vistas, and horizon lines.',
    slotCount: 1,
    recommendedPhotoOrientation: 'landscape',
    slots: [
      {
        slotSuffix: 'hero',
        xPercent: 0,
        yPercent: 0,
        widthPercent: 100,
        heightPercent: 100,
        targetAspectRatio: 'landscape',
        fitMode: 'cover',
        captionPlacement: 'overlay',
      },
    ],
  },

  // B. Asymmetric Diptych (Two Crisp Staggered Frames over Blurred Backdrop)
  'asymmetric-diptych': {
    type: 'asymmetric-diptych',
    title: 'Editorial Staggered Diptych',
    category: 'multi-photo',
    description: 'Two crisp, staggered photographs layered cleanly over a blurred ambient photo background.',
    slotCount: 2,
    recommendedPhotoOrientation: 'mixed',
    slots: [
      {
        slotSuffix: 'lead',
        xPercent: 5,
        yPercent: 7,
        widthPercent: 58,
        heightPercent: 82,
        targetAspectRatio: 'portrait',
        fitMode: 'cover',
        zIndex: 1,
        slotStyle: 'clean',
        captionPlacement: 'none',
      },
      {
        slotSuffix: 'detail',
        xPercent: 54,
        yPercent: 22,
        widthPercent: 41,
        heightPercent: 64,
        targetAspectRatio: 'portrait',
        fitMode: 'cover',
        zIndex: 2,
        slotStyle: 'polaroid',
        rotationDeg: 1.5,
        captionPlacement: 'none',
      },
    ],
  },

  // C. Panoramic Hero (Crisp Wide Frame over Blurred Backdrop)
  'panoramic-hero': {
    type: 'panoramic-hero',
    title: 'Panoramic Vista Spread',
    category: 'hero',
    description: 'Crisp widescreen photograph floating cleanly over its own blurred ambient backdrop.',
    slotCount: 1,
    recommendedPhotoOrientation: 'landscape',
    slots: [
      {
        slotSuffix: 'vista',
        xPercent: 4,
        yPercent: 15,
        widthPercent: 92,
        heightPercent: 68,
        targetAspectRatio: 'panoramic',
        fitMode: 'cover',
        zIndex: 1,
        slotStyle: 'clean',
        captionPlacement: 'none',
      },
    ],
  },

  // D. Feature and Details (3 Crisp Images over Blurred Backdrop — optional Sticker Accent)
  'feature-plus-two': {
    type: 'feature-plus-two',
    title: '3-Photo Feature & Details',
    category: 'multi-photo',
    description: 'Three crisp harmonious photographs arranged cleanly over a blurred photo background.',
    slotCount: 3,
    recommendedPhotoOrientation: 'mixed',
    slots: [
      {
        slotSuffix: 'feature',
        xPercent: 5,
        yPercent: 6,
        widthPercent: 57,
        heightPercent: 85,
        targetAspectRatio: 'portrait',
        fitMode: 'cover',
        zIndex: 1,
        slotStyle: 'clean',
        captionPlacement: 'none',
      },
      {
        slotSuffix: 'detail-top',
        xPercent: 65,
        yPercent: 6,
        widthPercent: 30,
        heightPercent: 40,
        targetAspectRatio: 'square',
        fitMode: 'cover',
        zIndex: 2,
        slotStyle: 'clean',
        captionPlacement: 'none',
      },
      {
        slotSuffix: 'detail-bottom',
        xPercent: 65,
        yPercent: 51,
        widthPercent: 30,
        heightPercent: 40,
        targetAspectRatio: 'square',
        fitMode: 'cover',
        zIndex: 3,
        slotStyle: 'clean',
        captionPlacement: 'none',
      },
    ],
  },

  // E. Horizon Triptych (3 Crisp Columns over Blurred Backdrop)
  'horizon-triptych': {
    type: 'horizon-triptych',
    title: '3-Photo Gallery Triptych',
    category: 'multi-photo',
    description: 'Three crisp vertical photographs side-by-side over a blurred ambient photo background.',
    slotCount: 3,
    recommendedPhotoOrientation: 'portrait',
    slots: [
      {
        slotSuffix: 'seq-1',
        xPercent: 5,
        yPercent: 12,
        widthPercent: 28,
        heightPercent: 74,
        targetAspectRatio: 'portrait',
        fitMode: 'cover',
        zIndex: 1,
        slotStyle: 'clean',
        captionPlacement: 'none',
      },
      {
        slotSuffix: 'seq-2',
        xPercent: 36,
        yPercent: 12,
        widthPercent: 28,
        heightPercent: 74,
        targetAspectRatio: 'portrait',
        fitMode: 'cover',
        zIndex: 1,
        slotStyle: 'clean',
        captionPlacement: 'none',
      },
      {
        slotSuffix: 'seq-3',
        xPercent: 67,
        yPercent: 12,
        widthPercent: 28,
        heightPercent: 74,
        targetAspectRatio: 'portrait',
        fitMode: 'cover',
        zIndex: 1,
        slotStyle: 'clean',
        captionPlacement: 'none',
      },
    ],
  },

  // F. Contact Sheet (4-6 Crisp Gallery Cards over Blurred Backdrop)
  'contact-sheet': {
    type: 'contact-sheet',
    title: 'Curator’s Gallery Grid',
    category: 'archival',
    description: 'Clean multi-photo gallery grid floating over a blurred photo background.',
    slotCount: 6,
    recommendedPhotoOrientation: 'landscape',
    slots: [
      { slotSuffix: 'r1c1', xPercent: 5, yPercent: 8, widthPercent: 28, heightPercent: 39, targetAspectRatio: 'landscape', fitMode: 'cover', zIndex: 1, slotStyle: 'clean', captionPlacement: 'none' },
      { slotSuffix: 'r1c2', xPercent: 36, yPercent: 8, widthPercent: 28, heightPercent: 39, targetAspectRatio: 'landscape', fitMode: 'cover', zIndex: 1, slotStyle: 'clean', captionPlacement: 'none' },
      { slotSuffix: 'r1c3', xPercent: 67, yPercent: 8, widthPercent: 28, heightPercent: 39, targetAspectRatio: 'landscape', fitMode: 'cover', zIndex: 1, slotStyle: 'clean', captionPlacement: 'none' },
      { slotSuffix: 'r2c1', xPercent: 5, yPercent: 51, widthPercent: 28, heightPercent: 39, targetAspectRatio: 'landscape', fitMode: 'cover', zIndex: 1, slotStyle: 'clean', captionPlacement: 'none' },
      { slotSuffix: 'r2c2', xPercent: 36, yPercent: 51, widthPercent: 28, heightPercent: 39, targetAspectRatio: 'landscape', fitMode: 'cover', zIndex: 1, slotStyle: 'clean', captionPlacement: 'none' },
      { slotSuffix: 'r2c3', xPercent: 67, yPercent: 51, widthPercent: 28, heightPercent: 39, targetAspectRatio: 'landscape', fitMode: 'cover', zIndex: 1, slotStyle: 'clean', captionPlacement: 'none' },
    ],
  },

  // G. Minimal Single Image (Crisp Centered Plate over Blurred Backdrop with Vacant Text Band)
  'minimal-single-image': {
    type: 'minimal-single-image',
    title: 'Minimal Gallery Single',
    category: 'minimal',
    description: 'Crisp focal photograph centered cleanly over its own blurred background.',
    slotCount: 1,
    recommendedPhotoOrientation: 'portrait',
    slots: [
      {
        slotSuffix: 'solo',
        xPercent: 9,
        yPercent: 14,
        widthPercent: 82,
        heightPercent: 68,
        targetAspectRatio: 'portrait',
        fitMode: 'cover',
        zIndex: 1,
        slotStyle: 'clean',
        captionPlacement: 'none',
      },
    ],
  },

  // H. Scrapbook Composition (Polaroids + Cutout Sticker over Blurred Backdrop)
  'scrapbook-composition': {
    type: 'scrapbook-composition',
    title: 'Polaroid & Sticker Collage',
    category: 'narrative',
    description: 'Crisp polaroid cards paired with a die-cut subject sticker over a blurred photo backdrop.',
    slotCount: 3,
    recommendedPhotoOrientation: 'mixed',
    slots: [
      {
        slotSuffix: 'base',
        xPercent: 6,
        yPercent: 7,
        widthPercent: 54,
        heightPercent: 62,
        targetAspectRatio: 'portrait',
        fitMode: 'cover',
        rotationDeg: -2.0,
        zIndex: 1,
        slotStyle: 'polaroid',
        captionPlacement: 'none',
      },
      {
        slotSuffix: 'accent',
        xPercent: 48,
        yPercent: 10,
        widthPercent: 46,
        heightPercent: 46,
        targetAspectRatio: 'landscape',
        fitMode: 'cover',
        rotationDeg: 2.5,
        zIndex: 2,
        slotStyle: 'polaroid',
        captionPlacement: 'none',
      },
      {
        slotSuffix: 'polaroid',
        xPercent: 46,
        yPercent: 52,
        widthPercent: 44,
        heightPercent: 40,
        targetAspectRatio: 'square',
        fitMode: 'cover',
        rotationDeg: -3.0,
        zIndex: 3,
        slotStyle: 'sticker-cutout',
        captionPlacement: 'none',
      },
    ],
  },

  // I. Photo Mosaic (4 Crisp Photos over Blurred Backdrop)
  'photo-mosaic': {
    type: 'photo-mosaic',
    title: '4-Photo Asymmetric Mosaic',
    category: 'multi-photo',
    description: 'Four crisp, balanced photographs arranged cleanly over a blurred photo background.',
    slotCount: 4,
    recommendedPhotoOrientation: 'mixed',
    slots: [
      {
        slotSuffix: 'mosaic-top-left',
        xPercent: 5,
        yPercent: 6,
        widthPercent: 55,
        heightPercent: 43,
        targetAspectRatio: 'landscape',
        fitMode: 'cover',
        zIndex: 1,
        slotStyle: 'clean',
        captionPlacement: 'none',
      },
      {
        slotSuffix: 'mosaic-top-right',
        xPercent: 63,
        yPercent: 6,
        widthPercent: 32,
        heightPercent: 43,
        targetAspectRatio: 'portrait',
        fitMode: 'cover',
        zIndex: 1,
        slotStyle: 'clean',
        captionPlacement: 'none',
      },
      {
        slotSuffix: 'mosaic-btm-left',
        xPercent: 5,
        yPercent: 52,
        widthPercent: 35,
        heightPercent: 39,
        targetAspectRatio: 'square',
        fitMode: 'cover',
        zIndex: 1,
        slotStyle: 'clean',
        captionPlacement: 'none',
      },
      {
        slotSuffix: 'mosaic-btm-right',
        xPercent: 43,
        yPercent: 52,
        widthPercent: 52,
        heightPercent: 39,
        targetAspectRatio: 'landscape',
        fitMode: 'cover',
        zIndex: 1,
        slotStyle: 'clean',
        captionPlacement: 'none',
      },
    ],
  },

  // J. Chapter Divider (Blurred Full-Bleed Backdrop + Crisp Focal Card)
  'chapter-divider': {
    type: 'chapter-divider',
    title: 'Chapter Milestone Divider',
    category: 'narrative',
    description: 'Blurred photo backdrop with crisp centered focal photograph and chapter quote.',
    slotCount: 1,
    recommendedPhotoOrientation: 'square',
    hasChapterHeader: true,
    hasNarrativeQuote: true,
    slots: [
      {
        slotSuffix: 'vignette',
        xPercent: 18,
        yPercent: 26,
        widthPercent: 64,
        heightPercent: 58,
        targetAspectRatio: 'square',
        fitMode: 'cover',
        zIndex: 1,
        slotStyle: 'polaroid',
        captionPlacement: 'none',
      },
    ],
  },

  // Backward-compatible aliases (Crisp Clean)
  'classic-single-framed': {
    type: 'classic-single-framed',
    title: 'Classic Full-Bleed Folio',
    category: 'minimal',
    description: 'Single borderless photograph covering the entire page.',
    slotCount: 1,
    recommendedPhotoOrientation: 'portrait',
    slots: [
      {
        slotSuffix: 'framed',
        xPercent: 0,
        yPercent: 0,
        widthPercent: 100,
        heightPercent: 100,
        targetAspectRatio: 'portrait',
        fitMode: 'cover',
        zIndex: 1,
        slotStyle: 'clean',
        captionPlacement: 'none',
      },
    ],
  },

  'triptych-horizontal': {
    type: 'triptych-horizontal',
    title: '3-Photo Gallery Triptych',
    category: 'multi-photo',
    description: 'Three crisp vertical frames floating over a blurred background.',
    slotCount: 3,
    recommendedPhotoOrientation: 'portrait',
    slots: [
      { slotSuffix: 's1', xPercent: 5, yPercent: 12, widthPercent: 28, heightPercent: 74, targetAspectRatio: 'portrait', fitMode: 'cover', zIndex: 1, slotStyle: 'clean' },
      { slotSuffix: 's2', xPercent: 36, yPercent: 12, widthPercent: 28, heightPercent: 74, targetAspectRatio: 'portrait', fitMode: 'cover', zIndex: 1, slotStyle: 'clean' },
      { slotSuffix: 's3', xPercent: 67, yPercent: 12, widthPercent: 28, heightPercent: 74, targetAspectRatio: 'portrait', fitMode: 'cover', zIndex: 1, slotStyle: 'clean' },
    ],
  },

  'four-photo-editorial': {
    type: 'four-photo-editorial',
    title: '4-Photo Story Sheet',
    category: 'multi-photo',
    description: 'Wide lead photograph paired with three crisp supporting cards over a blurred background.',
    slotCount: 4,
    recommendedPhotoOrientation: 'landscape',
    slots: [
      { slotSuffix: 'q1', xPercent: 5, yPercent: 13, widthPercent: 90, heightPercent: 39, targetAspectRatio: 'landscape', fitMode: 'cover', zIndex: 1, slotStyle: 'clean' },
      { slotSuffix: 'q2', xPercent: 5, yPercent: 55, widthPercent: 28, heightPercent: 34, targetAspectRatio: 'square', fitMode: 'cover', zIndex: 1, slotStyle: 'clean' },
      { slotSuffix: 'q3', xPercent: 36, yPercent: 55, widthPercent: 28, heightPercent: 34, targetAspectRatio: 'square', fitMode: 'cover', zIndex: 1, slotStyle: 'clean' },
      { slotSuffix: 'q4', xPercent: 67, yPercent: 55, widthPercent: 28, heightPercent: 34, targetAspectRatio: 'square', fitMode: 'cover', zIndex: 1, slotStyle: 'clean' },
    ],
  },

  'quote-and-landscape': {
    type: 'quote-and-landscape',
    title: 'Editorial Quotation & Vista',
    category: 'narrative',
    description: 'Poetic quote above a crisp wide landscape over a blurred backdrop.',
    slotCount: 1,
    recommendedPhotoOrientation: 'landscape',
    hasNarrativeQuote: true,
    slots: [
      {
        slotSuffix: 'vista',
        xPercent: 5,
        yPercent: 26,
        widthPercent: 90,
        heightPercent: 62,
        targetAspectRatio: 'landscape',
        fitMode: 'cover',
        zIndex: 1,
        slotStyle: 'clean',
        captionPlacement: 'none',
      },
    ],
  },

  'minimal-blank-divider': {
    type: 'minimal-blank-divider',
    title: 'Minimal Chapter Divider',
    category: 'narrative',
    description: 'Clean typographic opening spread introducing a journey milestone.',
    slotCount: 0,
    hasChapterHeader: true,
    hasNarrativeQuote: true,
    slots: [],
  },
};

/**
 * Returns a blueprint by type, with a safe fallback to 'classic-single-framed'.
 */
export function getLayoutBlueprint(layoutType: SpreadLayoutType): EditorialBlueprint {
  return EDITORIAL_BLUEPRINTS[layoutType] || EDITORIAL_BLUEPRINTS['classic-single-framed'];
}

/**
 * Lists the 10 canonical layout archetypes.
 */
export const CORE_LAYOUT_TYPES: SpreadLayoutType[] = [
  'hero-full-bleed',
  'asymmetric-diptych',
  'panoramic-hero',
  'feature-plus-two',
  'horizon-triptych',
  'contact-sheet',
  'minimal-single-image',
  'scrapbook-composition',
  'photo-mosaic',
  'chapter-divider',
];
