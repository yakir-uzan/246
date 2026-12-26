import { memo } from 'react';
import { StyleSheet, View } from 'react-native';
import { router } from 'expo-router';
import type { Game } from '../api/types';
import { gameChannels } from '../data/channels';
import { clock, isDone, isLive, isPre, points, sameDay, shortDay, stateText } from '../lib/game';
import { ChannelChip, Crest, Press } from './kit';
import { T } from './T';
import { C, END as END_ALIGN, ltr } from './theme';

export const openGame = (id: number) => router.push({ pathname: '/match/[id]', params: { id: String(id) } });
export const openTeam = (id: number) => router.push({ pathname: '/team/[id]', params: { id: String(id) } });
export const openPlayer = (id?: number) => { if (id) router.push({ pathname: '/player/[id]', params: { id: String(id) } }); };
export const openLeague = (id: number) => router.push({ pathname: '/league/[id]', params: { id: String(id) } });

export function Score({ g, size, w = 400, color = C.text }: { g: Game; size: number; w?: 400 | 600; color?: string }) {
  if (isPre(g)) return <T size={size} w={w} color={color}>{ltr(clock(g.startTime))}</T>;
  // Three pieces in a right-to-left row: the home score stays on the home team's side.
  return <View style={{ flexDirection: 'row', gap: size > 20 ? 8 : 6 }}><T size={size} w={w} color={color}>{points(g.homeCompetitor.score)}</T><T size={size} w={w} color={color}>-</T><T size={size} w={w} color={color}>{points(g.awayCompetitor.score)}</T></View>;
}
const said = (g: Game) => `${g.homeCompetitor.name} נגד ${g.awayCompetitor.name}, ${isPre(g) ? clock(g.startTime) : `${points(g.homeCompetitor.score)} ${points(g.awayCompetitor.score)}, ${g.statusText}`}`;

/** A live game of mine: large crests and score. */
export const BigGame = memo(function BigGame({ g, first }: { g: Game; first?: boolean }) {
  const ch = gameChannels(g)[0];
  return (
    <Press onPress={() => openGame(g.id)} label={said(g)} style={[s.big, first && s.first]}>
      <View style={s.side}><Crest id={g.homeCompetitor.id} size={46} /><T size={14.5} center>{g.homeCompetitor.name}</T></View>
      <View style={s.mid}><T size={12.5} color={isLive(g) ? C.red : C.dim}>{stateText(g)}</T><Score g={g} size={26} w={600} />{ch ? <ChannelChip c={ch} /> : null}</View>
      <View style={s.side}><Crest id={g.awayCompetitor.id} size={46} /><T size={14.5} center>{g.awayCompetitor.name}</T></View>
    </Press>
  );
});
/** Every other game. dated: lists that span days show the day above the score. */
export const GameRow = memo(function GameRow({ g, first, dated, plain }: { g: Game; first?: boolean; dated?: boolean; /** Without the channel, where it already stands above. */ plain?: boolean }) {
  const ch = plain ? undefined : gameChannels(g)[0], done = isDone(g), h = g.homeCompetitor, a = g.awayCompetitor;
  const top = dated && !isLive(g) ? (sameDay(new Date(g.startTime), new Date()) ? 'היום' : ltr(shortDay(g.startTime))) : stateText(g);
  return (
    <Press onPress={() => openGame(g.id)} label={said(g)} style={[s.row, first && s.first]}>
      <T size={14.5} lh={17} style={{ flex: 1 }} w={done && h.isWinner ? 700 : 400}>{h.name}</T><Crest id={h.id} />
      <View style={s.rmid}>{top ? <T size={12.5} color={isLive(g) ? C.red : C.dim} numberOfLines={1}>{top}</T> : null}<Score g={g} size={17} color={done ? C.dim : C.text} />{ch ? <ChannelChip c={ch} /> : null}</View>
      <Crest id={a.id} /><T size={14.5} lh={17} style={{ flex: 1, textAlign: END_ALIGN }} w={done && a.isWinner ? 700 : 400}>{a.name}</T>
    </Press>
  );
});
const s = StyleSheet.create({
  first: { borderTopWidth: 0 },
  big: { flexDirection: 'row', alignItems: 'flex-start', paddingTop: 15, paddingBottom: 14, paddingHorizontal: 8, borderTopWidth: 1.5, borderColor: C.line },
  side: { flex: 1, alignItems: 'center', gap: 8 },
  mid: { alignItems: 'center', gap: 5, minWidth: 84 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 8, minHeight: 62, paddingVertical: 10, paddingHorizontal: 8, borderTopWidth: 1.5, borderColor: C.line },
  rmid: { width: 84, alignItems: 'center', gap: 4 },
});
