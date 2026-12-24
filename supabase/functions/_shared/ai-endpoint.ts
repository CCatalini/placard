import { type SupabaseContext, withSupabase } from '@supabase/server';

import { AiError, type AiErrorCode, BadRequestError } from './errors.ts';
import { isGeminiConfigured } from './gemini.ts';

const STATUSES: Record<AiErrorCode, number> = {
  not_configured: 503,
  daily_limit: 429,
  rate_limited: 429,
  timeout: 504,
  unavailable: 502,
  invalid_response: 502,
  no_result: 422,
};

type Endpoint = {
  /** What is counted for the daily limit. */
  feature: 'outfits' | 'garments';
  /** Requests per user and day. Protects the free quota, which everyone shares. */
  dailyLimit: number;
  /** Answers a POST. body is what the app sent, still unchecked. */
  handle: (body: unknown, context: SupabaseContext) => Promise<unknown>;
};

/**
 * An Edge Function that uses AI, only for signed-in users.
 * GET says whether AI is on and how many requests are left today:
 * { available, remaining }. POST runs handle.
 * Errors answer { error: code }, and the attempt doesn't count for the limit.
 */
export function aiEndpoint({ feature, dailyLimit, handle }: Endpoint) {
  return {
    fetch: withSupabase({ auth: 'user' }, async (request, context) => {
      if (request.method === 'GET') {
        const uses = await callUsage(context, 'ai_uses_today', { feature }).catch(() => null);
        return Response.json({
          available: isGeminiConfigured(),
          // null: unknown. It is only shown; the limit is checked on every POST.
          remaining: typeof uses === 'number' ? Math.max(0, dailyLimit - uses) : null,
        });
      }
      if (request.method !== 'POST') return fail('method_not_allowed', 405);
      try {
        if (!isGeminiConfigured()) throw new AiError('not_configured', 'GEMINI_API_KEY is missing');
        const body: unknown = await request.json().catch(() => null);
        // Counted before asking, so requests sent together can't go over the limit.
        const isAllowed = await callUsage(context, 'count_ai_use', {
          feature,
          daily_limit: dailyLimit,
        });
        if (isAllowed !== true) throw new AiError('daily_limit', 'daily limit of the user');
        try {
          return Response.json(await handle(body, context));
        } catch (error) {
          await callUsage(context, 'refund_ai_use', { feature }).catch(console.error);
          throw error;
        }
      } catch (error) {
        if (error instanceof BadRequestError) return fail('bad_request', 400);
        // The detail stays in the logs of the function.
        console.error(feature, error);
        if (error instanceof AiError) return fail(error.code, STATUSES[error.code]);
        return fail('unavailable', 500);
      }
    }),
  };
}

function fail(error: AiErrorCode | 'bad_request' | 'method_not_allowed', status: number) {
  return Response.json({ error }, { status });
}

async function callUsage(
  { supabaseAdmin, userClaims }: SupabaseContext,
  name: 'count_ai_use' | 'refund_ai_use' | 'ai_uses_today',
  args: { feature: string; daily_limit?: number },
): Promise<unknown> {
  const { data, error } = await supabaseAdmin.rpc(name, { user_id: userClaims!.id, ...args });
  if (error) throw error;
  return data as unknown;
}
