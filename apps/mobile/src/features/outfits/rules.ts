import type { Category } from '../garments/options';

/** An outfit as it is suggested. */
export type Outfit<T> = {
  garments: T[];
  /** Why this one. */
  reason: string | null;
  /** What is missing or doesn't quite suit. */
  notes: string[];
};

/** Whether there is enough for one outfit: a dress, or a top and a bottom. */
export function canBuildOutfit(
  garments: readonly { id: string; category: Category }[],
  fixedId: string | null,
): boolean {
  const fixed = garments.find(({ id }) => id === fixedId)?.category;
  const has = (category: Category) => garments.some((garment) => garment.category === category);
  const hasPair = has('top') && has('bottom');
  if (fixed === 'dress') return true;
  if (fixed === 'top' || fixed === 'bottom') return hasPair;
  return has('dress') || hasPair;
}
