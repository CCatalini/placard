import { router } from 'expo-router';
import { StyleSheet, Text } from 'react-native';

import { colors, fonts } from '@/lib/theme';

export function PrivacyNote() {
  return (
    <Text style={styles.text}>
      Placard es para mayores de 18. Al seguir, aceptás la{' '}
      <Text role="link" style={styles.link} onPress={() => router.push('/privacy')}>
        política de privacidad
      </Text>
      .
    </Text>
  );
}

const styles = StyleSheet.create({
  text: { fontFamily: fonts.body, fontSize: 14, lineHeight: 21, color: colors.wine },
  link: {
    fontFamily: fonts.bodyStrong,
    color: colors.cherry,
    textDecorationLine: 'underline',
  },
});
