import { EmptyState } from '@/components/empty-state';
import type { Garment } from '@/features/garments/garments';

import { type SavedLook, useSaveLook } from './looks';
import { describeRequest } from './options';
import { OutfitCard } from './outfit-card';

type Props = { looks: SavedLook[]; garments: Garment[]; today: string };

export function SavedOutfits({ looks, garments, today }: Props) {
  if (looks.length === 0) {
    return (
      <EmptyState
        icon="bookmark-outline"
        title="Todavía no guardaste ninguno"
        text="Cuando un outfit te guste, tocá «Guardar» y lo vas a encontrar acá."
      />
    );
  }
  return looks.map((look) => (
    <SavedOutfit key={look.id} look={look} garments={garments} today={today} />
  ));
}

function SavedOutfit({
  look,
  garments,
  today,
}: {
  look: SavedLook;
  garments: Garment[];
  today: string;
}) {
  const saveLook = useSaveLook();
  const items = look.garmentIds.flatMap(
    (id) => garments.find((garment) => garment.id === id) ?? [],
  );
  // The user deleted its garments.
  if (items.length === 0) return null;
  return (
    <OutfitCard
      title={describeRequest(look)}
      garments={items}
      today={today}
      save={{
        isSaved: true,
        isPending: saveLook.isPending,
        isError: saveLook.isError,
        onToggle: () => saveLook.mutate({ id: look.id, saved: false }),
      }}
    />
  );
}
