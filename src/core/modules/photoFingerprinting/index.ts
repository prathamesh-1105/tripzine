import { ExactFingerprint, PerceptualFingerprint } from '../../types';

/**
 * Computes exact cryptographic SHA-256 fingerprint from raw file bytes.
 * NOTE: Exact hashing checks strict bit-for-bit file equality.
 * It detects identical files regardless of file name.
 * It will NOT detect visually similar images, re-compressed JPEGs, or cropped variations.
 */
export async function computeExactFileHash(
  fileOrBuffer: File | Blob | ArrayBuffer
): Promise<ExactFingerprint> {
  let buffer: ArrayBuffer;

  if (fileOrBuffer instanceof ArrayBuffer) {
    buffer = fileOrBuffer;
  } else {
    buffer = await fileOrBuffer.arrayBuffer();
  }

  // Use Web Cryptography API
  const hashBuffer = await crypto.subtle.digest('SHA-256', buffer);
  const hashArray = Array.from(new Uint8Array(hashBuffer));
  const hashHex = hashArray.map((b) => b.toString(16).padStart(2, '0')).join('');

  return {
    method: 'SHA-256',
    hashHex,
    byteSize: buffer.byteLength,
  };
}

/**
 * Difference Hash (dHash) 64-bit algorithm:
 * 1. Resizes image to 9 columns x 8 rows in grayscale.
 * 2. Compares adjacent horizontal pixels: (pixel[x] > pixel[x+1] ? 1 : 0).
 * 3. 8 comparisons per row * 8 rows = 64-bit fingerprint.
 *
 * Captures low-frequency luminance gradient directions.
 * Highly robust against image rescaling, JPEG recompression, and minor exposure tweaks.
 *
 * Limitations: Basic perceptual hashes do NOT understand semantic objects, depth, or context.
 * Rotations (>15 deg) or extreme crops alter the gradient matrix.
 */
export function computeDHashFromGrayscaleMatrix(matrix: number[][]): PerceptualFingerprint {
  if (matrix.length !== 8) {
    throw new Error('dHash matrix must have exactly 8 rows');
  }

  let bitString = '';
  const gradientSignature: number[] = [];

  for (let y = 0; y < 8; y++) {
    const row = matrix[y];
    if (row.length !== 9) {
      throw new Error(`dHash row ${y} must have exactly 9 columns`);
    }

    for (let x = 0; x < 8; x++) {
      const left = row[x];
      const right = row[x + 1];
      const bit = left > right ? '1' : '0';
      bitString += bit;
      gradientSignature.push(Number((left - right).toFixed(1)));
    }
  }

  return {
    method: 'dHash-64',
    bitString,
    gradientSignature,
  };
}

/**
 * Computes dHash from raw RGBA pixel data (9x8 dimensions).
 */
export function computeDHashFromRgbaBuffer(
  pixels: Uint8ClampedArray | Uint8Array,
  width: number = 9,
  height: number = 8
): PerceptualFingerprint {
  if (width !== 9 || height !== 8) {
    throw new Error('computeDHashFromRgbaBuffer expects normalized 9x8 pixel buffer');
  }

  const matrix: number[][] = [];

  for (let y = 0; y < 8; y++) {
    const row: number[] = [];
    for (let x = 0; x < 9; x++) {
      const idx = (y * 9 + x) * 4;
      const r = pixels[idx];
      const g = pixels[idx + 1];
      const b = pixels[idx + 2];
      // ITU-R BT.601 standard luminance
      const lum = 0.299 * r + 0.587 * g + 0.114 * b;
      row.push(lum);
    }
    matrix.push(row);
  }

  return computeDHashFromGrayscaleMatrix(matrix);
}

/**
 * Computes dHash in a browser environment using an HTMLCanvasElement or OffscreenCanvas.
 */
export function computeDHashFromCanvas(
  source: HTMLImageElement | ImageBitmap | HTMLCanvasElement
): PerceptualFingerprint {
  if (typeof document === 'undefined') {
    throw new Error('computeDHashFromCanvas requires a DOM browser environment.');
  }

  const canvas = document.createElement('canvas');
  canvas.width = 9;
  canvas.height = 8;
  const ctx = canvas.getContext('2d', { willReadFrequently: true });

  if (!ctx) {
    throw new Error('Failed to obtain 2D rendering context for perceptual hashing.');
  }

  // Draw scaled down to 9x8
  ctx.drawImage(source, 0, 0, 9, 8);
  const imgData = ctx.getImageData(0, 0, 9, 8);

  return computeDHashFromRgbaBuffer(imgData.data, 9, 8);
}

/**
 * Calculates Hamming distance between two binary hash strings.
 * Distance counts the exact number of bit differences (0 to 64).
 */
export function calculateHammingDistance(hashA: string, hashB: string): number {
  if (hashA.length !== hashB.length) {
    throw new Error(`Hash bit strings must have equal length (got ${hashA.length} and ${hashB.length})`);
  }

  let distance = 0;
  for (let i = 0; i < hashA.length; i++) {
    if (hashA[i] !== hashB[i]) {
      distance++;
    }
  }
  return distance;
}

/**
 * Default configurable thresholds for perceptual similarity categorization.
 */
export interface SimilarityThresholdConfig {
  exactDuplicateMaxDistance: number;       // Typically 0
  likelyVisualDuplicateMaxDistance: number;// Typically 5 (92%+ bit similarity)
  similarPhotoMaxDistance: number;         // Typically 12 (81%+ bit similarity)
}

export const DEFAULT_SIMILARITY_THRESHOLDS: SimilarityThresholdConfig = {
  exactDuplicateMaxDistance: 0,
  likelyVisualDuplicateMaxDistance: 5,
  similarPhotoMaxDistance: 12,
};
