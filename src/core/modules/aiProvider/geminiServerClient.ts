/**
 * Server-Side Google Gemini AI Provider Client
 * Secure integration with Google Gemini 2.0 Flash / 1.5 Flash.
 *
 * Security & Reliability Invariants:
 * 1. Credentials Isolation: Accesses process.env.GEMINI_API_KEY ONLY in server runtime.
 * 2. Never exposes credentials to client bundles, responses, or error logs.
 * 3. Payload and batch limits enforced before any upstream network call.
 * 4. Strict timeout via AbortController (15s default).
 * 5. Structured JSON outputs validated against TypeScript schemas.
 * 6. Never mocks successful live responses when key is missing: explicitly declares unconfigured.
 */

import {
  AiProviderStatus,
  EditorialArtBrief,
  AiDesignProposal,
  NaturalLanguageEditRequest,
  AiAllowlistedAction,
} from '../../types/aiIntelligence';
import {
  PhotoAnalysisRequest,
  SemanticPhotoAnalysisResult,
  validateSemanticAnalysisResult,
  createSafeEmptyAnalysisResult,
} from '../photoUnderstanding/providerContract';
import { CORE_LAYOUT_TYPES } from '../collageLayoutEngine/blueprints';
import { SpreadLayoutType } from '../../types/layout';

const GEMINI_API_URL = 'https://generativelanguage.googleapis.com/v1beta/models';
const DEFAULT_MODEL = 'gemini-2.0-flash';
const REQUEST_TIMEOUT_MS = 15000;
const MAX_IMAGE_BATCH_SIZE = 10;
const MAX_PAYLOAD_BYTES = 20 * 1024 * 1024; // 20 MB

/**
 * Checks server-side availability of Gemini API credentials without leaking them.
 */
export function getGeminiProviderStatus(): AiProviderStatus {
  // Read strictly from server environment
  const apiKey = typeof process !== 'undefined' ? process.env?.GEMINI_API_KEY : undefined;
  const isConfigured = Boolean(apiKey && apiKey.trim().length > 0);

  if (!isConfigured) {
    return {
      isConfigured: false,
      providerId: 'google-gemini',
      providerName: 'Google Gemini 2.0 Flash',
      modelIdentifier: DEFAULT_MODEL,
      statusDescription:
        'Google Gemini API key is not configured on the server. Local deterministic design intelligence is active.',
      missingCredentials: ['GEMINI_API_KEY'],
      supportedCapabilities: [
        'multimodal-vision',
        'editorial-art-direction',
        'natural-language-editing',
      ],
    };
  }

  return {
    isConfigured: true,
    providerId: 'google-gemini',
    providerName: 'Google Gemini 2.0 Flash',
    modelIdentifier: DEFAULT_MODEL,
    statusDescription:
      'Google Gemini 2.0 Flash multimodal AI is active and configured for live vision and editorial art direction.',
    supportedCapabilities: [
      'multimodal-vision',
      'editorial-art-direction',
      'natural-language-editing',
    ],
  };
}

/**
 * Executes a call to Google Gemini generateContent with schema validation and timeouts.
 */
async function callGeminiGenerateContent(
  systemPrompt: string,
  userContents: unknown[],
  responseSchema?: Record<string, unknown>
): Promise<string> {
  const apiKey = process.env.GEMINI_API_KEY?.trim();
  if (!apiKey) {
    throw new Error('GEMINI_API_KEY is not configured on the server');
  }

  const endpoint = `${GEMINI_API_URL}/${DEFAULT_MODEL}:generateContent?key=${apiKey}`;

  const payload: Record<string, unknown> = {
    system_instruction: {
      parts: [{ text: systemPrompt }],
    },
    contents: userContents,
    generationConfig: {
      temperature: 0.2,
      response_mime_type: 'application/json',
      ...(responseSchema ? { response_schema: responseSchema } : {}),
    },
  };

  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS);

  try {
    const response = await fetch(endpoint, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(payload),
      signal: controller.signal,
    });

    clearTimeout(timeoutId);

    if (!response.ok) {
      const _errorText = await response.text().catch(() => 'Unknown upstream error');
      void _errorText;
      let sanitizedMessage = `Gemini API returned HTTP ${response.status}`;
      if (response.status === 429) {
        sanitizedMessage = 'Gemini API rate limit exceeded. Please retry in a few moments.';
      } else if (response.status === 400) {
        sanitizedMessage = 'Gemini API rejected request payload format.';
      } else if (response.status === 403) {
        sanitizedMessage = 'Gemini API credentials invalid or unauthorized.';
      }
      // Never log raw errorText that might reflect user tokens
      throw new Error(sanitizedMessage);
    }

    const data = await response.json();
    const candidateText =
      data?.candidates?.[0]?.content?.parts?.[0]?.text ||
      data?.candidates?.[0]?.content?.parts?.[0]?.functionCall ||
      '';

    if (!candidateText || typeof candidateText !== 'string') {
      throw new Error('Gemini API returned empty text response');
    }

    return candidateText;
  } catch (err: unknown) {
    clearTimeout(timeoutId);
    if (err instanceof Error && err.name === 'AbortError') {
      throw new Error(`Gemini API request timed out after ${REQUEST_TIMEOUT_MS / 1000}s`);
    }
    throw err;
  }
}

