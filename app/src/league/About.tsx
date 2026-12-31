import { StyleSheet, View } from 'react-native';
import { ask } from '../api/asks';
import { league, type LeagueInfo } from '../api/league';
import { useLive } from '../api/useLive';
import { leaders, record, teamsOf, winners, type Won } from '../lib/league';
import { GameRow, openPlayer, openTeam } from '../ui/games';
import { Box, Crest, Cut, Face, More, Press, Trio } from '../ui/kit';
import { Rows } from '../ui/Standings';
import { State } from '../ui/State';
import { T } from '../ui/T';
import { C, ltr } from '../ui/theme';
import { Field, Rating, Sign } from '../match/Field';

/** The first page of a competition: who holds it, the game to watch, the head of the table and the best eleven of the round. */
export function About({ info, go }: { info: LeagueInfo; go: (k: 'games' | 'table') => void }) {
  const { c } = info, past = useLive(c.hasHistory ? league.history(c.id) : null), main = useLive(league.main(c.id)), table = useLive(c.hasStandings ? ask.standings(c.id) : null), week = useLive(league.week(c.id));
  const g = main.data?.games?.[0], round = g?.roundNum && g.roundName ? `${g.roundName} ${g.roundNum}` : g?.stageName, list = table.data ?? [], top = leaders(list[0]);
  if ([past, main, table, week].every((x) => !x.data && x.busy)) return <State busy />;
  return (
    <>
      <Holders all={winners(past.data)} info={info} teams={teamsOf(list).length} round={g?.roundNum} />
      {g ? <Box title={['משחק מרכזי', round].filter(Boolean).join(' - ')} style={s.box}><GameRow g={g} first dated /><More t="משחקים" onPress={() => go('games')} /></Box> : null}
      {top.length ? <Box title="טבלה" style={s.box}><Rows rows={top} headers={list[0]?.headers?.filter((h) => h.isMajor)} /><More t="לטבלה המלאה" onPress={() => go('table')} /></Box> : null}
      <Week id={c.id} />
    </>
  );
}
function Holders({ all, info, teams, round }: { all: Won[]; info: LeagueInfo; teams: number; round?: number }) {
  const now = all[0], best = record(all), facts = [...(info.land ? [{ v: info.land.name, t: info.land.isInternational ? 'אזור' : 'מדינה' }] : []), ...(teams ? [{ v: ltr(teams), t: 'קבוצות' }] : []), ...(round ? [{ v: ltr(round), t: 'מחזור' }] : [])];
  if (!now && !facts.length) return null;
  return (
    <Box title="פרטי תחרות" style={{ marginTop: 16 }}>
      {now ? <View style={s.two}><Club who={[now]} t="מחזיקת התואר" />{best ? <><Cut /><Club who={best.who} n={best.n} t="שיא זכיות" /></> : null}</View> : null}
      {facts.length ? <View style={now ? s.facts : undefined}><Trio items={facts} /></View> : null}
    </Box>
  );
}
const Club = ({ who, n, t }: { who: Won[]; n?: number; t: string }) => (
  <View style={s.half}>
    <View style={s.crests}>{who.map((w) => <Press key={w.id} onPress={() => openTeam(w.id)} label={w.name}><Crest id={w.id} size={40} /></Press>)}</View>
    <T size={14.5} lh={20} center numberOfLines={2}>{`${who.map((w) => w.name).join(', ')}${n ? ` (${n})` : ''}`}</T><T size={11} color={C.dim}>{t}</T>
  </View>
);
function Week({ id }: { id: number }) {
  const a = useLive(league.week(id)).data, l = a?.teamOfTheWeek?.lineup, name = a?.teamOfTheWeekList?.find((x) => x.key === a.teamOfTheWeek?.key)?.name;
  const list = (l?.members ?? []).filter((m) => m.yardFormation?.fieldLine !== undefined && m.yardFormation.fieldSide !== undefined);
  if (!list.length) return null;
  return (
    <>
      <T size={12.5} lh={17} color={C.dim} center style={{ marginTop: 28, marginBottom: -22 }}>{name?.startsWith('מחזור') ? `הרכב ${name}` : name ?? 'הרכב השבוע'}</T>
      <Field list={list} name={(m) => m.shortName ?? m.name} onPress={(m) => openPlayer(m.athleteId)} formation={l?.formation} pic={(m) => (
        <View><Face id={m.athleteId} size={40} ring="#cccccc" rw={1} />{m.competitorId ? <Sign x={-0.84} y={-0.81} size={40}><Crest id={m.competitorId} size={10} /></Sign> : null}<View style={s.rate}><Rating r={m.ranking} /></View></View>
      )} />
    </>
  );
}
const s = StyleSheet.create({
  box: { marginTop: 17 }, two: { flexDirection: 'row', paddingVertical: 14 }, half: { flex: 1, alignItems: 'center', gap: 1, paddingHorizontal: 8 }, crests: { flexDirection: 'row', gap: 10, marginBottom: 4 },
  facts: { borderTopWidth: 1, borderColor: C.line }, rate: { position: 'absolute', bottom: -6, start: -20, end: -20, alignItems: 'center' },
});
