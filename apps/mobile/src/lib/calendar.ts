// Calendar days travel as YYYY-MM-DD, like the date columns of the database.

const DAY_MS = 24 * 60 * 60 * 1000;

const buenosAiresFormat = new Intl.DateTimeFormat('en-US', {
  timeZone: 'America/Argentina/Buenos_Aires',
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
});

/** The day in Buenos Aires, whatever the time zone of the phone. */
export function toBuenosAiresDate(instant: Date): string {
  const parts = new Map(
    buenosAiresFormat.formatToParts(instant).map(({ type, value }) => [type, value]),
  );
  return `${parts.get('year')}-${parts.get('month')}-${parts.get('day')}`;
}

export function daysBetween(from: string, to: string): number {
  // Both are read as UTC midnight, so the difference is always whole days.
  return (Date.parse(to) - Date.parse(from)) / DAY_MS;
}
