import { type SupabaseContext, withSupabase } from '@supabase/server';

import { AiError, type AiErrorCode, BadRequestError } from './errors.ts';
import { isGeminiConfigured } from './gemini.ts';

const STATUSES: Record<AiErrorCode, number> = {
  not_configured: 503,
  rate_limited: 429,
  timeout: 504,
  unavailable: 502,
  invalid_response: 502,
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
 * GET says whether AI is on: { available }. POST runs handle.
 * Errors answer { error: code }, and the app goes on without AI.
 */
export function aiEndpoint({ feature, dailyLimit, handle }: Endpoint) {
  return {
    fetch: withSupabase({ auth: 'user' }, async (request, context) => {
      if (request.method === 'GET') return Response.json({ available: isGeminiConfigured() });
      if (request.method !== 'POST') return fail('method_not_allowed', 405);
      try {
        if (!isGeminiConfigured()) throw new AiError('not_configured', 'GEMINI_API_KEY is missing');
        const body: unknown = await request.json().catch(() => null);
        await countUse(context, feature, dailyLimit);
        return Response.json(await handle(body, context));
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

async function countUse(
  { supabaseAdmin, userClaims }: SupabaseContext,
  feature: string,
  dailyLimit: number,
): Promise<void> {
  const { data, error } = await supabaseAdmin.rpc('count_ai_use', {
    user_id: userClaims!.id,
    feature,
    daily_limit: dailyLimit,
  });
  if (error) throw error;
  if (data !== true) throw new AiError('rate_limited', 'daily limit of the user');
}
