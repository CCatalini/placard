import { EmptyState } from '@/components/empty-state';
import type { Garment } from '@/features/garments/garments';

import { type SavedLook, type SavedLooks, useLikeLook, useSaveLook } from './looks';
import { describeRequest } from './options';
import { OutfitCard } from './outfit-card';

type Props = SavedLooks & { garments: Garment[]; today: string };

export function SavedOutfits({ looks, canLike, garments, today }: Props) {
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
    <SavedOutfit key={look.id} look={look} canLike={canLike} garments={garments} today={today} />
  ));
}

function SavedOutfit({
  look,
  canLike,
  garments,
  today,
}: {
  look: SavedLook;
  canLike: boolean;
  garments: Garment[];
  today: string;
}) {
  const saveLook = useSaveLook();
  const likeLook = useLikeLook();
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
      like={
        canLike
          ? {
              isLiked: look.liked,
              isPending: likeLook.isPending,
              isError: likeLook.isError,
              onToggle: () => likeLook.mutate({ id: look.id, liked: !look.liked }),
            }
          : undefined
      }
    />
  );
}
