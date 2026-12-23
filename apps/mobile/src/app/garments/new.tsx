import { brandColors } from '@placard/shared';
import * as ImagePicker from 'expo-image-picker';
import { useEffect, useState } from 'react';
import {
  Image,
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  useWindowDimensions,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { PhotoFramer } from '@/components/photo-framer';
import { PrimaryButton } from '@/components/primary-button';
import {
  FRAME_ASPECT_RATIO,
  type Framing,
  getCropRect,
  INITIAL_FRAMING,
  type Size,
} from '@/lib/photo/crop';
import { processPhoto } from '@/lib/photo/process-photo';
import type { QualityIssue } from '@/lib/photo/quality';

const TIPS = [
  'Una sola prenda, estirada o colgada.',
  'Con luz de día, cerca de una ventana.',
  'Sobre un fondo liso, que se vea entera.',
];

const ISSUE_MESSAGES: Record<QualityIssue, string> = {
  blurry: 'Salió un poco movida o fuera de foco. Apoyá bien el celu y probá de nuevo.',
  dark: 'Quedó oscura. Acercate a una ventana o prendé la luz.',
  overexposed: 'Tiene demasiada luz y se pierden los detalles. Probá sin sol directo.',
};

type Source = { uri: string; size: Size };
type Result = { previewUri: string; issues: QualityIssue[] };

type Step =
  | { name: 'guide' }
  | { name: 'framing'; source: Source }
  | { name: 'review'; source: Source; result: Result }
  | { name: 'done'; result: Result };

// First part of adding a garment: its photo. Saving it needs the login and
// the details form, which come next (see uploadGarmentPhoto).
export default function NewGarmentScreen() {
  const window = useWindowDimensions();
  const [step, setStep] = useState<Step>({ name: 'guide' });
  const [framing, setFraming] = useState<Framing>(INITIAL_FRAMING);
  const [isProcessing, setIsProcessing] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const sourceUri = 'source' in step ? step.source.uri : null;
  const previewUri = 'result' in step ? step.result.previewUri : null;
  useObjectUrlCleanup(sourceUri);
  useObjectUrlCleanup(previewUri);

  // Leaves room for the title and the buttons on small phones.
  const frameWidth = Math.round(
    Math.min(window.width - 48, 360, Math.max(180, (window.height - 340) * FRAME_ASPECT_RATIO)),
  );
  const frame = { width: frameWidth, height: Math.round(frameWidth / FRAME_ASPECT_RATIO) };

  // Browsers only open the camera or the gallery directly from a tap.
  async function pickPhoto(from: 'camera' | 'library') {
    setError(null);
    try {
      const picked =
        from === 'camera'
          ? await ImagePicker.launchCameraAsync({ cameraType: ImagePicker.CameraType.back })
          : await ImagePicker.launchImageLibraryAsync();
      const asset = picked.assets?.[0];
      if (!asset) return;
      if (!asset.width || !asset.height) throw new Error('The browser cannot read this photo');
      setFraming(INITIAL_FRAMING);
      setStep({
        name: 'framing',
        source: { uri: asset.uri, size: { width: asset.width, height: asset.height } },
      });
    } catch {
      setError('No pude abrir esa foto. Probá con otra o sacá una nueva.');
    }
  }

  async function confirmFraming(source: Source) {
    setError(null);
    setIsProcessing(true);
    try {
      const { photo, issues } = await processPhoto(
        source.uri,
        getCropRect(framing, source.size, frame),
      );
      const result = { previewUri: URL.createObjectURL(photo), issues };
      setStep(issues.length > 0 ? { name: 'review', source, result } : { name: 'done', result });
    } catch {
      setError('No pude preparar la foto. Probá con otra.');
    } finally {
      setIsProcessing(false);
    }
  }

  if (Platform.OS !== 'web') {
    return (
      <SafeAreaView style={[styles.screen, styles.centered]}>
        <Text style={styles.text}>Por ahora, las fotos se cargan desde la versión web.</Text>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={styles.screen}>
      <ScrollView contentContainerStyle={styles.content}>
        {step.name === 'guide' && (
          <>
            <Text style={styles.title}>Sumá una prenda</Text>
            <Image
              source={require('../../../assets/photo-guide.png')}
              accessibilityLabel="Ejemplo: una remera estirada, entera y centrada en el marco"
              style={styles.example}
            />
            <View style={styles.tips}>
              {TIPS.map((tip) => (
                <Text key={tip} style={styles.text}>
                  {`•  ${tip}`}
                </Text>
              ))}
            </View>
            <View style={styles.actions}>
              <PrimaryButton label="Sacar foto" onPress={() => pickPhoto('camera')} />
              <PrimaryButton
                label="Elegir de la galería"
                variant="outlined"
                onPress={() => pickPhoto('library')}
              />
            </View>
          </>
        )}

        {step.name === 'framing' && (
          <>
            <Text style={styles.title}>Acomodala en el marco</Text>
            <Text style={styles.text}>Movela con un dedo y agrandala con dos.</Text>
            <PhotoFramer
              uri={step.source.uri}
              image={step.source.size}
              frame={frame}
              framing={framing}
              onChange={setFraming}
            />
            <View style={styles.actions}>
              <PrimaryButton
                label={isProcessing ? 'Preparando…' : 'Listo'}
                disabled={isProcessing}
                onPress={() => confirmFraming(step.source)}
              />
              <PrimaryButton
                label="Cambiar foto"
                variant="outlined"
                disabled={isProcessing}
                onPress={() => setStep({ name: 'guide' })}
              />
            </View>
          </>
        )}

        {step.name === 'review' && (
          <>
            <Text style={styles.title}>¿La sacamos de nuevo?</Text>
            <Image
              source={{ uri: step.result.previewUri }}
              accessibilityLabel="Tu foto"
              style={[styles.preview, frame]}
            />
            <View style={styles.warning}>
              {step.result.issues.map((issue) => (
                <Text key={issue} style={styles.text}>
                  {ISSUE_MESSAGES[issue]}
                </Text>
              ))}
            </View>
            <View style={styles.actions}>
              <PrimaryButton label="Sacar otra" onPress={() => pickPhoto('camera')} />
              <PrimaryButton
                label="Usar igual"
                variant="outlined"
                onPress={() => setStep({ name: 'done', result: step.result })}
              />
            </View>
          </>
        )}

        {step.name === 'done' && (
          <>
            <Text style={styles.title}>Tu foto quedó lista</Text>
            <Image
              source={{ uri: step.result.previewUri }}
              accessibilityLabel="Tu foto, como se va a ver en el placard"
              style={[styles.preview, frame]}
            />
            <Text style={styles.text}>
              Es una prueba: todavía no se guarda. Falta poder entrar con tu cuenta.
            </Text>
            <View style={styles.actions}>
              <PrimaryButton label="Probar con otra" onPress={() => setStep({ name: 'guide' })} />
            </View>
          </>
        )}

        {error && (
          <Text accessibilityRole="alert" style={[styles.text, styles.error]}>
            {error}
          </Text>
        )}
      </ScrollView>
    </SafeAreaView>
  );
}

/** Frees the memory of a photo once the screen stops using it. */
function useObjectUrlCleanup(uri: string | null) {
  useEffect(() => {
    if (!uri) return;
    return () => URL.revokeObjectURL(uri);
  }, [uri]);
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: brandColors.blush },
  centered: { alignItems: 'center', justifyContent: 'center', padding: 24 },
  content: { flexGrow: 1, alignItems: 'center', gap: 16, padding: 24 },
  title: { fontSize: 28, fontWeight: '700', textAlign: 'center', color: brandColors.wine },
  text: { fontSize: 16, lineHeight: 23, color: brandColors.wine },
  example: { width: 180, height: 240, borderRadius: 20 },
  tips: { gap: 6 },
  preview: { borderRadius: 20 },
  warning: {
    maxWidth: 360,
    gap: 8,
    padding: 16,
    borderRadius: 16,
    backgroundColor: brandColors.pink,
  },
  actions: { width: '100%', maxWidth: 360, gap: 12, marginTop: 'auto' },
  error: { textAlign: 'center', color: brandColors.cherry },
});
