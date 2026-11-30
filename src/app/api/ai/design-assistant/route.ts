import { NextRequest, NextResponse } from 'next/server';
import {
  getGeminiProviderStatus,
  generateEditProposalWithGemini,
} from '@/core/modules/aiProvider/geminiServerClient';
import { parseLocalDesignCommand } from '@/core/modules/aiDesignIntelligence/localIntentParser';
import { NaturalLanguageEditRequest } from '@/core/types/aiIntelligence';

export async function POST(req: NextRequest) {
  try {
    const status = getGeminiProviderStatus();
    const body = (await req.json()) as NaturalLanguageEditRequest;

    if (!body || !body.userPrompt || typeof body.userPrompt !== 'string') {
      return NextResponse.json(
        {
          error: 'BAD_REQUEST',
          message: 'Expected a "userPrompt" field with the user editing request.',
        },
        { status: 400 }
      );
    }

    // If Gemini is configured on the server, use live model
    if (status.isConfigured) {
      try {
        const liveProposal = await generateEditProposalWithGemini(body);
        return NextResponse.json({
          proposal: liveProposal,
          providerStatus: status,
        });
      } catch (err: unknown) {
        // If live model fails (e.g. rate limit, quota, network), fallback gracefully to local intent parser
        const fallbackProposal = parseLocalDesignCommand(body);
        return NextResponse.json({
          proposal: fallbackProposal,
          providerStatus: {
            ...status,
            statusDescription: `Live Gemini call failed (${err instanceof Error ? err.message : 'upstream error'}). Local deterministic parser applied.`,
          },
          fallbackUsed: true,
        });
      }
    }

    // Unconfigured: use deterministic local intent parser
    const localProposal = parseLocalDesignCommand(body);
    return NextResponse.json({
      proposal: localProposal,
      providerStatus: status,
      fallbackUsed: true,
    });
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : 'Unknown design assistant error';
    return NextResponse.json(
      {
        error: 'INTERNAL_ERROR',
        message,
      },
      { status: 500 }
    );
  }
}
