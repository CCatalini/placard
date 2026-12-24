import { router } from 'expo-router';

import { Button } from '@/components/button';
import { EmptyState } from '@/components/empty-state';
import { TabScreen } from '@/components/tab-screen';
import { GarmentLoader } from '@/features/garments/garment-loader';
import { WardrobeSummary } from '@/features/garments/wardrobe-summary';
import { useToday } from '@/lib/use-today';

export default function SummaryScreen() {
  const today = useToday();

  return (
    <TabScreen title="Resumen">
      <GarmentLoader select={(garments) => garments}>
        {(garments) =>
          garments.length > 0 ? (
            <WardrobeSummary garments={garments} today={today} />
          ) : (
            <EmptyState
              icon="stats-chart-outline"
              title="Todavía no hay datos"
              text="Cuando cargues prendas, acá vas a ver cuánto usás tu ropa y qué tenés olvidado."
            />
          )
        }
      </GarmentLoader>
      <Button label="Tu cuenta" variant="secondary" onPress={() => router.push('/account')} />
    </TabScreen>
  );
}
