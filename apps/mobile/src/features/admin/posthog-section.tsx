import { ActivityIndicator, Linking, Text } from 'react-native';

import { Button } from '@/components/button';
import { FormMessage } from '@/components/form-message';
import { colors } from '@/lib/theme';

import { ColumnChart } from './column-chart';
import { usePostHog } from './dashboard';
import { formatNumber, type Period, toShare } from './format';
import { Card, Figure, panelText, Row } from './panel';

// The events of lib/analytics.ts.
const EVENT_LABELS: Record<string, string> = {
  app_opened: 'Abrió la app',
  welcome_finished: 'Terminó la bienvenida',
  garment_added: 'Sumó una prenda',
  outfits_built: 'Armó outfits con IA',
  outfit_saved: 'Guardó un outfit',
  worn_today: 'Tocó «Lo uso hoy»',
  $exception: 'Le falló la app',
};

/** What only PostHog knows: who opens the app, even without doing anything in it. */
export function PostHogSection({ period, bucketDays }: { period: Period; bucketDays: number }) {
  const { data, isError, isFetching, refetch } = usePostHog(period);

  if (isError) {
    return (
      <Row>
        <Card title="PostHog">
          <FormMessage text="No pude leer PostHog. Fijate que la función admin-posthog esté publicada y que la clave siga activa." />
          <Button label="Reintentar" variant="secondary" isLoading={isFetching} onPress={refetch} />
        </Card>
      </Row>
    );
  }
  if (!data) {
    return (
      <Row>
        <Card title="PostHog">
          <ActivityIndicator color={colors.cherry} />
        </Card>
      </Row>
    );
  }
  if (!data.configured) {
    return (
      <Row>
        <Card title="PostHog">
          <Text style={panelText.body}>
            Falta conectarlo. Cargá en Supabase los secretos POSTHOG_PERSONAL_API_KEY y
            POSTHOG_PROJECT_ID. Los pasos están en el README, en «Panel de administración».
          </Text>
        </Card>
      </Row>
    );
  }

  const { usage, url } = data;
  const installed = toShare(usage.installed_opens, usage.opens);
  return (
    <Row>
      <Card
        title="Veces que abrieron la app"
        hint="Según PostHog: solo cuentas que aceptaron compartir su uso."
      >
        <ColumnChart
          unit="aperturas"
          points={usage.series.map(({ day, opens }) => ({ day, value: opens }))}
          bucketDays={bucketDays}
        />
      </Card>
      <Card
        title="Qué hicieron"
        hint={`${formatNumber(usage.people)} ${usage.people === 1 ? 'cuenta' : 'cuentas'} en PostHog en el período.${
          installed === null ? '' : ` El ${installed}% de las aperturas fue desde la app instalada.`
        }`}
      >
        {usage.events.length === 0 ? (
          <Text style={panelText.body}>Todavía no llegó ningún evento en este período.</Text>
        ) : (
          usage.events.map(({ name, count }) => (
            <Figure key={name} label={EVENT_LABELS[name] ?? name} value={count} />
          ))
        )}
        <Button label="Abrir PostHog" variant="secondary" onPress={() => Linking.openURL(url)} />
      </Card>
    </Row>
  );
}
