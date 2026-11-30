/**
 * Interactive Studio Geometry Helpers
 * Precision math for dragging, resizing, focal panning, and safe-margin boundary checks.
 */

import { LayoutSlot, SafeMarginPercentages } from '../../types/layout';
import { ResizeHandle } from '../../types/studio';

/**
 * Clamps a number between a minimum and maximum percentage.
 */
export function clampPercent(val: number, min: number = 0, max: number = 100): number {
  return Math.max(min, Math.min(max, Math.round(val * 10) / 10));
}

/**
 * Validates whether a layout slot breaches page safe margins.
 */
export function checkSafeMarginViolation(
  slot: LayoutSlot,
  safeMargins: SafeMarginPercentages = { top: 4, bottom: 4, left: 4, right: 4 }
): {
  violatesTop: boolean;
  violatesBottom: boolean;
  violatesLeft: boolean;
  violatesRight: boolean;
  hasAnyViolation: boolean;
} {

  const slotRight = slot.xPercent + slot.widthPercent;
  const slotBottom = slot.yPercent + slot.heightPercent;

  const violatesTop = slot.yPercent < safeMargins.top;
  const violatesBottom = slotBottom > (100 - safeMargins.bottom);
  const violatesLeft = slot.xPercent < safeMargins.left;
  const violatesRight = slotRight > (100 - safeMargins.right);

  return {
    violatesTop,
    violatesBottom,
    violatesLeft,
    violatesRight,
    hasAnyViolation: violatesTop || violatesBottom || violatesLeft || violatesRight,
  };
}

/**
 * Computes new position when dragging a photo slot, clamping within [0, 100 - size].
 */
export function computeDraggedSlotGeometry(
  initialSlot: LayoutSlot,
  deltaXPercent: number,
  deltaYPercent: number,
  safeMargins?: SafeMarginPercentages
): {
  xPercent: number;
  yPercent: number;
  isWithinSafeMargins: boolean;
} {
  const maxX = 100 - initialSlot.widthPercent;
  const maxY = 100 - initialSlot.heightPercent;

  const newX = clampPercent(initialSlot.xPercent + deltaXPercent, 0, maxX);
  const newY = clampPercent(initialSlot.yPercent + deltaYPercent, 0, maxY);

  const testSlot: LayoutSlot = {
    ...initialSlot,
    xPercent: newX,
    yPercent: newY,
  };

  const violations = checkSafeMarginViolation(testSlot, safeMargins);

  return {
    xPercent: newX,
    yPercent: newY,
    isWithinSafeMargins: !violations.hasAnyViolation,
  };
}

/**
 * Computes resized slot dimensions given a specific handle and delta percentages.
 */
export function computeResizedSlotGeometry(
  initialSlot: LayoutSlot,
  handle: ResizeHandle,
  deltaXPercent: number,
  deltaYPercent: number,
  minSizePercent: number = 12
): {
  xPercent: number;
  yPercent: number;
  widthPercent: number;
  heightPercent: number;
} {
  let newX = initialSlot.xPercent;
  let newY = initialSlot.yPercent;
  let newW = initialSlot.widthPercent;
  let newH = initialSlot.heightPercent;

  // Horizontal resizing
  if (handle.includes('e')) {
    const rawW = initialSlot.widthPercent + deltaXPercent;
    const maxW = 100 - initialSlot.xPercent;
    newW = clampPercent(rawW, minSizePercent, maxW);
  } else if (handle.includes('w')) {
    const rawW = initialSlot.widthPercent - deltaXPercent;
    const maxAvailableW = initialSlot.xPercent + initialSlot.widthPercent;
    newW = clampPercent(rawW, minSizePercent, maxAvailableW);
    newX = initialSlot.xPercent + (initialSlot.widthPercent - newW);
  }

  // Vertical resizing
  if (handle.includes('s')) {
    const rawH = initialSlot.heightPercent + deltaYPercent;
    const maxH = 100 - initialSlot.yPercent;
    newH = clampPercent(rawH, minSizePercent, maxH);
  } else if (handle.includes('n')) {
    const rawH = initialSlot.heightPercent - deltaYPercent;
    const maxAvailableH = initialSlot.yPercent + initialSlot.heightPercent;
    newH = clampPercent(rawH, minSizePercent, maxAvailableH);
    newY = initialSlot.yPercent + (initialSlot.heightPercent - newH);
  }

  return {
    xPercent: clampPercent(newX, 0, 100 - newW),
    yPercent: clampPercent(newY, 0, 100 - newH),
    widthPercent: newW,
    heightPercent: newH,
  };
}

/**
 * Clamps focal point pan coordinate between 0.0 (left/top) and 1.0 (right/bottom).
 */
export function clampFocalCoordinate(val: number): number {
  return Math.max(0, Math.min(1, Math.round(val * 1000) / 1000));
}

/**
 * Normalizes rotation angle to standard discrete intervals or degree clamp.
 */
export function normalizeRotation(deg: number): number {
  let normalized = deg % 360;
  if (normalized < -180) normalized += 360;
  if (normalized > 180) normalized -= 360;
  return normalized;
}
