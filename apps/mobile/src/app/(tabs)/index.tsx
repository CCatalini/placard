import { router } from 'expo-router';
import { useState } from 'react';

import { Button } from '@/components/button';
import { EmptyState } from '@/components/empty-state';
import { TabScreen } from '@/components/tab-screen';
import { filterGarments, NO_FILTERS } from '@/features/garments/filters';
import { GarmentFilterBar } from '@/features/garments/garment-filter-bar';
import { GarmentGrid } from '@/features/garments/garment-grid';
import { GarmentLoader } from '@/features/garments/garment-loader';
import type { Garment } from '@/features/garments/garments';
import { isForgotten } from '@/features/garments/usage';
import { useToday } from '@/lib/use-today';

export default function WardrobeScreen() {
  return (
    <TabScreen
      title="Tu placard"
      action={
        <Button
          label="Sumar"
          aria-label="Sumar prenda"
          onPress={() => router.push('/garments/new')}
        />
      }
    >
      <GarmentLoader select={(garments) => garments}>
        {(garments) => <Wardrobe garments={garments} />}
      </GarmentLoader>
    </TabScreen>
  );
}

function Wardrobe({ garments }: { garments: Garment[] }) {
  const today = useToday();
  const [filters, setFilters] = useState(NO_FILTERS);

  if (garments.length === 0) {
    return (
      <EmptyState
        icon="shirt-outline"
        title="Todavía está vacío"
        text="Tocá «Sumar», sacale una foto a tu primera prenda y empezá a armarlo."
      />
    );
  }

  const visible = filterGarments(garments, filters, today);
  const forgottenCount = garments.filter((garment) => isForgotten(garment, today)).length;

  return (
    <>
      <GarmentFilterBar filters={filters} onChange={setFilters} forgottenCount={forgottenCount} />
      {visible.length > 0 ? (
        <GarmentGrid garments={visible} today={today} />
      ) : (
        <>
          <EmptyState
            icon="search-outline"
            title="No hay ninguna así"
            text="Ninguna de tus prendas coincide con lo que elegiste."
          />
          <Button label="Ver todas" variant="secondary" onPress={() => setFilters(NO_FILTERS)} />
        </>
      )}
    </>
  );
}
