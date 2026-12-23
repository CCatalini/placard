// Expo inlines these values at build time, so each one must be read
// with its full, literal name (no destructuring, no process.env[name]).
const supabaseUrl = process.env.EXPO_PUBLIC_SUPABASE_URL;
const supabasePublishableKey = process.env.EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY;

export type SupabaseEnv = {
  url: string;
  publishableKey: string;
};

/** Returns null when apps/mobile/.env is missing or incomplete. */
export function getSupabaseEnv(): SupabaseEnv | null {
  if (!supabaseUrl || !supabasePublishableKey) return null;
  return { url: supabaseUrl.replace(/\/+$/, ''), publishableKey: supabasePublishableKey };
}
