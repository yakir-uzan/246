import { memo } from 'react';
import { StyleSheet, View } from 'react-native';
import { router } from 'expo-router';
import { ask } from '../api/asks';
import type { Competitor, Game } from '../api/types';
import { useLive } from '../api/useLive';
import { gameChannels } from '../data/channels';
import { clock, FOOTBALL, isDone, isLive, isPre, points, sameDay, shortDay, stateText } from '../lib/game';
import { LiveClock } from './LiveClock';
import { ChannelChip, Crest, Press } from './kit';
import { Through } from './Icon';
import { T } from './T';
import { C, END as END_ALIGN, ltr, START } from './theme';

export const openGame = (id: number) => router.push({ pathname: '/match/[id]', params: { id: String(id) } });
export const openTeam = (id: number) => router.push({ pathname: '/team/[id]', params: { id: String(id) } });
export const openPlayer = (id?: number) => { if (id) router.push({ pathname: '/player/[id]', params: { id: String(id) } }); };
export const openLeague = (id: number) => router.push({ pathname: '/league/[id]', params: { id: String(id) } });

export function Score({ g, size, w = 400, color = C.text }: { g: Game; size: number; w?: 400 | 600; color?: string }) {
  if (isPre(g)) return <T size={size} w={w} color={color}>{ltr(clock(g.startTime))}</T>;
  // Three pieces in a right-to-left row: the home score stays on the home team's side.
  return <View style={{ flexDirection: 'row', gap: size > 20 ? 6 : 3.5 }}><T size={size} w={w} color={color}>{points(g.homeCompetitor.score)}</T><T size={size} w={w} color={color}>-</T><T size={size} w={w} color={color}>{points(g.awayCompetitor.score)}</T></View>;
}
export const said = (g: Game) => `${g.homeCompetitor.name} נגד ${g.awayCompetitor.name}, ${isPre(g) ? clock(g.startTime) : `${points(g.homeCompetitor.score)} ${points(g.awayCompetitor.score)}, ${g.statusText}`}`;

