import { router } from 'expo-router';
import { Image, Pressable, StyleSheet, Text, View } from 'react-native';

import { Button } from '@/components/button';
import { FormMessage } from '@/components/form-message';
import { type Garment, useWearOutfit } from '@/features/garments/garments';
import { FRAME_ASPECT_RATIO } from '@/lib/photo/crop';
import { colors, fonts } from '@/lib/theme';

type Props = {
  /** "Outfit 1", or what a saved one was for. */
  title: string;
  garments: Garment[];
  today: string;
  reason?: string | null;
  notes?: string[];
  /** Missing when outfits can't be saved. */
  save?: { isSaved: boolean; isPending: boolean; isError: boolean; onToggle: () => void };
  /** Missing when likes can't be stored. */
  like?: { isLiked: boolean; isPending: boolean; isError: boolean; onToggle: () => void };
};

export function OutfitCard({ title, garments, today, reason, notes = [], save, like }: Props) {
  const { wear, undo } = useWearOutfit(garments.map(({ id }) => id));
  const isWornToday = garments.every(({ lastWornOn }) => lastWornOn === today);
  const addedLogs = wear.data ?? [];
  const canUndo = isWornToday && addedLogs.length > 0;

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
      {reason && <Text style={styles.text}>{reason}</Text>}
      {notes.map((note) => (
        <Text key={note} style={styles.text}>
          {note}
        </Text>
      ))}

      <View style={styles.actions}>
        <View style={styles.action}>
          {isWornToday && !canUndo ? (
            <Text role="status" style={styles.worn}>
              Lo usás hoy
            </Text>
          ) : (
            <Button
              label={canUndo ? 'Hoy no lo uso' : 'Lo uso hoy'}
              aria-label={`${canUndo ? 'Hoy no lo uso' : 'Lo uso hoy'}: ${title}`}
              variant={canUndo ? 'secondary' : 'primary'}
              isLoading={wear.isPending || undo.isPending}
              onPress={() => (canUndo ? undo.mutate(addedLogs) : wear.mutate(today))}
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
      {(wear.isError || undo.isError || save?.isError || like?.isError) && (
        <FormMessage text="No pude guardar el cambio. Fijate la conexión y probá de nuevo." />
      )}
    </View>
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
  text: { fontFamily: fonts.body, fontSize: 15, lineHeight: 22, color: colors.wine },
  // On narrow phones the buttons go one below the other.
  actions: { flexDirection: 'row', flexWrap: 'wrap', gap: 10 },
  action: { flexGrow: 1, flexBasis: 130, justifyContent: 'center' },
  worn: { fontFamily: fonts.bodyStrong, fontSize: 16, textAlign: 'center', color: colors.wine },
});
