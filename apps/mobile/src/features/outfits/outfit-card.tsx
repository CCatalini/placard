import { router } from 'expo-router';
import { Image, Pressable, StyleSheet, Text, View } from 'react-native';

import { Button } from '@/components/button';
import { FormMessage } from '@/components/form-message';
import type { Garment } from '@/features/garments/garments';
import { FRAME_ASPECT_RATIO } from '@/lib/photo/crop';
import { colors, fonts } from '@/lib/theme';

import { describeOutfitUsage, getHistory } from './history';
import { useSavedLooks } from './looks';
import { type LookSource, useWearOutfit } from './wear';

type ActionsProps = LookSource & {
  /** Tells screen readers which outfit it is. */
  title: string;
  garments: Garment[];
  today: string;
  /** Missing when outfits can't be saved. */
  save?: { isSaved: boolean; isPending: boolean; isError: boolean; onToggle: () => void };
  /** Missing when likes can't be stored. */
  like?: { isLiked: boolean; isPending: boolean; isError: boolean; onToggle: () => void };
};

type Props = ActionsProps & {
  reason?: string | null;
  notes?: string[];
};

/** The title is "Outfit 1", or what a saved one was for. */
export function OutfitCard({ reason, notes = [], ...actions }: Props) {
  const { title, garments, today } = actions;
  const { data: saved } = useSavedLooks();
  const usage = describeOutfitUsage(
    getHistory(
      saved?.worn ?? [],
      garments.map(({ id }) => id),
      today,
    ),
    today,
  );

  return (
    <View role="group" aria-label={title} style={styles.card}>
      <Text role="heading" aria-level={2} style={styles.title}>
        {title}
      </Text>
      <View style={styles.garments}>
        {garments.map(({ id, title: name, thumbUrl }) => (
          <Pressable
            key={id}
            role="link"
            aria-label={name}
            onPress={() => router.push({ pathname: '/garments/[id]', params: { id } })}
            style={({ pressed }) => [styles.garment, pressed && styles.pressed]}
          >
            {thumbUrl ? (
              <Image source={{ uri: thumbUrl }} alt="" style={styles.photo} />
            ) : (
              <View style={styles.photo} />
            )}
            <Text numberOfLines={2} style={styles.name}>
              {name}
            </Text>
          </Pressable>
        ))}
      </View>
      {usage && <Text style={styles.usage}>{usage}</Text>}
      {reason && <Text style={styles.text}>{reason}</Text>}
      {notes.map((note) => (
        <Text key={note} style={styles.text}>
          {note}
        </Text>
      ))}

      <OutfitActions {...actions} />
    </View>
  );
}

/** "Lo uso hoy", "Guardar" and "Me gusta" of an outfit. */
export function OutfitActions({ title, garments, today, save, like, ...source }: ActionsProps) {
  const wear = useWearOutfit(garments, today, source);
  return (
    <>
      <View style={styles.actions}>
        <View style={styles.action}>
          {wear.isWornToday && !wear.canUndo ? (
            <Text role="status" style={styles.worn}>
              Lo usás hoy
            </Text>
          ) : (
            <Button
              label={wear.canUndo ? 'Hoy no lo uso' : 'Lo uso hoy'}
              aria-label={`${wear.canUndo ? 'Hoy no lo uso' : 'Lo uso hoy'}: ${title}`}
              variant={wear.canUndo ? 'secondary' : 'primary'}
              isLoading={wear.isPending}
              onPress={wear.toggle}
            />
          )}
        </View>
        {save && (
          <View style={styles.action}>
            <Button
              label={save.isSaved ? 'Guardado ✓' : 'Guardar'}
              aria-label={`${save.isSaved ? 'Quitar de guardados' : 'Guardar'}: ${title}`}
              variant="secondary"
              isLoading={save.isPending}
              onPress={save.onToggle}
            />
          </View>
        )}
        {like && (
          <View style={styles.action}>
            <Button
              label={like.isLiked ? 'Me gusta ✓' : 'Me gusta'}
              aria-label={`${like.isLiked ? 'Ya no me gusta' : 'Me gusta'}: ${title}`}
              variant="secondary"
              isLoading={like.isPending}
              onPress={like.onToggle}
            />
          </View>
        )}
      </View>
      {(wear.isError || save?.isError || like?.isError) && (
        <FormMessage text="No pude guardar el cambio. Fijate la conexión y probá de nuevo." />
      )}
    </>
  );
}

const styles = StyleSheet.create({
  card: { gap: 12, padding: 16, borderRadius: 20, backgroundColor: colors.white },
  title: { fontFamily: fonts.title, fontSize: 20, color: colors.wine },
  garments: { flexDirection: 'row', flexWrap: 'wrap', gap: 10 },
  // Three per row, with room for the gaps.
  garment: { width: '30.5%', gap: 6 },
  pressed: { opacity: 0.7 },
  photo: {
    width: '100%',
    aspectRatio: FRAME_ASPECT_RATIO,
    borderRadius: 12,
    backgroundColor: colors.pink,
  },
  name: { fontFamily: fonts.body, fontSize: 13, lineHeight: 18, color: colors.wine },
  usage: { fontFamily: fonts.bodyStrong, fontSize: 15, lineHeight: 22, color: colors.cherry },
  text: { fontFamily: fonts.body, fontSize: 15, lineHeight: 22, color: colors.wine },
  // On narrow phones the buttons go one below the other.
  actions: { flexDirection: 'row', flexWrap: 'wrap', gap: 10 },
  action: { flexGrow: 1, flexBasis: 130, justifyContent: 'center' },
  worn: { fontFamily: fonts.bodyStrong, fontSize: 16, textAlign: 'center', color: colors.wine },
});
