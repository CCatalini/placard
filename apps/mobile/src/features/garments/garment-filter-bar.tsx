import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';

import { TextField } from '@/components/text-field';
import { colors, fonts } from '@/lib/theme';

import type { GarmentFilters } from './filters';
import { CATEGORIES } from './options';

type Props = {
  filters: GarmentFilters;
  onChange: (filters: GarmentFilters) => void;
  /** Forgotten garments in the whole wardrobe. */
  forgottenCount: number;
};

export function GarmentFilterBar({ filters, onChange, forgottenCount }: Props) {
  return (
    <View style={styles.bar}>
      <TextField
        label="Buscar"
        placeholder="Por nombre o color"
        value={filters.search}
        onChangeText={(search) => onChange({ ...filters, search })}
        inputMode="search"
      />
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        style={styles.chips}
        contentContainerStyle={styles.chipsContent}
      >
        <Chip
          label={`Olvidadas (${forgottenCount})`}
          isActive={filters.onlyForgotten}
          onPress={() => onChange({ ...filters, onlyForgotten: !filters.onlyForgotten })}
        />
        <View style={styles.divider} />
        {CATEGORIES.map(({ value, label }) => {
          const isActive = filters.category === value;
          return (
            <Chip
              key={value}
              label={label}
              isActive={isActive}
              onPress={() => onChange({ ...filters, category: isActive ? null : value })}
            />
          );
        })}
      </ScrollView>
      {filters.onlyForgotten && (
        <Text style={styles.hint}>Las que nunca usaste o llevan más de 45 días guardadas.</Text>
      )}
    </View>
  );
}

function Chip({
  label,
  isActive,
  onPress,
}: {
  label: string;
  isActive: boolean;
  onPress: () => void;
}) {
  return (
    <Pressable
      role="button"
      aria-pressed={isActive}
      onPress={onPress}
      style={[styles.chip, isActive && styles.active]}
    >
      <Text style={[styles.chipLabel, isActive && styles.activeLabel]}>{label}</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  bar: { gap: 12 },
  // Reaches the edges of the screen, so it shows that there is more to scroll.
  chips: { flexGrow: 0, marginHorizontal: -24 },
  chipsContent: { alignItems: 'center', gap: 8, paddingHorizontal: 24 },
  chip: {
    minHeight: 44,
    justifyContent: 'center',
    paddingHorizontal: 14,
    borderWidth: 1,
    borderColor: colors.pink,
    borderRadius: 22,
    backgroundColor: colors.white,
  },
  active: { borderColor: colors.cherry, backgroundColor: colors.cherry },
  chipLabel: { fontFamily: fonts.body, fontSize: 15, color: colors.wine },
  activeLabel: { color: colors.white },
  divider: { width: 1, height: 24, backgroundColor: colors.pink },
  hint: { fontFamily: fonts.body, fontSize: 14, color: colors.wine },
});
