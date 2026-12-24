import { withSupabase } from '@supabase/server';

import { readConfig, readPeriod, readUsage } from './posthog.ts';

/**
 * What PostHog knows, for the admin panel. Only for admins: the key that reads
 * PostHog stays here, because everything in the app is public.
 * POST { days } answers { configured: false } without the secrets, or
 * { configured: true, url, usage }.
 */
export default {
  fetch: withSupabase({ auth: 'user' }, async (request, { supabase }) => {
    if (request.method !== 'POST') return fail('method_not_allowed', 405);
    // Asked with the permissions of the caller.
    const { data: isAdmin, error } = await supabase.rpc('is_admin');
    if (error) {
      console.error('admin-posthog', error);
      return fail('unavailable', 500);
    }
    if (isAdmin !== true) return fail('not_admin', 403);

    const body = (await request.json().catch(() => null)) as { days?: unknown } | null;
    const period = readPeriod(body?.days, new Date());
    if (!period) return fail('bad_request', 400);
    const config = readConfig((name) => Deno.env.get(name));
    if (!config) return Response.json({ configured: false });
    try {
      return Response.json({
        configured: true,
        url: `${config.host}/project/${config.projectId}`,
        usage: await readUsage(config, period),
      });
    } catch (error) {
      // The detail stays in the logs of the function.
      console.error('admin-posthog', error);
      return fail('unavailable', 502);
    }
  }),
};

function fail(error: string, status: number) {
  return Response.json({ error }, { status });
}
