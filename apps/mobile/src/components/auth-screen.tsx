import type { PropsWithChildren } from 'react';
import { Image, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { colors, fonts } from '@/lib/theme';

export function AuthScreen({ title, children }: PropsWithChildren<{ title: string }>) {
  return (
    <SafeAreaView style={styles.screen}>
      <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
        <View style={styles.column}>
          <Image
            source={require('../../assets/logo.png')}
            role="img"
            aria-label="Placard"
            style={styles.logo}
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
  title: {
    marginBottom: 8,
    fontFamily: fonts.body,
    fontSize: 18,
    textAlign: 'center',
    color: colors.wine,
  },
});
