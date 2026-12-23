import { router } from 'expo-router';
import { Image, Pressable, StyleSheet, Text, View } from 'react-native';

import { FRAME_ASPECT_RATIO } from '@/lib/photo/crop';
import { colors, fonts } from '@/lib/theme';

import type { Garment } from './garments';

export function GarmentGrid({ garments, today }: { garments: Garment[]; today: string }) {
  return (
    <View role="list" style={styles.grid}>
      {garments.map(({ id, title, thumbUrl, lastWornOn }) => {
        const isWornToday = lastWornOn === today;
        return (
          <View key={id} role="listitem" style={styles.item}>
            <Pressable
              role="link"
              aria-label={isWornToday ? `${title}, la usás hoy` : title}
              onPress={() => router.push({ pathname: '/garments/[id]', params: { id } })}
              style={({ pressed }) => [styles.card, pressed && styles.pressed]}
            >
              {thumbUrl ? (
                <Image source={{ uri: thumbUrl }} alt="" style={styles.photo} />
              ) : (
                <View style={styles.photo} />
              )}
              {isWornToday && <Text style={styles.badge}>Hoy</Text>}
              <Text numberOfLines={1} style={styles.name}>
                {title}
              </Text>
            </Pressable>
          </View>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  grid: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between', rowGap: 16 },
  item: { width: '48%' },
  card: { gap: 6 },
  pressed: { opacity: 0.7 },
  photo: {
    width: '100%',
    aspectRatio: FRAME_ASPECT_RATIO,
    borderRadius: 16,
    backgroundColor: colors.pink,
  },
  badge: {
    position: 'absolute',
    top: 8,
    left: 8,
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 12,
    overflow: 'hidden',
    backgroundColor: colors.cherry,
    fontFamily: fonts.bodyStrong,
    fontSize: 13,
    color: colors.white,
  },
  name: { fontFamily: fonts.body, fontSize: 15, color: colors.wine },
});
