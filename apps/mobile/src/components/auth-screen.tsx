import type { PropsWithChildren } from 'react';
import { Image, ScrollView, StyleSheet, Text, useWindowDimensions, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { colors, fonts } from '@/lib/theme';

export function AuthScreen({ title, children }: PropsWithChildren<{ title: string }>) {
  // On short phones, a smaller logo keeps the whole form in view.
  const isShort = useWindowDimensions().height < 620;
  return (
    <SafeAreaView style={styles.screen}>
      <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
        <View style={styles.column}>
          <Image
            source={require('../../assets/logo.png')}
            role="img"
            aria-label="Placard"
            style={[styles.logo, isShort && styles.logoSmall]}
          />
          <Text role="heading" aria-level={1} style={styles.title}>
            {title}
          </Text>
          {children}
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.blush },
  content: { flexGrow: 1, justifyContent: 'center', padding: 24 },
  column: { width: '100%', maxWidth: 400, alignSelf: 'center', gap: 16 },
  logo: { width: 200, height: 125, alignSelf: 'center' },
  logoSmall: { width: 136, height: 85 },
  title: {
    marginBottom: 8,
    fontFamily: fonts.body,
    fontSize: 18,
    textAlign: 'center',
    color: colors.wine,
  },
});