/** Under the score: how it was decided, or the channel while the game is still ahead or running. */
const noteOf = (g: Game) => g.winDescription || g.aggregateText, channelOf = (g: Game) => (isDone(g) ? undefined : gameChannels(g)[0]);
const Note = ({ t }: { t: string }) => <T size={11} lh={14} color={C.dim} center>{t}</T>;
const Under = ({ g, plain }: { g: Game; plain?: boolean }) => {
  const note = noteOf(g), ch = plain ? undefined : channelOf(g);
  return note || ch ? <View style={s.under}>{note ? <Note t={note} /> : null}{ch ? <ChannelChip c={ch} h={17} /> : null}</View> : null;
};
/** The running clock of a football game, second by second. The day's list only has the minute; the game's own answer has the seconds. */
function Clock({ g }: { g: Game }) {
  const q = isLive(g) && g.sportId === FOOTBALL ? { ...ask.game(g.id), every: 30_000 } : null, full = useLive(q).data;
  return q && full && isLive(full) ? <LiveClock g={full} at={q.key} size={11} color={C.red} /> : <T size={11} lh={15.5} color={isLive(g) ? C.red : C.dim}>{stateText(g)}</T>;
}
/** A live game of mine: large crests and score. The channel stands between the teams; a sentence gets a line of its own below their names. */
export const BigGame = memo(function BigGame({ g }: { g: Game }) {
  const note = noteOf(g), ch = channelOf(g);
  return (
    <Press onPress={() => openGame(g.id)} label={said(g)} style={s.big}>
      <View style={{ flexDirection: 'row' }}>
        <View style={s.side}><Crest id={g.homeCompetitor.id} size={40} /><T size={12.5} lh={15} center>{g.homeCompetitor.name}</T></View>
        <View style={s.mid}><Clock g={g} /><View><Score g={g} size={22.5} w={600} /><Reds n={g.homeCompetitor.redCards} big /><Reds n={g.awayCompetitor.redCards} away big /></View>{ch ? <View style={{ marginTop: 6 }}><ChannelChip c={ch} h={17} /></View> : null}</View>
        <View style={s.side}><Crest id={g.awayCompetitor.id} size={40} /><T size={12.5} lh={15} center>{g.awayCompetitor.name}</T></View>
      </View>
      {note ? <View style={s.note}><Note t={note} /></View> : null}
    </Press>
  );
});
/** A team in a row: its name beside its crest, the blue mark when it went through, red cards beside the score. */
const Team = ({ c, away, done }: { c: Competitor; away?: boolean; done: boolean }) => {
  const name = <T size={12.5} lh={15} numberOfLines={2} style={{ flex: 1, textAlign: away ? START : END_ALIGN }} w={done && c.isWinner ? 700 : 400}>{c.name}</T>;
  const crest = <View><Crest id={c.id} size={24} />{c.isQualified || c.toQualify ? <View accessibilityLabel="העפילה" style={[s.through, away ? { end: -8 } : { start: -8 }]}><Through size={8} /></View> : null}</View>;
  return <View style={s.team}>{away ? <>{crest}{name}</> : <>{name}{crest}</>}</View>;
};
const Reds = ({ n = 0, away, big }: { n?: number; away?: boolean; big?: boolean }) => (n > 0 ? <View accessibilityLabel={`כרטיסים אדומים: ${n}`} style={[s.red, big && s.bigRed, away ? { end: big ? -14 : 8 } : { start: big ? -14 : 8 }]}>{n > 1 ? <T size={8} lh={10} w={700} center>{n}</T> : null}</View> : null);
/** Every other game. dated: lists that span days show the day above the score. plain: without the channel, where it already stands above. */
export const GameRow = memo(function GameRow({ g, first, dated, plain }: { g: Game; first?: boolean; dated?: boolean; plain?: boolean }) {
  const done = isDone(g), h = g.homeCompetitor, a = g.awayCompetitor;
  const top = dated && !isLive(g) ? (sameDay(new Date(g.startTime), new Date()) ? 'היום' : ltr(shortDay(g.startTime))) : stateText(g);
  return (
    <Press onPress={() => openGame(g.id)} label={said(g)} style={[s.row, first && s.first]}>
      <View style={s.teams}>
        <Team c={h} done={done} />
        <View style={s.rmid}>{top ? <T size={11} lh={14} color={isLive(g) ? C.red : C.dim} numberOfLines={1} style={s.over}>{top}</T> : null}<Score g={g} size={15} color={done ? C.dim : C.text} /><Reds n={h.redCards} /><Reds n={a.redCards} away /></View>
        <Team c={a} away done={done} />
      </View>
      <Under g={g} plain={plain} />
    </Press>
  );
});
const s = StyleSheet.create({
  first: { borderTopWidth: 0 },
  big: { paddingTop: 14, paddingBottom: 17, borderTopWidth: 1, borderColor: C.line },
  side: { flex: 1, alignItems: 'center', gap: 8, paddingHorizontal: 4 }, mid: { width: 99, alignItems: 'center', gap: 2, paddingTop: 1 },
  row: { borderTopWidth: 1, borderColor: C.line }, teams: { flexDirection: 'row', alignItems: 'center', height: 55 },
  team: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: 7.5, paddingHorizontal: 0 }, through: { position: 'absolute', top: -4 },
  rmid: { width: 79, height: 55, alignItems: 'center', justifyContent: 'center' }, over: { position: 'absolute', top: 4 },
  red: { position: 'absolute', top: 22, width: 7.5, height: 10.5, borderRadius: 1.5, backgroundColor: C.red },
  bigRed: { top: 9 }, note: { marginTop: 10, paddingHorizontal: 12 },
  under: { alignItems: 'center', gap: 5, marginTop: -10, paddingBottom: 6, paddingHorizontal: 12 },
});
