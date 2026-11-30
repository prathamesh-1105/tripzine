import { NextResponse } from 'next/server';
import { getGeminiProviderStatus } from '@/core/modules/aiProvider/geminiServerClient';

export async function GET() {
  try {
    const status = getGeminiProviderStatus();
    return NextResponse.json(status);
  } catch {
    return NextResponse.json(
      {
        isConfigured: false,
        providerId: 'local-deterministic',
        providerName: 'Local Fallback Engine',
        modelIdentifier: 'offline',
        statusDescription: 'Failed to inspect provider configuration. Local design intelligence active.',
        supportedCapabilities: [],
      },
      { status: 500 }
    );
  }
}
