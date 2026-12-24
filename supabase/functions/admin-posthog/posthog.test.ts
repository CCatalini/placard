import { describe, expect, it } from 'vitest';

import { readConfig, readPeriod, readUsage } from './posthog.ts';

const CONFIG = { host: 'https://eu.posthog.com', projectId: '42', key: 'phx_test' };

/** PostHog with an answer for each query, in the order they are made. */
function createPostHog(...answers: unknown[]) {
  const requests: { url: string; init: RequestInit }[] = [];
  const send = (async (url: string, init: RequestInit) => {
    requests.push({ url, init });
    return Response.json({ results: answers[requests.length - 1] });
  }) as unknown as typeof fetch;
  return { send, requests };
}

describe('readConfig', () => {
  it('needs both secrets', () => {
    expect(readConfig(() => undefined)).toBeNull();
    expect(readConfig((name) => (name === 'POSTHOG_PROJECT_ID' ? '42' : undefined))).toBeNull();
  });

  it('uses the servers of the EU unless told otherwise', () => {
    const secrets: Record<string, string> = {
      POSTHOG_PERSONAL_API_KEY: 'phx_test ',
      POSTHOG_PROJECT_ID: '42',
    };
    expect(readConfig((name) => secrets[name])).toEqual(CONFIG);
  });

  it('rejects a project id that is not a number, like the key of the project', () => {
    expect(readConfig(() => 'phc_abc')).toBeNull();
  });
});

describe('readPeriod', () => {
  it('counts the days in Buenos Aires', () => {
    // 22:30 of the 23rd there.
    const now = new Date('2026-12-24T01:30:00Z');
    expect(readPeriod(7, now)).toEqual({ firstDay: '2026-12-17', days: 7, bucketDays: 1 });
    expect(readPeriod(84, now)).toMatchObject({ bucketDays: 7 });
  });

  it('only accepts the periods of the panel', () => {
    for (const days of [5000, '7', null, undefined]) {
      expect(readPeriod(days, new Date())).toBeNull();
    }
  });
});

describe('readUsage', () => {
  const period = { firstDay: '2026-12-18', days: 7, bucketDays: 1 };

  it('fills the days without events and adds up the totals', async () => {
    const { send, requests } = createPostHog(
      [[3]],
      [
        [0, 4, 1],
        [6, 2, 2],
      ],
      [['app_opened', 6, 3]],
    );
    const usage = await readUsage(CONFIG, period, send);
    expect(usage).toMatchObject({ people: 3, opens: 6, installed_opens: 3 });
    expect(usage.series.map(({ opens }) => opens)).toEqual([4, 0, 0, 0, 0, 0, 2]);
    expect(usage.series.at(-1)?.day).toBe('2026-12-24');
    expect(usage.events).toEqual([{ name: 'app_opened', count: 6, people: 3 }]);
    expect(requests[0]?.url).toBe('https://eu.posthog.com/api/projects/42/query/');
    expect(new Headers(requests[0]?.init.headers).get('Authorization')).toBe('Bearer phx_test');
  });

  it('fails when PostHog rejects the key', async () => {
    const send = (async () => new Response('no', { status: 401 })) as unknown as typeof fetch;
    await expect(readUsage(CONFIG, period, send)).rejects.toThrow('401');
  });

  it('fails when the answer has no results', async () => {
    const { send } = createPostHog('nope', 'nope', 'nope');
    await expect(readUsage(CONFIG, period, send)).rejects.toThrow('without results');
  });
});
