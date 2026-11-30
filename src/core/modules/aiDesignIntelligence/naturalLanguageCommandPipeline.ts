/**
 * Natural Language Album Editing Command Pipeline
 * Implements the 8-step safe command pipeline:
 * 1. Read current album and page context.
 * 2. Send context to AI provider (or local parser).
 * 3. Receive structured edit proposal (strictly allowlisted).
 * 4. Validate every operation against album schema.
 * 5. Preview proposed changes.
 * 6. Explicit Apply or Cancel control.
 * 7. Apply accepted edits through spreadOperations and pushHistory.
 * 8. Support 50-step undo/redo.
 */

import {
  NaturalLanguageEditRequest,
  AiDesignProposal,
  AiAllowlistedAction,
} from '../../types/aiIntelligence';
import { PageSpread, DestinationTheme, AlbumPage } from '../../types';
import {
  switchPageLayout,
  updateSlotGeometry,
  updatePageText,
  updatePageBackground,
  reorderSpread,
} from '../studioEditor/spreadOperations';
import { shortenCaption } from './localIntentParser';

/**
 * Builds minimal, privacy-conscious edit request context from current album state.
 */
export function buildEditRequestContext(
  albumId: string,
  destination: string,
  albumTitle: string,
  spreads: PageSpread[],
  activeSpreadIndex: number,
  theme: DestinationTheme,
  userPrompt: string
): NaturalLanguageEditRequest {
  const safeSpreadIndex = Math.max(0, Math.min(spreads.length - 1, activeSpreadIndex));
  const activeSpread = spreads[safeSpreadIndex];

  return {
    userPrompt,
    albumId,
    destination,
    albumTitle,
    activeSpreadIndex: safeSpreadIndex,
    activePageNumber: activeSpread?.leftPage?.pageNumber,
    spreadContext: spreads.map((s) => ({
      spreadIndex: s.spreadIndex,
      leftPage: {
        pageNumber: s.leftPage.pageNumber,
        layoutType: s.leftPage.layoutType,
        photoCount: s.leftPage.slots.length,
        hasUserCustomization: Boolean(s.leftPage.userCustomized),
      },
      rightPage: s.rightPage
        ? {
            pageNumber: s.rightPage.pageNumber,
            layoutType: s.rightPage.layoutType,
            photoCount: s.rightPage.slots.length,
            hasUserCustomization: Boolean(s.rightPage.userCustomized),
          }
        : undefined,
    })),
    themeSummary: {
      mood: theme.mood,
      dominantHexColors: [
        theme.palette?.accent || '#8F4832',
        theme.palette?.accentSecondary || '#2E4C38',
      ],
      paletteName: theme.name,
    },
  };
}

/**
 * Validates a proposal against current album spreads, removing invalid actions.
 */
export function validateProposalAgainstAlbum(
  proposal: AiDesignProposal,
  spreads: PageSpread[]
): {
  isValid: boolean;
  sanitizedActions: AiAllowlistedAction[];
  validationErrors: string[];
} {
  const validationErrors: string[] = [];
  const sanitizedActions: AiAllowlistedAction[] = [];

  // Map of all valid page numbers
  const validPageNumbers = new Set<number>();
  for (const spread of spreads) {
    validPageNumbers.add(spread.leftPage.pageNumber);
    if (spread.rightPage) {
      validPageNumbers.add(spread.rightPage.pageNumber);
    }
  }

  for (const action of proposal.actions) {
    if (!action || typeof action !== 'object') {
      validationErrors.push('Encountered non-object action in proposal');
      continue;
    }

    if (action.type === 'CHANGE_PAGE_LAYOUT') {
      if (!validPageNumbers.has(action.pageNumber)) {
        validationErrors.push(`Target page ${action.pageNumber} does not exist in album`);
        continue;
      }
      sanitizedActions.push(action);
    } else if (action.type === 'ADJUST_FRAME_FIT_AND_ZOOM') {
      if (!validPageNumbers.has(action.pageNumber)) {
        validationErrors.push(`Target page ${action.pageNumber} does not exist`);
        continue;
      }
      sanitizedActions.push(action);
    } else if (action.type === 'ADJUST_FRAME_GEOMETRY') {
      if (!validPageNumbers.has(action.pageNumber)) {
        validationErrors.push(`Target page ${action.pageNumber} does not exist`);
        continue;
      }
      sanitizedActions.push(action);
    } else if (action.type === 'APPLY_THEME_MOOD') {
      sanitizedActions.push(action);
    } else if (action.type === 'UPDATE_SLOT_CAPTION') {
      if (!validPageNumbers.has(action.pageNumber)) {
        validationErrors.push(`Target page ${action.pageNumber} does not exist`);
        continue;
      }
      sanitizedActions.push(action);
    } else if (action.type === 'UPDATE_PAGE_TITLE') {
      if (!validPageNumbers.has(action.pageNumber)) {
        validationErrors.push(`Target page ${action.pageNumber} does not exist`);
        continue;
      }
      sanitizedActions.push(action);
    } else if (action.type === 'SWAP_SLOT_PHOTO') {
      if (!validPageNumbers.has(action.pageNumber)) {
        validationErrors.push(`Target page ${action.pageNumber} does not exist`);
        continue;
      }
      sanitizedActions.push(action);
    } else if (action.type === 'REORDER_SPREAD') {
      if (
        action.fromIndex < 0 ||
        action.fromIndex >= spreads.length ||
        action.toIndex < 0 ||
        action.toIndex >= spreads.length
      ) {
        validationErrors.push('Reorder spread indices are out of bounds');
        continue;
      }
      sanitizedActions.push(action);
    } else {
      validationErrors.push(`Action type "${(action as { type: string }).type}" is not in allowlist`);
    }
  }

  return {
    isValid: validationErrors.length === 0 && sanitizedActions.length > 0,
    sanitizedActions,
    validationErrors,
  };
}

