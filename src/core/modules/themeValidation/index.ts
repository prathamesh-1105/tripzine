/**
 * Theme Validation & WCAG Contrast Assurance Engine
 * Implements WCAG 2.1 relative luminance and contrast ratio calculations.
 * Ensures text readability against page canvases and validates print margins.
 */

import {
  ThemeColorPalette,
  ThemeContrastReport,
  PhotoSpacingRule,
} from '../../types';

/**
 * Validates whether a string is a standard 3, 6, or 8-digit hexadecimal color code.
 */
export function isValidHexColor(hex: string): boolean {
  if (!hex || typeof hex !== 'string') return false;
  return /^#([A-Fa-f0-9]{3}|[A-Fa-f0-9]{6}|[A-Fa-f0-9]{8})$/.test(hex.trim());
}

/**
 * Sanitizes a color string into a clean 6-digit hex code with fallback.
 */
export function sanitizeHexColor(hex: string, fallback = '#191816'): string {
  if (!isValidHexColor(hex)) return fallback;
  const clean = hex.trim();
  if (clean.length === 4) {
    // Expand #RGB to #RRGGBB
    return `#${clean[1]}${clean[1]}${clean[2]}${clean[2]}${clean[3]}${clean[3]}`.toUpperCase();
  }
  if (clean.length === 9) {
    // Strip alpha if 8-digit
    return clean.slice(0, 7).toUpperCase();
  }
  return clean.toUpperCase();
}

/**
 * Parses a hex color string into [r, g, b] numbers (0-255).
 */
export function hexToRgb(hex: string): [number, number, number] {
  const sanitized = sanitizeHexColor(hex);
  const r = parseInt(sanitized.slice(1, 3), 16);
  const g = parseInt(sanitized.slice(3, 5), 16);
  const b = parseInt(sanitized.slice(5, 7), 16);
  return [r, g, b];
}

/**
 * Converts [r, g, b] back to uppercase 6-digit hex string.
 */
export function rgbToHex(r: number, g: number, b: number): string {
  const clamp = (val: number) => Math.max(0, Math.min(255, Math.round(val)));
  const toHex = (val: number) => clamp(val).toString(16).padStart(2, '0').toUpperCase();
  return `#${toHex(r)}${toHex(g)}${toHex(b)}`;
}

/**
 * Calculates WCAG 2.1 relative luminance of an sRGB color.
 * L = 0.2126 * R_sRGB + 0.7152 * G_sRGB + 0.0722 * B_sRGB
 * Output range: 0.0 (pure black) to 1.0 (pure white).
 */
export function calculateRelativeLuminance(hex: string): number {
  const [r, g, b] = hexToRgb(hex);

  const transform = (channel: number) => {
    const s = channel / 255;
    return s <= 0.04045 ? s / 12.92 : Math.pow((s + 0.055) / 1.055, 2.4);
  };

  const rLum = transform(r);
  const gLum = transform(g);
  const bLum = transform(b);

  return 0.2126 * rLum + 0.7152 * gLum + 0.0722 * bLum;
}

/**
 * Calculates WCAG 2.1 contrast ratio between two colors:
 * Contrast = (L1 + 0.05) / (L2 + 0.05) where L1 is the lighter color.
 * Returns a value between 1.0 (no contrast) and 21.0 (maximum contrast).
 */
export function calculateWcagContrast(hexForeground: string, hexBackground: string): number {
  const l1 = calculateRelativeLuminance(hexForeground);
  const l2 = calculateRelativeLuminance(hexBackground);

  const lighter = Math.max(l1, l2);
  const darker = Math.min(l1, l2);

  const ratio = (lighter + 0.05) / (darker + 0.05);
  return Number(ratio.toFixed(2));
}

/**
 * Evaluates whether a contrast ratio passes WCAG AA (>= 4.5:1) and AAA (>= 7:1) for normal text.
 */
export function evaluateWcagCompliance(ratio: number): { passesAa: boolean; passesAaa: boolean } {
  return {
    passesAa: ratio >= 4.5,
    passesAaa: ratio >= 7.0,
  };
}

/**
 * Automatically adjusts a foreground text color to achieve a minimum contrast ratio against a background.
 * If contrast is below minRatio:
 * - On light backgrounds (L > 0.5), smoothly darkens the foreground color toward pure black.
 * - On dark backgrounds (L <= 0.5), smoothly lightens the foreground color toward pure white.
 */
export function ensureContrastRatio(
  hexForeground: string,
  hexBackground: string,
  minRatio = 4.5
): { correctedHex: string; ratio: number; adjusted: boolean } {
  const initialRatio = calculateWcagContrast(hexForeground, hexBackground);
  if (initialRatio >= minRatio) {
    return {
      correctedHex: sanitizeHexColor(hexForeground),
      ratio: initialRatio,
      adjusted: false,
    };
  }

  const bgLuminance = calculateRelativeLuminance(hexBackground);
  const shouldDarken = bgLuminance > 0.4;
  let [r, g, b] = hexToRgb(hexForeground);

  // Iteratively step color toward black or white up to 25 steps
  for (let step = 0; step < 25; step++) {
    if (shouldDarken) {
      r = Math.max(0, r - 10);
      g = Math.max(0, g - 10);
      b = Math.max(0, b - 10);
    } else {
      r = Math.min(255, r + 10);
      g = Math.min(255, g + 10);
      b = Math.min(255, b + 10);
    }

    const testHex = rgbToHex(r, g, b);
    const testRatio = calculateWcagContrast(testHex, hexBackground);
    if (testRatio >= minRatio) {
      return {
        correctedHex: testHex,
        ratio: testRatio,
        adjusted: true,
      };
    }
  }

  // Fallback to absolute contrast extreme if iterative stepping didn't reach target
  const extremeFallback = shouldDarken ? '#111111' : '#F9F8F5';
  return {
    correctedHex: extremeFallback,
    ratio: calculateWcagContrast(extremeFallback, hexBackground),
    adjusted: true,
  };
}

