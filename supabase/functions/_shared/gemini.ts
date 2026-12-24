// The only place that talks to Gemini. The key lives in the secrets of the Edge
// Functions and never reaches the app.

import { AiError } from './errors.ts';

const API_URL = 'https://generativelanguage.googleapis.com/v1beta/interactions';

// Flash chooses better, but its free plan allows about 20 requests a day for the
// whole project, and it is often overloaded (HTTP 503). Lite allows about 500.
const FLASH = 'gemini-3.8-flash';
const LITE = 'gemini-3.5-flash-lite';

// Part of the time that the first model can take, so the second one has a chance.
const FIRST_MODEL_SHARE = 0.6;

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
  /** For all the attempts together. */
  timeoutMs?: number;
  /** Which model goes first. The other one answers if it can't. */
  prefer?: 'flash' | 'lite';
  thinkingLevel?: 'low' | 'medium' | 'high';
};

export function isGeminiConfigured(): boolean {
  return Boolean(Deno.env.get('GEMINI_API_KEY'));
}

/** Asks for an answer in JSON. Throws AiError when no model gives one. */
export async function generateJson({
  timeoutMs = 25_000,
  prefer = 'flash',
  ...request
}: JsonRequest): Promise<unknown> {
  const deadline = Date.now() + timeoutMs;
  const [first, second] = prefer === 'flash' ? [FLASH, LITE] : [LITE, FLASH];
  try {
    return await askModel(first, request, timeoutMs * FIRST_MODEL_SHARE);
  } catch (error) {
    if (error instanceof AiError && error.code === 'not_configured') throw error;
    // Why the first one failed is only useful to whoever reads the logs.
    console.warn(`${first} failed, asking ${second}`, error);
    return await askModel(second, request, Math.max(1, deadline - Date.now()));
  }
}

async function askModel(
  model: string,
  { system, input, schema, thinkingLevel = 'low' }: Omit<JsonRequest, 'timeoutMs' | 'prefer'>,
  timeoutMs: number,
): Promise<unknown> {
  const key = Deno.env.get('GEMINI_API_KEY');
  if (!key) throw new AiError('not_configured', 'GEMINI_API_KEY is missing');

  let status: number;
  let body: string;
  try {
    const response = await fetch(Deno.env.get('GEMINI_API_URL') || API_URL, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'x-goog-api-key': key },
      body: JSON.stringify({
        model,
        system_instruction: system,
        input,
        response_format: { type: 'text', mime_type: 'application/json', schema },
        generation_config: { thinking_level: thinkingLevel },
        // By default Google keeps every interaction to continue it later.
        store: false,
      }),
      signal: AbortSignal.timeout(Math.round(timeoutMs)),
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
