import { daysBetween } from '../../lib/calendar';
import type { Category, Formality, Season } from '../garments/options';
import { isForgotten, type Usage } from '../garments/usage';
import type { Occasion, OutfitRequest as FullRequest, Weather } from './options';

// Outfits without AI: a dress, or a top and a bottom, plus shoes, a coat and an
// accessory when they suit. Every combination of the best garments gets a score.

/** The rules can't read what she wrote. */
type OutfitRequest = Omit<FullRequest, 'prompt'>;

/** What the rules look at. Only the category is always there. */
export type Wearable = Usage & {
  id: string;
  title: string;
  category: Category;
  color_name: string | null;
  seasons: Season[] | null;
  formality: Formality | null;
};

export type Outfit<T> = {
  garments: T[];
  /** Why this one: the garment that has waited the longest. */
  reason: string | null;
  /** What is missing or doesn't quite suit. */
  notes: string[];
};

export const OUTFITS_PER_ROUND = 3;

// Garments considered of each type. Keeps large wardrobes fast.
const MAX_CANDIDATES = 8;

/** How well a garment suits the request. "off" is only used if there is nothing better. */
type Fit = 'ideal' | 'ok' | 'off';

const FIT_SCORES: Record<Fit, number> = { ideal: 2, ok: 1, off: -100 };

const SEASON_FITS: Record<Weather, Record<Season, Fit>> = {
  cold: { winter: 'ideal', mid: 'ok', summer: 'off' },
  mild: { winter: 'ok', mid: 'ideal', summer: 'ok' },
  hot: { winter: 'off', mid: 'ok', summer: 'ideal' },
};

const FORMALITY_FITS: Record<Occasion, Record<Formality, Fit>> = {
  uni: { 1: 'ideal', 2: 'ok', 3: 'off' },
  work: { 1: 'ok', 2: 'ideal', 3: 'ok' },
  night: { 1: 'ok', 2: 'ideal', 3: 'ideal' },
  weekend: { 1: 'ideal', 2: 'ok', 3: 'off' },
  event: { 1: 'off', 2: 'ok', 3: 'ideal' },
};

const NEUTRAL_COLORS = new Set(['Negro', 'Blanco', 'Gris', 'Beige', 'Marrón', 'Azul', 'Celeste']);

type Options = {
  today: string;
  /** Garment that has to be in every outfit. */
  fixedId?: string | null;
  /** Outfits already shown for this request, which aren't repeated. */
  shown?: readonly { garments: readonly Wearable[] }[];
};

/** Up to three outfits, best first. Empty when no new combination is left. */
export function buildOutfits<T extends Wearable>(
  garments: readonly T[],
  request: OutfitRequest,
  { today, fixedId = null, shown = [] }: Options,
): Outfit<T>[] {
  const fixed = garments.find(({ id }) => id === fixedId);
  const shownKeys = new Set(shown.map((outfit) => getCoreKey(outfit.garments)));
  const timesShown = new Map<string, number>();
  const count = (outfit: readonly Wearable[]) =>
    outfit.forEach(({ id }) => timesShown.set(id, (timesShown.get(id) ?? 0) + 1));
  shown.forEach((outfit) => count(outfit.garments));

  // Garments shown before lose points, so each outfit differs from the others.
  const score = (garment: Wearable) =>
    scoreGarment(garment, request, today) - 1.5 * (timesShown.get(garment.id) ?? 0);

  const outfits: Outfit<T>[] = [];
  let allowedPoorMatches = 0;
  while (outfits.length < OUTFITS_PER_ROUND) {
    let best: { garments: T[]; score: number } | null = null;
    for (const candidate of combine(garments, request, fixed, score)) {
      if (shownKeys.has(getCoreKey(candidate))) continue;
      const total = scoreOutfit(candidate, score);
      if (!best || total > best.score) best = { garments: candidate, score: total };
    }
    if (!best) break;
    // A poor match is better than nothing, but a shorter list is better than
    // ending with outfits that suit less than the first.
    const poorMatches = getPoorMatches(best.garments, request, fixed).length;
    if (outfits.length === 0) allowedPoorMatches = poorMatches;
    else if (poorMatches > allowedPoorMatches) break;

    shownKeys.add(getCoreKey(best.garments));
    count(best.garments);
    outfits.push({
      garments: best.garments,
      reason: getReason(best.garments, today),
      notes: getNotes(best.garments, garments, request, fixed),
    });
  }
  return outfits;
}

/** Whether there is enough for one outfit: a dress, or a top and a bottom. */
export function canBuildOutfit(garments: readonly Wearable[], fixedId: string | null): boolean {
  const fixed = garments.find(({ id }) => id === fixedId)?.category;
  const has = (category: Category) => garments.some((garment) => garment.category === category);
  const hasPair = has('top') && has('bottom');
  if (fixed === 'dress') return true;
  if (fixed === 'top' || fixed === 'bottom') return hasPair;
  return has('dress') || hasPair;
}

