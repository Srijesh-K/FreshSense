import type { FreshnessAnalysisResponse } from '../types/freshness';

export async function analyzeProduceImage(
  imageBase64: string,
  mimeType: string,
): Promise<{ result: FreshnessAnalysisResponse; latencyMs: number }> {
  const startedAt = performance.now();

  const response = await fetch('/api/analyze', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      imageBase64,
      mimeType,
    }),
  });

  const payload = (await response.json().catch(() => ({}))) as
    | FreshnessAnalysisResponse
    | { error?: string };

  if (!response.ok) {
    const errorMessage =
      'error' in payload && payload.error
        ? payload.error
        : `Inspection failed with status ${response.status}.`;
    throw new Error(errorMessage);
  }

  const latencyMs = Math.round(performance.now() - startedAt);
  return {
    result: payload as FreshnessAnalysisResponse,
    latencyMs,
  };
}
