import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { generateJson, parseInteraction } from './gemini.ts';

const answer = (text: string, status = 'completed') =>
  JSON.stringify({
    status,
    steps: [{ type: 'thought' }, { type: 'model_output', content: [{ type: 'text', text }] }],
  });

describe('parseInteraction', () => {
  it('reads the JSON of the answer', () => {
    expect(parseInteraction(answer('{"a":1}'))).toEqual({ a: 1 });
  });

  it('fails when the answer is cut short or is not JSON', () => {
    for (const body of [answer('{"a":1}', 'incomplete'), answer('Hola'), '{}', '<html>'])
      expect(() => parseInteraction(body)).toThrowError(
        expect.objectContaining({ code: 'invalid_response' }),
      );
  });
});

describe('generateJson', () => {
  const asked: string[] = [];
  /** What each model answers, in order. */
  function mockGemini(...responses: Response[]) {
    vi.stubGlobal('fetch', async (_url: string, { body }: { body: string }) => {
      asked.push((JSON.parse(body) as { model: string }).model);
      return responses.shift()!;
    });
  }
  const ask = (prefer?: 'flash' | 'lite') =>
    generateJson({ system: '', input: [], schema: {}, prefer });

  beforeEach(() => {
    asked.length = 0;
    vi.stubGlobal('Deno', {
      env: { get: (name: string) => (name === 'GEMINI_API_KEY' ? 'key' : undefined) },
    });
    vi.spyOn(console, 'warn').mockImplementation(() => {});
  });
  afterEach(() => {
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

  it('asks only one model when it answers', async () => {
    mockGemini(new Response(answer('{"a":1}')));
    expect(await ask()).toEqual({ a: 1 });
    expect(asked).toEqual(['gemini-3.8-flash']);
  });

  it('asks the other model when the first is overloaded or out of quota', async () => {
    for (const status of [503, 429]) {
      mockGemini(new Response('', { status }), new Response(answer('{"a":1}')));
      expect(await ask()).toEqual({ a: 1 });
    }
    expect(asked).toEqual([
      'gemini-3.8-flash',
      'gemini-3.5-flash-lite',
      'gemini-3.8-flash',
      'gemini-3.5-flash-lite',
    ]);
  });

  it('fails with the reason of the last one', async () => {
    mockGemini(new Response('', { status: 503 }), new Response('', { status: 429 }));
    await expect(ask('lite')).rejects.toMatchObject({ code: 'rate_limited' });
    expect(asked).toEqual(['gemini-3.5-flash-lite', 'gemini-3.8-flash']);
  });
});
