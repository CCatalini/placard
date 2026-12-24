// Reads the events that the app sends (apps/mobile/src/lib/analytics.ts) with
// PostHog's query API: https://posthog.com/docs/api/queries

const TIMEOUT_MS = 20_000;
const TIME_ZONE = 'America/Argentina/Buenos_Aires';
const DAY_MS = 24 * 60 * 60 * 1000;

/** The periods of the panel. */
const PERIODS = [7, 30, 84];

export type PostHogConfig = { host: string; projectId: string; key: string };

export type PostHogUsage = {
  /** Accounts that sent something: only the ones that agreed to be measured. */
  people: number;
  opens: number;
  /** Of those, the ones from the app installed on the home screen. */
  installed_opens: number;
  /** Times the app was opened, by day or by week, like the charts of the database. */
  series: { day: string; opens: number }[];
  /** Times each event was sent, most frequent first. */
  events: { name: string; count: number; people: number }[];
};

export type Period = { firstDay: string; days: number; bucketDays: number };

/** null while the secrets are missing or don't look right. */
export function readConfig(getSecret: (name: string) => string | undefined): PostHogConfig | null {
  const key = getSecret('POSTHOG_PERSONAL_API_KEY')?.trim();
  const projectId = getSecret('POSTHOG_PROJECT_ID')?.trim();
  if (!key || !projectId || !/^\d+$/.test(projectId)) return null;
  const host = getSecret('POSTHOG_APP_HOST')?.trim() || 'https://eu.posthog.com';
  return { key, projectId, host: host.replace(/\/+$/, '') };
}

/** Returns null when it isn't one of the periods of the panel. */
export function readPeriod(days: unknown, now: Date): Period | null {
  if (typeof days !== 'number' || !PERIODS.includes(days)) return null;
  // en-CA writes dates as YYYY-MM-DD.
  const today = new Intl.DateTimeFormat('en-CA', { timeZone: TIME_ZONE }).format(now);
  return { firstDay: addDays(today, 1 - days), days, bucketDays: days > 31 ? 7 : 1 };
}

/** Throws when PostHog fails, rejects the key or answers something else. */
export async function readUsage(
  config: PostHogConfig,
  period: Period,
  send: typeof fetch = fetch,
): Promise<PostHogUsage> {
  // Everything in these queries comes from readPeriod, never from the request.
  const day = `toDate(toTimeZone(timestamp, '${TIME_ZONE}'))`;
  const inPeriod = `${day} >= toDate('${period.firstDay}')`;
  const [totals, opens, events] = await Promise.all([
    query(config, send, `SELECT count(DISTINCT distinct_id) FROM events WHERE ${inPeriod}`),
    query(
      config,
      send,
      `SELECT intDiv(dateDiff('day', toDate('${period.firstDay}'), ${day}), ${period.bucketDays}) AS bucket,
        count(), countIf(toString(properties.installed) IN ('true', '1'))
      FROM events WHERE event = 'app_opened' AND ${inPeriod}
      GROUP BY bucket ORDER BY bucket LIMIT 100`,
    ),
    query(
      config,
      send,
      `SELECT event, count() AS total, count(DISTINCT distinct_id)
      FROM events WHERE ${inPeriod}
      GROUP BY event ORDER BY total DESC LIMIT 20`,
    ),
  ]);

  const opensByBucket = new Map(opens.map((row) => [toCount(row[0]), toCount(row[1])]));
  return {
    people: toCount(totals[0]?.[0]),
    opens: sum(opens.map((row) => toCount(row[1]))),
    installed_opens: sum(opens.map((row) => toCount(row[2]))),
    series: Array.from({ length: Math.ceil(period.days / period.bucketDays) }, (_, bucket) => ({
      day: addDays(period.firstDay, bucket * period.bucketDays),
      opens: opensByBucket.get(bucket) ?? 0,
    })),
    events: events.map((row) => ({
      name: String(row[0]),
      count: toCount(row[1]),
      people: toCount(row[2]),
    })),
  };
}

async function query(config: PostHogConfig, send: typeof fetch, sql: string): Promise<unknown[][]> {
  const response = await send(`${config.host}/api/projects/${config.projectId}/query/`, {
    method: 'POST',
    headers: { Authorization: `Bearer ${config.key}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({
      query: { kind: 'HogQLQuery', query: sql },
      name: 'placard admin panel',
    }),
    signal: AbortSignal.timeout(TIMEOUT_MS),
  });
  if (!response.ok) {
    throw new Error(
      `PostHog answered ${response.status}: ${(await response.text()).slice(0, 300)}`,
    );
  }
  const body = (await response.json()) as { results?: unknown } | null;
  const rows = body?.results;
  if (!Array.isArray(rows) || !rows.every(Array.isArray)) {
    throw new Error('PostHog answered without results');
  }
  return rows as unknown[][];
}

function toCount(value: unknown): number {
  const count = Number(value ?? 0);
  if (!Number.isFinite(count)) throw new Error('PostHog answered something that is not a number');
  return count;
}

function sum(values: number[]): number {
  return values.reduce((total, value) => total + value, 0);
}

function addDays(day: string, days: number): string {
  return new Date(Date.parse(day) + days * DAY_MS).toISOString().slice(0, 10);
}
