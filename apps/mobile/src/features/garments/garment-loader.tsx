import type { ReactNode } from 'react';
import { ActivityIndicator } from 'react-native';

import { Button } from '@/components/button';
import { EmptyState } from '@/components/empty-state';
import { FormMessage } from '@/components/form-message';
import { colors } from '@/lib/theme';

import { type Garment, useGarments } from './garments';

type Props<T> = {
  /** Picks what the screen needs. Returning undefined means it doesn't exist. */
  select: (garments: Garment[]) => T | undefined;
  children: (selected: T) => ReactNode;
};

/** Loading, error and not-found states shared by the screens that read garments. */
export function GarmentLoader<T>({ select, children }: Props<T>) {
  const { data, isError, refetch } = useGarments();

  if (isError) {
    return (
      <>
        <FormMessage text="No pude traer tus prendas. Fijate la conexión y probá de nuevo." />
        <Button label="Reintentar" variant="secondary" onPress={refetch} />
      </>
    );
  }
  if (!data) return <ActivityIndicator color={colors.cherry} />;

  const selected = select(data);
  if (selected === undefined) {
    return (
      <EmptyState
        icon="shirt-outline"
        title="No encontré esa prenda"
        text="Puede que la hayas borrado. Volvé a tu placard para ver las demás."
      />
    );
  }
  return children(selected);
}
