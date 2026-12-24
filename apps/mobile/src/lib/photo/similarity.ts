// A garment in 128 numbers: what the model in garment-check sees in it, shrunk so
// it fits in the database. Two photos of the same garment give similar numbers.
// Changing anything here makes the vectors already saved useless.

import { FEATURES_MEAN } from './features-mean';

export const EMBEDDING_SIZE = FEATURES_MEAN.length;

/** Expects the 1280 features of the model. The result has length 1. */
export function toEmbedding(features: ArrayLike<number>): number[] {
  const centered = project(features).map((value, i) => value - FEATURES_MEAN[i]!);
  const length = Math.hypot(...centered) || 1;
  return centered.map((value) => Number((value / length).toFixed(4)));
}

/** From -1 to 1. The most similar have the highest value. */
export function compareEmbeddings(one: readonly number[], other: readonly number[]): number {
  return one.reduce((sum, value, i) => sum + value * (other[i] ?? 0), 0);
}

/** Random projection: adds up the features with fixed, random signs, which keeps the distances. */
export function project(features: ArrayLike<number>): number[] {
  const random = createRandom(7);
  return Array.from({ length: EMBEDDING_SIZE }, () => {
    let sum = 0;
    for (let i = 0; i < features.length; i++) sum += random() < 0.5 ? -features[i]! : features[i]!;
    return sum;
  });
}

/** Always gives the same sequence for a seed (mulberry32). */
function createRandom(seed: number): () => number {
  let state = seed;
  return () => {
    state = (state + 0x6d2b79f5) | 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
