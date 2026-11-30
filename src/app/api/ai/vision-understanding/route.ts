import { NextRequest, NextResponse } from 'next/server';
import {
  getGeminiProviderStatus,
  analyzePhotosWithGemini,
} from '@/core/modules/aiProvider/geminiServerClient';
import { PhotoAnalysisRequest } from '@/core/modules/photoUnderstanding/providerContract';

const MAX_IMAGE_COUNT = 10;
const MAX_BODY_BYTES = 20 * 1024 * 1024; // 20 MB

export async function POST(req: NextRequest) {
  try {
    const status = getGeminiProviderStatus();
    if (!status.isConfigured) {
      return NextResponse.json(
        {
          error: 'PROVIDER_NOT_CONFIGURED',
          message:
            'Google Gemini API is not configured on the server. Please set GEMINI_API_KEY in your .env.local file.',
          providerStatus: status,
        },
        { status: 503 }
      );
    }

    // Check payload size
    const contentLength = Number(req.headers.get('content-length') || 0);
    if (contentLength > MAX_BODY_BYTES) {
      return NextResponse.json(
        {
          error: 'PAYLOAD_TOO_LARGE',
          message: `Request body exceeds maximum allowed size of ${MAX_BODY_BYTES / (1024 * 1024)}MB.`,
        },
        { status: 413 }
      );
    }

    const body = await req.json();
    const requests = (body?.photos || body?.requests) as PhotoAnalysisRequest[];

    if (!Array.isArray(requests) || requests.length === 0) {
      return NextResponse.json(
        {
          error: 'BAD_REQUEST',
          message: 'Expected an array of photo analysis requests under "photos" field.',
        },
        { status: 400 }
      );
    }

    if (requests.length > MAX_IMAGE_COUNT) {
      return NextResponse.json(
        {
          error: 'BATCH_LIMIT_EXCEEDED',
          message: `Cannot analyze more than ${MAX_IMAGE_COUNT} photographs in a single batch request.`,
        },
        { status: 400 }
      );
    }

    const results = await analyzePhotosWithGemini(requests);
    return NextResponse.json({
      results,
      providerStatus: status,
      analyzedCount: results.length,
    });
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : 'Unknown upstream vision provider error';
    return NextResponse.json(
      {
        error: 'UPSTREAM_VISION_ERROR',
        message,
      },
      { status: 502 }
    );
  }
}
