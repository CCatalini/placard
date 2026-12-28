/** Days the panel can show. The database only accepts these. */
export type Period = 7 | 30 | 84;

export const PERIODS: readonly { value: Period; label: string }[] = [
  { value: 7, label: '7 días' },
  { value: 30, label: '30 días' },
  { value: 84, label: '12 semanas' },
];

const MONTHS = [
  'ene',
  'feb',
  'mar',
  'abr',
  'may',
  'jun',
  'jul',
  'ago',
  'sep',
  'oct',
  'nov',
  'dic',
] as const;

/** "24 dic", from YYYY-MM-DD. */
export function formatDay(day: string): string {
  const [, month, date] = day.split('-').map(Number);
  return `${date} ${MONTHS[month! - 1]}`;
}

export function formatNumber(value: number): string {
  return value.toLocaleString('es-AR');
}

/** With one decimal: "3,4". null when there is nothing to divide by. */
export function formatAverage(total: number, count: number): string | null {
  if (count === 0) return null;
  return (total / count).toLocaleString('es-AR', { maximumFractionDigits: 1 });
}

/** "3 más que en los 7 días anteriores". */
export function describeChange(now: number, before: number, period: Period): string {
  const previous =
    period === 84 ? 'en las 12 semanas anteriores' : `en los ${period} días anteriores`;
  if (now === before) return `Igual que ${previous}`;
  const difference = Math.abs(now - before);
  return `${formatNumber(difference)} ${now > before ? 'más' : 'menos'} que ${previous}`;
}

/** null when there is nothing to compare with. */
export function toShare(part: number, total: number): number | null {
  return total === 0 ? null : Math.round((part / total) * 100);
}

/** Round top of the axis: the smallest of 4, 10, 20, 50, 100, 200, 500… that fits. */
export function chartTop(values: readonly number[]): number {
  const highest = Math.max(0, ...values);
  if (highest <= 4) return 4;
  for (let power = 10; ; power *= 10) {
    for (const step of [1, 2, 5]) if (highest <= step * power) return step * power;
  }
}

/** Shows an account without saying whose it is. PostHog has the whole id. */
export function accountCode(id: string): string {
  return id.slice(0, 8);
}
