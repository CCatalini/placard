import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';

import { track } from '@/lib/analytics';
import { supabase } from '@/lib/supabase';

import type { OutfitRequest, Source } from './options';

/** An outfit the user saved. In the database, outfits are "looks". */
export type SavedLook = OutfitRequest & {
  id: string;
  garmentIds: string[];
  liked: boolean;
};

export type SavedLooks = {
  looks: SavedLook[];
  /** False until the database can store likes. */
  canLike: boolean;
};

const SAVED_LOOKS_KEY = ['saved-looks'];

// PostgREST's code for a table it doesn't know.
const MISSING_TABLE = 'PGRST205';
// Postgres' code for a column it doesn't have.
const MISSING_COLUMN = '42703';

/**
 * Saved outfits, newest first. null means that the database doesn't have the
 * looks tables yet: outfits work anyway, but can't be saved.
 */
export function useSavedLooks() {
  return useQuery({ queryKey: SAVED_LOOKS_KEY, queryFn: fetchSavedLooks });
}

type NewLooks = {
  request: OutfitRequest;
  source: Source;
  outfits: string[][];
  saved?: boolean;
};

/** Stores the outfits shown, to know how many of them get saved. Returns their ids. */
export function useRecordLooks() {
  return useMutation({ mutationFn: createLooks });
}

type SaveChange =
  /** An outfit that was stored when it was shown, or that is already saved. */
  | { id: string; saved: boolean }
  /** One that couldn't be stored when it was shown. */
  | { request: OutfitRequest; source: Source; garmentIds: string[] };

export function useSaveLook() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (change: SaveChange) => {
      if (!('id' in change)) {
        const { request, source, garmentIds } = change;
        await createLooks({ request, source, outfits: [garmentIds], saved: true });
        return;
      }
      const { error } = await supabase
        .from('looks')
        .update({ saved: change.saved })
        .eq('id', change.id)
        .select('id')
        .single();
      if (error) throw error;
    },
    onSuccess: (_data, change) => {
      if (!('id' in change) || change.saved) track('outfit_saved', {});
      return queryClient.invalidateQueries({ queryKey: SAVED_LOOKS_KEY });
    },
  });
}

/** Likes teach the AI her taste, and show whether it does better than the rules. */
export function useLikeLook() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async ({ id, liked }: { id: string; liked: boolean }) => {
      const { error } = await supabase
        .from('looks')
        .update({ liked })
        .eq('id', id)
        .select('id')
        .single();
      if (error) throw error;
      return liked;
    },
    onSuccess: () => queryClient.invalidateQueries({ queryKey: SAVED_LOOKS_KEY }),
  });
}

/** Two outfits with the same garments are the same, in any order. */
export function isSameOutfit(a: readonly string[], b: readonly string[]): boolean {
  return a.length === b.length && a.every((id) => b.includes(id));
}

async function createLooks({
  request,
  source,
  outfits,
  saved = false,
}: NewLooks): Promise<string[]> {
  const { data, error } = await supabase.rpc('create_looks', {
    occasion: request.occasion,
    weather: request.weather,
    is_rainy: request.isRainy,
    source,
    outfits,
    saved,
    // Left out when empty, so it also works before the database knows about it.
    ...(request.prompt && { prompt: request.prompt }),
  });
  if (error) throw error;
  return data as string[];
}

type LookRow = Pick<OutfitRequest, 'occasion' | 'weather'> & {
  id: string;
  is_rainy: boolean;
  look_items: { garment_id: string; position: number }[];
  prompt?: string | null;
  liked?: boolean;
};

const BASE_COLUMNS = 'id, occasion, weather, is_rainy, look_items(garment_id, position)';

function selectSavedLooks(columns: string) {
  return supabase
    .from('looks')
    .select(columns)
    .eq('saved', true)
    .order('created_at', { ascending: false })
    .overrideTypes<LookRow[], { merge: false }>();
}

async function fetchSavedLooks(): Promise<SavedLooks | null> {
  let { data, error } = await selectSavedLooks(`${BASE_COLUMNS}, prompt, liked`);
  const canLike = error?.code !== MISSING_COLUMN;
  if (!canLike) ({ data, error } = await selectSavedLooks(BASE_COLUMNS));
  if (error?.code === MISSING_TABLE) return null;
  if (error) throw error;
  const looks = data!.map(
    ({ id, occasion, weather, is_rainy, look_items, prompt = null, liked = false }) => ({
      id,
      occasion,
      weather,
      isRainy: is_rainy,
      prompt,
      liked,
      garmentIds: look_items.sort((a, b) => a.position - b.position).map((item) => item.garment_id),
    }),
  );
  return { looks, canLike };
}
