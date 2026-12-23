import { useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';

import { Button } from '@/components/button';
import { EmptyState } from '@/components/empty-state';
import { OptionGroup } from '@/components/option-group';
import type { Garment } from '@/features/garments/garments';
import { colors, fonts } from '@/lib/theme';

import { isSameOutfit, type SavedLook, useRecordLooks, useSaveLook } from './looks';
import {
  describeRequest,
  getUsualWeather,
  OCCASIONS,
  type OutfitRequest,
  WEATHERS,
} from './options';
import { OutfitCard } from './outfit-card';
import { buildOutfits, canBuildOutfit, type Outfit, OUTFITS_PER_ROUND } from './rules';

type Props = {
  garments: Garment[];
  today: string;
  /** Garment that has to be in every outfit. */
  fixed: Garment | undefined;
  onClearFixed: () => void;
  /** null when outfits can't be saved. */
  savedLooks: SavedLook[] | null;
};

export function OutfitBuilder({ garments, today, fixed, onClearFixed, savedLooks }: Props) {
  const [request, setRequest] = useState<OutfitRequest>({
    occasion: 'uni',
    weather: getUsualWeather(today),
    isRainy: false,
  });
  /** Every outfit shown for the request, oldest first. null while choosing it. */
  const [shown, setShown] = useState<Outfit<Garment>[] | null>(null);
  const [hasMore, setHasMore] = useState(true);
  const [lookIds, setLookIds] = useState<ReadonlyMap<Outfit<Garment>, string>>(new Map());
  const recordLooks = useRecordLooks();
  const fixedId = fixed?.id ?? null;

  if (!canBuildOutfit(garments, fixedId)) {
    return (
      <>
        <EmptyState
          icon="sparkles-outline"
          title="Faltan prendas"
          text={
            fixed
              ? `Para armar un outfit con «${fixed.title}» necesito al menos una prenda de arriba y una de abajo.`
              : 'Para armarte un outfit necesito al menos un vestido, o una prenda de arriba y una de abajo.'
          }
        />
        {fixed && (
          <Button label="Armar sin esa prenda" variant="secondary" onPress={onClearFixed} />
        )}
      </>
    );
  }

  function showMore(previous: Outfit<Garment>[]) {
    const outfits = buildOutfits(garments, request, { today, fixedId, shown: previous });
    setShown([...previous, ...outfits]);
    setHasMore(outfits.length === OUTFITS_PER_ROUND);
    if (savedLooks && outfits.length > 0) void record(outfits);
  }

  async function record(outfits: Outfit<Garment>[]) {
    try {
      const ids = await recordLooks.mutateAsync({
        request,
        outfits: outfits.map((outfit) => outfit.garments.map(({ id }) => id)),
      });
      setLookIds((current) => {
        const next = new Map(current);
        outfits.forEach((outfit, index) => next.set(outfit, ids[index]!));
        return next;
      });
    } catch {
      // The outfits are useful anyway. Saving one stores it again.
    }
  }

  if (!shown) {
    return (
      <View style={styles.form}>
        {fixed && (
          <View style={styles.fixed}>
            <Text style={styles.text}>Con «{fixed.title}»</Text>
            <Button label="Quitar" variant="link" onPress={onClearFixed} />
          </View>
        )}
        <OptionGroup
          label="¿Para qué?"
          options={OCCASIONS}
          selected={[request.occasion]}
          onToggle={(occasion) => setRequest({ ...request, occasion })}
        />
        <OptionGroup
          label="¿Cómo está el clima?"
          options={WEATHERS}
          selected={[request.weather]}
          onToggle={(weather) => setRequest({ ...request, weather })}
        />
        <OptionGroup
          label="¿Llueve?"
          options={[{ value: 'rain', label: 'Sí, llueve' }]}
          selected={request.isRainy ? ['rain'] : []}
          onToggle={() => setRequest({ ...request, isRainy: !request.isRainy })}
          multiple
        />
        <Button label="Armar outfits" onPress={() => showMore([])} />
      </View>
    );
  }

  return (
    <>
      <View style={styles.request}>
        <Text style={styles.text}>
          {describeRequest(request)}
          {fixed && ` · Con «${fixed.title}»`}
        </Text>
        <Button label="Cambiar" variant="link" onPress={() => setShown(null)} />
      </View>
      {shown.map((outfit, index) => (
        <SuggestedOutfit
          key={outfit.garments.map(({ id }) => id).join()}
          title={`Outfit ${index + 1}`}
          outfit={outfit}
          // The usage changes while the outfit is on screen.
          garments={outfit.garments.flatMap(
            ({ id }) => garments.find((garment) => garment.id === id) ?? [],
          )}
          today={today}
          request={request}
          savedLooks={savedLooks}
          lookId={lookIds.get(outfit)}
          isRecording={recordLooks.isPending && !lookIds.has(outfit)}
        />
      ))}
      {hasMore ? (
        <Button label="Armame otros" variant="secondary" onPress={() => showMore(shown)} />
      ) : (
        <Text role="status" style={styles.end}>
          Estos son todos los que puedo armar con lo que elegiste. Probá con otra ocasión o cargá
          más prendas.
        </Text>
      )}
    </>
  );
}

type SuggestedOutfitProps = {
  title: string;
  outfit: Outfit<Garment>;
  garments: Garment[];
  today: string;
  request: OutfitRequest;
  savedLooks: SavedLook[] | null;
  /** Missing until it is stored, or if that failed. */
  lookId: string | undefined;
  isRecording: boolean;
};

function SuggestedOutfit({
  title,
  outfit,
  garments,
  today,
  request,
  savedLooks,
  lookId,
  isRecording,
}: SuggestedOutfitProps) {
  const saveLook = useSaveLook();
  const garmentIds = garments.map(({ id }) => id);
  const saved = savedLooks?.find((look) => isSameOutfit(look.garmentIds, garmentIds));

  // Every garment was deleted while the outfit was on screen.
  if (garments.length === 0) return null;

  function toggle() {
    if (saved) saveLook.mutate({ id: saved.id, saved: false });
    else saveLook.mutate(lookId ? { id: lookId, saved: true } : { request, garmentIds });
  }

  return (
    <OutfitCard
      title={title}
      garments={garments}
      today={today}
      reason={outfit.reason}
      notes={outfit.notes}
      save={
        savedLooks
          ? {
              isSaved: saved !== undefined,
              isPending: saveLook.isPending || isRecording,
              isError: saveLook.isError,
              onToggle: toggle,
            }
          : undefined
      }
    />
  );
}

const styles = StyleSheet.create({
  form: { width: '100%', maxWidth: 400, gap: 20 },
  fixed: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingLeft: 16,
    borderRadius: 16,
    backgroundColor: colors.pink,
  },
  request: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  text: {
    flexShrink: 1,
    fontFamily: fonts.bodyStrong,
    fontSize: 15,
    lineHeight: 22,
    color: colors.wine,
  },
  end: {
    fontFamily: fonts.body,
    fontSize: 15,
    lineHeight: 22,
    textAlign: 'center',
    color: colors.wine,
  },
});
