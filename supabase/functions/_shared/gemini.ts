// The only place that talks to Gemini. The key lives in the secrets of the Edge
// Functions and never reaches the app.

import { AiError } from './errors.ts';

const API_URL = 'https://generativelanguage.googleapis.com/v1beta/interactions';
const DEFAULT_MODEL = 'gemini-3.8-flash';

export type GeminiPart =
  | { type: 'text'; text: string }
  /** data is the file in base64, without the "data:" prefix. */
  | { type: 'image'; mime_type: 'image/jpeg' | 'image/png' | 'image/webp'; data: string };

type JsonRequest = {
  /** Who the model is and the rules it follows. */
  system: string;
  input: GeminiPart[];
  /** JSON Schema of the answer. Gemini follows its shape; the values still need checking. */
  schema: Record<string, unknown>;
  timeoutMs?: number;
  thinkingLevel?: 'low' | 'medium' | 'high';
};

export function isGeminiConfigured(): boolean {
  return Boolean(Deno.env.get('GEMINI_API_KEY'));
}

/** Asks for an answer in JSON. Throws AiError when there is none. */
export async function generateJson({
  system,
  input,
  schema,
  timeoutMs = 25_000,
  thinkingLevel = 'low',
}: JsonRequest): Promise<unknown> {
  const key = Deno.env.get('GEMINI_API_KEY');
  if (!key) throw new AiError('not_configured', 'GEMINI_API_KEY is missing');

  let status: number;
  let body: string;
  try {
    const response = await fetch(Deno.env.get('GEMINI_API_URL') || API_URL, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'x-goog-api-key': key },
      body: JSON.stringify({
        model: Deno.env.get('GEMINI_MODEL') || DEFAULT_MODEL,
        system_instruction: system,
        input,
        response_format: { type: 'text', mime_type: 'application/json', schema },
        generation_config: { thinking_level: thinkingLevel },
        // By default Google keeps every interaction to continue it later.
        store: false,
      }),
      signal: AbortSignal.timeout(timeoutMs),
    });
    status = response.status;
    body = await response.text();
  } catch (error) {
    const isTimeout = error instanceof DOMException && error.name === 'TimeoutError';
    throw new AiError(isTimeout ? 'timeout' : 'unavailable', String(error));
  }

  if (status === 429) throw new AiError('rate_limited', body.slice(0, 500));
  if (status !== 200) throw new AiError('unavailable', `HTTP ${status}: ${body.slice(0, 500)}`);
  return parseInteraction(body);
}

type Interaction = {
  status?: string;
  steps?: { type?: string; content?: { type?: string; text?: string }[] }[];
};

/** The JSON inside the text of the answer. */
export function parseInteraction(body: string): unknown {
  try {
    const { status, steps = [] } = JSON.parse(body) as Interaction;
    if (status !== 'completed') throw new Error(`status ${status}`);
    const text = steps
      .filter(({ type }) => type === 'model_output')
      .flatMap(({ content = [] }) => content)
      .map((part) => (part.type === 'text' ? (part.text ?? '') : ''))
      .join('');
    return JSON.parse(text) as unknown;
  } catch (error) {
    throw new AiError('invalid_response', String(error));
  }
}
