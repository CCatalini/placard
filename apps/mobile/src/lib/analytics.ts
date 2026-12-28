import { AppState, Platform } from 'react-native';

import { describeCrash } from './crash';
import { getPostHogEnv } from './env';
import { isInstalled } from './install';

// Sent straight to PostHog's API instead of using its library, which also collects
// clicks, pages and device details. Only what is listed here leaves the phone.
// If this list changes, so does features/privacy/policy.ts.
type UsageEvents = {
  app_opened: { installed: boolean };
  welcome_finished: Record<string, never>;
  garment_added: { with_ai: boolean };
  outfits_built: { source: 'rules' | 'ai'; count: number };
  outfit_saved: Record<string, never>;
  worn_today: { from: 'garment' | 'outfit' };
};

// Coming back after this long counts as opening the app again.
const NEW_VISIT_MS = 30 * 60 * 1000;

// An error that repeats itself must not flood PostHog.
const MAX_CRASHES = 5;

let currentUserId: string | null = null;
let sharesCrashes = false;
let crashCount = 0;
let lastSeenAt = 0;

/** Whether there is anything to ask permission for. */
export function isUsageMeasured(): boolean {
  return getPostHogEnv() !== null;
}

/**
 * The user to measure, or null for no one: signed out, or without her permission.
 * Crashes need a permission given after the policy started to mention them.
 */
export function setUsageUser(userId: string | null, withCrashes: boolean): void {
  sharesCrashes = withCrashes;
  if (userId === currentUserId) return;
  currentUserId = userId;
  if (userId) trackVisit();
}

/** Never fails nor makes anyone wait: losing an event is fine. */
export function track<Name extends keyof UsageEvents>(
  event: Name,
  properties: UsageEvents[Name],
): void {
  send(event, properties);
}

/** Same rules as track. Only in the web app, the one that is published. */
export function trackCrash(error: unknown, handled: boolean): void {
  if (Platform.OS !== 'web' || !sharesCrashes || crashCount >= MAX_CRASHES) return;
  const crash = describeCrash(error, handled, window.location.origin);
  if (!crash) return;
  crashCount += 1;
  send('$exception', crash);
}

function send(event: string, properties: object): void {
  const env = getPostHogEnv();
  if (!env || !currentUserId) return;
  void fetch(`${env.host}/i/v0/e/`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    // Lets it finish even if the app is closed right after.
    keepalive: true,
    body: JSON.stringify({
      api_key: env.key,
      event,
      // The id of the account: no name, no email.
      distinct_id: currentUserId,
      properties: { ...properties, $process_person_profile: false, $geoip_disable: true },
    }),
  }).catch(() => {});
}

function trackVisit(): void {
  lastSeenAt = Date.now();
  track('app_opened', { installed: isInstalled() });
}

AppState.addEventListener('change', (state) => {
  if (state === 'active' && currentUserId && Date.now() - lastSeenAt > NEW_VISIT_MS) trackVisit();
  else lastSeenAt = Date.now();
});

// Errors nobody caught. The window is missing while the web app is being built.
if (Platform.OS === 'web' && typeof window !== 'undefined') {
  window.addEventListener('error', (event) => trackCrash(event.error, false));
  window.addEventListener('unhandledrejection', (event) => trackCrash(event.reason, false));
}
