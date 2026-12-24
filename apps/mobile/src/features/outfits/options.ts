import type { Option } from '@/components/option-group';

import { daysBetween } from '../../lib/calendar';

// The values match the checks of the looks table.
export type Occasion = 'uni' | 'work' | 'night' | 'weekend' | 'event';
export type Weather = 'cold' | 'mild' | 'hot';

export const OCCASIONS: readonly Option<Occasion>[] = [
  { value: 'uni', label: 'Facu' },
  { value: 'work', label: 'Trabajo' },
  { value: 'night', label: 'Salida' },
  { value: 'weekend', label: 'Finde' },
  { value: 'event', label: 'Evento' },
];

export const WEATHERS: readonly Option<Weather>[] = [
  { value: 'cold', label: 'Frío' },
  { value: 'mild', label: 'Templado' },
  { value: 'hot', label: 'Calor' },
];

/** Who builds the outfits. The ones built with rules are from before the manual mode. */
export type Source = 'ai' | 'rules' | 'manual';

/** Requests to the AI per day. The function enforces it: dailyLimit in build-outfits. */
export const DAILY_AI_OUTFITS = 10;

export const MAX_PROMPT_LENGTH = 200;

export type OutfitRequest = {
  occasion: Occasion;
  weather: Weather;
  isRainy: boolean;
  /** What she asked for in her own words. Only the AI understands it. */
  prompt: string | null;
};

/** "Facu · Frío · Con lluvia · «algo cómodo»" */
export function describeRequest({
  occasion,
  weather,
  isRainy,
  prompt,
}: Omit<OutfitRequest, 'occasion' | 'weather'> & {
  occasion: Occasion | null;
  weather: Weather | null;
}): string {
  return [
    OCCASIONS.find(({ value }) => value === occasion)?.label,
    WEATHERS.find(({ value }) => value === weather)?.label,
    isRainy && 'Con lluvia',
    prompt && `«${prompt}»`,
  ]
    .filter(Boolean)
    .join(' · ');
}

/** The usual weather in Buenos Aires that month, as a starting point. */
export function getUsualWeather(today: string): Weather {
  const month = Number(today.slice(5, 7));
  if (month === 12 || month <= 3) return 'hot';
  return month >= 6 && month <= 8 ? 'cold' : 'mild';
}

/** What to aim for when she asks for more outfits. The function explains each one to the AI. */
export type Direction = 'reuse' | 'recent' | 'unused' | 'different' | 'dressier' | 'relaxed';

export const DIRECTIONS: readonly Option<Direction>[] = [
  { value: 'reuse', label: 'Con algo que ya me mostraste' },
  { value: 'recent', label: 'Ropa que usé esta semana' },
  { value: 'unused', label: 'Ropa sin usar hace más de un mes' },
  { value: 'different', label: 'Algo bien distinto' },
  { value: 'dressier', label: 'Más arreglado' },
  { value: 'relaxed', label: 'Más cómodo' },
];

const OPPOSITES: Partial<Record<Direction, Direction>> = {
  reuse: 'different',
  different: 'reuse',
  dressier: 'relaxed',
  relaxed: 'dressier',
};

/** Adds or removes a direction. Adding one takes away its opposite. */
export function toggleDirection(selected: readonly Direction[], direction: Direction): Direction[] {
  if (selected.includes(direction)) return selected.filter((item) => item !== direction);
  return [...selected.filter((item) => item !== OPPOSITES[direction]), direction];
}

/** The directions that some garment suits. The function counts the days in the same way. */
export function getDirections(
  garments: readonly { lastWornOn: string | null }[],
  today: string,
): readonly Option<Direction>[] {
  const daysUnused = garments.map(({ lastWornOn }) =>
    lastWornOn ? daysBetween(lastWornOn, today) : Infinity,
  );
  return DIRECTIONS.filter(({ value }) => {
    if (value === 'recent') return daysUnused.some((days) => days <= 7);
    if (value === 'unused') return daysUnused.some((days) => days > 30);
    return true;
  });
}
