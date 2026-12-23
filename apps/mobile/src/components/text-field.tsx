import { StyleSheet, Text, TextInput, View, type TextInputProps } from 'react-native';

import { colors, fonts } from '@/lib/theme';

type Props = Omit<TextInputProps, 'style'> & { label: string };

export function TextField({ label, ...inputProps }: Props) {
  return (
    <View style={styles.field}>
      <Text style={styles.label}>{label}</Text>
      <TextInput
        aria-label={label}
        autoCorrect={false}
        spellCheck={false}
        {...inputProps}
        style={styles.input}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  field: { gap: 6 },
  label: { fontFamily: fonts.bodyStrong, fontSize: 14, color: colors.wine },
  input: {
    height: 48,
    paddingHorizontal: 16,
    borderWidth: 1,
    borderColor: colors.pink,
    borderRadius: 12,
    backgroundColor: colors.white,
    fontFamily: fonts.body,
    // Below 16 px, Safari on iPhone zooms the page when the field gets focus.
    fontSize: 16,
    color: colors.wine,
  },
});
