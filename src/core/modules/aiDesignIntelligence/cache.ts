/**
 * AI Design Intelligence Cache
 * Keyed by SHA-256 photo hash or document identity + model version.
 * Invalidates automatically when modelIdentifier or analysis version changes.
 */

import { SemanticPhotoAnalysisResult } from '../photoUnderstanding/providerContract';
import { EditorialArtBrief } from '../../types/aiIntelligence';

const CACHE_VERSION = 'v1';

export class AiIntelligenceCache {
  private photoCache = new Map<string, SemanticPhotoAnalysisResult>();
  private briefCache = new Map<string, EditorialArtBrief>();
  private currentModelVersion: string = 'gemini-2.0-flash';

  constructor(modelVersion: string = 'gemini-2.0-flash') {
    this.currentModelVersion = modelVersion;
  }

  setModelVersion(version: string) {
    if (this.currentModelVersion !== version) {
      this.currentModelVersion = version;
      // Invalidate cache across model updates
      this.clear();
    }
  }

  getModelVersion(): string {
    return this.currentModelVersion;
  }

  private buildPhotoKey(sha256Hash: string): string {
    return `${CACHE_VERSION}_${this.currentModelVersion}_photo_${sha256Hash}`;
  }

  private buildBriefKey(albumId: string, destination: string): string {
    return `${CACHE_VERSION}_${this.currentModelVersion}_brief_${albumId}_${destination}`;
  }

  getPhotoAnalysis(sha256Hash: string): SemanticPhotoAnalysisResult | undefined {
    return this.photoCache.get(this.buildPhotoKey(sha256Hash));
  }

  setPhotoAnalysis(sha256Hash: string, result: SemanticPhotoAnalysisResult) {
    this.photoCache.set(this.buildPhotoKey(sha256Hash), result);
  }

  getArtBrief(albumId: string, destination: string): EditorialArtBrief | undefined {
    return this.briefCache.get(this.buildBriefKey(albumId, destination));
  }

  setArtBrief(albumId: string, destination: string, brief: EditorialArtBrief) {
    this.briefCache.set(this.buildBriefKey(albumId, destination), brief);
  }

  clear() {
    this.photoCache.clear();
    this.briefCache.clear();
  }

  size(): { photos: number; briefs: number } {
    return {
      photos: this.photoCache.size,
      briefs: this.briefCache.size,
    };
  }
}

export const globalAiCache = new AiIntelligenceCache();
