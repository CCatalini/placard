import AsyncStorage from '@react-native-async-storage/async-storage';
import { createClient, type Session } from '@supabase/supabase-js';
import { Platform } from 'react-native';

import { getSupabaseEnv } from './env';

const isWeb = Platform.OS === 'web';

// Without variables the root layout shows a notice and nothing uses the client,
// but createClient throws on empty values, so it gets placeholders.
const env = getSupabaseEnv() ?? { url: 'http://localhost:54321', publishableKey: 'missing' };

// The name supabase-js uses by default, spelled out so readSavedSession can find it.
const storageKey = `sb-${new URL(env.url).hostname.split('.')[0]}-auth-token`;

/** Supabase client with the user's session. RLS limits every query to her own rows. */
export const supabase = createClient(env.url, env.publishableKey, {
  auth: {
    // On the web the default is localStorage, which the installed app also keeps.
    ...(isWeb ? {} : { storage: AsyncStorage }),
    storageKey,
    persistSession: true,
    autoRefreshToken: true,
    flowType: 'pkce',
    // Reads the ?code= that Google sign-in adds when it comes back to the web app.
    detectSessionInUrl: isWeb,
  },
});

/**
 * The session kept on this device, even if its access token has expired.
 * supabase-js reports no session when it can't renew that token (a weak signal
 * right after opening the app, for example), although the user never signed out.
 */
export async function readSavedSession(): Promise<Session | null> {
  try {
    const saved = isWeb
      ? window.localStorage.getItem(storageKey)
      : await AsyncStorage.getItem(storageKey);
    const session = saved ? (JSON.parse(saved) as Partial<Session>) : null;
    return session?.refresh_token && session.user ? (session as Session) : null;
  } catch {
    return null;
  }
}

/** Why the return from Google didn't sign her in, or null. Read once, when the app opens. */
export const redirectError: Promise<unknown> = isWeb ? readRedirectError() : Promise.resolve(null);

async function readRedirectError(): Promise<unknown> {
  // Before supabase-js or the router change the address.
  const hasCode = new URLSearchParams(window.location.search).has('code');
  // It already ran by itself. This only waits for its result.
  const { error } = await supabase.auth.initialize();
  if (error) return error;
  // supabase-js ignores the code without the key it saved on the way out, which
  // is missing if the return lands in another browser.
  if (hasCode && !(await readSavedSession())) return new Error('Sign-in code without its key');
  return null;
}

/** Second client, only for resetting the password: its session stays out of the app. */
export const recoveryClient = createClient(env.url, env.publishableKey, {
  auth: {
    storageKey: 'placard-recovery',
    persistSession: false,
    autoRefreshToken: false,
    detectSessionInUrl: false,
  },
});
