import { NextRequest, NextResponse } from 'next/server';
import {
  getGeminiProviderStatus,
  generateArtBriefWithGemini,
} from '@/core/modules/aiProvider/geminiServerClient';

export async function POST(req: NextRequest) {
  try {
    const status = getGeminiProviderStatus();
    if (!status.isConfigured) {
      return NextResponse.json(
        {
          error: 'PROVIDER_NOT_CONFIGURED',
          message:
            'Google Gemini API is not configured on the server. Falling back to local art director.',
          providerStatus: status,
        },
        { status: 503 }
      );
    }

    const body = await req.json();
    const destination = String(body?.destination || 'Voyage').trim();
    const tripTitle = String(body?.tripTitle || '').trim();
    const mood = String(body?.mood || 'auto');
    const photosSummary = Array.isArray(body?.photosSummary) ? body.photosSummary : [];

    const brief = await generateArtBriefWithGemini(destination, tripTitle, mood, photosSummary);

    return NextResponse.json({
      brief,
      providerStatus: status,
    });
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : 'Art director upstream service error';
    return NextResponse.json(
      {
        error: 'UPSTREAM_ART_DIRECTOR_ERROR',
        message,
      },
      { status: 502 }
    );
  }
}
