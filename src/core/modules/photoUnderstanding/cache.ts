import { SemanticPhotoAnalysisResult } from './providerContract';
import { LocalImageAnalysisOutput } from './localVisionEngine';

export interface CachedPhotoUnderstanding {
  sha256: string;
  localAnalysis: LocalImageAnalysisOutput;
  semanticAnalysis?: SemanticPhotoAnalysisResult;
  timestamp: string;
}

class PhotoUnderstandingCacheManager {
  private memoryCache = new Map<string, CachedPhotoUnderstanding>();

  get(sha256: string): CachedPhotoUnderstanding | undefined {
    return this.memoryCache.get(sha256);
  }

  set(sha256: string, data: Omit<CachedPhotoUnderstanding, 'sha256' | 'timestamp'>): void {
    this.memoryCache.set(sha256, {
      ...data,
      sha256,
      timestamp: new Date().toISOString(),
    });
  }

  has(sha256: string): boolean {
    return this.memoryCache.has(sha256);
  }

  clear(): void {
    this.memoryCache.clear();
  }

  size(): number {
    return this.memoryCache.size;
  }
}

export const photoUnderstandingCache = new PhotoUnderstandingCacheManager();
