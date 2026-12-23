import { StyleSheet, Text } from 'react-native';

import { colors, fonts } from '@/lib/theme';

/** Error or notice of a form. Screen readers announce it when it appears. */
export function FormMessage({ text }: { text: string | null }) {
  if (!text) return null;
  return (
    <Text role="alert" style={styles.message}>
      {text}
    </Text>
  );
}

const styles = StyleSheet.create({
  message: {
    padding: 12,
    borderRadius: 12,
    overflow: 'hidden',
    backgroundColor: colors.pink,
    fontFamily: fonts.body,
    fontSize: 15,
    lineHeight: 22,
    color: colors.wine,
  },
});
