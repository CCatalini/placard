import { useState } from 'react';
import { ActivityIndicator, StyleSheet, Text, View } from 'react-native';

import { Button } from '@/components/button';
import { FormMessage } from '@/components/form-message';
import { OptionGroup } from '@/components/option-group';
import { colors } from '@/lib/theme';

import { ColumnChart } from './column-chart';
import { type Dashboard, useDashboard, useGarmentTotal } from './dashboard';
import {
  describeChange,
  formatAverage,
  formatDay,
  formatNumber,
  type Period,
  PERIODS,
  toShare,
} from './format';
import { MemberList } from './member-list';
import { Card, Figure, panelText, Row, Tile } from './panel';
import { PostHogSection } from './posthog-section';

export function AdminDashboard() {
  const [period, setPeriod] = useState<Period>(7);
  const { data, isError, isFetching, isPlaceholderData, refetch } = useDashboard(period);

  return (
    <>
      <OptionGroup label="Período" options={PERIODS} selected={[period]} onToggle={setPeriod} />
      {isError ? (
        <>
          <FormMessage text="No pude traer los datos. Fijate la conexión y probá de nuevo." />
          <Button label="Reintentar" variant="secondary" isLoading={isFetching} onPress={refetch} />
        </>
      ) : data ? (
        <View style={[styles.content, isPlaceholderData && styles.updating]}>
          <Totals data={data} />
          <Garments steps={data.steps} />
          <Charts data={data} />
          <PostHogSection period={period} bucketDays={data.bucket_days} />
          <Details data={data} />
        </View>
      ) : (
        <ActivityIndicator color={colors.cherry} />
      )}
    </>
  );
}

/** While the numbers of another period are still on screen, the texts say theirs. */
function readPeriodOf({ series, bucket_days }: Dashboard): Period {
  return (series.length * bucket_days) as Period;
}

function Totals({ data: { accounts, active, returning, ...data } }: { data: Dashboard }) {
  const period = readPeriodOf({ accounts, active, returning, ...data });
  const cameBack = toShare(returning.came_back, returning.total);
  return (
    <>
      <Text style={panelText.hint}>
        {`Del ${formatDay(data.first_day)} al ${formatDay(data.today)}. «Activa» es una cuenta que hizo algo: sumó una prenda, armó un outfit, marcó un uso o le pidió algo a la IA.`}
      </Text>
      <Row>
        <Tile
          label="Activas en el período"
          value={formatNumber(active.period)}
          hint={describeChange(active.period, active.period_before, period)}
        />
        <Tile
          label="Activas hoy"
          value={formatNumber(active.today)}
          hint={`${formatNumber(active.week)} en los últimos 7 días`}
        />
        <Tile
          label="Cuentas"
          value={formatNumber(accounts.total)}
          hint={`${formatNumber(accounts.new)} ${accounts.new === 1 ? 'nueva' : 'nuevas'} en el período`}
        />
        <Tile
          label="Volvieron"
          value={cameBack === null ? 'Sin datos' : `${cameBack}%`}
          hint={
            cameBack === null
              ? 'Hacen falta cuentas con más de una semana'
              : `${returning.came_back} de ${returning.total} siguieron activas a la semana de crear la cuenta`
          }
        />
        <Tile label="Premium" value="0" hint="Todavía no hay plan pago" />
      </Row>
    </>
  );
}

/** All the garments there are, whatever the period. */
function Garments({ steps }: { steps: Dashboard['steps'] }) {
  const { data: total, isError } = useGarmentTotal();
  if (isError) return <FormMessage text="No pude contar las prendas. Probá de nuevo en un rato." />;
  if (total === undefined || total === null) return null;
  const { joined, garment: owners } = steps;
  return (
    <Row>
      <Tile
        label="Prendas en total"
        value={formatNumber(total)}
        hint={`De ${formatNumber(owners)} ${owners === 1 ? 'cuenta' : 'cuentas'} con alguna prenda. No cuenta las borradas.`}
      />
      <Tile
        label="Promedio por cuenta"
        value={formatAverage(total, joined) ?? 'Sin datos'}
        hint="Con todas las cuentas, también las que no cargaron nada"
      />
      <Tile
        label="Promedio de quienes cargaron"
        value={formatAverage(total, owners) ?? 'Sin datos'}
        hint="Solo las cuentas con alguna prenda"
      />
    </Row>
  );
}

