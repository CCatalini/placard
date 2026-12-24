import { Platform } from 'react-native';

import { getUsageUserId } from './analytics';
import { getPostHogEnv } from './env';

// Sends a few purpose-written log lines to PostHog Logs over OTLP/HTTP (JSON), the same way
// analytics.ts sends events: straight to PostHog, without its library, and only for a user who
// agreed to share usage. Only lines written with `log` leave the phone: the app's other
// console output is not exported. Never put photos, names, emails or request bodies in here.
// If what is logged changes, so does features/privacy/policy.ts.

type Level = 'info' | 'warn' | 'error';
type Attributes = Record<string, string | number | boolean>;

const SEVERITY: Record<Level, number> = { info: 9, warn: 13, error: 17 };

function toAttribute(key: string, value: string | number | boolean) {
  if (typeof value === 'string') return { key, value: { stringValue: value } };
  if (typeof value === 'boolean') return { key, value: { boolValue: value } };
  return { key, value: { doubleValue: value } };
}

/** Never fails nor makes anyone wait: losing a line is fine. */
export function log(level: Level, body: string, attributes: Attributes = {}): void {
  try {
    const env = getPostHogEnv();
    const userId = getUsageUserId();
    if (!env || !userId) return;
    const record = {
      timeUnixNano: `${Date.now()}000000`,
      severityNumber: SEVERITY[level],
      severityText: level.toUpperCase(),
      body: { stringValue: body },
      attributes: Object.entries({
        ...attributes,
        // Ties the line to the same anonymous account id the events use.
        posthogDistinctId: userId,
        platform: Platform.OS,
      }).map(([key, value]) => toAttribute(key, value)),
    };
    void fetch(`${env.host}/i/v1/logs`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${env.key}` },
      // Lets it finish even if the app is closed right after.
      keepalive: true,
      body: JSON.stringify({
        resourceLogs: [
          {
            resource: {
              attributes: [
                toAttribute('service.name', 'placard-mobile'),
                toAttribute('deployment.environment', __DEV__ ? 'development' : 'production'),
              ],
            },
            scopeLogs: [{ scope: { name: 'placard.posthog-logs' }, logRecords: [record] }],
          },
        ],
      }),
    }).catch(() => {});
  } catch {
    // Logging must never cause a failure.
  }
}
