import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';

import { supabase } from '@/lib/supabase';

import type { OutfitRequest } from './options';

/** An outfit the user saved. In the database, outfits are "looks". */
export type SavedLook = OutfitRequest & { id: string; garmentIds: string[] };

const SAVED_LOOKS_KEY = ['saved-looks'];

// PostgREST's code for a table it doesn't know.
const MISSING_TABLE = 'PGRST205';

/**
 * Saved outfits, newest first. null means that the database doesn't have the
 * looks tables yet: outfits work anyway, but can't be saved.
 */
export function useSavedLooks() {
  return useQuery({ queryKey: SAVED_LOOKS_KEY, queryFn: fetchSavedLooks });
}

type NewLooks = { request: OutfitRequest; outfits: string[][]; saved?: boolean };

/** Stores the outfits shown, to know how many of them get saved. Returns their ids. */
export function useRecordLooks() {
  return useMutation({ mutationFn: createLooks });
}

type SaveChange =
  /** An outfit that was stored when it was shown, or that is already saved. */
  | { id: string; saved: boolean }
  /** One that couldn't be stored when it was shown. */
  | { request: OutfitRequest; garmentIds: string[] };

export function useSaveLook() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (change: SaveChange) => {
      if (!('id' in change)) {
        const { request, garmentIds } = change;
        await createLooks({ request, outfits: [garmentIds], saved: true });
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
    onSuccess: () => queryClient.invalidateQueries({ queryKey: SAVED_LOOKS_KEY }),
  });
}

/** Two outfits with the same garments are the same, in any order. */
export function isSameOutfit(a: readonly string[], b: readonly string[]): boolean {
  return a.length === b.length && a.every((id) => b.includes(id));
}

async function createLooks({ request, outfits, saved = false }: NewLooks): Promise<string[]> {
  const { data, error } = await supabase.rpc('create_looks', {
    occasion: request.occasion,
    weather: request.weather,
    is_rainy: request.isRainy,
    source: 'rules',
    outfits,
    saved,
  });
  if (error) throw error;
  return data as string[];
}

async function fetchSavedLooks(): Promise<SavedLook[] | null> {
  const { data, error } = await supabase
    .from('looks')
    .select('id, occasion, weather, is_rainy, look_items(garment_id, position)')
    .eq('saved', true)
    .order('created_at', { ascending: false })
    .overrideTypes<
      (Pick<OutfitRequest, 'occasion' | 'weather'> & {
        id: string;
        is_rainy: boolean;
        look_items: { garment_id: string; position: number }[];
      })[],
      { merge: false }
    >();
  if (error?.code === MISSING_TABLE) return null;
  if (error) throw error;
  return data.map(({ id, occasion, weather, is_rainy, look_items }) => ({
    id,
    occasion,
    weather,
    isRainy: is_rainy,
    garmentIds: look_items.sort((a, b) => a.position - b.position).map((item) => item.garment_id),
  }));
}
