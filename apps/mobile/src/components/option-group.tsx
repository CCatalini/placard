import { Pressable, StyleSheet, Text, View } from 'react-native';

import { colors, fonts } from '@/lib/theme';

export type Option<T> = { value: T; label: string; swatch?: string };

type Props<T> = {
  label: string;
  options: readonly Option<T>[];
  selected: readonly T[];
  onToggle: (value: T) => void;
  /** Lets the user pick several options. */
  multiple?: boolean;
};

export function OptionGroup<T extends string | number>({
  label,
  options,
  selected,
  onToggle,
  multiple = false,
}: Props<T>) {
  return (
    <View role={multiple ? 'group' : 'radiogroup'} aria-label={label} style={styles.group}>
      <Text style={styles.label}>{label}</Text>
      <View style={styles.options}>
        {options.map((option) => {
          const isSelected = selected.includes(option.value);
          return (
            <Pressable
              key={option.value}
              role={multiple ? 'checkbox' : 'radio'}
              aria-checked={isSelected}
              aria-label={option.label}
              onPress={() => onToggle(option.value)}
              style={[styles.option, isSelected && styles.selected]}
            >
              {option.swatch && (
                <View style={[styles.swatch, { backgroundColor: option.swatch }]} />
              )}
              <Text style={[styles.optionLabel, isSelected && styles.selectedLabel]}>
                {option.label}
              </Text>
            </Pressable>
          );
        })}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  group: { gap: 8 },
  label: { fontFamily: fonts.bodyStrong, fontSize: 14, color: colors.wine },
  options: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  option: {
    minHeight: 44,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingHorizontal: 14,
    borderWidth: 1,
    borderColor: colors.pink,
    borderRadius: 22,
    backgroundColor: colors.white,
  },
  selected: { borderColor: colors.cherry, backgroundColor: colors.cherry },
  swatch: {
    width: 18,
    height: 18,
    borderWidth: 1,
    borderColor: colors.pink,
    borderRadius: 9,
  },
  optionLabel: { fontFamily: fonts.body, fontSize: 15, color: colors.wine },
  selectedLabel: { color: colors.white },
});
