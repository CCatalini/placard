import * as ImagePicker from 'expo-image-picker';
import { router } from 'expo-router';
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

import { Button } from '@/components/button';
import { FormMessage } from '@/components/form-message';
import { PhotoFramer } from '@/components/photo-framer';
import { useSession } from '@/features/auth/session';
import { GarmentDetailsForm } from '@/features/garments/garment-details-form';
import { useCreateGarment } from '@/features/garments/garments';
import {
  FRAME_ASPECT_RATIO,
  type Framing,
  getCropRect,
  INITIAL_FRAMING,
  type Size,
} from '@/lib/photo/crop';
import { preloadPhotoChecks, processPhoto } from '@/lib/photo/process-photo';
import type { PhotoIssue } from '@/lib/photo/quality';
import type { ProcessedPhoto } from '@/lib/photo/types';
import { colors, fonts } from '@/lib/theme';

const TIPS = [
  'Una sola prenda, estirada o colgada.',
  'Con luz de día, cerca de una ventana.',
  'Sobre un fondo liso, que se vea entera.',
];

const ISSUE_MESSAGES: Record<PhotoIssue, string> = {
  'not-a-garment':
    'No veo una prenda en la foto. Fijate que se vea entera y que no haya otras cosas.',
  blurry: 'Salió un poco movida o fuera de foco. Apoyá bien el celu y probá de nuevo.',
  dark: 'Quedó oscura. Acercate a una ventana o prendé la luz.',
  overexposed: 'Tiene demasiada luz y se pierden los detalles. Probá sin sol directo.',
};

type Source = { uri: string; size: Size };
type Result = ProcessedPhoto & { previewUri: string };

type Step =
  | { name: 'guide' }
  | { name: 'framing'; source: Source }
  | { name: 'review'; source: Source; result: Result }
  | { name: 'details'; result: Result };

export default function NewGarmentScreen() {
  const window = useWindowDimensions();
  const { session } = useSession();
  const createGarment = useCreateGarment(session?.user.id ?? '');
  const [step, setStep] = useState<Step>({ name: 'guide' });
  const [framing, setFraming] = useState<Framing>(INITIAL_FRAMING);
  const [isProcessing, setIsProcessing] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const sourceUri = 'source' in step ? step.source.uri : null;
  const previewUri = 'result' in step ? step.result.previewUri : null;
  useObjectUrlCleanup(sourceUri);
  useObjectUrlCleanup(previewUri);

  useEffect(preloadPhotoChecks, []);

  const isBusy = isProcessing || createGarment.isPending;

  // Leaves room for the title and the buttons on small phones.
  const frameWidth = Math.round(
    Math.min(window.width - 48, 360, Math.max(160, (window.height - 400) * FRAME_ASPECT_RATIO)),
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
      const processed = await processPhoto(source.uri, getCropRect(framing, source.size, frame));
      const result = { ...processed, previewUri: URL.createObjectURL(processed.photo) };
      setStep(
        processed.issues.length > 0
          ? { name: 'review', source, result }
          : { name: 'details', result },
      );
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
      {/* The key takes every step back to the top. */}
      <ScrollView
        key={step.name}
        contentContainerStyle={styles.content}
        keyboardShouldPersistTaps="handled"
      >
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
              <Button label="Sacar foto" onPress={() => pickPhoto('camera')} />
              <Button
                label="Elegir de la galería"
                variant="secondary"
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
              <Button
                label="Listo"
                isLoading={isProcessing}
                onPress={() => confirmFraming(step.source)}
              />
              <Button
                label="Cambiar foto"
                variant="secondary"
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
              <Button label="Sacar otra" onPress={() => pickPhoto('camera')} />
              <Button
                label="Usar igual"
                variant="secondary"
                onPress={() => setStep({ name: 'details', result: step.result })}
              />
            </View>
          </>
        )}

        {step.name === 'details' && (
          <>
            <Text style={styles.title}>Contanos cómo es</Text>
            <Image
              source={{ uri: step.result.previewUri }}
              accessibilityLabel="Tu foto, como se va a ver en el placard"
              style={styles.example}
            />
            <GarmentDetailsForm
              isSaving={createGarment.isPending}
              error={
                createGarment.isError
                  ? 'No pude guardar la prenda. Fijate la conexión y probá de nuevo.'
                  : null
              }
              onSubmit={(details) =>
                createGarment.mutate(
                  { details, photo: step.result },
                  { onSuccess: () => router.dismissTo('/') },
                )
              }
            />
          </>
        )}

        <FormMessage text={error} />
        {!isBusy && (
          <Button label="Cancelar" variant="link" onPress={() => router.dismissTo('/')} />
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
  screen: { flex: 1, backgroundColor: colors.blush },
  centered: { alignItems: 'center', justifyContent: 'center', padding: 24 },
  content: { flexGrow: 1, alignItems: 'center', gap: 16, padding: 24 },
  title: { fontFamily: fonts.title, fontSize: 28, textAlign: 'center', color: colors.wine },
  text: { fontFamily: fonts.body, fontSize: 16, lineHeight: 23, color: colors.wine },
  example: { width: 180, height: 240, borderRadius: 20 },
  tips: { gap: 6 },
  preview: { borderRadius: 20 },
  warning: {
    maxWidth: 360,
    gap: 8,
    padding: 16,
    borderRadius: 16,
    backgroundColor: colors.pink,
  },
  actions: { width: '100%', maxWidth: 360, gap: 12, marginTop: 'auto' },
});
