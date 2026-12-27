import { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import type { LeadTable, StatsAnswer } from '../api/types';
import { Box, Crest, Face, LeagueMark, Press, Segment } from './kit';
import { openLeague, openPlayer, openTeam } from './games';
import { Fold, Swap } from './motion';
import { T } from './T';
import { C, ltr } from './theme';

/** Top players and top teams: three of each, all on a tap. ofTeam: the players of one team, so their country stands where the team would. */
export function Leaders({ a, ofTeam }: { a: StatsAnswer; ofTeam?: boolean }) {
  const [side, setSide] = useState(0);
  const list = ((side ? a.stats?.competitorsStats?.tables : a.stats?.athletesStats?.tables) ?? []).filter((t) => t.rows.length);
  const comp = ofTeam ? a.competitions?.find((c) => c.id === list[0]?.competitionId) : undefined;
  const lands = new Map((a.countries ?? []).map((c) => [c.id, c.name])), clubs = new Map((a.competitors ?? []).map((c) => [c.id, c.name]));
  const under = (e: LeadTable['rows'][number]['entity']) => (ofTeam ? lands.get(e.countryId ?? -1) : clubs.get(e.competitorId ?? -1));
  return (
    <>
      {ofTeam ? (comp ? <Press role="link" onPress={() => openLeague(comp.id)} style={s.comp}><LeagueMark id={comp.id} size={24} /><T size={13.5}>{comp.name}</T></Press> : null) : <Segment items={['שחקנים', 'קבוצות']} value={side} onChange={setSide} />}
      <Swap view={side} at={side}>{list.map((t, i) => <Table key={`${side}${t.id}`} t={t} team={!!side} under={under} near={i === 0} />)}</Swap>
    </>
  );
}
function Table({ t, team, under, near }: { t: LeadTable; team: boolean; near: boolean; under: (e: LeadTable['rows'][number]['entity']) => string | undefined }) {
  const [all, setAll] = useState(false);
  const row = (r: LeadTable['rows'][number], i: number) => (
    <Press key={r.entity.id} onPress={() => (team ? openTeam(r.entity.id) : openPlayer(r.entity.id))} style={[s.row, !i && { borderTopWidth: 0 }]}>
      {team ? <Crest id={r.entity.id} size={36} /> : <Face id={r.entity.id} size={40} />}
      <View style={{ flex: 1, gap: 3 }}>
        <T size={13} numberOfLines={1}>{r.entity.name}{!team && r.entity.positionName ? <T size={11} color={C.dim}>{`  ${r.entity.positionName}`}</T> : null}</T>
        {(team ? r.secondaryStatName : under(r.entity)) ? <T size={11} color={C.dim} numberOfLines={1}>{team ? r.secondaryStatName : under(r.entity)}</T> : null}
      </View>
      <T size={15}>{ltr(r.stats[0]?.value ?? '')}</T>
    </Press>
  );
  return (
    <Box title={t.name} dim style={{ marginTop: near ? 8 : 17 }}>
      {t.rows.slice(0, 3).map(row)}
      <Fold open={all}>{t.rows.slice(3).map((r) => row(r, 3))}</Fold>
      {t.rows.length > 3 ? <Press onPress={() => setAll(!all)} slop={8} style={s.more}><T size={11} color={C.dim}>{all ? 'הצג פחות' : 'הצג הכל'}</T></Press> : null}
    </Box>
  );
}
const s = StyleSheet.create({
  comp: { flexDirection: 'row', alignItems: 'center', gap: 10, minHeight: 44, paddingHorizontal: 18, marginTop: 8 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 63, paddingStart: 8, paddingEnd: 16, borderTopWidth: 1, borderColor: C.line }, more: { height: 26, alignItems: 'center', justifyContent: 'center', borderTopWidth: 1, borderColor: C.line },
});
