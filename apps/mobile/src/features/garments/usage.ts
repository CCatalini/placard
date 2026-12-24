import { daysBetween } from '../../lib/calendar';

/** Calculated from the wear logs. Dates are YYYY-MM-DD in Buenos Aires. */
export type Usage = { wearCount: number; lastWornOn: string | null };

const FORGOTTEN_AFTER_DAYS = 45;

/** "Olvidada": never worn, or more than 45 days since the last use. */
export function isForgotten({ lastWornOn }: Usage, today: string): boolean {
  return lastWornOn === null || daysBetween(lastWornOn, today) > FORGOTTEN_AFTER_DAYS;
}

export function describeUsage({ wearCount, lastWornOn }: Usage, today: string): string {
  if (lastWornOn === null) return 'Todavía no la usaste';
  const times = wearCount === 1 ? 'La usaste 1 vez' : `La usaste ${wearCount} veces`;
  return `${times}. Último uso: ${describeDay(lastWornOn, today)}.`;
}

/** "hoy", "ayer" or "hace 5 días". */
export function describeDay(day: string, today: string): string {
  const days = daysBetween(day, today);
  if (days <= 0) return 'hoy';
  if (days === 1) return 'ayer';
  return `hace ${days} días`;
}
