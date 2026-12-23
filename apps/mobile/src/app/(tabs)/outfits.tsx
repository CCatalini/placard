import { EmptyState } from '@/components/empty-state';
import { TabScreen } from '@/components/tab-screen';

export default function OutfitsScreen() {
  return (
    <TabScreen title="Outfits">
      <EmptyState
        icon="sparkles-outline"
        title="Muy pronto"
        text="Te vamos a armar outfits con la ropa que ya tenés."
      />
    </TabScreen>
  );
}
