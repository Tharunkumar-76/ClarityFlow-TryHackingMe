import type { Provider } from '../ProviderSettings'
import { MOCK_CAFE_RESPONSE, SAMPLE_CAFE_REQUEST } from '../data/mockCafeData';
import type { AnalyzeResponse } from '../types/clarityflow';

export const USE_MOCK = false;

const API_BASE_URL =
  (import.meta.env.VITE_API_BASE_URL as string | undefined)?.replace(/\/+$/, '') ||
  '';

export async function analyzeRequest(
  rawText: string,
  useMock: boolean = USE_MOCK,
  providerSettings?:Provider,
): Promise<AnalyzeResponse> {
  if (!rawText.trim()) {
    throw new Error('Please enter or load a client request before analyzing.');
  }

  if (useMock) {
    if (rawText !== SAMPLE_CAFE_REQUEST) throw new Error('This legacy brief demo supports the café sample. Select Load Sample Request to inspect its evidence.')
    await new Promise((resolve) => setTimeout(resolve, 450));
    return structuredClone(MOCK_CAFE_RESPONSE);
  }

  const response = await fetch(`${API_BASE_URL}/analyze`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({ text: rawText, providerSettings }),
  });

  if (!response.ok) {
    let detail = `Request failed with status ${response.status}`;
    try {
      const errBody = await response.json();
      if (typeof errBody?.error === "string") {
        detail = errBody.error;
      } else if (errBody?.detail) {
        detail = typeof errBody.detail === 'string' ? errBody.detail : JSON.stringify(errBody.detail);
      }
    } catch {
      // Ignore JSON parse error on non-JSON error responses
    }
    throw new Error(detail);
  }

  return (await response.json()) as AnalyzeResponse;
}
