import { EmptyState } from '@/components/empty-state';
import { TabScreen } from '@/components/tab-screen';

export default function LooksScreen() {
  return (
    <TabScreen title="Looks">
      <EmptyState
        icon="sparkles-outline"
        title="Muy pronto"
        text="Te vamos a armar looks con la ropa que ya tenés."
      />
    </TabScreen>
  );
}
