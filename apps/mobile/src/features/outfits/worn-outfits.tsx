import { useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';

import { Button } from '@/components/button';
import { EmptyState } from '@/components/empty-state';
import { type Option, OptionGroup } from '@/components/option-group';
import type { Garment } from '@/features/garments/garments';
import { FORMALITIES } from '@/features/garments/options';
import { colors, fonts } from '@/lib/theme';

import { getHabits, MIN_WEARS_FOR_HABITS, sortWorn, type WornOrder } from './history';
import type { SavedLooks } from './looks';
import { OCCASIONS } from './options';
import { getLookGarments, StoredOutfit } from './stored-outfit';

const ORDERS: readonly Option<WornOrder>[] = [
  { value: 'most', label: 'Más usados' },
  { value: 'longest-ago', label: 'Hace más que no los uso' },
];

type Props = SavedLooks & {
  garments: Garment[];
  today: string;
  /** Opens the builder with that garment. */
  onBuildWith: (garmentId: string) => void;
};

export function WornOutfits({ worn, canLike, garments, today, onBuildWith }: Props) {
  const [order, setOrder] = useState<WornOrder>('most');
  const visible = worn.filter((look) => getLookGarments(look, garments).length > 0);
  if (visible.length === 0) {
    return (
      <EmptyState
        icon="repeat-outline"
        title="Todavía no usaste ninguno"
        text="Cuando te pongas un outfit, tocá «Lo uso hoy». Acá vas a ver cuáles usás más, para volver a elegirlos."
      />
    );
  }
  return (
    <>
      <HabitsCard worn={visible} garments={garments} onBuildWith={onBuildWith} />
      <OptionGroup label="Ordenar por" options={ORDERS} selected={[order]} onToggle={setOrder} />
      {sortWorn(visible, order).map((look) => (
        <StoredOutfit
          key={look.id}
          look={look}
          canLike={canLike}
          garments={garments}
          today={today}
        />
      ))}
    </>
  );
}

function HabitsCard({
  worn,
  garments,
  onBuildWith,
}: Pick<Props, 'worn' | 'garments' | 'onBuildWith'>) {
  const habits = getHabits(worn, garments);
  const rows = habits
    ? [
        habits.garment && { label: 'Prenda', ...habits.garment, value: habits.garment.value.title },
        habits.colors && {
          label: 'Colores',
          ...habits.colors,
          value: `${habits.colors.value[0]} y ${habits.colors.value[1].toLowerCase()}`,
        },
        habits.occasion && {
          label: 'Ocasión',
          ...habits.occasion,
          value: OCCASIONS.find(({ value }) => value === habits.occasion!.value)!.label,
        },
        habits.formality && {
          label: 'Estilo',
          ...habits.formality,
          value: FORMALITIES.find(({ value }) => value === habits.formality!.value)!.label,
        },
      ].filter((row) => row !== null)
    : [];
  const garment = habits?.garment?.value;

  return (
    <View role="group" aria-label="Lo que más repetís" style={styles.card}>
      <Text role="heading" aria-level={2} style={styles.title}>
        Lo que más repetís
      </Text>
      {!habits && (
        <Text style={styles.text}>
          Lo vas a ver cuando marques «Lo uso hoy» en tus outfits al menos {MIN_WEARS_FOR_HABITS}{' '}
          veces.
        </Text>
      )}
      {habits && rows.length === 0 && (
        <Text style={styles.text}>Por ahora no repetís nada: cada outfit fue distinto.</Text>
      )}
      {rows.map(({ label, value, count }) => (
        <View key={label} style={styles.row}>
          <Text style={styles.label}>{label}</Text>
          <Text style={styles.value}>{value}</Text>
          <Text style={styles.text}>
            {count} de {habits!.total}
          </Text>
        </View>
      ))}
      {garment && (
        <Button
          label="Armar otro con esa prenda"
          aria-label={`Armar otro outfit con «${garment.title}»`}
          variant="secondary"
          onPress={() => onBuildWith(garment.id)}
        />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  card: { gap: 12, padding: 16, borderRadius: 20, backgroundColor: colors.white },
  title: { fontFamily: fonts.title, fontSize: 20, color: colors.wine },
  row: { flexDirection: 'row', alignItems: 'baseline', gap: 10 },
  label: { width: 70, fontFamily: fonts.body, fontSize: 14, color: colors.wine },
  value: {
    flex: 1,
    fontFamily: fonts.bodyStrong,
    fontSize: 15,
    lineHeight: 22,
    color: colors.wine,
  },
  text: { fontFamily: fonts.body, fontSize: 15, lineHeight: 22, color: colors.wine },
});
