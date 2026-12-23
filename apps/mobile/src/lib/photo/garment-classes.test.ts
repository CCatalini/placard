import { describe, expect, it } from 'vitest';

import { isGarment } from './garment-classes';

const JERSEY = 610;
const SUIT = 834;
const GOLDEN_RETRIEVER = 207;

function probabilities(scores: Record<number, number>): number[] {
  return Array.from({ length: 1000 }, (_, index) => scores[index] ?? 0);
}

describe('isGarment', () => {
  it('accepts a garment', () => {
    expect(isGarment(probabilities({ [JERSEY]: 0.7 }))).toBe(true);
  });

  it('adds up the classes when the model hesitates between garments', () => {
    expect(isGarment(probabilities({ [JERSEY]: 0.12, [SUIT]: 0.12 }))).toBe(true);
  });

  it('rejects a dog', () => {
    expect(isGarment(probabilities({ [GOLDEN_RETRIEVER]: 0.9, [JERSEY]: 0.05 }))).toBe(false);
  });
});
