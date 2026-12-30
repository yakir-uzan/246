import { useState } from 'react';
import { ScrollView, StyleSheet, useWindowDimensions, View } from 'react-native';
import { ask } from '../api/asks';
import { useLive } from '../api/useLive';
import type { Game, Standing, StandingRow } from '../api/types';
import { addDays } from '../lib/day';
import { columnsOf, formOf, type Header } from '../lib/columns';
import { isLive, points } from '../lib/game';
import { Crest, Press, Segment } from './kit';
import { Gate } from './State';
import { openGame, openTeam, Score } from './games';
import { Swap } from './motion';
import { T } from './T';
import { C, ltr } from './theme';

/** What does not slide: the edge, the place and the crest. */
const STAY = 62;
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
const FORM = { 0: ['ה', C.red], 1: ['נ', C.green], 2: ['ת', C.yellow] } as const;
const Form = ({ r }: { r: StandingRow }) => <View style={s.form}>{formOf(r).map((x, i) => <View key={i} style={s.ball}><T size={10} lh={13} w={600} color={FORM[x][1]} center>{FORM[x][0]}</T></View>)}</View>;
function Next({ r }: { r: StandingRow }) {
  const g = r.nextMatch, other = g && (g.homeCompetitor.id === r.competitor.id ? g.awayCompetitor : g.homeCompetitor);
  return g && other ? <Press label={`המשחק הבא: ${other.name}`} onPress={() => openGame(g.id)} style={s.next}><Crest id={other.id} size={22} /></Press> : <View style={s.next} />;
}
/** The place and the crest stay; the name and the numbers slide sideways beside them, as in 365. */
export function Rows({ rows, headers, mark = [], dest, cut, game }: { rows: StandingRow[]; headers?: Header[]; mark?: number[]; dest?: Map<number, string>; /** Points taken off, by team. */ cut?: Map<number, number>; /** The game of the page around it, newer than any list. */ game?: Game }) {
  const running = useRunning(rows), screen = useWindowDimensions().width;
  const [room, setRoom] = useState(screen - 16 - STAY);
  const on = (r: StandingRow) => (game && isLive(game) && [game.homeCompetitor.id, game.awayCompetitor.id].includes(r.competitor.id) ? game : r.liveGameId ? running.get(r.liveGameId) : undefined);
  const { main, more } = columnsOf(headers), all = [...main, ...more], name = Math.max(96, room - main.reduce((w, c) => w + c.width, 0));
  const lit = (r: StandingRow) => mark.includes(r.competitor.id) && { backgroundColor: C.mark };
  return (
    <View style={{ flexDirection: 'row' }}>
      <View style={{ width: STAY }}>
        <View style={s.head} />
        {rows.map((r) => { const off = cut?.get(r.competitor.id); return (
          <Press key={r.competitor.id} onPress={() => openTeam(r.competitor.id)} label={`${r.position}, ${r.competitor.name}`} style={[s.tr, lit(r)]}>
            <View style={[s.bar, { backgroundColor: dest?.get(r.destinationNum ?? -1) ?? 'transparent' }]} />
            <View style={s.place}>{r.trend ? <View style={[s.trend, r.trend > 0 ? s.rose : s.fell]} /> : null}<T size={11} color={C.dim} center>{r.position}</T></View>
            <View><Crest id={r.competitor.id} size={22} />{off ? <View style={s.off}><T size={8} lh={10} w={700}>{ltr(off)}</T></View> : null}</View>
          </Press>
        ); })}
      </View>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} scrollEnabled={more.length > 0} onLayout={(e) => setRoom(e.nativeEvent.layout.width)} style={{ flex: 1 }}>
        <View>
          <View style={s.head}><T size={10.5} color={C.dim} style={{ width: name }}>קבוצה</T>{all.map((c) => <T key={c.key} size={10.5} color={C.dim} center style={{ width: c.width }}>{c.name}</T>)}</View>
          {rows.map((r) => { const g = on(r); return (
            <Press key={r.competitor.id} onPress={() => openTeam(r.competitor.id)} label={r.competitor.name} style={[s.tr, lit(r)]}>
              <View style={[s.name, { width: name }]}><T size={12} lh={14} numberOfLines={2} style={{ flex: 1 }}>{r.competitor.name}</T>{g ? <Running g={g} team={r.competitor.id} /> : null}</View>
              {all.map((c) => (c.text ? <T key={c.key} size={12} w={c.bold ? 700 : 400} center style={{ width: c.width }}>{ltr(c.text(r))}</T> : <View key={c.key} style={{ width: c.width }}>{c.key === 'recentForm' ? <Form r={r} /> : <Next r={r} />}</View>))}
            </Press>
          ); })}
        </View>
      </ScrollView>
    </View>
  );
}
/** One league table (or one per group), with the places that qualify marked at the edge. */
export function StandingsView({ list, mark = [], game }: { list: Standing[]; mark?: number[]; game?: Game }) {
  const [open, setOpen] = useState(0);
  const st = list[open] ?? list[0];
  if (!st?.rows?.length) return <T color={C.dim} center style={{ padding: 20 }}>אין טבלה בתחרות הזאת</T>;
  const nums = [...new Set(st.rows.map((r) => r.groupNum ?? 0))];
  const names = new Map((st.groups ?? []).map((g) => [g.num, HE_GROUP[g.name] ?? g.name]));
  const dest = new Map((st.destinations ?? []).map((d) => [d.num, d.color]));
  const taken = st.pointsDeductions ?? [], cut = new Map<number, number>();
  for (const d of taken) cut.set(d.competitorId, (cut.get(d.competitorId) ?? 0) + d.points);
  const club = new Map(st.rows.map((r) => [r.competitor.id, r.competitor.name])), rules = st.competitionRules?.descriptions ?? [];
  const used = (st.destinations ?? []).filter((d) => st.rows?.some((r) => r.destinationNum === d.num));
  return (
    <View>
      {list.length > 1 ? <View style={s.stages}>{list.map((l, i) => <Press key={i} selected={i === open} onPress={() => setOpen(i)} style={s.stage}><T size={11} color={i === open ? C.text : C.dim} w={i === open ? 500 : 400}>{l.displayName ?? `שלב ${i + 1}`}</T></Press>)}</View> : null}
      <Swap view={open} at={open}>{nums.map((n) => <View key={n}>{nums.length > 1 && names.get(n) ? <T w={500} style={{ paddingHorizontal: 12, paddingTop: 12 }}>{names.get(n)}</T> : null}<Rows rows={(st.rows ?? []).filter((r) => (r.groupNum ?? 0) === n)} headers={st.headers} mark={mark} dest={dest} cut={cut} game={game} /></View>)}</Swap>
      {used.length ? <View style={s.keys}>{used.map((d) => <View key={d.num} style={s.key}><View style={[s.dot, { backgroundColor: d.color }]} /><T size={10.5} color={C.dim}>{d.name}</T></View>)}</View> : null}
      {taken.length || rules.length ? <View style={s.notes}>
        {taken.map((d, i) => <T key={i} size={10.5} lh={15} color={C.dim}>{`${club.get(d.competitorId) ?? ''}: ${d.deductionText ?? ''}`}</T>)}
        {rules.length ? <T size={10.5} lh={15} color={C.dim}>{`בשוויון נקודות: ${rules.join(', ')}`}</T> : null}
      </View> : null}
    </View>
  );
}
const HE_GROUP: Record<string, string> = { Eastern: 'מזרח', 'Eastern Conference': 'מזרח', East: 'מזרח', Western: 'מערב', 'Western Conference': 'מערב', West: 'מערב' };
const PARTS = ['טבלה', 'בית', 'חוץ'];
/** The table of a league, whole or only the games at home or away. */
export function LeagueTable({ id, mark, game }: { id: number; mark?: number[]; game?: Game }) {
  const [part, setPart] = useState(0);
  const whole = useStandings(id), some = useLive(part ? ask.standings(id, part + 1) : null), live = part ? some : whole;
  const split = (whole.data ?? []).some((x) => (x.filterTypes?.length ?? 0) > 1);
  return (
    <View>
      {split ? <View style={s.parts}><Segment items={PARTS} value={part} onChange={setPart} /></View> : null}
      <Gate live={live} empty={!live.data?.length} mood="stats" title="אין טבלה בתחרות הזאת"><Swap view={part} at={part}><StandingsView list={live.data ?? []} mark={mark} game={game} /></Swap></Gate>
    </View>
  );
}
/** Some team of the table plays right now. */
export const useTableLive = (id: number | null) => (useStandings(id).data ?? []).some((x) => x.rows?.some((r) => r.liveGameId));
const s = StyleSheet.create({
  tr: { flexDirection: 'row', alignItems: 'center', height: 44, borderTopWidth: 1, borderColor: C.line }, head: { flexDirection: 'row', alignItems: 'center', height: 32 },
  place: { width: 28, alignItems: 'center' }, name: { flexDirection: 'row', alignItems: 'center', gap: 6, paddingEnd: 6 }, parts: { paddingBottom: 12 },
  off: { position: 'absolute', top: -5, end: -6, minWidth: 15, height: 12, borderRadius: 6, paddingHorizontal: 2, backgroundColor: C.red, alignItems: 'center', justifyContent: 'center' },
  form: { flexDirection: 'row', justifyContent: 'center', gap: 4 }, ball: { width: 21, height: 21, borderRadius: 11, borderWidth: 1, borderColor: '#3a474e', alignItems: 'center', justifyContent: 'center' },
  next: { height: 43, alignItems: 'center', justifyContent: 'center' }, notes: { padding: 12, gap: 4, borderTopWidth: 1, borderColor: C.line },
  trend: { width: 0, height: 0, borderStartWidth: 4, borderEndWidth: 4, borderStartColor: 'transparent', borderEndColor: 'transparent' }, rose: { borderBottomWidth: 6, borderBottomColor: C.green }, fell: { borderTopWidth: 6, borderTopColor: C.red },
  score: { height: 17, borderRadius: 9, paddingHorizontal: 7, justifyContent: 'center' },
  bar: { width: 3, alignSelf: 'stretch' }, keys: { flexDirection: 'row', flexWrap: 'wrap', gap: 12, padding: 12, borderTopWidth: 1, borderColor: C.line },
  key: { flexDirection: 'row', alignItems: 'center', gap: 6 }, dot: { width: 9, height: 9, borderRadius: 5 },
  stages: { flexDirection: 'row', flexWrap: 'wrap', paddingHorizontal: 8 }, stage: { minHeight: 44, justifyContent: 'center', paddingHorizontal: 8 },
});
