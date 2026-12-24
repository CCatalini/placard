import { useQuery } from '@tanstack/react-query';

import { log } from '@/lib/logs';
import { supabase } from '@/lib/supabase';

import type { OutfitRequest } from './options';
import type { Outfit } from './rules';

const FUNCTION = 'build-outfits';
// A bit more than what the function waits for Gemini.
const TIMEOUT_MS = 35_000;

/**
 * Whether outfits can be built with AI. False until the function is published
 * and has its key: then the app only offers the rules.
 */
export function useIsAiAvailable(): boolean {
  const { data } = useQuery({
    queryKey: ['ai-outfits-available'],
    queryFn: async () => {
      const { data, error } = await supabase.functions.invoke<{ available: boolean }>(FUNCTION, {
        method: 'GET',
      });
      return !error && data?.available === true;
    },
    staleTime: 5 * 60 * 1000,
    retry: false,
  });
  return data ?? false;
}

type Options<T> = {
  /** Garment that has to be in every outfit. */
  fixedId: string | null;
  /** Outfits already shown for this request, which aren't repeated. */
  shown: readonly { garments: readonly T[] }[];
};

/** Up to three outfits chosen by the AI. Empty when it finds no other combination. */
export async function buildOutfitsWithAi<T extends { id: string }>(
  garments: readonly T[],
  request: OutfitRequest,
  { fixedId, shown }: Options<T>,
): Promise<Outfit<T>[]> {
  const { data, error } = await supabase.functions.invoke<{
    outfits: { garmentIds: string[]; reason: string | null }[];
  }>(FUNCTION, {
    timeout: TIMEOUT_MS,
    body: {
      ...request,
      fixedId,
      shown: shown.map((outfit) => outfit.garments.map(({ id }) => id)),
    },
  });
  if (error) {
    log('error', 'ai outfit building failed', { error_name: error.name });
    throw error;
  }
  log('info', 'ai outfits built', { count: data?.outfits.length ?? 0 });

  return data!.outfits.flatMap(({ garmentIds, reason }) => {
    const found = garmentIds.flatMap((id) => garments.find((garment) => garment.id === id) ?? []);
    // A garment added on another device, which isn't on screen yet.
    return found.length === garmentIds.length ? { garments: found, reason, notes: [] } : [];
  });
}
