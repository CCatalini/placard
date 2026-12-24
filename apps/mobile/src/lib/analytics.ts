import { AppState, Platform } from 'react-native';

import { getPostHogEnv } from './env';
import { isInstalled } from './install';

// Sent straight to PostHog's API instead of using its library, which also collects
// clicks, pages and device details. Only what is listed here leaves the phone.
// If this list changes, so does features/privacy/policy.ts.
// Crashes are sent too, as `$exception`: the kind of error, its message and where it happened.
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

let currentUserId: string | null = null;
let lastSeenAt = 0;

/** Whether there is anything to ask permission for. */
export function isUsageMeasured(): boolean {
  return getPostHogEnv() !== null;
}

/** The user to measure, or null for no one: signed out, or without her permission. */
export function setUsageUser(userId: string | null): void {
  if (userId === currentUserId) return;
  currentUserId = userId;
  if (userId) trackVisit();
}

/** The id of the user being measured, or null when no one is (see `setUsageUser`). */
export function getUsageUserId(): string | null {
  return currentUserId;
}

/** Never fails nor makes anyone wait: losing an event is fine. */
export function track<Name extends keyof UsageEvents>(
  event: Name,
  properties: UsageEvents[Name],
): void {
  send(event, properties);
}

function send(event: string, properties: Record<string, unknown>): void {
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

const MAX_ERROR_TEXT = 2000;

/**
 * Reports an error nobody caught. Same rules as `track`: only with permission, never
 * fails nor makes anyone wait.
 */
export function captureException(error: unknown, handled = false): void {
  try {
    const err = error instanceof Error ? error : new Error(String(error));
    send('$exception', {
      $exception_list: [
        {
          type: err.name || 'Error',
          value: err.message.slice(0, MAX_ERROR_TEXT),
          mechanism: { handled, synthetic: false },
        },
      ],
      $exception_stack_trace_raw: err.stack?.slice(0, MAX_ERROR_TEXT * 4),
    });
  } catch {
    // Reporting a crash must never cause another one.
  }
}

// The one place where errors nobody caught are picked up.
function listenForCrashes(): void {
  if (Platform.OS === 'web') {
    if (typeof window === 'undefined') return;
    window.addEventListener('error', (event) => captureException(event.error ?? event.message));
    window.addEventListener('unhandledrejection', (event) => captureException(event.reason));
    return;
  }
  if (typeof ErrorUtils === 'undefined') return;
  const previous = ErrorUtils.getGlobalHandler();
  ErrorUtils.setGlobalHandler((error, isFatal) => {
    captureException(error, false);
    previous(error, isFatal);
  });
}

listenForCrashes();

function trackVisit(): void {
  lastSeenAt = Date.now();
  track('app_opened', { installed: isInstalled() });
}

AppState.addEventListener('change', (state) => {
  if (state === 'active' && currentUserId && Date.now() - lastSeenAt > NEW_VISIT_MS) trackVisit();
  else lastSeenAt = Date.now();
});
