import type { ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';
import { ask } from '../api/asks';
import { useLive } from '../api/useLive';
import { gameChannels } from '../data/channels';
import { clock, FOOTBALL, isLive, isPre } from '../lib/game';
import { dateLine } from '../lib/day';
import { Box, Face, LeagueMark, More, Press } from '../ui/kit';
import { openLeague, openPlayer, Score } from '../ui/games';
import { Ball, CardMark, Pin, Tv } from '../ui/Icon';
import { Rows, useStandings } from '../ui/Standings';
import { State } from '../ui/State';
import { T } from '../ui/T';
import { C, ltr } from '../ui/theme';
import { useMatch } from './shared';

/** Where the two stand in the table, with the score of this game beside each. */
export function TablePeek({ more }: { more: () => void }) {
  const { g } = useMatch(), live = useStandings(g.hasStandings ? g.competitionId : null);
  const two = [g.homeCompetitor, g.awayCompetitor];
  const rows = (live.data ?? []).flatMap((s) => s.rows ?? []).filter((r) => two.some((c) => c.id === r.competitor.id)).slice(0, 2).sort((a, b) => a.position - b.position);
  if (rows.length < 2) return null;
  const score = (team: number) => {
    if (isPre(g)) return null;
    const [us, them] = team === two[0]!.id ? two : [two[1]!, two[0]!], d = (us!.score ?? 0) - (them!.score ?? 0);
    return <View style={[s.score, { backgroundColor: d > 0 ? C.green : d < 0 ? C.red : '#46555e' }]}><Score g={g} size={11.5} w={600} color="#fff" /></View>;
  };
  return <Box title="מיקום בטבלה"><Rows rows={rows} basket={g.sportId !== FOOTBALL} score={isLive(g) ? score : undefined} /><More onPress={more} /></Box>;
}

/** What the people said before the game. Shown only: voting is in 365's own app. */
export function Votes() {
  const { g } = useMatch(), p = g.promotedPredictions?.predictions?.[0];
  const list = p?.options ?? p?.odds?.options ?? [];
  if (!p || !p.totalVotes || list.length < 2) return null;
  const names = list.length === 3 ? ['בית', 'תיקו', 'חוץ'] : ['בית', 'חוץ'];
  return (
    <Box title="ניחושים - לפני המשחק">
      <View style={s.votes}>
        <T size={16} w={700} center>{p.title}</T>
        <T size={11} color={C.dim} center>{`סה"כ הצבעות ${p.totalVotes.toLocaleString('en')}`}</T>
        <View style={s.options}>{list.map((o, i) => <View key={o.num} style={s.option}><T size={14} w={600} color={C.dim}>{ltr(`${o.vote?.percentage ?? 0}%`)}</T><T size={12.5}>{names[i]}</T></View>)}</View>
      </View>
    </Box>
  );
}

export function Referee() {
  const { g } = useMatch(), ref = g.officials?.[0];
  const live = useLive(ref?.athleteId ? ask.player(ref.athleteId) : null);
  if (!ref) return null;
  const a = live.data?.athletes?.[0], stats = a?.highlightStats?.[0]?.stats ?? [];
  const goals = stats.find((x) => x.type === 277), cards = stats.find((x) => x.type === 278);
  return (
    <Box title="שופט">
      <View style={s.ref}>
        <View style={s.who}><Face id={ref.athleteId} size={52} /><T size={12.5} center>{ref.name}</T>{a?.nationalityName ? <T size={11} color={C.dim} center>{a.nationalityName}</T> : null}</View>
        {goals || cards ? <View style={s.who}>{([[goals, <Ball key="b" size={17} />], [cards, <CardMark key="c" size={16} color={C.red} />]] as const).map(([x, icon]) => (x ? <View key={x.name} style={s.stat}>{icon}<View><T size={13} w={600}>{ltr(x.value)}</T><T size={11} color={C.dim}>{x.name}</T></View></View> : null))}</View> : null}
      </View>
      {ref.athleteId ? <More t="לפרופיל המלא" onPress={() => openPlayer(ref.athleteId)} /> : null}
    </Box>
  );
}

export function Info() {
  const { g } = useMatch(), ch = gameChannels(g), v = g.venue, round = g.stageName ?? (g.roundNum ? `${g.roundName ?? 'מחזור'} ${g.roundNum}` : '');
  return (
    <Box title="מידע על המשחק">
      <Row first icon={<View style={s.date}><T size={10.5} lh={13} w={700} color={C.blue} center>{new Date(g.startTime).getDate()}</T></View>} t={dateLine(g.startTime)} sub={clock(g.startTime)} />
      <Row icon={<LeagueMark id={g.competitionId} size={24} />} t={round || (g.competitionDisplayName ?? '')} sub={round ? g.competitionDisplayName : undefined} onPress={() => openLeague(g.competitionId)} />
      {v?.name ? <Row icon={<Pin size={22} color={C.blue} />} t={v.name} sub={[v.capacity ? `מושבים: ${v.capacity.toLocaleString('en')}` : '', v.attendance && !isPre(g) ? `קהל: ${v.attendance.toLocaleString('en')}` : ''].filter(Boolean).join(' · ') || undefined} /> : null}
      {ch.length ? <Row icon={<Tv size={22} color={C.blue} />} t={ch.map((c) => c.name).join(', ')} sub="ערוץ" /> : null}
    </Box>
  );
}
const Row = ({ icon, t, sub, first, onPress }: { icon: ReactNode; t: string; sub?: string; first?: boolean; onPress?: () => void }) => (
  <Press onPress={onPress} label={[t, sub].filter(Boolean).join(', ')} style={[s.row, first && { borderTopWidth: 0 }]}><View style={s.icon}>{icon}</View><View style={{ flex: 1 }}><T size={12.5}>{t}</T>{sub ? <T size={11} color={C.dim}>{sub}</T> : null}</View></Press>
);

/** The second page of the match: what the last games of the two say. No odds and no betting. */
export function Tips() {
  const { g } = useMatch(), live = useLive(ask.trends(g.id));
  if (!live.data?.length) return <State compact mood={live.data ? 'empty' : 'search'} title={live.data ? 'אין המלצות למשחק הזה' : 'טוען'} />;
  return <Box title="המלצות">{live.data.map((t, i) => <View key={t.id} style={[s.tip, !i && { borderTopWidth: 0 }]}><T size={12.5} lh={18}>{t.text}</T></View>)}</Box>;
}
const s = StyleSheet.create({
  score: { borderRadius: 11, paddingHorizontal: 8, paddingVertical: 2 },
  votes: { paddingTop: 14, paddingBottom: 16, gap: 4 }, options: { flexDirection: 'row', paddingTop: 14 }, option: { flex: 1, alignItems: 'center', gap: 14 },
  ref: { flexDirection: 'row', alignItems: 'center', paddingVertical: 12 }, who: { flex: 1, alignItems: 'center', gap: 6 }, stat: { flexDirection: 'row', alignItems: 'center', gap: 10, alignSelf: 'stretch', paddingStart: 8 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 10, minHeight: 48, paddingHorizontal: 10, paddingVertical: 8, borderTopWidth: 1, borderColor: C.line },
  icon: { width: 28, alignItems: 'center' }, date: { width: 22, height: 22, borderWidth: 1.5, borderTopWidth: 5, borderColor: C.blue, borderRadius: 3, justifyContent: 'center' },
  tip: { paddingHorizontal: 12, paddingVertical: 12, borderTopWidth: 1, borderColor: C.line },
});
