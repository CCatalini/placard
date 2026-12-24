import { describe, expect, it } from 'vitest';

import { parseInteraction } from './gemini.ts';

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
