import { router } from 'expo-router';
import { ActivityIndicator } from 'react-native';

import { Button } from '@/components/button';
import { EmptyState } from '@/components/empty-state';
import { FormMessage } from '@/components/form-message';
import { TabScreen } from '@/components/tab-screen';
import { GarmentGrid } from '@/features/garments/garment-grid';
import { useGarments } from '@/features/garments/garments';
import { colors } from '@/lib/theme';

export default function WardrobeScreen() {
  const { data: garments, isPending, isError, refetch } = useGarments();

  return (
    <TabScreen title="Tu placard">
      {isPending && <ActivityIndicator color={colors.cherry} />}
      {isError && (
        <>
          <FormMessage text="No pude traer tus prendas. Fijate la conexión y probá de nuevo." />
          <Button label="Reintentar" variant="secondary" onPress={() => refetch()} />
        </>
      )}
      {garments && (
        <>
          {garments.length === 0 && (
            <EmptyState
              icon="shirt-outline"
              title="Todavía está vacío"
              text="Sacale una foto a tu primera prenda y empezá a armarlo."
            />
          )}
          <Button label="Sumar prenda" onPress={() => router.push('/garments/new')} />
          {garments.length > 0 && <GarmentGrid garments={garments} />}
        </>
      )}
    </TabScreen>
  );
}
