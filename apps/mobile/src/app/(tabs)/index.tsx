import { EmptyState } from '@/components/empty-state';
import { TabScreen } from '@/components/tab-screen';

// The garment grid replaces this empty state.
export default function WardrobeScreen() {
  return (
    <TabScreen title="Tu placard">
      <EmptyState
        icon="shirt-outline"
        title="Todavía está vacío"
        text="Acá vas a ver todas tus prendas. Muy pronto vas a poder cargarlas con una foto."
      />
    </TabScreen>
  );
}
