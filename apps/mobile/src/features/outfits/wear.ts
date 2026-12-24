import { useMutation, useQueryClient } from '@tanstack/react-query';

import { type Garment, USAGE_KEY } from '@/features/garments/garments';
import { track } from '@/lib/analytics';
import { supabase } from '@/lib/supabase';

import { getHistory } from './history';
import { SAVED_LOOKS_KEY, useSavedLooks } from './looks';

export type LookSource = {
  /** The stored outfit. Without it, its use only counts for the garments. */
  lookId?: string;
  /** Stores the outfit when she wears it, if it wasn't stored before. Returns its id. */
  createLook?: () => Promise<string>;
};

type WearOutfit = {
  isWornToday: boolean;
  /** False when there is no way to know which uses came with the outfit. */
  canUndo: boolean;
  isPending: boolean;
  isError: boolean;
  toggle: () => void;
};

/**
 * "Lo uso hoy" of an outfit: logs a use of the outfit and of each garment. Without
 * a look (it couldn't be stored, or the database isn't up to date), only of the garments.
 */
export function useWearOutfit(
  garments: Garment[],
  today: string,
  { lookId, createLook }: LookSource,
): WearOutfit {
  const queryClient = useQueryClient();
  const { data: saved } = useSavedLooks();
  const garmentIds = garments.map(({ id }) => id);
  const history = getHistory(saved?.worn ?? [], garmentIds, today);
  const refresh = () =>
    Promise.all([
      queryClient.invalidateQueries({ queryKey: USAGE_KEY }),
      queryClient.invalidateQueries({ queryKey: SAVED_LOOKS_KEY }),
    ]);

  /** Returns the uses it added, when only the garments are logged. */
  const wear = useMutation({
    mutationFn: async (): Promise<string[]> => {
      const id = saved?.canWear ? (lookId ?? (await createLook?.())) : undefined;
      if (id) {
        const { error } = await supabase.rpc('wear_look', { look_id: id, day: today });
        if (error) throw error;
        return [];
      }
      return wearGarments(garmentIds, today);
    },
    onSuccess: () => {
      track('worn_today', { from: 'outfit' });
      return refresh();
    },
  });
  const addedLogs = wear.data ?? [];

  const undo = useMutation({
    mutationFn: async () => {
      const { error } = history.wornTodayId
        ? await supabase.rpc('unwear_look', { look_id: history.wornTodayId, day: today })
        : await supabase.from('wear_logs').delete().in('id', addedLogs);
      if (error) throw error;
    },
    onSuccess: async () => {
      await refresh();
      wear.reset();
    },
  });

  const areGarmentsWorn = garments.every(({ lastWornOn }) => lastWornOn === today);
  const tracksOutfit = saved?.canWear === true && (lookId ?? createLook) !== undefined;
  // Wearing the garments with others isn't wearing this outfit.
  const isWornToday =
    history.wornTodayId !== null || (areGarmentsWorn && (!tracksOutfit || addedLogs.length > 0));
  const canUndo = isWornToday && (history.wornTodayId !== null || addedLogs.length > 0);

  return {
    isWornToday,
    canUndo,
    isPending: wear.isPending || undo.isPending,
    isError: wear.isError || undo.isError,
    toggle: () => (canUndo ? undo.mutate() : wear.mutate()),
  };
}

/** Returns the ones that weren't logged yet, so undoing doesn't take away the others. */
async function wearGarments(garmentIds: string[], day: string): Promise<string[]> {
  const { data, error } = await supabase
    .from('wear_logs')
    .upsert(
      garmentIds.map((garment_id) => ({ garment_id, worn_on: day })),
      { onConflict: 'garment_id,worn_on', ignoreDuplicates: true },
    )
    .select('id')
    .overrideTypes<{ id: string }[], { merge: false }>();
  if (error) throw error;
  return data.map(({ id }) => id);
}
