import * as ImagePicker from 'expo-image-picker';
import { router } from 'expo-router';
import { useEffect, useState } from 'react';
import { Image, Platform, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { Button } from '@/components/button';
import { FormMessage } from '@/components/form-message';
import { isAnalysisAvailable } from '@/features/garments/analysis';
import { useGarments } from '@/features/garments/garments';
import { NewGarment } from '@/features/garments/new-garment';
import { LIMIT_MESSAGE, MAX_GARMENTS } from '@/features/garments/options';
import { type SourcePhoto, usePhotoQueue } from '@/features/garments/photo-queue';
import { preloadPhotoChecks } from '@/lib/photo/process-photo';
import { colors, fonts } from '@/lib/theme';

const TIPS = [
  'Una sola prenda por foto, estirada o colgada.',
  'Con luz de día, cerca de una ventana.',
  'Que se vea entera. El fondo lo saco yo.',
];

const MAX_PHOTOS = 20;

const goToWardrobe = () => router.dismissTo('/');

export default function NewGarmentScreen() {
  const { photos, add, replace, remove, analyze } = usePhotoQueue();
  const [doneCount, setDoneCount] = useState(0);
  const [message, setMessage] = useState<string | null>(null);
  const { data: garments } = useGarments();
  const usesAi = useUsesAi();
  const current = photos[0];
  const total = doneCount + photos.length;
  // Without the list yet, the database still checks the limit when saving.
  const room = Math.max(0, MAX_GARMENTS - (garments?.length ?? 0) - photos.length);

  useEffect(preloadPhotoChecks, []);

  // Browsers only open the camera or the gallery directly from a tap.
  async function pickPhotos(from: 'camera' | 'library', replacedId?: number) {
    setMessage(null);
    try {
      const picked =
        from === 'camera'
          ? await ImagePicker.launchCameraAsync({ cameraType: ImagePicker.CameraType.back })
          : await ImagePicker.launchImageLibraryAsync({
              allowsMultipleSelection: true,
              selectionLimit: MAX_PHOTOS,
            });
      const assets = picked.assets ?? [];
      const readable: SourcePhoto[] = assets
        .filter(({ width, height }) => width && height)
        .map(({ uri, width, height }) => ({ uri, size: { width, height } }));
      const limit = replacedId === undefined ? Math.min(MAX_PHOTOS, room) : 1;
      const chosen = readable.slice(0, limit);
      readable.slice(limit).forEach(({ uri }) => URL.revokeObjectURL(uri));

      if (replacedId !== undefined && chosen[0]) replace(replacedId, chosen[0]);
      else add(chosen);

      if (readable.length > limit && limit === room) {
        setMessage(
          `Tomé ${limit === 1 ? 'la primera' : `las primeras ${limit}`}: con eso llegás a las ${MAX_GARMENTS} prendas de la versión gratis.`,
        );
      } else if (readable.length > MAX_PHOTOS) {
        setMessage(`Van de a ${MAX_PHOTOS}. Tomé las primeras; después sumás el resto.`);
      } else if (assets.length > readable.length) {
        setMessage(
          assets.length === 1
            ? 'No pude abrir esa foto. Probá con otra o sacá una nueva.'
            : 'Hubo fotos que no pude abrir. Seguimos con las demás.',
        );
      }
    } catch {
      setMessage('No pude abrir esa foto. Probá con otra o sacá una nueva.');
    }
  }

  function finish(id: number) {
    setMessage(null);
    if (photos.length === 1) return goToWardrobe();
    setDoneCount((count) => count + 1);
    remove(id);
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
      {/* The key takes every garment back to the top. */}
      <ScrollView
        key={current?.id ?? 'guide'}
        contentContainerStyle={styles.content}
        keyboardShouldPersistTaps="handled"
      >
        {current ? (
          <>
            {total > 1 && (
              <Text role="status" style={styles.progress}>
                {`Prenda ${doneCount + 1} de ${total}`}
              </Text>
            )}
            <NewGarment
              photo={current}
              hasNext={photos.length > 1}
              onRetake={() => pickPhotos('camera', current.id)}
              onAnalyze={(prepared) => analyze(current.id, prepared)}
              onDone={() => finish(current.id)}
            />
          </>
        ) : (
          <>
            <Text role="heading" aria-level={1} style={styles.title}>
              Sumá prendas
            </Text>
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
            {usesAi && (
              <Text style={styles.note}>
                Para completar los datos, le mando la foto a la IA de Google. Que se vea solo la
                ropa.
              </Text>
            )}
            {room > 0 ? (
              <View style={styles.actions}>
                {garments && (
                  <Text style={[styles.note, styles.count]}>
                    {`Tenés ${garments.length} de ${MAX_GARMENTS} prendas.`}
                  </Text>
                )}
                <Button label="Sacar foto" onPress={() => pickPhotos('camera')} />
                <Button
                  label="Elegir varias de la galería"
                  variant="secondary"
                  onPress={() => pickPhotos('library')}
                />
              </View>
            ) : (
              <FormMessage text={LIMIT_MESSAGE} />
            )}
          </>
        )}

        <FormMessage text={message} />
        <Button
          label={doneCount > 0 ? 'Terminar acá' : 'Cancelar'}
          variant="link"
          onPress={goToWardrobe}
        />
      </ScrollView>
    </SafeAreaView>
  );
}

/** Whether the photos go to the AI, to tell the user before she picks them. */
function useUsesAi(): boolean {
  const [usesAi, setUsesAi] = useState(false);
  useEffect(() => {
    void isAnalysisAvailable().then(setUsesAi);
  }, []);
  return usesAi;
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.blush },
  centered: { alignItems: 'center', justifyContent: 'center', padding: 24 },
  content: { flexGrow: 1, alignItems: 'center', gap: 16, padding: 24 },
  progress: { fontFamily: fonts.bodyStrong, fontSize: 14, color: colors.cherry },
  title: { fontFamily: fonts.title, fontSize: 28, textAlign: 'center', color: colors.wine },
  text: { fontFamily: fonts.body, fontSize: 16, lineHeight: 23, color: colors.wine },
  note: {
    maxWidth: 360,
    fontFamily: fonts.body,
    fontSize: 14,
    lineHeight: 20,
    textAlign: 'center',
    color: colors.wine,
  },
  count: { alignSelf: 'center' },
  example: { width: 180, height: 240, borderRadius: 20 },
  tips: { gap: 6 },
  actions: { width: '100%', maxWidth: 360, gap: 12, marginTop: 'auto' },
});
