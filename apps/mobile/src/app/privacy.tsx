import { router } from 'expo-router';
import { StyleSheet, Text, View } from 'react-native';

import { StackScreen } from '@/components/stack-screen';
import { IS_POLICY_DRAFT, POLICY, POLICY_VERSION } from '@/features/privacy/policy';
import { colors, fonts } from '@/lib/theme';

export default function PrivacyScreen() {
  // Opened from its own address, there is no screen to go back to.
  const goBack = () => (router.canGoBack() ? router.back() : router.replace('/'));
  return (
    <StackScreen onBack={goBack}>
      <Text role="heading" aria-level={1} style={styles.title}>
        Política de privacidad
      </Text>
      {IS_POLICY_DRAFT && (
        <Text style={styles.draft}>
          Borrador. Todavía lo estamos revisando, así que puede cambiar.
        </Text>
      )}
      <Text
        style={styles.text}
      >{`Versión del ${POLICY_VERSION.split('-').reverse().join('/')}`}</Text>
      {POLICY.map(({ title, paragraphs = [], items = [] }) => (
        <View key={title} style={styles.section}>
          <Text role="heading" aria-level={2} style={styles.subtitle}>
            {title}
          </Text>
          {items.map((item) => (
            <View key={item} style={styles.item}>
              <Text style={styles.text}>•</Text>
              <Text style={[styles.text, styles.itemText]}>{item}</Text>
            </View>
          ))}
          {paragraphs.map((paragraph) => (
            <Text key={paragraph} style={styles.text}>
              {paragraph}
            </Text>
          ))}
        </View>
      ))}
    </StackScreen>
  );
}

const styles = StyleSheet.create({
  title: { fontFamily: fonts.title, fontSize: 28, color: colors.wine },
  draft: {
    padding: 12,
    borderRadius: 12,
    overflow: 'hidden',
    backgroundColor: colors.pink,
    fontFamily: fonts.bodyStrong,
    fontSize: 15,
    lineHeight: 22,
    color: colors.wine,
  },
  section: { gap: 8, marginTop: 8 },
  subtitle: { fontFamily: fonts.title, fontSize: 20, color: colors.wine },
  text: { fontFamily: fonts.body, fontSize: 16, lineHeight: 24, color: colors.wine },
  item: { flexDirection: 'row', gap: 8 },
  itemText: { flex: 1 },
});