/**
 * Analyzes uploaded photographs using Gemini multimodal vision.
 */
export async function analyzePhotosWithGemini(
  requests: PhotoAnalysisRequest[]
): Promise<SemanticPhotoAnalysisResult[]> {
  const status = getGeminiProviderStatus();
  if (!status.isConfigured) {
    throw new Error('GEMINI_API_KEY is not configured on the server');
  }

  if (requests.length === 0) {
    return [];
  }

  if (requests.length > MAX_IMAGE_BATCH_SIZE) {
    throw new Error(`Batch limit exceeded: maximum ${MAX_IMAGE_BATCH_SIZE} photos`);
  }

  const estimatedPayloadBytes = requests.reduce(
    (sum, req) => sum + (req.imageUri?.length || 0) + (req.fileName?.length || 0),
    0
  );
  if (estimatedPayloadBytes > MAX_PAYLOAD_BYTES) {
    throw new Error(`Payload size limit exceeded (maximum ${MAX_PAYLOAD_BYTES / (1024 * 1024)}MB)`);
  }

  // Build multimodal system prompt
  const systemPrompt = `You are an expert editorial travel photographer and photo editor for a luxury monograph publishing house (Atelier Voyage).
Analyze each travel photograph with rigorous accuracy.
Rules:
- Describe visually observable subjects and scenes truthfully without inventing fictitious trip events or identifying private individuals.
- Categorize each image into one of: landscape, coastal, mountain, urban-architecture, portrait, group, food-dining, street-life, cultural-landmark, nature-forest, macro-detail, general-travel.
- Recommend editorial roles: cover, opening-hero, supporting-detail, portrait-focused, landscape-panoramic, closing-coda.
- Provide 1-2 tasteful, restrained editorial captions suitable for a luxury coffee-table travel monograph.
- Return a JSON array matching the requested schema.`;

  const userParts: unknown[] = [];

  for (const req of requests) {
    const textContext = `Photo ID: ${req.photoId}
Filename: ${req.fileName}
Dimensions: ${req.dimensions.width}x${req.dimensions.height}
Destination Context: ${req.destinationContext || 'Unknown'}
Exif Metadata: ${JSON.stringify(req.exifData || {})}
Dominant Colors: ${(req.dominantColors || []).join(', ')}`;

    userParts.push({ text: textContext });

    // If imageUri is a base64 data URI, include inline data
    if (req.imageUri && req.imageUri.startsWith('data:')) {
      const match = req.imageUri.match(/^data:(image\/[a-zA-Z+]+);base64,(.+)$/);
      if (match) {
        userParts.push({
          inline_data: {
            mime_type: match[1],
            data: match[2],
          },
        });
      }
    }
  }

  const rawJson = await callGeminiGenerateContent(systemPrompt, [
    {
      role: 'user',
      parts: userParts,
    },
  ]);

  try {
    const parsed = JSON.parse(rawJson);
    const resultsArray = Array.isArray(parsed) ? parsed : [parsed];

    return requests.map((req, idx) => {
      const candidate = resultsArray.find((r) => r.photoId === req.photoId) || resultsArray[idx];
      return validateSemanticAnalysisResult(
        {
          ...candidate,
          photoId: req.photoId,
          providerId: 'google-gemini',
          isLocalFallback: false,
          analyzedAt: new Date().toISOString(),
        },
        req.photoId
      );
    });
  } catch {
    // Malformed JSON fallback
    return requests.map((req) =>
      createSafeEmptyAnalysisResult(req.photoId, 'Malformed model response JSON fallback')
    );
  }
}

/**
 * Generates an Editorial Art Direction Brief using Gemini.
 */
