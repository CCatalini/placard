import { daysBetween } from '../../lib/calendar';
import type { Category } from './options';
import { isForgotten, type Usage } from './usage';

/** Days that count as recent use, today included. */
export const RECENT_DAYS = 30;

type Summarizable = Usage & { category: Category };

/** How many garments of a group were worn recently. */
export type Rotation = { worn: number; total: number };

export type WardrobeSummary<T> = {
  recent: Rotation;
  /** Only the categories that have garments. */
  byCategory: Map<Category, Rotation>;
  /** First the ones worn longest ago, then the ones never worn. */
  forgotten: T[];
};

/** Expects the garments newest first, as useGarments returns them. */
export function summarizeWardrobe<T extends Summarizable>(
  garments: T[],
  today: string,
): WardrobeSummary<T> {
  const recent: Rotation = { worn: 0, total: 0 };
  const byCategory = new Map<Category, Rotation>();

  for (const garment of garments) {
    const category = byCategory.get(garment.category) ?? { worn: 0, total: 0 };
    byCategory.set(garment.category, category);
    const worn = wasWornRecently(garment, today) ? 1 : 0;
    for (const rotation of [recent, category]) {
      rotation.total += 1;
      rotation.worn += worn;
    }
  }

  const forgotten = garments.filter((garment) => isForgotten(garment, today));
  return {
    recent,
    byCategory,
    forgotten: [
      ...forgotten
        .filter(({ lastWornOn }) => lastWornOn !== null)
        .sort((a, b) => a.lastWornOn!.localeCompare(b.lastWornOn!)),
      // Oldest in the wardrobe first: a garment just added can wait.
      ...forgotten.filter(({ lastWornOn }) => lastWornOn === null).reverse(),
    ],
  };
}

export function toPercent({ worn, total }: Rotation): number {
  return total === 0 ? 0 : Math.round((worn / total) * 100);
}

function wasWornRecently({ lastWornOn }: Usage, today: string): boolean {
  return lastWornOn !== null && daysBetween(lastWornOn, today) < RECENT_DAYS;
}
