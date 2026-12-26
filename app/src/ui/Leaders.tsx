import { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import type { LeadTable, StatsAnswer } from '../api/types';
import { Box, Crest, Face, Press, Segment } from './kit';
import { openPlayer, openTeam } from './games';
import { T } from './T';
import { C, ltr } from './theme';

/** Top players and top teams: three of each, all on a tap. */
export function Leaders({ a, teams = true }: { a: StatsAnswer; teams?: boolean }) {
  const [side, setSide] = useState(0);
  const list = (side ? a.stats?.competitorsStats?.tables : a.stats?.athletesStats?.tables) ?? [];
  return <>{teams ? <Segment items={['שחקנים', 'קבוצות']} value={side} onChange={setSide} /> : null}{list.filter((t) => t.rows.length).map((t) => <Table key={`${side}${t.id}`} t={t} team={!!side} />)}</>;
}
function Table({ t, team }: { t: LeadTable; team: boolean }) {
  const [all, setAll] = useState(false);
  return (
    <Box title={t.name}>
      {(all ? t.rows : t.rows.slice(0, 3)).map((r, i) => (
        <Press key={r.entity.id} onPress={() => (team ? openTeam(r.entity.id) : openPlayer(r.entity.id))} style={[s.row, !i && { borderTopWidth: 0 }]}>
          <T size={13} color={C.dim} center style={{ width: 20 }}>{i + 1}</T>{team ? <Crest id={r.entity.id} size={30} /> : <Face id={r.entity.id} />}
          <View style={{ flex: 1 }}><T>{r.entity.name}</T>{r.secondaryStatName ? <T size={12} color={C.dim}>{r.secondaryStatName}</T> : null}</View>{!team && r.entity.competitorId ? <Crest id={r.entity.competitorId} size={20} /> : null}<T size={16} w={600} style={{ minWidth: 40 }} center>{ltr(r.stats[0]?.value ?? '')}</T>
        </Press>
      ))}
      {t.rows.length > 3 ? <Press onPress={() => setAll(!all)} style={s.more}><T size={13.5} color={C.dim}>{all ? 'פחות' : 'הכל'}</T></Press> : null}
    </Box>
  );
}
const s = StyleSheet.create({ row: { flexDirection: 'row', alignItems: 'center', gap: 10, minHeight: 54, paddingHorizontal: 10, borderTopWidth: 1.5, borderColor: C.line }, more: { minHeight: 44, alignItems: 'center', justifyContent: 'center', borderTopWidth: 1.5, borderColor: C.line } });
