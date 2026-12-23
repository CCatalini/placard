import { router } from 'expo-router';
import { type PropsWithChildren, useState } from 'react';
import { Image, Pressable, StyleSheet, Text, View } from 'react-native';

import { Button } from '@/components/button';
import { FRAME_ASPECT_RATIO } from '@/lib/photo/crop';
import { colors, fonts } from '@/lib/theme';

import type { Garment } from './garments';
import { CATEGORIES } from './options';
import { RECENT_DAYS, type Rotation, summarizeWardrobe, toPercent } from './summary';
import { describeUsage } from './usage';

const FORGOTTEN_PREVIEW = 5;

export function WardrobeSummary({ garments, today }: { garments: Garment[]; today: string }) {
  const { recent, byCategory, forgotten } = summarizeWardrobe(garments, today);

  return (
    <>
      <View style={styles.card}>
        <Text style={styles.percent}>{toPercent(recent)}%</Text>
        <Text style={styles.text}>
          de tu placard en uso: {recent.worn} de {recent.total}{' '}
          {recent.total === 1 ? 'prenda' : 'prendas'} en los últimos {RECENT_DAYS} días.
        </Text>
        <Bar rotation={recent} />
      </View>

      <View style={styles.tiles}>
        <Tile value={garments.length} label={garments.length === 1 ? 'Prenda' : 'Prendas'} />
        <Tile value={forgotten.length} label={forgotten.length === 1 ? 'Olvidada' : 'Olvidadas'} />
      </View>

      <Section title="Cuánto usás de cada tipo">
        <Text style={styles.hint}>Prendas que usaste en los últimos {RECENT_DAYS} días.</Text>
        {CATEGORIES.map(({ value, label }) => {
          const rotation = byCategory.get(value);
          return rotation && <CategoryRow key={value} label={label} rotation={rotation} />;
        })}
      </Section>

      <Section title="Para volver a usar">
        <ForgottenList garments={forgotten} today={today} />
      </Section>
    </>
  );
}

function Section({ title, children }: PropsWithChildren<{ title: string }>) {
  return (
    <View style={styles.card}>
      <Text role="heading" aria-level={2} style={styles.sectionTitle}>
        {title}
      </Text>
      {children}
    </View>
  );
}

function Tile({ value, label }: { value: number; label: string }) {
  return (
    <View style={[styles.card, styles.tile]}>
      <Text style={styles.tileValue}>{value}</Text>
      <Text style={styles.text}>{label}</Text>
    </View>
  );
}

function CategoryRow({ label, rotation }: { label: string; rotation: Rotation }) {
  return (
    <View style={styles.category}>
      <View style={styles.categoryText}>
        <Text style={styles.strong}>{label}</Text>
        <Text style={styles.text}>
          {rotation.worn} de {rotation.total}
        </Text>
      </View>
      <Bar rotation={rotation} />
    </View>
  );
}

/** The text beside it says the same, so screen readers skip it. */
function Bar({ rotation }: { rotation: Rotation }) {
  return (
    <View aria-hidden style={styles.track}>
      <View style={[styles.fill, { width: `${toPercent(rotation)}%` }]} />
    </View>
  );
}

function ForgottenList({ garments, today }: { garments: Garment[]; today: string }) {
  const [isExpanded, setIsExpanded] = useState(false);

  if (garments.length === 0) {
    return <Text style={styles.text}>No tenés ninguna olvidada. ¡Qué bien lo estás usando!</Text>;
  }
  return (
    <>
      <View role="list">
        {(isExpanded ? garments : garments.slice(0, FORGOTTEN_PREVIEW)).map((garment) => (
          <View key={garment.id} role="listitem">
            <Pressable
              role="link"
              onPress={() =>
                router.push({ pathname: '/garments/[id]', params: { id: garment.id } })
              }
              style={({ pressed }) => [styles.garment, pressed && styles.pressed]}
            >
              {garment.thumbUrl ? (
                <Image source={{ uri: garment.thumbUrl }} alt="" style={styles.photo} />
              ) : (
                <View style={styles.photo} />
              )}
              <View style={styles.garmentText}>
                <Text numberOfLines={1} style={styles.strong}>
                  {garment.title}
                </Text>
                <Text style={styles.hint}>{describeUsage(garment, today)}</Text>
              </View>
            </Pressable>
          </View>
        ))}
      </View>
      {garments.length > FORGOTTEN_PREVIEW && (
        <Button
          label={isExpanded ? 'Ver menos' : `Ver las ${garments.length}`}
          variant="link"
          onPress={() => setIsExpanded(!isExpanded)}
        />
      )}
    </>
  );
}

const styles = StyleSheet.create({
  card: { gap: 12, padding: 16, borderRadius: 16, backgroundColor: colors.white },
  percent: { fontFamily: fonts.bodyStrong, fontSize: 48, lineHeight: 56, color: colors.wine },
  tiles: { flexDirection: 'row', gap: 16 },
  tile: { flex: 1, gap: 4 },
  tileValue: { fontFamily: fonts.bodyStrong, fontSize: 28, color: colors.wine },
  sectionTitle: { fontFamily: fonts.title, fontSize: 22, color: colors.wine },
  text: { fontFamily: fonts.body, fontSize: 15, lineHeight: 22, color: colors.wine },
  strong: { fontFamily: fonts.bodyStrong, fontSize: 15, lineHeight: 22, color: colors.wine },
  hint: { fontFamily: fonts.body, fontSize: 14, lineHeight: 20, color: colors.wine },
  category: { gap: 6 },
  categoryText: { flexDirection: 'row', justifyContent: 'space-between', gap: 16 },
  track: { height: 8, borderRadius: 4, overflow: 'hidden', backgroundColor: colors.pink },
  fill: { height: '100%', borderRadius: 4, backgroundColor: colors.cherry },
  garment: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 8 },
  pressed: { opacity: 0.7 },
  photo: {
    width: 56,
    aspectRatio: FRAME_ASPECT_RATIO,
    borderRadius: 10,
    backgroundColor: colors.pink,
  },
  garmentText: { flex: 1 },
});
