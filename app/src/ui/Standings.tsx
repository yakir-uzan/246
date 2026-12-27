import { useState, type ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';
import { ask } from '../api/asks';
import { useLive } from '../api/useLive';
import type { Standing, StandingRow } from '../api/types';
import { BASKETBALL } from '../lib/game';
import { Crest, Press } from './kit';
import { Gate } from './State';
import { openTeam } from './games';
import { Swap } from './motion';
import { T } from './T';
import { C, ltr } from './theme';

export const useStandings = (id: number | null) => useLive(id ? ask.standings(id) : null);

/** score: the running score beside each of the two teams of a game. */
export function Rows({ rows, basket, mark = [], dest, score }: { rows: StandingRow[]; basket: boolean; mark?: number[]; dest?: Map<number, string>; score?: (team: number) => ReactNode }) {
  const cols = basket ? ['מש׳', 'נצ׳', 'הפ׳', '%'] : ['מש׳', 'ז:ח', 'יחס', 'נק׳'];
  return (
    <View>
      <View style={[s.tr, { minHeight: 32, borderTopWidth: 0 }]}><T size={10.5} color={C.dim} style={s.name}>קבוצה</T>{cols.map((c, i) => <T key={c} size={10.5} color={C.dim} center style={i === 1 ? s.wide : s.num}>{c}</T>)}</View>
      {rows.map((r) => (
        <Press key={r.competitor.id} onPress={() => openTeam(r.competitor.id)} label={`${r.position}, ${r.competitor.name}`} style={[s.tr, mark.includes(r.competitor.id) && { backgroundColor: C.mark }]}>
          <View style={[s.bar, { backgroundColor: dest?.get(r.destinationNum ?? -1) ?? 'transparent' }]} />
          <View style={{ width: 24, alignItems: 'center' }}>{r.trend ? <View style={[s.trend, r.trend > 0 ? s.rose : s.fell]} /> : null}<T size={11} color={C.dim} center>{r.position}</T></View><Crest id={r.competitor.id} size={22} />
          <T size={12} lh={14} style={{ flex: 1 }}>{r.competitor.name}</T>{score?.(r.competitor.id)}
          {(basket ? [r.gamePlayed, r.gamesWon, r.gamesLost, Math.round(Number(r.pct ?? 0) * 100)] : [r.gamePlayed, `${r.against}:${r.for}`, r.ratio, r.points]).map((v, j) => (
            <T key={j} size={12} w={j === 3 ? 700 : 400} center style={j === 1 ? s.wide : s.num}>{ltr(v)}</T>
          ))}
        </Press>
      ))}
    </View>
  );
}
/** One league table (or one per group), with the places that qualify marked at the edge. */
export function StandingsView({ list, sport, mark = [] }: { list: Standing[]; sport: number; mark?: number[] }) {
  const [open, setOpen] = useState(0);
  const st = list[open] ?? list[0];
  if (!st?.rows?.length) return <T color={C.dim} center style={{ padding: 20 }}>אין טבלה בתחרות הזאת</T>;
  const nums = [...new Set(st.rows.map((r) => r.groupNum ?? 0))];
  const names = new Map((st.groups ?? []).map((g) => [g.num, HE_GROUP[g.name] ?? g.name]));
  const dest = new Map((st.destinations ?? []).map((d) => [d.num, d.color]));
  const used = (st.destinations ?? []).filter((d) => st.rows?.some((r) => r.destinationNum === d.num));
  return (
    <View>
      {list.length > 1 ? <View style={s.stages}>{list.map((l, i) => <Press key={i} selected={i === open} onPress={() => setOpen(i)} style={s.stage}><T size={11} color={i === open ? C.text : C.dim} w={i === open ? 500 : 400}>{l.displayName ?? `שלב ${i + 1}`}</T></Press>)}</View> : null}
      <Swap view={open} at={open}>{nums.map((n) => <View key={n}>{nums.length > 1 && names.get(n) ? <T w={500} style={{ paddingHorizontal: 12, paddingTop: 12 }}>{names.get(n)}</T> : null}<Rows rows={(st.rows ?? []).filter((r) => (r.groupNum ?? 0) === n)} basket={sport === BASKETBALL} mark={mark} dest={dest} /></View>)}</Swap>
      {used.length ? <View style={s.keys}>{used.map((d) => <View key={d.num} style={s.key}><View style={[s.dot, { backgroundColor: d.color }]} /><T size={10.5} color={C.dim}>{d.name}</T></View>)}</View> : null}
    </View>
  );
}
const HE_GROUP: Record<string, string> = { Eastern: 'מזרח', 'Eastern Conference': 'מזרח', East: 'מזרח', Western: 'מערב', 'Western Conference': 'מערב', West: 'מערב' };
export function LeagueTable({ id, sport, mark }: { id: number; sport: number; mark?: number[] }) {
  const live = useStandings(id);
  return <Gate live={live} empty={!live.data?.length} mood="stats" title="אין טבלה בתחרות הזאת"><StandingsView list={live.data ?? []} sport={sport} mark={mark} /></Gate>;
}
const s = StyleSheet.create({
  tr: { flexDirection: 'row', alignItems: 'center', gap: 6, minHeight: 44, paddingEnd: 8, borderTopWidth: 1, borderColor: C.line },
  name: { flex: 1, paddingStart: 34 }, num: { width: 34 }, wide: { width: 48 },
  trend: { width: 0, height: 0, borderStartWidth: 4, borderEndWidth: 4, borderStartColor: 'transparent', borderEndColor: 'transparent' }, rose: { borderBottomWidth: 6, borderBottomColor: C.green }, fell: { borderTopWidth: 6, borderTopColor: C.red },
  bar: { width: 3, alignSelf: 'stretch' }, keys: { flexDirection: 'row', flexWrap: 'wrap', gap: 12, padding: 12, borderTopWidth: 1, borderColor: C.line },
  key: { flexDirection: 'row', alignItems: 'center', gap: 6 }, dot: { width: 9, height: 9, borderRadius: 5 },
  stages: { flexDirection: 'row', flexWrap: 'wrap', paddingHorizontal: 8 }, stage: { minHeight: 44, justifyContent: 'center', paddingHorizontal: 8 },
});
