import { compareColors } from '../../lib/photo/color';
import { compareEmbeddings } from '../../lib/photo/similarity';

// Tuned with 200 public photos of clothes and a second, simulated photo of each
// (turned, with other light): it finds 98% of them. A garment that isn't
// repeated gets a warning 1 time in 20, in a wardrobe of 60.
const MIN_SIMILARITY = 0.55;
const MAX_COLOR_DIFFERENCE = 25;

type Looks = { embedding: readonly number[]; color_hex: string | null };

/** The garment that looks the same as the new one, if there is any. */
export function findDuplicate<T extends { id: string; color_hex: string | null }>(
  garment: Looks,
  wardrobe: readonly T[],
  embeddings: Readonly<Record<string, readonly number[]>>,
): T | null {
  let best: T | null = null;
  let highest = MIN_SIMILARITY;
  for (const other of wardrobe) {
    const embedding = embeddings[other.id];
    if (!embedding) continue;
    const similarity = compareEmbeddings(garment.embedding, embedding);
    if (similarity < highest || !isSimilarColor(garment.color_hex, other.color_hex)) continue;
    best = other;
    highest = similarity;
  }
  return best;
}

function isSimilarColor(one: string | null, other: string | null): boolean {
  return !one || !other || compareColors(one, other) < MAX_COLOR_DIFFERENCE;
}