/**
 * Validates and adjusts an entire theme color palette for WCAG accessibility.
 * Checks primary text on canvas (min 4.5:1), secondary text on canvas (min 3.0:1),
 * primary text on container surface (min 4.5:1), and accent color contrast.
 */
export function validateAndAdjustThemePalette(palette: ThemeColorPalette): {
  palette: ThemeColorPalette;
  contrastReport: ThemeContrastReport;
} {
  const bg = sanitizeHexColor(palette.background, '#F9F8F5');
  const surface = sanitizeHexColor(palette.surface, '#FFFFFF');

  // 1. Text Primary on Canvas (WCAG AA target: 4.5:1)
  const primaryCheck = ensureContrastRatio(palette.textPrimary, bg, 4.5);

  // 2. Text Secondary on Canvas (WCAG AA large/secondary target: 3.0:1)
  const secondaryCheck = ensureContrastRatio(palette.textSecondary, bg, 3.0);

  // 3. Text Primary on Surface (min 4.5:1)
  const surfaceCheck = ensureContrastRatio(primaryCheck.correctedHex, surface, 4.5);

  // 4. Accent on Canvas (evaluates contrast for informative reporting)
  const accentRatio = calculateWcagContrast(palette.accent, bg);

  const adjustedPalette: ThemeColorPalette = {
    ...palette,
    background: bg,
    surface: surface,
    textPrimary: primaryCheck.correctedHex,
    textSecondary: secondaryCheck.correctedHex,
    surfaceBorder: sanitizeHexColor(palette.surfaceBorder, '#E6E1D7'),
    textMuted: sanitizeHexColor(palette.textMuted, '#8C97A1'),
    accent: sanitizeHexColor(palette.accent, '#2B5B75'),
    accentSecondary: sanitizeHexColor(palette.accentSecondary, '#C89666'),
    photoBorderColor: palette.photoBorderColor,
  };

  const contrastReport: ThemeContrastReport = {
    textPrimaryOnBg: {
      ratio: primaryCheck.ratio,
      passesAa: primaryCheck.ratio >= 4.5,
      passesAaa: primaryCheck.ratio >= 7.0,
      adjusted: primaryCheck.adjusted,
    },
    textSecondaryOnBg: {
      ratio: secondaryCheck.ratio,
      passesAa: secondaryCheck.ratio >= 3.0,
      passesAaa: secondaryCheck.ratio >= 4.5,
      adjusted: secondaryCheck.adjusted,
    },
    textPrimaryOnSurface: {
      ratio: surfaceCheck.ratio,
      passesAa: surfaceCheck.ratio >= 4.5,
      passesAaa: surfaceCheck.ratio >= 7.0,
      adjusted: surfaceCheck.adjusted,
    },
    accentOnBg: {
      ratio: accentRatio,
      passesAa: accentRatio >= 3.0,
      passesAaa: accentRatio >= 4.5,
      adjusted: false,
    },
  };

  return { palette: adjustedPalette, contrastReport };
}

/**
 * Validates physical print spacing rules against intended page dimensions.
 * Ensures spine gutter margin accommodates bookbinding without content pinch.
 */
export function validatePrintMargins(
  spacing: PhotoSpacingRule,
  trimWidthInches: number,
  trimHeightInches: number
): { valid: boolean; warnings: string[] } {
  const warnings: string[] = [];
  const trimWidthMm = trimWidthInches * 25.4;
  const trimHeightMm = trimHeightInches * 25.4;

  if (spacing.innerMarginMm < 12) {
    warnings.push(
      `Inner spine margin (${spacing.innerMarginMm}mm) is tight. Recommend >= 14mm to prevent content loss in book crease.`
    );
  }

  if (spacing.outerMarginMm < 8) {
    warnings.push(`Outer margin (${spacing.outerMarginMm}mm) is close to the trim edge. Recommend >= 10mm.`);
  }

  const totalHorizontalMarginsMm = spacing.innerMarginMm + spacing.outerMarginMm;
  if (totalHorizontalMarginsMm >= trimWidthMm * 0.4) {
    warnings.push(`Total horizontal margins consume over 40% of page width (${trimWidthMm.toFixed(0)}mm).`);
  }

  const totalVerticalMarginsMm = spacing.topMarginMm + spacing.bottomMarginMm;
  if (totalVerticalMarginsMm >= trimHeightMm * 0.4) {
    warnings.push(`Total vertical margins consume over 40% of page height (${trimHeightMm.toFixed(0)}mm).`);
  }

  return {
    valid: warnings.length === 0,
    warnings,
  };
}
