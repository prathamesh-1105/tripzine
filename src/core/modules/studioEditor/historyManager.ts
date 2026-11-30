/**
 * Studio History & Undo/Redo Engine
 * Pure immutable state management with deep cloning and bounded memory.
 */

import { PageSpread } from '../../types/layout';
import { StudioHistoryState } from '../../types/studio';

const MAX_HISTORY_STACK_DEPTH = 50;

function deepCloneSpreads(spreads: PageSpread[]): PageSpread[] {
  return JSON.parse(JSON.stringify(spreads));
}

/**
 * Initializes a new history state with the present spreads.
 */
export function initHistory(initialSpreads: PageSpread[]): StudioHistoryState {
  return {
    past: [],
    present: deepCloneSpreads(initialSpreads),
    future: [],
  };
}

/**
 * Pushes a new state onto the history stack, clearing any redo future.
 */
export function pushHistory(
  state: StudioHistoryState,
  newPresent: PageSpread[]
): StudioHistoryState {
  const currentSnapshot = deepCloneSpreads(state.present);
  const newSnapshot = deepCloneSpreads(newPresent);

  // Avoid pushing duplicate identical states
  if (JSON.stringify(currentSnapshot) === JSON.stringify(newSnapshot)) {
    return state;
  }

  const updatedPast = [...state.past, currentSnapshot];
  if (updatedPast.length > MAX_HISTORY_STACK_DEPTH) {
    updatedPast.shift(); // Evict oldest
  }

  return {
    past: updatedPast,
    present: newSnapshot,
    future: [],
  };
}

/**
 * Reverts to the previous state in history.
 */
export function undoHistory(state: StudioHistoryState): StudioHistoryState {
  if (state.past.length === 0) return state;

  const previous = state.past[state.past.length - 1];
  const newPast = state.past.slice(0, state.past.length - 1);
  const newFuture = [deepCloneSpreads(state.present), ...state.future];

  return {
    past: newPast,
    present: deepCloneSpreads(previous),
    future: newFuture,
  };
}

/**
 * Re-applies an undone state from the future stack.
 */
export function redoHistory(state: StudioHistoryState): StudioHistoryState {
  if (state.future.length === 0) return state;

  const next = state.future[0];
  const newFuture = state.future.slice(1);
  const newPast = [...state.past, deepCloneSpreads(state.present)];

  return {
    past: newPast,
    present: deepCloneSpreads(next),
    future: newFuture,
  };
}

export function canUndo(state: StudioHistoryState): boolean {
  return state.past.length > 0;
}

export function canRedo(state: StudioHistoryState): boolean {
  return state.future.length > 0;
}
