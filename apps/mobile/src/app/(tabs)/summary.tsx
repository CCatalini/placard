import { useState } from 'react';

import { Button } from '@/components/button';
import { EmptyState } from '@/components/empty-state';
import { TabScreen } from '@/components/tab-screen';
import { supabase } from '@/lib/supabase';

export default function SummaryScreen() {
  const [isSigningOut, setIsSigningOut] = useState(false);

  const signOut = async () => {
    setIsSigningOut(true);
    // "local" signs out only this device. It clears the session even offline.
    await supabase.auth.signOut({ scope: 'local' });
    setIsSigningOut(false);
  };

  return (
    <TabScreen title="Resumen">
      <EmptyState
        icon="stats-chart-outline"
        title="Todavía no hay datos"
        text="Cuando cargues prendas, acá vas a ver cuánto usás tu ropa y qué tenés olvidado."
      />
      <Button
        label="Cerrar sesión"
        variant="secondary"
        isLoading={isSigningOut}
        onPress={signOut}
      />
    </TabScreen>
  );
}
