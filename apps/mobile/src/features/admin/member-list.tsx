import { StyleSheet, Text, View } from 'react-native';

import { colors } from '@/lib/theme';

import type { Member } from './dashboard';
import { accountCode, formatDay, formatNumber } from './format';
import { panelText } from './panel';

/** The accounts, by code. Only the ones that share their usage have detail. */
export function MemberList({ members, total }: { members: Member[]; total: number }) {
  return (
    <>
      <View role="list">
        {members.map((member) => (
          <View key={member.id} role="listitem" style={styles.member}>
            <View style={styles.main}>
              <Text style={panelText.strong}>{accountCode(member.id)}</Text>
              <Text style={panelText.hint}>{`Desde el ${formatDay(member.joined_on)}`}</Text>
            </View>
            <Text style={[panelText.body, styles.detail]}>{describeMember(member)}</Text>
          </View>
        ))}
      </View>
      {total > members.length && (
        <Text style={panelText.hint}>
          {`Se ven ${members.length} de ${formatNumber(total)} cuentas.`}
        </Text>
      )}
    </>
  );
}

function describeMember(member: Member): string {
  if (!member.shares_usage) return 'No comparte su actividad';
  if (!member.last_active_on) return 'Todavía no hizo nada';
  const days = member.active_days ?? 0;
  return [
    `Última actividad: ${formatDay(member.last_active_on)}`,
    `${days} ${days === 1 ? 'día' : 'días'} con actividad en el período`,
    `${member.garments} ${member.garments === 1 ? 'prenda' : 'prendas'}`,
    `${member.saved_outfits} ${member.saved_outfits === 1 ? 'outfit guardado' : 'outfits guardados'}`,
  ].join(' · ');
}

const styles = StyleSheet.create({
  member: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    columnGap: 24,
    rowGap: 4,
    paddingVertical: 12,
    borderBottomWidth: 1,
    borderColor: colors.blush,
  },
  main: { width: 130 },
  detail: { flexGrow: 1, flexShrink: 1, flexBasis: 240 },
});
