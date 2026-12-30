import { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { ask } from '../api/asks';
import { useLive } from '../api/useLive';
import type { Game, Standing, StandingRow } from '../api/types';
import { addDays } from '../lib/day';
import { BASKETBALL, isLive, points } from '../lib/game';
import { Crest, Press } from './kit';
import { Gate } from './State';
import { openTeam, Score } from './games';
import { Swap } from './motion';
import { T } from './T';
import { C, ltr } from './theme';

export const useStandings = (id: number | null) => useLive(id ? ask.standings(id) : null);

/** The games the teams of a table play right now, by number. A game that began before midnight is in yesterday's list. */
function useRunning(rows: StandingRow[]): Map<number, Game> {
  const any = rows.some((r) => r.liveGameId), now = new Date();
  const today = useLive(any ? ask.day(now) : null).data?.games ?? [];
  const late = any && rows.some((r) => r.liveGameId && !today.some((g) => g.id === r.liveGameId)) && today.length > 0;
  const before = useLive(late ? ask.day(addDays(now, -1)) : null).data?.games ?? [];
  return new Map([...before, ...today].filter(isLive).map((g) => [g.id, g]));
}
/** The running score beside a team, as in 365: green when it leads, red when it is behind, yellow when level. */
function Running({ g, team }: { g: Game; team: number }) {
  const home = points(g.homeCompetitor.score), away = points(g.awayCompetitor.score), d = team === g.homeCompetitor.id ? home - away : away - home;
  return <View style={[s.score, { backgroundColor: d > 0 ? C.green : d < 0 ? C.red : C.yellow }]}><Score g={g} size={11} color="#fff" /></View>;
}
export function Rows({ rows, basket, mark = [], dest, game }: { rows: StandingRow[]; basket: boolean; mark?: number[]; dest?: Map<number, string>; /** The game of the page around it, newer than any list. */ game?: Game }) {
  const running = useRunning(rows);
  const on = (r: StandingRow) => (game && isLive(game) && [game.homeCompetitor.id, game.awayCompetitor.id].includes(r.competitor.id) ? game : r.liveGameId ? running.get(r.liveGameId) : undefined);
  const cols = basket ? ['מש׳', 'נצ׳', 'הפ׳', '%'] : ['מש׳', 'ז:ח', 'יחס', 'נק׳'];
  return (
    <View>
      <View style={[s.tr, { minHeight: 32, borderTopWidth: 0 }]}><T size={10.5} color={C.dim} style={s.name}>קבוצה</T>{cols.map((c, i) => <T key={c} size={10.5} color={C.dim} center style={i === 1 ? s.wide : s.num}>{c}</T>)}</View>
      {rows.map((r) => { const g = on(r); return (
        <Press key={r.competitor.id} onPress={() => openTeam(r.competitor.id)} label={`${r.position}, ${r.competitor.name}`} style={[s.tr, mark.includes(r.competitor.id) && { backgroundColor: C.mark }]}>
          <View style={[s.bar, { backgroundColor: dest?.get(r.destinationNum ?? -1) ?? 'transparent' }]} />
          <View style={{ width: 24, alignItems: 'center' }}>{r.trend ? <View style={[s.trend, r.trend > 0 ? s.rose : s.fell]} /> : null}<T size={11} color={C.dim} center>{r.position}</T></View><Crest id={r.competitor.id} size={22} />
          <T size={12} lh={14} style={{ flex: 1 }}>{r.competitor.name}</T>{g ? <Running g={g} team={r.competitor.id} /> : null}
          {(basket ? [r.gamePlayed, r.gamesWon, r.gamesLost, Math.round(Number(r.pct ?? 0) * 100)] : [r.gamePlayed, `${r.against}:${r.for}`, r.ratio, r.points]).map((v, j) => (
            <T key={j} size={12} w={j === 3 ? 700 : 400} center style={j === 1 ? s.wide : s.num}>{ltr(v)}</T>
          ))}
        </Press>
      ); })}
    </View>
  );
}
/** One league table (or one per group), with the places that qualify marked at the edge. */
export function StandingsView({ list, sport, mark = [], game }: { list: Standing[]; sport: number; mark?: number[]; game?: Game }) {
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
      <Swap view={open} at={open}>{nums.map((n) => <View key={n}>{nums.length > 1 && names.get(n) ? <T w={500} style={{ paddingHorizontal: 12, paddingTop: 12 }}>{names.get(n)}</T> : null}<Rows rows={(st.rows ?? []).filter((r) => (r.groupNum ?? 0) === n)} basket={sport === BASKETBALL} mark={mark} dest={dest} game={game} /></View>)}</Swap>
      {used.length ? <View style={s.keys}>{used.map((d) => <View key={d.num} style={s.key}><View style={[s.dot, { backgroundColor: d.color }]} /><T size={10.5} color={C.dim}>{d.name}</T></View>)}</View> : null}
    </View>
  );
}
const HE_GROUP: Record<string, string> = { Eastern: 'מזרח', 'Eastern Conference': 'מזרח', East: 'מזרח', Western: 'מערב', 'Western Conference': 'מערב', West: 'מערב' };
export function LeagueTable({ id, sport, mark, game }: { id: number; sport: number; mark?: number[]; game?: Game }) {
  const live = useStandings(id);
  return <Gate live={live} empty={!live.data?.length} mood="stats" title="אין טבלה בתחרות הזאת"><StandingsView list={live.data ?? []} sport={sport} mark={mark} game={game} /></Gate>;
}
const s = StyleSheet.create({
  tr: { flexDirection: 'row', alignItems: 'center', gap: 6, minHeight: 44, paddingEnd: 8, borderTopWidth: 1, borderColor: C.line },
  name: { flex: 1, paddingStart: 34 }, num: { width: 34 }, wide: { width: 48 },
  trend: { width: 0, height: 0, borderStartWidth: 4, borderEndWidth: 4, borderStartColor: 'transparent', borderEndColor: 'transparent' }, rose: { borderBottomWidth: 6, borderBottomColor: C.green }, fell: { borderTopWidth: 6, borderTopColor: C.red },
  score: { height: 17, borderRadius: 9, paddingHorizontal: 7, justifyContent: 'center' },
  bar: { width: 3, alignSelf: 'stretch' }, keys: { flexDirection: 'row', flexWrap: 'wrap', gap: 12, padding: 12, borderTopWidth: 1, borderColor: C.line },
  key: { flexDirection: 'row', alignItems: 'center', gap: 6 }, dot: { width: 9, height: 9, borderRadius: 5 },
  stages: { flexDirection: 'row', flexWrap: 'wrap', paddingHorizontal: 8 }, stage: { minHeight: 44, justifyContent: 'center', paddingHorizontal: 8 },
});
