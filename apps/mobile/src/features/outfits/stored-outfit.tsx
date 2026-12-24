import type { Garment } from '@/features/garments/garments';

import { type Look, useLikeLook, useSaveLook } from './looks';
import { describeRequest } from './options';
import { OutfitCard } from './outfit-card';

type Props = { look: Look; canLike: boolean; garments: Garment[]; today: string };

/** The card of an outfit that is in the database: saved, worn or both. */
export function StoredOutfit({ look, canLike, garments, today }: Props) {
  const saveLook = useSaveLook();
  const likeLook = useLikeLook();
  const items = getLookGarments(look, garments);
  return (
    <OutfitCard
      title={describeRequest(look) || 'Armado por vos'}
      garments={items}
      today={today}
      lookId={look.id}
      save={{
        isSaved: look.saved,
        isPending: saveLook.isPending,
        isError: saveLook.isError,
        onToggle: () => saveLook.mutate({ id: look.id, saved: !look.saved }),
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

/** Empty when the user deleted them all. */
export function getLookGarments({ garmentIds }: Look, garments: Garment[]): Garment[] {
  return garmentIds.flatMap((id) => garments.find((garment) => garment.id === id) ?? []);
}
