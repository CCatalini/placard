import { describe, expect, it } from 'vitest';

import { readAnalysis, readImage } from './analysis.ts';

const answer = {
  issues: [],
  name: ' Remera a rayas ',
  category: 'top',
  color_name: 'Blanco',
  seasons: ['mid', 'summer', 'mid'],
  formality: 'smart_casual',
};

describe('readAnalysis', () => {
  it('turns the answer into the values of the app', () => {
    expect(readAnalysis(answer)).toEqual({
      details: {
        name: 'Remera a rayas',
        category: 'top',
        color_name: 'Blanco',
        seasons: ['summer', 'mid'],
        formality: 2,
      },
      issues: [],
    });
  });

  it('leaves blank what it does not recognize', () => {
    const analysis = readAnalysis({
      ...answer,
      issues: ['ugly', 'dark'],
      name: 'a'.repeat(61),
      color_name: 'Fucsia',
      seasons: 'summer',
      formality: 4,
    });
    expect(analysis).toEqual({
      details: { name: null, category: 'top', color_name: null, seasons: null, formality: null },
      issues: ['dark'],
    });
  });

  it('describes nothing when there is no garment', () => {
    expect(readAnalysis({ issues: ['blurry', 'not-a-garment'] })).toEqual({
      details: null,
      issues: ['not-a-garment'],
    });
  });

  it('fails without a valid type of garment', () => {
    for (const wrong of [null, [], {}, { ...answer, category: 'hat' }])
      expect(() => readAnalysis(wrong)).toThrowError(
        expect.objectContaining({ code: 'invalid_response' }),
      );
  });
});

describe('readImage', () => {
  it('accepts a JPEG in base64', () => {
    expect(readImage({ image: '/9j/4AAQ' })).toBe('/9j/4AAQ');
  });

  it('rejects anything else', () => {
    for (const body of [
      null,
      {},
      { image: 1 },
      { image: 'iVBORw0' },
      { image: '/9j/'.repeat(400_000) },
    ])
      expect(() => readImage(body)).toThrow();
  });
});
