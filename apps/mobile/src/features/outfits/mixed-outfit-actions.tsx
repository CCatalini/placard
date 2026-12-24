import type { Garment } from '@/features/garments/garments';

import { isSameOutfit, type SavedLooks, useRecordLooks, useSaveLook } from './looks';
import { OutfitActions } from './outfit-card';

type Props = {
  garments: Garment[];
  today: string;
  /** null when outfits can't be saved. */
  saved: SavedLooks | null;
};

const MANUAL = {
  request: { occasion: null, weather: null, isRainy: false, prompt: null },
  source: 'manual',
} as const;

/** What she can do with the outfit she put together. It is only stored if she does something. */
export function MixedOutfitActions({ garments, today, saved }: Props) {
  const saveLook = useSaveLook();
  const recordLooks = useRecordLooks();
  const garmentIds = garments.map(({ id }) => id);
  const isThisOne = (look: { garmentIds: string[] }) => isSameOutfit(look.garmentIds, garmentIds);
  const savedLook = saved?.looks.find(isThisOne);
  const lookId = savedLook?.id ?? saved?.worn.find(isThisOne)?.id;

  function toggleSaved() {
    if (savedLook) saveLook.mutate({ id: savedLook.id, saved: false });
    else if (lookId) saveLook.mutate({ id: lookId, saved: true });
    else saveLook.mutate({ ...MANUAL, garmentIds });
  }

  const createLook = async () => {
    const [id] = await recordLooks.mutateAsync({ ...MANUAL, outfits: [garmentIds] });
    return id!;
  };

  return (
    <OutfitActions
      title="tu outfit"
      garments={garments}
      today={today}
      {...(lookId ? { lookId } : { createLook })}
      save={
        saved
          ? {
              isSaved: savedLook !== undefined,
              isPending: saveLook.isPending,
              isError: saveLook.isError,
              onToggle: toggleSaved,
            }
          : undefined
      }
    />
  );
}
