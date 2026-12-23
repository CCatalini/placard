import { getSupabaseEnv } from './env';

export type SupabaseStatus = 'connected' | 'missing-env' | 'unreachable';

const TIMEOUT_MS = 5000;

/** Pings the Auth service to confirm that the phone can reach Supabase. */
export async function checkSupabase(): Promise<SupabaseStatus> {
  const env = getSupabaseEnv();
  if (!env) return 'missing-env';

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), TIMEOUT_MS);
  try {
    const response = await fetch(`${env.url}/auth/v1/health`, {
      headers: { apikey: env.publishableKey },
      signal: controller.signal,
    });
    return response.ok ? 'connected' : 'unreachable';
  } catch {
    return 'unreachable';
  } finally {
    clearTimeout(timeout);
  }
}
