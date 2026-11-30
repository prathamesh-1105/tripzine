/**
 * Print Typography & Decorative Vector Rendering Engine
 * Translates theme typography tokens into vector text and rules on PDF canvas.
 * Implements line-wrapping, bounds constraint checks, Unicode fallback normalization,
 * and decorative borders/accents.
 */

import { PDFPage, PDFFont, rgb, RGB } from 'pdf-lib';
import { DestinationTheme } from '../../types';
import { CalculatedPageGeometry } from './pageGeometry';

export interface RenderTextOptions {
  text: string;
  x: number;
  y: number;
  maxWidth: number;
  fontSize: number;
  font: PDFFont;
  color?: RGB;
  lineHeightMultiplier?: number;
  align?: 'left' | 'center' | 'right';
  maxLines?: number;
}

export interface TextRenderResult {
  linesDrawn: number;
  totalHeight: number;
  overflowed: boolean;
  truncatedText?: string;
}

/**
 * Normalizes Unicode text for PDF standard 14 WinAnsi fonts (Times, Helvetica).
 * Converts curly quotes, smart apostrophes, em-dashes, and special diacritics
 * into safe equivalents to prevent PDF encoding crashes.
 */
export function sanitizeTextForPdf(input: string): string {
  if (!input) return '';
  return input
    .replace(/[\u2018\u2019]/g, "'")
    .replace(/[\u201C\u201D]/g, '"')
    .replace(/\u2014/g, '--')
    .replace(/\u2013/g, '-')
    .replace(/\u2026/g, '...')
    .replace(/[\u00A0]/g, ' ')
    // Replace unprintable characters
    .replace(/[^\x20-\x7E\xA0-\xFF]/g, ' ');
}

/**
 * Parses hex color strings (e.g. #F8F6F0, #1A1A1A) into pdf-lib RGB values (0-1 range).
 */
export function hexToPdfRgb(hex: string, fallback: RGB = rgb(0.1, 0.1, 0.1)): RGB {
  if (!hex || typeof hex !== 'string') return fallback;
  const cleanHex = hex.replace('#', '').trim();
  if (cleanHex.length === 3) {
    const r = parseInt(cleanHex[0] + cleanHex[0], 16) / 255;
    const g = parseInt(cleanHex[1] + cleanHex[1], 16) / 255;
    const b = parseInt(cleanHex[2] + cleanHex[2], 16) / 255;
    return isNaN(r) || isNaN(g) || isNaN(b) ? fallback : rgb(r, g, b);
  }
  if (cleanHex.length === 6) {
    const r = parseInt(cleanHex.substring(0, 2), 16) / 255;
    const g = parseInt(cleanHex.substring(2, 4), 16) / 255;
    const b = parseInt(cleanHex.substring(4, 6), 16) / 255;
    return isNaN(r) || isNaN(g) || isNaN(b) ? fallback : rgb(r, g, b);
  }
  return fallback;
}

/**
 * Splits text into wrapped lines that fit within maxWidth at the given fontSize.
 */
export function wrapTextToWidth(
  text: string,
  maxWidth: number,
  font: PDFFont,
  fontSize: number
): string[] {
  const safeText = sanitizeTextForPdf(text);
  const words = safeText.split(/\s+/).filter(Boolean);
  if (words.length === 0) return [];

  const lines: string[] = [];
  let currentLine = words[0];

  for (let i = 1; i < words.length; i++) {
    const word = words[i];
    const testLine = `${currentLine} ${word}`;
    const testWidth = font.widthOfTextAtSize(testLine, fontSize);

    if (testWidth <= maxWidth) {
      currentLine = testLine;
    } else {
      lines.push(currentLine);
      currentLine = word;
    }
  }

  lines.push(currentLine);
  return lines;
}

/**
 * Renders multi-line text onto a PDF page with alignment, wrapping, and overflow detection.
 */
export function renderWrappedText(
  page: PDFPage,
  options: RenderTextOptions
): TextRenderResult {
  const {
    text,
    x,
    y,
    maxWidth,
    fontSize,
    font,
    color = rgb(0.12, 0.12, 0.12),
    lineHeightMultiplier = 1.35,
    align = 'left',
    maxLines = 50,
  } = options;

  const lines = wrapTextToWidth(text, maxWidth, font, fontSize);
  const lineHeight = fontSize * lineHeightMultiplier;
  const allowedLines = lines.slice(0, maxLines);
  const overflowed = lines.length > maxLines;

  let currentY = y;

  for (const line of allowedLines) {
    const lineWidth = font.widthOfTextAtSize(line, fontSize);
    let drawX = x;

    if (align === 'center') {
      drawX = x + Math.max(0, (maxWidth - lineWidth) / 2);
    } else if (align === 'right') {
      drawX = x + Math.max(0, maxWidth - lineWidth);
    }

    page.drawText(line, {
      x: drawX,
      y: currentY,
      size: fontSize,
      font,
      color,
    });

    currentY -= lineHeight;
  }

  return {
    linesDrawn: allowedLines.length,
    totalHeight: allowedLines.length * lineHeight,
    overflowed,
    truncatedText: overflowed ? lines.slice(maxLines).join(' ') : undefined,
  };
}

/**
 * Draws a crisp centered page number at the very bottom of every page.
 */
export function renderPageFolio(
  page: PDFPage,
  pageData: { pageNumber?: number; pageTitle?: string },
  geo: CalculatedPageGeometry,
  _theme: DestinationTheme,
  regularFont: PDFFont,
  _isLeftSpread: boolean
): void {
  const folioY = geo.trimOriginY + 9;
  const textColor = rgb(0.96, 0.95, 0.93);
  const fontSize = 8.5;

  const pageNum = pageData.pageNumber || 1;
  const pageNumText = sanitizeTextForPdf(String(pageNum));

  const textWidth = regularFont.widthOfTextAtSize(pageNumText, fontSize);
  const centerX = geo.trimOriginX + (geo.trimWidthPt - textWidth) / 2;

  // Subtle dark pill behind page number so it stays readable over any photo or blurred background
  const pillPadX = 6;
  const pillPadY = 2.5;
  page.drawRectangle({
    x: centerX - pillPadX,
    y: folioY - pillPadY,
    width: textWidth + pillPadX * 2,
    height: fontSize + pillPadY * 2,
    color: rgb(0.08, 0.08, 0.08),
    opacity: 0.45,
  });

  page.drawText(pageNumText, {
    x: centerX,
    y: folioY,
    size: fontSize,
    font: regularFont,
    color: textColor,
  });
}
