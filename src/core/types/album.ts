/**
 * Travel Album Project Specification
 */

import { DestinationTheme, DestinationThemeId } from './theme';
import { AlbumFormatId } from './export';
import { CuratedPhotoItem, PipelineStage } from './curation';
import { PageSpread } from './layout';

export type AlbumProjectStatus = 'draft' | 'curating' | 'layout-review' | 'ready-to-export';

export interface AlbumCoverConfig {
  title: string;
  subtitle?: string;
  destination: string;
  datesText?: string;
  coverPhotoId?: string;
  coverStyle: 'minimalist-hero' | 'classic-framing' | 'split-duotone' | 'editorial-typographic' | 'asymmetric-artisan';
  clothBindingColor?: string;
  foilColor?: string;
}

export interface TravelDates {
  startDate?: string;
  endDate?: string;
  displayLabel?: string;
}

export interface AlbumProject {
  id: string;
  title: string;
  destination: string;
  dates?: TravelDates;
  createdAt: string;
  updatedAt: string;
  status: AlbumProjectStatus;
  
  // Design system configuration
  formatId: AlbumFormatId;
  themeId: DestinationThemeId;
  themeOverride?: Partial<DestinationTheme>;
  theme: DestinationTheme;

  // Cover design
  cover: AlbumCoverConfig;

  // Photos & curation state
  photos: CuratedPhotoItem[];
  pipelineStage: PipelineStage;

  // Layout spreads
  spreads: PageSpread[];
  targetPageCount: number;

  // User preferences
  autoThemeEnabled: boolean;
  notes?: string;
}

export interface CreateAlbumInput {
  title: string;
  destination: string;
  dates?: {
    startDate?: string;
    endDate?: string;
  };
  formatId?: AlbumFormatId;
  themeId?: DestinationThemeId | 'auto';
  autoThemeEnabled?: boolean;
  coverPhotoId?: string;
  initialPhotos?: CuratedPhotoItem[];
}
