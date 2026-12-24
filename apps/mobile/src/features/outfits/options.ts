import type { Option } from '@/components/option-group';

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

/** Who builds the outfits. */
export type Source = 'ai' | 'rules';

export const SOURCES: readonly Option<Source>[] = [
  { value: 'ai', label: 'Con IA' },
  { value: 'rules', label: 'Sin IA' },
];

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
