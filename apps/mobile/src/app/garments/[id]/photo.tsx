import { useQuery } from '@tanstack/react-query';
import { router, useLocalSearchParams } from 'expo-router';
import { ActivityIndicator, Image, StyleSheet, Text, View } from 'react-native';

import { Button } from '@/components/button';
import { FormMessage } from '@/components/form-message';
import { StackScreen } from '@/components/stack-screen';
import { useSession } from '@/features/auth/session';
import { GarmentLoader } from '@/features/garments/garment-loader';
import { type Garment, useGarmentPhoto, useReplacePhoto } from '@/features/garments/garments';
import { FRAME_ASPECT_RATIO } from '@/lib/photo/crop';
import { preparePhoto } from '@/lib/photo/process-photo';
import type { PreparedPhoto } from '@/lib/photo/types';
import { colors, fonts } from '@/lib/theme';
import { useBlobUrl } from '@/lib/use-blob-url';

/** Cuts out the garment of a photo saved before the app did it on its own. */
export default function CutOutPhotoScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const goToGarment = () => router.dismissTo({ pathname: '/garments/[id]', params: { id } });
  return (
    <StackScreen onBack={goToGarment}>
      <Text role="heading" aria-level={1} style={styles.title}>
        Sacale el fondo
      </Text>
      <GarmentLoader select={(garments) => garments.find((garment) => garment.id === id)}>
        {(garment) => <CutOut garment={garment} onDone={goToGarment} />}
      </GarmentLoader>
    </StackScreen>
  );
}

function CutOut({ garment, onDone }: { garment: Garment; onDone: () => void }) {
  const { session } = useSession();
  const { data: photoUrl, isError: hasNoPhoto } = useGarmentPhoto(garment.photo_path);
  const { data: prepared, isError } = useQuery({
    queryKey: ['cutout', garment.photo_path],
    queryFn: () => prepareSavedPhoto(photoUrl!),
    enabled: photoUrl !== undefined,
    staleTime: Infinity,
    // The photos stay in memory only while the screen is open.
    gcTime: 0,
  });
  const replacePhoto = useReplacePhoto(session?.user.id ?? '', garment);
  const cutout = prepared?.cutouts[0] ?? null;
  const previewUrl = useBlobUrl(cutout?.photo ?? null);

  if (isError || hasNoPhoto) {
    return <FormMessage text="No pude traer la foto. Fijate la conexión y probá de nuevo." />;
  }
  if (!prepared) return <ActivityIndicator color={colors.cherry} />;
  if (!cutout) {
    return (
      <Text style={styles.text}>
        No pude separar bien la prenda del fondo. Queda como está; sale mejor con un fondo liso y de
        otro color.
      </Text>
    );
  }
  return (
    <>
      <View style={styles.photo}>
        {previewUrl && (
          <Image
            source={{ uri: previewUrl }}
            alt={`${garment.title}, sin el fondo`}
            style={StyleSheet.absoluteFill}
          />
        )}
      </View>
      <Text style={styles.text}>Reemplaza a la foto anterior.</Text>
      <Button
        label="Usar esta"
        isLoading={replacePhoto.isPending}
        onPress={() =>
          replacePhoto.mutate({ cutout, embedding: cutout.embedding }, { onSuccess: onDone })
        }
      />
      <Button
        label="Dejar la de antes"
        variant="secondary"
        disabled={replacePhoto.isPending}
        onPress={onDone}
      />
      {replacePhoto.isError && (
        <FormMessage text="No pude guardar la foto. Fijate la conexión y probá de nuevo." />
      )}
    </>
  );
}

async function prepareSavedPhoto(url: string): Promise<PreparedPhoto> {
  const response = await fetch(url);
  if (!response.ok) throw new Error(`HTTP ${response.status}`);
  // Through a local address: a canvas can't read an image from another site.
  const uri = URL.createObjectURL(await response.blob());
  try {
    const image = new window.Image();
    image.src = uri;
    await image.decode();
    return await preparePhoto(uri, { width: image.naturalWidth, height: image.naturalHeight });
  } finally {
    URL.revokeObjectURL(uri);
  }
}

const styles = StyleSheet.create({
  title: { fontFamily: fonts.title, fontSize: 28, color: colors.wine },
  text: {
    fontFamily: fonts.body,
    fontSize: 16,
    lineHeight: 23,
    textAlign: 'center',
    color: colors.wine,
  },
  photo: {
    width: '100%',
    maxWidth: 300,
    alignSelf: 'center',
    aspectRatio: FRAME_ASPECT_RATIO,
    borderRadius: 20,
    overflow: 'hidden',
    backgroundColor: colors.pink,
  },
});