function Charts({ data: { series, bucket_days } }: { data: Dashboard }) {
  return (
    <Row>
      <Card title={bucket_days === 1 ? 'Activas por día' : 'Activas por semana'}>
        <ColumnChart
          unit="activas"
          points={series.map(({ day, active }) => ({ day, value: active }))}
          bucketDays={bucket_days}
        />
      </Card>
      <Card title={bucket_days === 1 ? 'Cuentas nuevas por día' : 'Cuentas nuevas por semana'}>
        <ColumnChart
          unit="cuentas nuevas"
          points={series.map(({ day, joined }) => ({ day, value: joined }))}
          bucketDays={bucket_days}
        />
      </Card>
    </Row>
  );
}

function Details({ data: { accounts, steps, usage, premium, members } }: { data: Dashboard }) {
  const shareOfAccounts = (count: number) => toShare(count, steps.joined) ?? 0;
  const savedShare = toShare(usage.ai_outfits_saved, usage.ai_outfits);
  return (
    <>
      <Row>
        <Card title="Hasta dónde llegan" hint="De todas las cuentas, sin importar el período.">
          <Figure
            label="Crearon la cuenta"
            value={steps.joined}
            share={shareOfAccounts(steps.joined)}
          />
          <Figure
            label="Terminaron la bienvenida"
            value={steps.welcomed}
            share={shareOfAccounts(steps.welcomed)}
          />
          <Figure
            label="Tienen alguna prenda"
            value={steps.garment}
            share={shareOfAccounts(steps.garment)}
          />
          <Figure
            label="Armaron algún outfit"
            value={steps.outfit}
            share={shareOfAccounts(steps.outfit)}
          />
          <Figure
            label="Marcaron algún uso"
            value={steps.worn}
            share={shareOfAccounts(steps.worn)}
          />
        </Card>
        <Card title="Qué se usó" hint="Totales de todas las cuentas en el período.">
          <Figure label="Prendas sumadas" value={usage.garments_added} />
          <Figure label="Usos de prendas" value={usage.garment_uses} />
          <Figure label="Usos de outfits" value={usage.outfit_uses} />
          <Figure label="Outfits armados a mano" value={usage.manual_outfits} />
          <Figure label="Outfits que mostró la IA" value={usage.ai_outfits} />
          <Figure label="Pedidos de outfits a la IA" value={usage.ai_outfit_requests} />
          <Figure label="Fotos que miró la IA" value={usage.ai_photo_requests} />
          {savedShare !== null && (
            <Text style={panelText.hint}>
              {`Se guardó el ${savedShare}% de los outfits de la IA. La meta es más del 33%.`}
            </Text>
          )}
        </Card>
      </Row>
      <Row>
        <Card
          title="Premium"
          hint="Todavía no hay plan pago. Mientras tanto, estas son las cuentas a las que la versión gratis les queda chica."
        >
          <Figure
            label="Con 40 prendas o más (el límite es 50)"
            value={premium.near_garment_limit}
          />
          <Figure
            label="Gastaron los 10 pedidos de outfits de un día, en el período"
            value={premium.reached_ai_limit}
          />
        </Card>
      </Row>
      <Row>
        <Card
          title="Cuentas"
          hint={`Por código, sin nombre ni mail. El detalle es solo de quienes aceptaron compartir cómo usan la app: ${accounts.sharing_usage} de ${accounts.total}.`}
        >
          <MemberList members={members} total={accounts.total} />
        </Card>
      </Row>
    </>
  );
}

const styles = StyleSheet.create({
  content: { gap: 16 },
  updating: { opacity: 0.5 },
});
