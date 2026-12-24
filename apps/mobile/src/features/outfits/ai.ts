import { useQuery, useQueryClient } from '@tanstack/react-query';

import { supabase } from '@/lib/supabase';

import type { Direction, OutfitRequest } from './options';
import type { Outfit } from './rules';

const FUNCTION = 'build-outfits';
// A bit more than what the function waits for Gemini.
const TIMEOUT_MS = 45_000;

const STATUS_KEY = ['ai-outfits-status'];

type AiStatus = {
  available: boolean;
  /** Requests left today. null when it isn't known. */
  remaining: number | null;
};

/** Whether the function is published and has its key, and how many requests are left today. */
export function useAiStatus() {
  return useQuery({
    queryKey: STATUS_KEY,
    queryFn: async (): Promise<AiStatus> => {
      const { data, error } = await supabase.functions.invoke<Partial<AiStatus>>(FUNCTION, {
        method: 'GET',
        timeout: TIMEOUT_MS,
      });
      if (error) throw error;
      return { available: data?.available === true, remaining: data?.remaining ?? null };
    },
    retry: 1,
  });
}

export function useRefreshAiStatus() {
  const queryClient = useQueryClient();
  return () => queryClient.invalidateQueries({ queryKey: STATUS_KEY });
}

/** The codes of the function that the app explains. The rest are 'unavailable'. */
export type AiProblem = 'daily_limit' | 'rate_limited' | 'timeout' | 'no_result' | 'unavailable';

const PROBLEMS: readonly AiProblem[] = ['daily_limit', 'rate_limited', 'timeout', 'no_result'];

export class AiOutfitsError extends Error {
  readonly problem: AiProblem;

  constructor(problem: AiProblem) {
    super(problem);
    this.problem = problem;
  }
}

export type MoreOutfits = {
  directions: Direction[];
  /** The direction in her own words. */
  directionText: string | null;
};

type Options<T> = {
  /** Garment that has to be in every outfit. */
  fixedId: string | null;
  /** Outfits already shown for this request, which aren't repeated. */
  shown: readonly { garments: readonly T[] }[];
  /** null for the first ones. */
  more: MoreOutfits | null;
};

/** Three outfits chosen by the AI, or two more. Throws AiOutfitsError when there are none. */
export async function buildOutfitsWithAi<T extends { id: string }>(
  garments: readonly T[],
  request: OutfitRequest,
  { fixedId, shown, more }: Options<T>,
): Promise<Outfit<T>[]> {
  const { data, error } = await supabase.functions.invoke<{
    outfits: { garmentIds: string[]; reason: string | null }[];
  }>(FUNCTION, {
    timeout: TIMEOUT_MS,
    body: {
      ...request,
      ...more,
      fixedId,
      shown: shown.map((outfit) => outfit.garments.map(({ id }) => id)),
    },
  });
  if (error) throw new AiOutfitsError(await readProblem(error));

  const outfits = data!.outfits.flatMap(({ garmentIds, reason }) => {
    const found = garmentIds.flatMap((id) => garments.find((garment) => garment.id === id) ?? []);
    // A garment added on another device, which isn't on screen yet.
    return found.length === garmentIds.length ? { garments: found, reason, notes: [] } : [];
  });
  if (outfits.length === 0) throw new AiOutfitsError('no_result');
  return outfits;
}

async function readProblem(error: unknown): Promise<AiProblem> {
  // supabase-js keeps the answer of the function in the context of its error.
  const { context } = error as { context?: unknown };
  if (!(context instanceof Response)) return 'unavailable';
  const body = (await context.json().catch(() => null)) as { error?: string } | null;
  return PROBLEMS.find((problem) => problem === body?.error) ?? 'unavailable';
}
