// Expo inlines these values at build time, so each one must be read
// with its full, literal name (no destructuring, no process.env[name]).
const supabaseUrl = process.env.EXPO_PUBLIC_SUPABASE_URL;
const supabasePublishableKey = process.env.EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY;

export type SupabaseEnv = {
  url: string;
  publishableKey: string;
};

const postHogKey = process.env.EXPO_PUBLIC_POSTHOG_KEY;
const postHogHost = process.env.EXPO_PUBLIC_POSTHOG_HOST;

/** Returns null while PostHog isn't set up: nothing is measured then. */
export function getPostHogEnv(): { key: string; host: string } | null {
  if (!postHogKey) return null;
  return { key: postHogKey, host: (postHogHost || 'https://eu.i.posthog.com').replace(/\/+$/, '') };
}

/** Returns null when apps/mobile/.env is missing or incomplete. */
export function getSupabaseEnv(): SupabaseEnv | null {
  if (!supabaseUrl || !supabasePublishableKey) return null;
  return { url: supabaseUrl.replace(/\/+$/, ''), publishableKey: supabasePublishableKey };
}
