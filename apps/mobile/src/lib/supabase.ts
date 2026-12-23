import AsyncStorage from '@react-native-async-storage/async-storage';
import { createClient } from '@supabase/supabase-js';
import { Platform } from 'react-native';

import { getSupabaseEnv } from './env';

const isWeb = Platform.OS === 'web';

// Without variables the root layout shows a notice and nothing uses the client,
// but createClient throws on empty values, so it gets placeholders.
const env = getSupabaseEnv() ?? { url: 'http://localhost:54321', publishableKey: 'missing' };

/** Supabase client with the user's session. RLS limits every query to her own rows. */
export const supabase = createClient(env.url, env.publishableKey, {
  auth: {
    // On the web the default is localStorage, which the installed app also keeps.
    ...(isWeb ? {} : { storage: AsyncStorage }),
    persistSession: true,
    autoRefreshToken: true,
    flowType: 'pkce',
    // Reads the ?code= that Google sign-in adds when it comes back to the web app.
    detectSessionInUrl: isWeb,
  },
});

/** Second client, only for resetting the password: its session stays out of the app. */
export const recoveryClient = createClient(env.url, env.publishableKey, {
  auth: {
    storageKey: 'placard-recovery',
    persistSession: false,
    autoRefreshToken: false,
    detectSessionInUrl: false,
  },
});
