import type { Category, Formality } from '../garments/options';
import { describeDay, type Usage } from '../garments/usage';
import type { Occasion } from './options';

// What the outfits she wore say about how she dresses.

type Wear = { id: string; garmentIds: string[]; wornOn: string[] };

/** Two outfits with the same garments are the same, in any order. */
export function isSameOutfit(a: readonly string[], b: readonly string[]): boolean {
  return a.length === b.length && a.every((id) => b.includes(id));
}

export type OutfitHistory = Usage & {
  /** The look to undo when she already wore it today. */
  wornTodayId: string | null;
};

/** The uses of an outfit, even if it was suggested more than once. */
export function getHistory(
  worn: readonly Wear[],
  garmentIds: readonly string[],
  today: string,
): OutfitHistory {
  const same = worn.filter((look) => isSameOutfit(look.garmentIds, garmentIds));
  const days = [...new Set(same.flatMap(({ wornOn }) => wornOn))].sort();
  return {
    wearCount: days.length,
    lastWornOn: days.at(-1) ?? null,
    wornTodayId: same.find(({ wornOn }) => wornOn.includes(today))?.id ?? null,
  };
}

export type WornOrder = 'most' | 'longest-ago';

/** Each worn outfit once. Among equals, the last worn goes first. */
export function sortWorn<T extends Wear>(worn: readonly T[], order: WornOrder): T[] {
  const unique = worn.filter(
    (look, index) =>
      worn.findIndex((other) => isSameOutfit(other.garmentIds, look.garmentIds)) === index,
  );
  const usage = new Map(unique.map((look) => [look, getHistory(worn, look.garmentIds, '')]));
  const lastWorn = (look: T) => usage.get(look)!.lastWornOn ?? '';
  return unique.sort((a, b) =>
    order === 'most'
      ? usage.get(b)!.wearCount - usage.get(a)!.wearCount || lastWorn(b).localeCompare(lastWorn(a))
      : lastWorn(a).localeCompare(lastWorn(b)),
  );
}

/** null when she never wore it. */
export function describeOutfitUsage(
  { wearCount, lastWornOn }: Usage,
  today: string,
): string | null {
  if (lastWornOn === null) return null;
  const times = wearCount === 1 ? 'Lo usaste 1 vez' : `Lo usaste ${wearCount} veces`;
  return `${times}. Último uso: ${describeDay(lastWornOn, today)}.`;
}

type Described = {
  id: string;
  category: Category;
  color_name: string | null;
  formality: Formality | null;
};

// Everyone repeats shoes: what defines an outfit is the rest.
const CORE_CATEGORIES: readonly Category[] = ['top', 'bottom', 'dress'];

/** How many of the uses had it. */
type Repeated<T> = { value: T; count: number };

export type Habits<T> = {
  /** Uses of every outfit. */
  total: number;
  /** A top, a bottom or a dress. */
  garment: Repeated<T> | null;
  /** Two colors worn together. */
  colors: Repeated<readonly [string, string]> | null;
  occasion: Repeated<Occasion> | null;
  formality: Repeated<Formality> | null;
};

// With fewer uses, anything looks like a habit.
export const MIN_WEARS_FOR_HABITS = 3;

/** What repeats the most among the outfits she wore. null until there are enough. */
export function getHabits<T extends Described>(
  worn: readonly (Wear & { occasion: Occasion | null })[],
  garments: readonly T[],
): Habits<T> | null {
  const total = worn.reduce((sum, { wornOn }) => sum + wornOn.length, 0);
  if (total < MIN_WEARS_FOR_HABITS) return null;

  const counts = {
    garment: new Map<T, number>(),
    colors: new Map<string, number>(),
    occasion: new Map<Occasion, number>(),
    formality: new Map<Formality, number>(),
  };
  for (const { garmentIds, occasion, wornOn } of worn) {
    const items = garments.filter(({ id }) => garmentIds.includes(id));
    const add = <K>(map: Map<K, number>, values: Iterable<K>) => {
      for (const value of new Set(values)) map.set(value, (map.get(value) ?? 0) + wornOn.length);
    };
    add(
      counts.garment,
      items.filter(({ category }) => CORE_CATEGORIES.includes(category)),
    );
    add(counts.colors, getColorPairs(items));
    add(counts.occasion, occasion ? [occasion] : []);
    const levels = new Set(items.flatMap(({ formality }) => formality ?? []));
    // An outfit that mixes styles has none.
    add(counts.formality, levels.size === 1 ? levels : []);
  }

  const colors = getMostRepeated(counts.colors);
  return {
    total,
    garment: getMostRepeated(counts.garment),
    colors: colors && { ...colors, value: colors.value.split('|') as [string, string] },
    occasion: getMostRepeated(counts.occasion),
    formality: getMostRepeated(counts.formality),
  };
}

function getColorPairs(items: readonly Described[]): string[] {
  const names = [...new Set(items.flatMap(({ color_name }) => color_name ?? []))].sort();
  return names.flatMap((a, index) => names.slice(index + 1).map((b) => `${a}|${b}`));
}

/** null when nothing was worn twice. */
function getMostRepeated<T>(counts: ReadonlyMap<T, number>): Repeated<T> | null {
  let most: Repeated<T> | null = null;
  for (const [value, count] of counts)
    if (count > 1 && count > (most?.count ?? 0)) most = { value, count };
  return most;
}