function* combine<T extends Wearable>(
  garments: readonly T[],
  request: OutfitRequest,
  fixed: T | undefined,
  score: (garment: T) => number,
): Generator<T[]> {
  const pick = (category: Category, accepts: (garment: T) => boolean = () => true): T[] =>
    fixed?.category === category
      ? [fixed]
      : garments
          .filter((garment) => garment.category === category && accepts(garment))
          .map((garment) => ({ garment, points: score(garment) }))
          .sort((a, b) => b.points - a.points)
          .slice(0, MAX_CANDIDATES)
          .map(({ garment }) => garment);
  /** The outfit goes without it when there is none. */
  const orNone = (options: T[]): (T | null)[] => (options.length > 0 ? options : [null]);

  const tops = pick('top');
  const bottoms = pick('bottom');
  const bases: T[][] = [
    ...(fixed?.category === 'top' || fixed?.category === 'bottom'
      ? []
      : pick('dress').map((dress) => [dress])),
    ...(fixed?.category === 'dress'
      ? []
      : tops.flatMap((top) => bottoms.map((bottom) => [top, bottom]))),
  ];
  const shoes = orNone(pick('shoes'));
  const coats = orNone(pick('outerwear', (coat) => acceptsCoat(coat, request)));
  const accessories = orNone(pick('accessory', (item) => getFit(item, request) !== 'off'));

  for (const base of bases)
    for (const coat of coats)
      for (const shoe of shoes)
        for (const accessory of accessories)
          yield [...base, coat, shoe, accessory].filter((garment) => garment !== null);
}

const needsCoat = ({ weather, isRainy }: OutfitRequest) =>
  weather === 'cold' || (weather === 'mild' && isRainy);

function acceptsCoat({ seasons }: Wearable, request: OutfitRequest): boolean {
  if (needsCoat(request)) return true;
  // Without a season it could be a heavy coat, so in the heat it has to say summer.
  if (request.weather === 'hot') return request.isRainy && !!seasons?.includes('summer');
  return !seasons || seasons.includes('mid');
}

function getSeasonFit({ seasons }: Wearable, weather: Weather): Fit {
  // Without the data it could suit: neither favored nor ruled out.
  if (!seasons) return 'ok';
  const fits = seasons.map((season) => SEASON_FITS[weather][season]);
  return (['ideal', 'ok', 'off'] as const).find((fit) => fits.includes(fit)) ?? 'ok';
}

function getFormalityFit({ formality }: Wearable, occasion: Occasion): Fit {
  return formality ? FORMALITY_FITS[occasion][formality] : 'ok';
}

/** The worse of the two. */
function getFit(garment: Wearable, { weather, occasion }: OutfitRequest): Fit {
  const fits = [getSeasonFit(garment, weather), getFormalityFit(garment, occasion)];
  return (['off', 'ok', 'ideal'] as const).find((fit) => fits.includes(fit))!;
}

function scoreGarment(garment: Wearable, request: OutfitRequest, today: string): number {
  return (
    FIT_SCORES[getSeasonFit(garment, request.weather)] +
    FIT_SCORES[getFormalityFit(garment, request.occasion)] +
    scoreRest(garment, today)
  );
}

/** The least worn go first: from -1 if worn today up to 3 if forgotten. */
function scoreRest(usage: Usage, today: string): number {
  if (isForgotten(usage, today)) return 3;
  const days = daysBetween(usage.lastWornOn!, today);
  return days <= 0 ? -1 : (days / 45) * 3;
}

function scoreOutfit(outfit: readonly Wearable[], score: (garment: Wearable) => number): number {
  const points = outfit.reduce((sum, garment) => sum + score(garment), 0);

  const brightColors = new Set(
    outfit.flatMap(({ color_name }) =>
      color_name && !NEUTRAL_COLORS.has(color_name) ? color_name : [],
    ),
  );
  const levels = outfit.flatMap(({ formality }) => formality ?? []);
  const isMixed = levels.includes(1) && levels.includes(3);

  // Less than what a forgotten garment earns: wearing it matters more.
  const clashes = 1.5 * Math.max(0, brightColors.size - 1) + (isMixed ? 2 : 0);
  // An average, so a dress competes with a top and a bottom.
  return (points - clashes) / outfit.length;
}

/** Identifies an outfit. Changing only the coat or the accessory doesn't make a new one. */
function getCoreKey(outfit: readonly Wearable[]): string {
  return outfit
    .filter(({ category }) => category !== 'outerwear' && category !== 'accessory')
    .map(({ id }) => id)
    .sort()
    .join();
}

/** The fixed garment doesn't count: the user chose it. */
function getPoorMatches<T extends Wearable>(
  outfit: readonly T[],
  request: OutfitRequest,
  fixed: T | undefined,
): T[] {
  return outfit.filter((garment) => garment.id !== fixed?.id && getFit(garment, request) === 'off');
}

function getReason(outfit: readonly Wearable[], today: string): string | null {
  const longestAgo = outfit
    .filter((garment) => garment.lastWornOn !== null && isForgotten(garment, today))
    .sort((a, b) => a.lastWornOn!.localeCompare(b.lastWornOn!))[0];
  if (longestAgo) {
    const days = daysBetween(longestAgo.lastWornOn!, today);
    return `Hace ${days} días que no usás «${longestAgo.title}».`;
  }
  const neverWorn = outfit.find(({ lastWornOn }) => lastWornOn === null);
  return neverWorn ? `Todavía no usaste «${neverWorn.title}».` : null;
}

function getNotes<T extends Wearable>(
  outfit: readonly T[],
  wardrobe: readonly T[],
  request: OutfitRequest,
  fixed: T | undefined,
): string[] {
  const has = (category: Category) => wardrobe.some((garment) => garment.category === category);
  const notes = getPoorMatches(outfit, request, fixed).map(({ title }) => {
    return `«${title}» no es lo ideal para esto, pero es lo más parecido que tenés.`;
  });
  if (!has('shoes')) notes.push('Cuando cargues calzado, te lo sumo.');
  if (needsCoat(request) && !has('outerwear'))
    notes.push('Llevate un abrigo: todavía no cargaste ninguno.');
  return notes;
}
