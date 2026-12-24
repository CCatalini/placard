import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { Image, StyleSheet, Text, useWindowDimensions, View } from 'react-native';

import { Button } from '@/components/button';
import { FormMessage } from '@/components/form-message';
import { StackScreen } from '@/components/stack-screen';
import { GarmentLoader } from '@/features/garments/garment-loader';
import {
  type Garment,
  useDeleteGarment,
  useGarmentEmbeddings,
  useGarmentPhoto,
  useSetWorn,
} from '@/features/garments/garments';
import { CATEGORIES, FORMALITIES, SEASONS } from '@/features/garments/options';
import { describeUsage } from '@/features/garments/usage';
import { FRAME_ASPECT_RATIO } from '@/lib/photo/crop';
import { colors, fonts } from '@/lib/theme';
import { useToday } from '@/lib/use-today';

const goToWardrobe = () => router.dismissTo('/');

/** Returns to the tab that opened the page. After reloading the web app there is none. */
const goBack = () => (router.canGoBack() ? router.back() : goToWardrobe());

export default function GarmentScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  return (
    <StackScreen onBack={goBack}>
      <GarmentLoader select={(garments) => garments.find((garment) => garment.id === id)}>
        {(garment) => <GarmentPage garment={garment} />}
      </GarmentLoader>
    </StackScreen>
  );
}

function GarmentPage({ garment }: { garment: Garment }) {
  const today = useToday();
  const { height } = useWindowDimensions();
  const { data: photoUrl } = useGarmentPhoto(garment.photo_path);
  const setWorn = useSetWorn(garment.id);
  const { data: embeddings } = useGarmentEmbeddings();
  // Photos from before the app cut out the garments.
  const hasBackground = embeddings !== undefined && !embeddings[garment.id];
  const isWornToday = garment.lastWornOn === today;

  return (
    <>
      {/* Leaves the usage button in view on short phones. */}
      <View style={[styles.photo, { maxWidth: Math.max(160, height * 0.45 * FRAME_ASPECT_RATIO) }]}>
        {/* The thumbnail is already downloaded: it shows until the large photo arrives. */}
        {[garment.thumbUrl, photoUrl].map(
          (uri, index) =>
            uri && (
              <Image
                key={index}
                source={{ uri }}
                alt={index === 0 ? garment.title : ''}
                style={StyleSheet.absoluteFill}
              />
            ),
        )}
      </View>
      <Text role="heading" aria-level={1} style={styles.title}>
        {garment.title}
      </Text>
      <Text role="status" style={styles.text}>
        {describeUsage(garment, today)}
      </Text>

      <Button
        label={isWornToday ? 'Hoy no la uso' : 'Lo uso hoy'}
        variant={isWornToday ? 'secondary' : 'primary'}
        isLoading={setWorn.isPending}
        onPress={() => setWorn.mutate({ day: today, isWorn: !isWornToday })}
      />
      {setWorn.isError && (
        <FormMessage text="No pude guardar el uso. Fijate la conexión y probá de nuevo." />
      )}

      <Details garment={garment} />

      <Button
        label="Armar un outfit con esta"
        variant="secondary"
        onPress={() =>
          router.dismissTo({ pathname: '/outfits', params: { garmentId: garment.id } })
        }
      />
      <Button
        label="Editar"
        variant="secondary"
        onPress={() => router.push({ pathname: '/garments/[id]/edit', params: { id: garment.id } })}
      />
      {hasBackground && garment.photo_path && (
        <Button
          label="Sacarle el fondo a la foto"
          variant="secondary"
          onPress={() =>
            router.push({ pathname: '/garments/[id]/photo', params: { id: garment.id } })
          }
        />
      )}
      <DeleteGarment garment={garment} />
    </>
  );
}

function Details({ garment }: { garment: Garment }) {
  const rows = [
    ['Tipo', CATEGORIES.find(({ value }) => value === garment.category)?.label],
    ['Color', garment.color_name],
    [
      'Temporada',
      SEASONS.filter(({ value }) => garment.seasons?.includes(value))
        .map(({ label }) => label)
        .join(', '),
    ],
    ['Estilo', FORMALITIES.find(({ value }) => value === garment.formality)?.label],
  ];
  return (
    <View style={styles.details}>
      {rows.map(
        ([label, value]) =>
          value && (
            <View key={label} style={styles.row}>
              <Text style={styles.rowLabel}>{label}</Text>
              <Text style={styles.rowValue}>{value}</Text>
            </View>
          ),
      )}
    </View>
  );
}

function DeleteGarment({ garment }: { garment: Garment }) {
  const [isConfirming, setIsConfirming] = useState(false);
  const deleteGarment = useDeleteGarment();

  if (!isConfirming) {
    return <Button label="Borrar prenda" variant="link" onPress={() => setIsConfirming(true)} />;
  }
  return (
    <View style={styles.confirm}>
      <Text style={styles.text}>
        ¿La borramos? Se van también su foto y su historial de usos, y no se puede deshacer.
      </Text>
      <Button
        label="Sí, borrarla"
        isLoading={deleteGarment.isPending}
        onPress={() => deleteGarment.mutate(garment, { onSuccess: goToWardrobe })}
      />
      <Button
        label="No, dejarla"
        variant="secondary"
        disabled={deleteGarment.isPending}
        onPress={() => setIsConfirming(false)}
      />
      {deleteGarment.isError && (
        <Text role="alert" style={styles.text}>
          No pude borrarla. Fijate la conexión y probá de nuevo.
        </Text>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  photo: {
    width: '100%',
    alignSelf: 'center',
    aspectRatio: FRAME_ASPECT_RATIO,
    borderRadius: 20,
    overflow: 'hidden',
    backgroundColor: colors.pink,
  },
  title: { fontFamily: fonts.title, fontSize: 28, textAlign: 'center', color: colors.wine },
  text: {
    fontFamily: fonts.body,
    fontSize: 16,
    lineHeight: 23,
    textAlign: 'center',
    color: colors.wine,
  },
  details: { paddingHorizontal: 16, borderRadius: 16, backgroundColor: colors.white },
  row: { flexDirection: 'row', justifyContent: 'space-between', gap: 16, paddingVertical: 12 },
  rowLabel: { fontFamily: fonts.bodyStrong, fontSize: 15, color: colors.wine },
  rowValue: {
    flexShrink: 1,
    fontFamily: fonts.body,
    fontSize: 15,
    textAlign: 'right',
    color: colors.wine,
  },
  confirm: { gap: 12, padding: 16, borderRadius: 16, backgroundColor: colors.pink },
});
