/**
 * Local Deterministic Natural-Language Intent Parser
 * Interprets user design commands safely without arbitrary execution or code injection.
 * Translates editorial requests into strictly validated, allowlisted operations.
 */

import {
  NaturalLanguageEditRequest,
  AiDesignProposal,
  AiAllowlistedAction,
} from '../../types/aiIntelligence';
import { SpreadLayoutType } from '../../types/layout';

/**
 * Trims a verbose caption down to a concise, elegant 4-8 word editorial phrase.
 */
function shortenCaption(original: string): string {
  if (!original) return '';
  const trimmed = original.trim();
  // Cut at first period, comma, or semicolon
  const match = trimmed.match(/^([^,.;]+)/);
  if (match && match[1].split(/\s+/).length <= 8) {
    return match[1].trim();
  }
  const words = trimmed.split(/\s+/);
  return words.slice(0, 6).join(' ');
}

/**
 * Parses user design command locally using structured linguistic rules.
 */
export function parseLocalDesignCommand(
  request: NaturalLanguageEditRequest
): AiDesignProposal {
  const prompt = request.userPrompt.toLowerCase().trim();
  const actions: AiAllowlistedAction[] = [];
  const impactedPages = new Set<number>();
  let interpretedIntent = '';
  let rationale = '';
  let confidence = 0.9;
  let clarificationQuestion: string | undefined;

  const spreadContext = request.spreadContext || [];
  const safeSpreadIndex = Math.max(
    0,
    Math.min(spreadContext.length - 1, request.activeSpreadIndex || 0)
  );
  const activeSpread = spreadContext[safeSpreadIndex];
  const targetPageNumber =
    request.activePageNumber || activeSpread?.leftPage?.pageNumber || 1;
  const lastSpread = spreadContext[spreadContext.length - 1];
  const lastPageNumber =
    lastSpread?.rightPage?.pageNumber || lastSpread?.leftPage?.pageNumber || 1;

  // Rule 1: Cinematic / Hero / Full-bleed opening spread
  if (
    prompt.includes('cinematic') ||
    prompt.includes('full bleed') ||
    prompt.includes('epic') ||
    (prompt.includes('hero') && (prompt.includes('opening') || prompt.includes('first')))
  ) {
    const pageToChange = 1; // Opening page
    const layout: SpreadLayoutType = 'panoramic-hero';
    actions.push({
      type: 'CHANGE_PAGE_LAYOUT',
      pageNumber: pageToChange,
      layoutType: layout,
      rationale: 'Applied panoramic hero archetype with dramatic letterbox proportions for cinematic establishing view.',
    });
    impactedPages.add(pageToChange);
    interpretedIntent = 'Transform opening spread into an expansive cinematic hero.';
    rationale = 'Panoramic establishing spreads create immediate geographical scale at the beginning of the journey.';
  }

  // Rule 2: More whitespace / fewer photos / minimal / spacious
  else if (
    prompt.includes('whitespace') ||
    prompt.includes('fewer photo') ||
    prompt.includes('less photo') ||
    prompt.includes('airy') ||
    prompt.includes('breathing room')
  ) {
    actions.push({
      type: 'CHANGE_PAGE_LAYOUT',
      pageNumber: targetPageNumber,
      layoutType: 'minimal-single-image',
      rationale: 'Converted page to single-image archival plate surrounded by generous gallery margins.',
    });
    impactedPages.add(targetPageNumber);
    interpretedIntent = 'Increase negative space and reduce visual density on the active page.';
    rationale = 'Single-image layouts with wide margins give hero photographs focal weight and museum-quality stillness.';
  }

  // Rule 3: Warm / Travel journal aesthetic
  else if (
    prompt.includes('warm') ||
    prompt.includes('journal') ||
    prompt.includes('diary') ||
    prompt.includes('parchment')
  ) {
    actions.push({
      type: 'APPLY_THEME_MOOD',
      mood: 'warm-nostalgic',
      backgroundTint: '#F7F2E8',
      rationale: 'Applied warm analog tone and soft cream linen tint.',
    });
    interpretedIntent = 'Shift monograph aesthetic toward a warm, literary travel journal.';
    rationale = 'Warm tones evoke sunlit memories and tactile paper finishes, ideal for cultural journeys.';
  }

  // Rule 4: Minimal editorial look
  else if (
    prompt.includes('minimal editorial') ||
    prompt.includes('minimalist') ||
    prompt.includes('clean look')
  ) {
    actions.push({
      type: 'APPLY_THEME_MOOD',
      mood: 'minimal-editorial',
      backgroundTint: '#FAF8F5',
      rationale: 'Selected minimalist mood with neutral archival white canvas.',
    });
    interpretedIntent = 'Apply a minimalist editorial direction across the monograph.';
    rationale = 'Minimalist aesthetics emphasize precision typography and architectural composure.';
  }

  // Rule 5: Shorten captions
  else if (
    prompt.includes('shorten caption') ||
    prompt.includes('shorter caption') ||
    prompt.includes('captions shorter') ||
    prompt.includes('caption shorter') ||
    prompt.includes('brief caption') ||
    (prompt.includes('caption') && (prompt.includes('short') || prompt.includes('trim') || prompt.includes('concise')))
  ) {
    actions.push({
      type: 'UPDATE_SLOT_CAPTION',
      pageNumber: targetPageNumber,
      slotId: 'all-active-slots',
      caption: '', // Handled by reducer to shorten existing
      rationale: 'Trimmed captions to concise 4-6 word editorial notes.',
    });
    impactedPages.add(targetPageNumber);
    interpretedIntent = 'Shorten photo captions on the active page for restrained typography.';
    rationale = 'Brief, factual micro-captions keep reader attention focused primarily on the photographic art.';
  }

  // Rule 6: Calm closing page
  else if (
    prompt.includes('closing page') ||
    prompt.includes('last page') ||
    prompt.includes('closing spread') ||
    prompt.includes('coda')
  ) {
    actions.push({
      type: 'CHANGE_PAGE_LAYOUT',
      pageNumber: lastPageNumber,
      layoutType: 'minimal-single-image',
      rationale: 'Set closing page to a serene single-image plate with ample margin.',
    });
    impactedPages.add(lastPageNumber);
    interpretedIntent = 'Format closing spread as a calm, contemplative conclusion.';
    rationale = 'A quiet final page provides satisfying visual closure to the travel monograph.';
  }

  // Rule 7: Two photos / Diptych
  else if (
    prompt.includes('two photo') ||
    prompt.includes('diptych') ||
    prompt.includes('pair')
  ) {
    actions.push({
      type: 'CHANGE_PAGE_LAYOUT',
      pageNumber: targetPageNumber,
      layoutType: 'asymmetric-diptych',
      rationale: 'Applied asymmetric diptych pairing dominant feature with complementary detail.',
    });
    impactedPages.add(targetPageNumber);
    interpretedIntent = 'Switch active page to an asymmetric two-photo diptych.';
    rationale = 'Diptychs create compelling visual dialogue between complementary scenes.';
  }

  // Rule 8: Three photos / Triptych
  else if (
    prompt.includes('three photo') ||
    prompt.includes('triptych') ||
    prompt.includes('trio')
  ) {
    actions.push({
      type: 'CHANGE_PAGE_LAYOUT',
      pageNumber: targetPageNumber,
      layoutType: 'horizon-triptych',
      rationale: 'Arranged three photos in a balanced horizontal horizon layout.',
    });
    impactedPages.add(targetPageNumber);
    interpretedIntent = 'Switch active page to a horizontal three-photo triptych.';
    rationale = 'Triptychs excel at displaying sequential street or landscape rhythms.';
  }

  // Rule 9: Frame fit / contain / cover
  else if (
    prompt.includes('contain') ||
    prompt.includes('full photo') ||
    prompt.includes('no crop') ||
    prompt.includes('passe-partout')
  ) {
    actions.push({
      type: 'ADJUST_FRAME_FIT_AND_ZOOM',
      pageNumber: targetPageNumber,
      slotId: 'selected-or-first',
      fitMode: 'contain',
      zoomLevel: 1.0,
      rationale: 'Set image fit to contain with complete archival frame visibility.',
    });
    impactedPages.add(targetPageNumber);
    interpretedIntent = 'Fit complete uncropped photograph within its frame.';
    rationale = 'Contain mode honors the photographer’s original compositional boundaries without cropping.';
  }

  // Rule 9b: 4-photo mosaic / collage grid / scrapbook stickers
  else if (
    prompt.includes('four photo') ||
    prompt.includes('4 photo') ||
    prompt.includes('mosaic') ||
    prompt.includes('collage')
  ) {
    actions.push({
      type: 'CHANGE_PAGE_LAYOUT',
      pageNumber: targetPageNumber,
      layoutType: 'photo-mosaic',
      rationale: 'Arranged 4 harmonious photographs in an editorial mosaic over a blurred background.',
    });
    impactedPages.add(targetPageNumber);
    interpretedIntent = 'Switch active page to a 4-photo editorial mosaic collage.';
    rationale = 'Photo mosaics weave four matching images cleanly across the full blurred page.';
  } else if (
    prompt.includes('scrapbook') ||
    prompt.includes('sticker') ||
    prompt.includes('cutout')
  ) {
    actions.push({
      type: 'CHANGE_PAGE_LAYOUT',
      pageNumber: targetPageNumber,
      layoutType: 'scrapbook-composition',
      rationale: 'Switched to a layered scrapbook spread with die-cut sticker accents.',
    });
    impactedPages.add(targetPageNumber);
    interpretedIntent = 'Switch active page to a creative scrapbook layout with tilted & sticker accents.';
    rationale = 'Scrapbook compositions layer angled prints and subject stickers over atmospheric blurred scenery.';
  }

  // Rule 9c: Creative merge / blend / seamless / no half split
  else if (
    prompt.includes('merge') ||
    prompt.includes('blend') ||
    prompt.includes('seamless') ||
    prompt.includes('creative') ||
    prompt.includes('overlap') ||
    prompt.includes('half')
  ) {
    actions.push({
      type: 'CHANGE_PAGE_LAYOUT',
      pageNumber: targetPageNumber,
      layoutType: 'feature-plus-two',
      rationale: 'Applied layered full-bleed hero with softly feathered merged moments (no hard 50/50 split).',
    });
    impactedPages.add(targetPageNumber);
    interpretedIntent = 'Creatively merge harmonious photos onto the page without rigid 50/50 splits.';
    rationale = 'Overlapping feathered layers let matching colors and lighting melt smoothly across the full page.';
  }

  // Ambiguous or unclassified requests
  else {
    confidence = 0.5;
    interpretedIntent = `Explore design adjustments for: "${request.userPrompt}"`;
    rationale =
      'The requested command is open-ended. You can choose to apply a refined single-image layout or select from the suggested actions below.';
    clarificationQuestion =
      'Would you like to adjust the page layout archetype (e.g. hero vista or minimal plate) or change the album’s overall color and typography mood?';

    // Offer safe minimal layout as default suggestion
    actions.push({
      type: 'CHANGE_PAGE_LAYOUT',
      pageNumber: targetPageNumber,
      layoutType: 'minimal-single-image',
      rationale: 'Proposed safe minimal layout with generous whitespace.',
    });
    impactedPages.add(targetPageNumber);
  }

  return {
    proposalId: `local-prop-${Date.now()}`,
    userPrompt: request.userPrompt,
    interpretedIntent,
    rationale,
    actions,
    impactedPageNumbers: Array.from(impactedPages),
    isModelGenerated: false,
    confidence,
    clarificationQuestion,
    timestamp: new Date().toISOString(),
  };
}

export { shortenCaption };
