import { describe, expect, it } from 'vitest';

import { EMBEDDING_SIZE, toEmbedding } from '../../lib/photo/similarity';
import { findDuplicate } from './duplicates';

/** Features of a made-up garment. noise makes another photo of the same one. */
const look = (seed: number, noise = 0) =>
  toEmbedding(
    Array.from({ length: 1280 }, (_, i) => {
      const wave = Math.sin(i * (seed + 1) * 1.7) + noise * Math.sin(i * 0.37);
      return Math.max(0, 3 * wave);
    }),
  );

const wardrobe = [
  { id: 'remera', color_hex: '#c5282f' },
  { id: 'jean', color_hex: '#2f4b8f' },
  { id: 'sin-foto', color_hex: null },
];
const embeddings = { remera: look(1), jean: look(2) };

describe('findDuplicate', () => {
  it('finds the same garment in another photo', () => {
    const photo = { embedding: look(1, 0.2), color_hex: '#b8262c' };
    expect(findDuplicate(photo, wardrobe, embeddings)?.id).toBe('remera');
  });

  it('accepts the same model in another color', () => {
    const photo = { embedding: look(1), color_hex: '#4c7a4f' };
    expect(findDuplicate(photo, wardrobe, embeddings)).toBeNull();
  });

  it('accepts a different garment', () => {
    const photo = { embedding: look(5), color_hex: '#c5282f' };
    expect(findDuplicate(photo, wardrobe, embeddings)).toBeNull();
  });
});

describe('toEmbedding', () => {
  it('fits the column of the database', () => {
    expect(look(1)).toHaveLength(EMBEDDING_SIZE);
    expect(Math.hypot(...look(1))).toBeCloseTo(1, 2);
  });
});
