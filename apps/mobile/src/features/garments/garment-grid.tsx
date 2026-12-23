import { Image, StyleSheet, Text, View } from 'react-native';

import { FRAME_ASPECT_RATIO } from '@/lib/photo/crop';
import { colors, fonts } from '@/lib/theme';

import type { GarmentSummary } from './garments';

export function GarmentGrid({ garments }: { garments: GarmentSummary[] }) {
  return (
    <View role="list" style={styles.grid}>
      {garments.map(({ id, name, thumbUrl }) => (
        <View key={id} role="listitem" style={styles.item}>
          {thumbUrl ? (
            <Image source={{ uri: thumbUrl }} alt={name} style={styles.photo} />
          ) : (
            <View style={styles.photo} />
          )}
          <Text numberOfLines={1} style={styles.name}>
            {name}
          </Text>
        </View>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  grid: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between', rowGap: 16 },
  item: { width: '48%', gap: 6 },
  photo: {
    width: '100%',
    aspectRatio: FRAME_ASPECT_RATIO,
    borderRadius: 16,
    backgroundColor: colors.pink,
  },
  name: { fontFamily: fonts.body, fontSize: 15, color: colors.wine },
});
