import { EmptyState } from '@/components/empty-state';
import { TabScreen } from '@/components/tab-screen';

export default function NearbyScreen() {
  return (
    <TabScreen title="Cerca">
      <EmptyState
        icon="location-outline"
        title="Próximamente"
        text="Vas a poder comprar y vender ropa con gente de tu barrio."
      />
    </TabScreen>
  );
}
