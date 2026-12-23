import type { Category } from './options';
import { isForgotten, type Usage } from './usage';

export type GarmentFilters = {
  search: string;
  /** null shows every category. */
  category: Category | null;
  onlyForgotten: boolean;
};

export const NO_FILTERS: GarmentFilters = { search: '', category: null, onlyForgotten: false };

type Filterable = Usage & { title: string; category: Category; color_name: string | null };

/** Every active filter must match. The search looks in the title and the color. */
export function filterGarments<T extends Filterable>(
  garments: T[],
  { search, category, onlyForgotten }: GarmentFilters,
  today: string,
): T[] {
  const words = normalize(search).split(/\s+/).filter(Boolean);
  return garments.filter((garment) => {
    if (category && garment.category !== category) return false;
    if (onlyForgotten && !isForgotten(garment, today)) return false;
    const text = normalize(`${garment.title} ${garment.color_name ?? ''}`);
    return words.every((word) => text.includes(word));
  });
}

/** Ignores case and accents: "pantalon" finds "Pantalón". */
function normalize(text: string): string {
  return text
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase();
}
