/**
 * Interactive Editorial Album Studio Types
 * Domain model for direct-manipulation layout studio, geometry updates, and history tracking.
 */

import { PageSpread, FocalPosition, ImageFitMode, CaptionPlacement, SpreadLayoutType, SlotVisualStyle } from './layout';

export type ResizeHandle = 'nw' | 'n' | 'ne' | 'e' | 'se' | 's' | 'sw' | 'w';

export type StudioTool = 'select' | 'pan' | 'crop';

export type StudioViewMode = 'spread' | 'single-left' | 'single-right';

export type StudioZoomLevel = 0.75 | 1 | 1.25 | 1.5;

export type StudioSelection =
  | { type: 'slot'; pageNumber: number; slotId: string }
  | { type: 'page'; pageNumber: number }
  | { type: 'spread'; spreadIndex: number }
  | null;

export interface SlotGeometryUpdate {
  assignedPhotoId?: string | null;
  xPercent?: number;
  yPercent?: number;
  widthPercent?: number;
  heightPercent?: number;
  rotationDeg?: number;
  zoomLevel?: number;
  focalPosition?: FocalPosition;
  fitMode?: ImageFitMode;
  borderRadius?: string;
  borderWidthPx?: number;
  borderColor?: string;
  slotStyle?: SlotVisualStyle;
  caption?: string;
  captionPlacement?: CaptionPlacement;
  captionAlignment?: 'left' | 'center' | 'right';
  captionFontSize?: number;
}

export interface TextElementUpdate {
  headerText?: string;
  folioText?: string;
  chapterTitle?: string;
  chapterSubtitle?: string;
  narrativeQuote?: string;
  pageTitle?: string;
  pageNotes?: string;
}

export interface RegenerationImpact {
  customizedPageCount: number;
  affectedPageNumbers: number[];
  hasUserCaptions: boolean;
  totalPageCount: number;
}

export interface StudioHistoryState {
  past: PageSpread[][];
  present: PageSpread[];
  future: PageSpread[][];
}

export interface SlotDragDelta {
  startXPercent: number;
  startYPercent: number;
  currentXPercent: number;
  currentYPercent: number;
}

export interface PageLayoutOption {
  type: SpreadLayoutType;
  label: string;
  description: string;
  maxPhotos: number;
}
