import Ionicons from '@expo/vector-icons/Ionicons';
import { router } from 'expo-router';
import { type ComponentProps, type ReactNode, useState } from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { Button } from '@/components/button';
import { FormMessage } from '@/components/form-message';
import { UsageChoice } from '@/features/account/usage-choice';
import { savePreferences } from '@/features/auth/preferences';
import { useSession } from '@/features/auth/session';
import { useAuthAction } from '@/features/auth/use-auth-action';
import { POLICY_VERSION } from '@/features/privacy/policy';
import { PrivacyNote } from '@/features/privacy/privacy-note';
import { isUsageMeasured, track } from '@/lib/analytics';
import { getInstallTarget } from '@/lib/install';
import { colors, fonts } from '@/lib/theme';

type IconName = ComponentProps<typeof Ionicons>['name'];

const FEATURES: { icon: IconName; title: string; text: string }[] = [
  {
    icon: 'camera-outline',
    title: 'Cargá tu ropa con fotos',
    text: 'Una foto por prenda. El fondo lo saco yo.',
  },
  {
    icon: 'sparkles-outline',
    title: 'Pedime outfits',
    text: 'Los armo con lo que ya tenés, según el plan y el clima.',
  },
  {
    icon: 'stats-chart-outline',
    title: 'Descubrí qué no usás',
    text: 'Tocá «Lo uso hoy» y te muestro lo que tenés olvidado.',
  },
];

const INSTALL_STEPS = {
  iphone: [
    'En Safari, tocá Compartir: el cuadrado con la flecha. Si no lo ves, está en los tres puntitos.',
    'Elegí «Agregar a inicio» y confirmá.',
    'Abrí Placard desde el ícono nuevo. La primera vez te pide entrar de nuevo.',
  ],
  android: [
    'En Chrome, tocá los tres puntitos de arriba.',
    'Elegí «Agregar a la pantalla principal» o «Instalar app».',
    'Abrí Placard desde el ícono nuevo.',
  ],
};

type Step = 'features' | 'install' | 'privacy';

/** What someone sees once, the first time she enters. */
export default function WelcomeScreen() {
  const { session } = useSession();
  const [installTarget] = useState(getInstallTarget);
  const steps: Step[] = installTarget
    ? ['features', 'install', 'privacy']
    : ['features', 'privacy'];
  const [index, setIndex] = useState(0);
  const step = steps[index]!;
  const next = () => setIndex(index + 1);

  const fullName = session?.user.user_metadata.full_name as string | undefined;
  const name = fullName?.trim().split(/\s+/)[0];

  return (
    <SafeAreaView style={styles.screen}>
      {/* The key takes every step back to the top. */}
      <ScrollView key={step} contentContainerStyle={styles.content}>
        <Text style={styles.progress}>{`Paso ${index + 1} de ${steps.length}`}</Text>
        {step === 'features' && (
          <>
            <Title text={name ? `¡Hola, ${name}!` : '¡Hola!'} />
            <Text style={styles.text}>Ya tenés con qué. Te ayudo a verlo:</Text>
            {FEATURES.map((feature) => (
              <Row
                key={feature.title}
                mark={<Ionicons name={feature.icon} size={22} color={colors.cherry} aria-hidden />}
              >
                <Text style={styles.strong}>{feature.title}</Text>
                <Text style={styles.text}>{feature.text}</Text>
              </Row>
            ))}
            <Actions>
              <Button label="Seguir" onPress={next} />
            </Actions>
          </>
        )}
        {step === 'install' && installTarget && (
          <>
            <Title text="Tenela a mano" />
            <Text style={styles.text}>
              Guardala en tu pantalla de inicio y se abre como cualquier app.
            </Text>
            {INSTALL_STEPS[installTarget].map((text, position) => (
              <Row key={text} mark={<Text style={styles.strong}>{position + 1}</Text>}>
                <Text style={styles.text}>{text}</Text>
              </Row>
            ))}
            <Actions>
              <Button label="Seguir" onPress={next} />
            </Actions>
          </>
        )}
        {step === 'privacy' && <PrivacyStep />}
        {index > 0 && <Button label="Volver" variant="link" onPress={() => setIndex(index - 1)} />}
      </ScrollView>
    </SafeAreaView>
  );
}

function PrivacyStep() {
  const [sharesUsage, setSharesUsage] = useState<boolean | null>(null);
  const { isPending, error, setError, run } = useAuthAction();
  const asksUsage = isUsageMeasured();

  const finish = (addGarment: boolean) => {
    if (asksUsage && sharesUsage === null) return setError('Elegí si compartís cómo usás la app.');
    return run(async () => {
      await savePreferences({
        welcomed_at: new Date().toISOString(),
        privacy_version: POLICY_VERSION,
        ...(sharesUsage !== null && { shares_usage: sharesUsage }),
      });
      track('welcome_finished', {});
      // The app opens by itself once this is saved.
      if (addGarment) router.push('/garments/new');
    });
  };

  return (
    <>
      <Title text="Tu placard es tuyo" />
      <Row
        mark={<Ionicons name="lock-closed-outline" size={22} color={colors.cherry} aria-hidden />}
      >
        <Text style={styles.text}>Tus prendas y tus fotos las ves solo vos dentro de la app.</Text>
      </Row>
      <Row mark={<Ionicons name="trash-outline" size={22} color={colors.cherry} aria-hidden />}>
        <Text style={styles.text}>Podés borrar todo cuando quieras.</Text>
      </Row>
      {asksUsage && (
        <UsageChoice
          value={sharesUsage}
          onChange={(value) => {
            setSharesUsage(value);
            setError(null);
          }}
        />
      )}
      <PrivacyNote />
      <Actions>
        <FormMessage text={error} />
        <Button
          label="Sumar mi primera prenda"
          isLoading={isPending}
          onPress={() => finish(true)}
        />
        <Button
          label="Primero quiero mirar"
          variant="secondary"
          disabled={isPending}
          onPress={() => finish(false)}
        />
      </Actions>
    </>
  );
}

function Title({ text }: { text: string }) {
  return (
    <Text role="heading" aria-level={1} style={styles.title}>
      {text}
    </Text>
  );
}

function Row({ mark, children }: { mark: ReactNode; children: ReactNode }) {
  return (
    <View style={styles.row}>
      <View style={styles.mark}>{mark}</View>
      <View style={styles.rowText}>{children}</View>
    </View>
  );
}

function Actions({ children }: { children: ReactNode }) {
  return <View style={styles.actions}>{children}</View>;
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.blush },
  content: {
    flexGrow: 1,
    width: '100%',
    maxWidth: 448,
    alignSelf: 'center',
    gap: 20,
    padding: 24,
  },
  progress: { fontFamily: fonts.bodyStrong, fontSize: 14, color: colors.cherry },
  title: { fontFamily: fonts.title, fontSize: 32, color: colors.wine },
  text: { fontFamily: fonts.body, fontSize: 16, lineHeight: 24, color: colors.wine },
  strong: { fontFamily: fonts.bodyStrong, fontSize: 16, lineHeight: 24, color: colors.wine },
  row: { flexDirection: 'row', alignItems: 'center', gap: 16 },
  mark: {
    width: 44,
    height: 44,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 22,
    backgroundColor: colors.pink,
  },
  rowText: { flex: 1 },
  actions: { gap: 12, marginTop: 'auto', paddingTop: 8 },
});