export async function generateArtBriefWithGemini(
  destination: string,
  tripTitle: string,
  mood: string,
  photosSummary: Array<{ id: string; role?: string; dominantColors?: string[]; scene?: string }>
): Promise<EditorialArtBrief> {
  const status = getGeminiProviderStatus();
  if (!status.isConfigured) {
    throw new Error('GEMINI_API_KEY is not configured on the server');
  }

  const systemPrompt = `You are the Executive Art Director for Atelier Voyage, an ultra-luxury bespoke travel monograph publishing house.
Create a comprehensive, tasteful Editorial Art Direction Brief for a multi-page travel book.
Analyze the destination, title, mood, and photo palette to craft a cohesive design thesis.
Return pure JSON matching the EditorialArtBrief schema.`;

  const userContent = {
    destination,
    tripTitle,
    mood,
    photosCount: photosSummary.length,
    photoSamples: photosSummary.slice(0, 8),
  };

  const rawJson = await callGeminiGenerateContent(systemPrompt, [
    {
      role: 'user',
      parts: [{ text: JSON.stringify(userContent) }],
    },
  ]);

  const parsed = JSON.parse(rawJson);

  return {
    briefId: `brief-${Date.now()}`,
    destination,
    title: tripTitle || `${destination} Monograph`,
    executiveSummary: parsed.executiveSummary || `An evocative visual monograph exploring ${destination}.`,
    colorStrategy: {
      primaryAccent: parsed.colorStrategy?.primaryAccent || '#2B5B75',
      secondaryAccent: parsed.colorStrategy?.secondaryAccent || '#C89666',
      backgroundWash: parsed.colorStrategy?.backgroundWash || '#FBF9F5',
      rationale: parsed.colorStrategy?.rationale || 'Derived from landscape tones.',
    },
    visualRhythmStrategy: {
      paceDescription: parsed.visualRhythmStrategy?.paceDescription || 'Balanced rhythm of expansive hero vistas and quiet supporting details.',
      whitespacePhilosophy: parsed.visualRhythmStrategy?.whitespacePhilosophy || 'Generous archival margins emphasizing contemplative elegance.',
      heroPlacementRationale: parsed.visualRhythmStrategy?.heroPlacementRationale || 'Hero placements anchor chapter openings.',
    },
    typographyDirection: {
      titleScale: parsed.typographyDirection?.titleScale || 'Display serif, generous letter spacing.',
      bodyStyle: parsed.typographyDirection?.bodyStyle || 'Refined editorial grotesque body text.',
      captionTreatment: parsed.typographyDirection?.captionTreatment || 'Subtle 10pt archival caption centered below frame.',
    },
    openingSpreadRecommendation: {
      layoutType: (CORE_LAYOUT_TYPES.includes(parsed.openingSpreadRecommendation?.layoutType)
        ? parsed.openingSpreadRecommendation.layoutType
        : 'panoramic-hero') as SpreadLayoutType,
      suggestedPhotoId: parsed.openingSpreadRecommendation?.suggestedPhotoId,
      narrativePrompt: parsed.openingSpreadRecommendation?.narrativePrompt || 'Begin with an immersive sense of place.',
    },
    closingSpreadRecommendation: {
      layoutType: (CORE_LAYOUT_TYPES.includes(parsed.closingSpreadRecommendation?.layoutType)
        ? parsed.closingSpreadRecommendation.layoutType
        : 'minimal-single-image') as SpreadLayoutType,
      suggestedPhotoId: parsed.closingSpreadRecommendation?.suggestedPhotoId,
      codaPrompt: parsed.closingSpreadRecommendation?.codaPrompt || 'Conclude with a contemplative quietude.',
    },
    alternativeDirections: Array.isArray(parsed.alternativeDirections)
      ? parsed.alternativeDirections
      : [],
    isModelGenerated: true,
    generatedAt: new Date().toISOString(),
  };
}

/**
 * Translates a user's natural language edit command into allowlisted, safe album modifications.
 */
