import type { Category, Formality, Season } from '../garments/options';
import { isForgotten, type Usage } from '../garments/usage';

// Outfits the user puts together herself, changing one garment at a time.

/** What the outfit is built on: a top and a bottom, or a dress. */
export type Base = 'pair' | 'dress';

/** Categories that can be added to either base. */
export const EXTRAS = ['outerwear', 'shoes', 'accessory'] as const satisfies readonly Category[];
export type Extra = (typeof EXTRAS)[number];

const BASE_CATEGORIES: Record<Base, readonly Category[]> = {
  pair: ['top', 'bottom'],
  dress: ['dress'],
};

export type MixFilters = {
  season: Season | null;
  formality: Formality | null;
  onlyForgotten: boolean;
};

export const NO_MIX_FILTERS: MixFilters = { season: null, formality: null, onlyForgotten: false };

/** What mixing looks at. Only the category is always there. */
export type Mixable = Usage & {
  id: string;
  category: Category;
  seasons: Season[] | null;
  formality: Formality | null;
};

/** The bases there are garments for. */
export function getBases(garments: readonly Mixable[]): Base[] {
  const has = (category: Category) => garments.some((garment) => garment.category === category);
  return (['pair', 'dress'] as const).filter((base) => BASE_CATEGORIES[base].every(has));
}

/** The categories on screen, from head to toe. */
export function getSlots(base: Base, extras: readonly Extra[]): Category[] {
  const has = (extra: Extra) => extras.includes(extra);
  return [
    ...(has('outerwear') ? (['outerwear'] as const) : []),
    ...BASE_CATEGORIES[base],
    ...(has('shoes') ? (['shoes'] as const) : []),
    ...(has('accessory') ? (['accessory'] as const) : []),
  ];
}

/**
 * Every active filter must match. A garment without a season or a style doesn't
 * match a filter by that.
 */
export function filterMixable<T extends Mixable>(
  garments: readonly T[],
  { season, formality, onlyForgotten }: MixFilters,
  today: string,
): T[] {
  return garments.filter(
    (garment) =>
      (!season || !!garment.seasons?.includes(season)) &&
      (!formality || garment.formality === formality) &&
      (!onlyForgotten || isForgotten(garment, today)),
  );
}

/** The item at a position that goes around the list in both directions. */
export function pickAround<T>(items: readonly T[], position: number): T | undefined {
  return items[((position % items.length) + items.length) % items.length];
}
