import { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { api } from '../api/client';
import type { Game } from '../api/types';
import { useLive } from '../api/useLive';
import { gameChannels } from '../data/channels';
import { BASKETBALL, clock, FOOTBALL, isDone, isPre, points, shortDay } from '../lib/game';
import { Box, Face, Line, Press, Tabs } from '../ui/kit';
import { State } from '../ui/State';
import { GameRow, openPlayer, openTeam } from '../ui/games';
import { T } from '../ui/T';
import { C, ltr } from '../ui/theme';
import { Events } from './Events';
import { useMatch } from './shared';

export function Details() {
  const { g } = useMatch();
  const venue = g.venue, ref = g.officials?.[0], ch = gameChannels(g);
  return (
    <>
      <Quarters /><Events /><KeyPlayers /><NextGames /><NetTime />
      <Box title="פרטי המשחק">
        <Line label="מועד" value={ltr(`${shortDay(g.startTime)}, ${clock(g.startTime)}`)} />
        {ch.length ? <Line label="ערוץ" value={ch.map((c) => c.name).join(', ')} /> : null}
        {venue?.name ? <Line label={g.sportId === FOOTBALL ? 'אצטדיון' : 'אולם'} value={venue.name} /> : null}
        {ref ? <Line label="שופט" value={ref.name} /> : null}
        {venue?.attendance && !isPre(g) ? <Line label="קהל" value={ltr(venue.attendance.toLocaleString('en'))} /> : null}
      </Box>
      {isPre(g) && !ch.length && !venue?.name ? <State mood="soon" title="פרטים נוספים יופיעו לקראת המשחק" /> : null}
    </>
  );
}
function Quarters() {
  const { g } = useMatch();
  const q = (g.stages ?? []).filter((s) => /רבע|הארכה/.test(s.name) && s.homeCompetitorScore >= 0);
  if (g.sportId !== BASKETBALL || !q.length) return null;
  return (
    <Box title="סיכום תוצאות">
      <View style={s.tr}><View style={{ flex: 1 }} />{q.map((x) => <T key={x.id} size={11} color={C.dim} center style={s.q}>{x.name.replace('רבע ', "ר'")}</T>)}<T size={11} center style={s.sum}>תוצאה</T></View>
      {[g.homeCompetitor, g.awayCompetitor].map((c, i) => (
        <Press key={c.id} onPress={() => openTeam(c.id)} style={[s.tr, c.isWinner && { backgroundColor: C.mark }]}><T size={13} w={c.isWinner ? 700 : 400} style={{ flex: 1, paddingHorizontal: 12 }} numberOfLines={1}>{c.shortName ?? c.name}</T>
          {q.map((x) => { const us = i ? x.awayCompetitorScore : x.homeCompetitorScore, them = i ? x.homeCompetitorScore : x.awayCompetitorScore; return <T key={x.id} size={12.5} color={us > them ? C.blue : C.dim} center style={s.q}>{points(us)}</T>; })}<View style={[s.sum, s.total, { backgroundColor: c.isWinner ? C.blue : '#46555e' }]}><T size={13} center>{points(c.score)}</T></View></Press>
      ))}
    </Box>
  );
}
/** After the game: when each of the two plays again. */
function NextGames() {
  const { g } = useMatch(), done = isDone(g);
  const next = useLive(done ? `next-${g.id}` : null, async () => {
    const all = await Promise.all([g.homeCompetitor.id, g.awayCompetitor.id].map(async (id) => ((await api.fixtures(id)).games ?? []).filter((x) => isPre(x) && x.id !== g.id).sort((x, y) => x.startTime.localeCompare(y.startTime))[0]));
    return all.filter((x, i) => x && all.findIndex((y) => y?.id === x.id) === i) as Game[];
  }, { fresh: 1_800_000 });
  return next.data?.length ? <Box title="המשחק הבא">{next.data.map((x, i) => <GameRow key={x.id} g={x} first={!i} dated />)}</Box> : null;
}
function KeyPlayers() {
  const { g } = useMatch();
  const cats = (g.topPerformers?.categories ?? []).filter((k) => k.homePlayer?.stats?.length && k.awayPlayer);
  const [at, setAt] = useState(0);
  const k = cats[at] ?? cats[0], h = k?.homePlayer, a = k?.awayPlayer;
  if (!k || !h || !a) return null;
  return (
    <Box title="שחקנים מובילים">
      {cats.length > 1 ? <Tabs size={12.5} items={cats.map((c, i) => ({ k: String(i), t: c.name }))} value={String(cats.indexOf(k))} onChange={(v) => setAt(Number(v))} /> : null}
      <View style={s.kp}>
        <Press onPress={() => openPlayer(h.athleteId)} style={s.kf}><Face id={h.athleteId} size={64} /><T size={12} center>{h.shortName ?? h.name}</T></Press>
        <View style={{ gap: 8 }}>{(h.stats ?? []).map((x, i) => <View key={x.name} style={s.kr}><Chip v={x.value} /><T size={11} color={C.dim} center style={{ width: 74 }}>{x.name}</T><Chip v={a.stats?.[i]?.value ?? '-'} /></View>)}</View>
        <Press onPress={() => openPlayer(a.athleteId)} style={s.kf}><Face id={a.athleteId} size={64} /><T size={12} center>{a.shortName ?? a.name}</T></Press>
      </View>
    </Box>
  );
}
const Chip = ({ v }: { v: string }) => <View style={s.chip}><T size={11} w={500} center>{ltr(v)}</T></View>;
function NetTime() {
  const { g } = useMatch();
  const net = g.actualPlayTime?.actualTime, all = g.actualPlayTime?.totalTime;
  if (!net || !all?.progress) return null;
  return <Box title="זמן משחק בפועל"><View style={{ padding: 14, gap: 7 }}>{([[net.name, net.progress / all.progress, C.blue], [all.name, 1, C.dim]] as const).map(([t, p, c]) => <View key={t} style={{ gap: 7 }}><T size={11}>{t}</T><View style={s.track}><View style={[s.fill, { width: `${Math.min(1, p) * 100}%`, backgroundColor: c }]} /></View></View>)}</View></Box>;
}
const s = StyleSheet.create({
  tr: { flexDirection: 'row', alignItems: 'center', minHeight: 34 }, q: { width: 34 }, sum: { width: 44 }, total: { alignSelf: 'stretch', justifyContent: 'center' },
  kp: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingVertical: 14, paddingHorizontal: 6 }, kf: { flex: 1, alignItems: 'center', gap: 7 }, kr: { flexDirection: 'row', alignItems: 'center' },
  chip: { width: 44, backgroundColor: '#000', borderRadius: 6, paddingVertical: 5 }, track: { height: 8, borderRadius: 4, backgroundColor: '#33403f', overflow: 'hidden' }, fill: { height: 8, borderRadius: 4 },
});