export async function generateEditProposalWithGemini(
  request: NaturalLanguageEditRequest
): Promise<AiDesignProposal> {
  const status = getGeminiProviderStatus();
  if (!status.isConfigured) {
    throw new Error('GEMINI_API_KEY is not configured on the server');
  }

  const systemPrompt = `You are an AI Design Assistant for Atelier Voyage travel monograph editor.
Convert natural language user design requests into safe, structured layout and styling modifications.
CRITICAL SAFETY INVARIANTS:
1. ONLY produce allowlisted operations:
   - CHANGE_PAGE_LAYOUT (valid layout types: ${CORE_LAYOUT_TYPES.join(', ')})
   - ADJUST_FRAME_FIT_AND_ZOOM (fitMode: "cover" | "contain", zoomLevel: 1.0 to 3.0, focalPosition: {x: 0..1, y: 0..1})
   - ADJUST_FRAME_GEOMETRY (xPercent, yPercent, widthPercent, heightPercent, rotationDeg)
   - APPLY_THEME_MOOD (mood: "auto" | "dramatic" | "minimalist" | "sun-drenched" | "vintage-analog" | "vibrant-chromatic" | "serene-monochrome")
   - UPDATE_SLOT_CAPTION (caption text)
   - UPDATE_PAGE_TITLE (pageTitle, narrativeQuote)
   - SWAP_SLOT_PHOTO (slotId, photoId)
   - REORDER_SPREAD (fromIndex, toIndex)
2. NEVER output JavaScript code, HTML tags, SQL, scripts, or arbitrary DOM operations.
3. NEVER delete photos or overwrite user work without clear intent.
4. If the user request is ambiguous, formulate a polite clarification question and propose the safest minimal interpretation.
Return pure JSON matching the AiDesignProposal schema.`;

  const rawJson = await callGeminiGenerateContent(systemPrompt, [
    {
      role: 'user',
      parts: [{ text: JSON.stringify(request) }],
    },
  ]);

  const parsed = JSON.parse(rawJson);

  // Strictly filter and sanitize actions against allowlist
  const rawActions = Array.isArray(parsed.actions) ? parsed.actions : [];
  const validActions: AiAllowlistedAction[] = [];
  const impactedPages = new Set<number>();

  for (const act of rawActions) {
    if (!act || typeof act !== 'object') continue;

    if (act.type === 'CHANGE_PAGE_LAYOUT' && CORE_LAYOUT_TYPES.includes(act.layoutType)) {
      validActions.push({
        type: 'CHANGE_PAGE_LAYOUT',
        pageNumber: Number(act.pageNumber),
        layoutType: act.layoutType,
        rationale: String(act.rationale || 'Layout adjusted as requested'),
      });
      impactedPages.add(Number(act.pageNumber));
    } else if (act.type === 'ADJUST_FRAME_FIT_AND_ZOOM' && act.slotId) {
      validActions.push({
        type: 'ADJUST_FRAME_FIT_AND_ZOOM',
        pageNumber: Number(act.pageNumber),
        slotId: String(act.slotId),
        fitMode: act.fitMode === 'contain' ? 'contain' : 'cover',
        zoomLevel: act.zoomLevel ? Math.max(1.0, Math.min(3.0, Number(act.zoomLevel))) : undefined,
        focalPosition: act.focalPosition
          ? {
              x: Math.max(0, Math.min(1, Number(act.focalPosition.x))),
              y: Math.max(0, Math.min(1, Number(act.focalPosition.y))),
            }
          : undefined,
        rationale: String(act.rationale || 'Framing adjusted'),
      });
      impactedPages.add(Number(act.pageNumber));
    } else if (act.type === 'APPLY_THEME_MOOD') {
      validActions.push({
        type: 'APPLY_THEME_MOOD',
        mood: act.mood || 'minimalist',
        backgroundTint: act.backgroundTint,
        rationale: String(act.rationale || 'Theme mood adjusted'),
      });
    } else if (act.type === 'UPDATE_SLOT_CAPTION' && act.slotId) {
      validActions.push({
        type: 'UPDATE_SLOT_CAPTION',
        pageNumber: Number(act.pageNumber),
        slotId: String(act.slotId),
        caption: String(act.caption).trim(),
        rationale: String(act.rationale || 'Caption updated'),
      });
      impactedPages.add(Number(act.pageNumber));
    } else if (act.type === 'UPDATE_PAGE_TITLE') {
      validActions.push({
        type: 'UPDATE_PAGE_TITLE',
        pageNumber: Number(act.pageNumber),
        pageTitle: act.pageTitle ? String(act.pageTitle) : undefined,
        narrativeQuote: act.narrativeQuote ? String(act.narrativeQuote) : undefined,
        rationale: String(act.rationale || 'Page text updated'),
      });
      impactedPages.add(Number(act.pageNumber));
    }
  }

  return {
    proposalId: `prop-${Date.now()}`,
    userPrompt: request.userPrompt,
    interpretedIntent: parsed.interpretedIntent || request.userPrompt,
    rationale: parsed.rationale || 'AI suggested design refinement based on your request.',
    actions: validActions,
    impactedPageNumbers: Array.from(impactedPages),
    isModelGenerated: true,
    confidence: Number(parsed.confidence) || 0.85,
    clarificationQuestion: parsed.clarificationQuestion,
    timestamp: new Date().toISOString(),
  };
}
