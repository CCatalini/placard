import { router, useLocalSearchParams } from 'expo-router';
import { StyleSheet, Text } from 'react-native';

import { StackScreen } from '@/components/stack-screen';
import { GarmentDetailsForm } from '@/features/garments/garment-details-form';
import { GarmentLoader } from '@/features/garments/garment-loader';
import { useUpdateGarment } from '@/features/garments/garments';
import { colors, fonts } from '@/lib/theme';

export default function EditGarmentScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const updateGarment = useUpdateGarment(id);
  const goToGarment = () => router.dismissTo({ pathname: '/garments/[id]', params: { id } });

  return (
    <StackScreen onBack={goToGarment}>
      <Text role="heading" aria-level={1} style={styles.title}>
        Editá la prenda
      </Text>
      <GarmentLoader select={(garments) => garments.find((garment) => garment.id === id)}>
        {(garment) => (
          <GarmentDetailsForm
            initialDetails={garment}
            submitLabel="Guardar cambios"
            isSaving={updateGarment.isPending}
            error={
              updateGarment.isError
                ? 'No pude guardar los cambios. Fijate la conexión y probá de nuevo.'
                : null
            }
            onSubmit={(details) => updateGarment.mutate(details, { onSuccess: goToGarment })}
          />
        )}
      </GarmentLoader>
    </StackScreen>
  );
}

const styles = StyleSheet.create({
  title: { fontFamily: fonts.title, fontSize: 28, color: colors.wine },
});
