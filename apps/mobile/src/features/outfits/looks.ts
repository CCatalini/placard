import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';

import { track } from '@/lib/analytics';
import { supabase } from '@/lib/supabase';

import type { Occasion, OutfitRequest, Source, Weather } from './options';

export { isSameOutfit } from './history';

/** An outfit the user saved or wore. In the database, outfits are "looks". */
export type Look = Omit<OutfitRequest, 'occasion' | 'weather'> & {
  /** null when she put it together herself. */
  occasion: Occasion | null;
  weather: Weather | null;
  id: string;
  garmentIds: string[];
  saved: boolean;
  liked: boolean;
  /** The days she wore it. */
  wornOn: string[];
};

export type SavedLooks = {
  /** Only the saved ones. */
  looks: Look[];
  /** Every outfit she wore, saved or not. */
  worn: Look[];
  /** False until the database can store likes. */
  canLike: boolean;
  /** False until the database can store the uses of an outfit. */
  canWear: boolean;
};

export const SAVED_LOOKS_KEY = ['saved-looks'];

// PostgREST's code for a table it doesn't know.
const MISSING_TABLE = 'PGRST205';
// Its code for a table that isn't related to the one asked for.
const MISSING_RELATION = 'PGRST200';
// Postgres' code for a column it doesn't have.
const MISSING_COLUMN = '42703';

/**
 * Saved and worn outfits, newest first. null means that the database doesn't have the
 * looks tables yet: outfits work anyway, but can't be saved.
 */
export function useSavedLooks() {
  return useQuery({ queryKey: SAVED_LOOKS_KEY, queryFn: fetchSavedLooks });
}

/** What an outfit was for. Only the ones she puts together go without it. */
type LookRequest = Pick<Look, 'occasion' | 'weather' | 'isRainy' | 'prompt'>;

type NewLooks = {
  request: LookRequest;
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
  | { request: LookRequest; source: Source; garmentIds: string[] };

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

type LookRow = Pick<Look, 'occasion' | 'weather'> & {
  id: string;
  is_rainy: boolean;
  saved: boolean;
  look_items: { garment_id: string; position: number }[];
  prompt?: string | null;
  liked?: boolean;
  look_wears?: { worn_on: string }[];
};

const BASE_COLUMNS = 'id, occasion, weather, is_rainy, saved, look_items(garment_id, position)';
const LIKE_COLUMNS = `${BASE_COLUMNS}, prompt, liked`;
const WEAR_COLUMNS = `${LIKE_COLUMNS}, look_wears(worn_on)`;

function selectLooks(columns: string, filter = 'saved.is.true') {
  return supabase
    .from('looks')
    .select(columns)
    .or(filter)
    .order('created_at', { ascending: false })
    .overrideTypes<LookRow[], { merge: false }>();
}

async function fetchSavedLooks(): Promise<SavedLooks | null> {
  // The app is published before the migrations: each step asks for less.
  let { data, error } = await selectLooks(WEAR_COLUMNS, 'saved.is.true,look_wears.not.is.null');
  const canWear = error?.code !== MISSING_RELATION && error?.code !== MISSING_COLUMN;
  if (!canWear) ({ data, error } = await selectLooks(LIKE_COLUMNS));
  const canLike = error?.code !== MISSING_COLUMN;
  if (!canLike) ({ data, error } = await selectLooks(BASE_COLUMNS));
  if (error?.code === MISSING_TABLE) return null;
  if (error) throw error;
  const looks = data!.map(
    ({ is_rainy, look_items, prompt = null, liked = false, look_wears = [], ...look }) => ({
      ...look,
      isRainy: is_rainy,
      prompt,
      liked,
      garmentIds: look_items.sort((a, b) => a.position - b.position).map((item) => item.garment_id),
      wornOn: look_wears.map(({ worn_on }) => worn_on),
    }),
  );
  return {
    looks: looks.filter(({ saved }) => saved),
    worn: looks.filter(({ wornOn }) => wornOn.length > 0),
    canLike,
    canWear,
  };
}