/**
 * Applies an approved AiDesignProposal or allowlisted actions to the album spreads.
 * Returns the transformed spreads without mutating originals.
 */
export function applyProposalToSpreads(
  currentSpreads: PageSpread[],
  proposalOrActions: AiDesignProposal | AiAllowlistedAction[]
): PageSpread[] {
  const actions = Array.isArray(proposalOrActions)
    ? proposalOrActions
    : proposalOrActions.actions || [];
  let updatedSpreads = currentSpreads;

  for (const action of actions) {
    if (action.type === 'CHANGE_PAGE_LAYOUT') {
      updatedSpreads = switchPageLayout(updatedSpreads, action.pageNumber, action.layoutType);
    } else if (action.type === 'ADJUST_FRAME_FIT_AND_ZOOM') {
      // Find page and target slot
      const targetPage = findPageInSpreads(updatedSpreads, action.pageNumber);
      if (!targetPage) continue;

      const slotId =
        action.slotId === 'selected-or-first'
          ? targetPage.slots[0]?.slotId
          : action.slotId;

      if (!slotId) continue;

      updatedSpreads = updateSlotGeometry(updatedSpreads, action.pageNumber, slotId, {
        fitMode: action.fitMode,
        zoomLevel: action.zoomLevel,
        focalPosition: action.focalPosition,
      });
    } else if (action.type === 'ADJUST_FRAME_GEOMETRY') {
      updatedSpreads = updateSlotGeometry(updatedSpreads, action.pageNumber, action.slotId, {
        xPercent: action.xPercent,
        yPercent: action.yPercent,
        widthPercent: action.widthPercent,
        heightPercent: action.heightPercent,
        rotationDeg: action.rotationDeg,
      });
    } else if (action.type === 'UPDATE_SLOT_CAPTION') {
      const targetPage = findPageInSpreads(updatedSpreads, action.pageNumber);
      if (!targetPage) continue;

      if (action.slotId === 'all-active-slots') {
        for (const slot of targetPage.slots) {
          if (slot.caption) {
            updatedSpreads = updateSlotGeometry(updatedSpreads, action.pageNumber, slot.slotId, {
              caption: shortenCaption(slot.caption),
            });
          }
        }
      } else {
        updatedSpreads = updateSlotGeometry(updatedSpreads, action.pageNumber, action.slotId, {
          caption: action.caption,
        });
      }
    } else if (action.type === 'UPDATE_PAGE_TITLE') {
      updatedSpreads = updatePageText(updatedSpreads, action.pageNumber, {
        pageTitle: action.pageTitle,
        narrativeQuote: action.narrativeQuote,
      });
    } else if (action.type === 'SWAP_SLOT_PHOTO') {
      updatedSpreads = updateSlotGeometry(updatedSpreads, action.pageNumber, action.slotId, {
        assignedPhotoId: action.photoId,
      });
    } else if (action.type === 'REORDER_SPREAD') {
      updatedSpreads = reorderSpread(updatedSpreads, action.fromIndex, action.toIndex);
    } else if (action.type === 'APPLY_THEME_MOOD') {
      if (action.backgroundTint) {
        // Apply background tint across all spreads
        for (const spread of updatedSpreads) {
          updatedSpreads = updatePageBackground(
            updatedSpreads,
            spread.leftPage.pageNumber,
            action.backgroundTint
          );
          if (spread.rightPage) {
            updatedSpreads = updatePageBackground(
              updatedSpreads,
              spread.rightPage.pageNumber,
              action.backgroundTint
            );
          }
        }
      }
    }
  }

  return updatedSpreads;
}

function findPageInSpreads(spreads: PageSpread[], pageNumber: number): AlbumPage | undefined {
  for (const spread of spreads) {
    if (spread.leftPage.pageNumber === pageNumber) return spread.leftPage;
    if (spread.rightPage?.pageNumber === pageNumber) return spread.rightPage;
  }
  return undefined;
}
