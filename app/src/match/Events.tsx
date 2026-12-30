import { useMemo, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import type { GameEvent } from '../api/types';
import { EV, FOOTBALL, isDone, isLive, minute, points } from '../lib/game';
import { inOrder } from '../lib/timeline';
import { Box, Press, Tabs } from '../ui/kit';
import { Swap, Watch, Woodwork } from '../ui/Icon';
import { Fold, Swap as Change } from '../ui/motion';
import { T } from '../ui/T';
import { C, END, START } from '../ui/theme';
import { isOwn, Mark, short, useMatch } from './shared';

const FIRST_HALF = 6, HALF_TIME = 7;
type Row = { e: GameEvent; h: number; a: number };

/** Goals and sendings-off, or everything, newest at the top. */
export function Events() {
  const { g } = useMatch();
  // A running game shows everything that happened, until the person chooses.
  const [chosen, setTop] = useState<'all' | 'top' | null>(null), top = chosen ?? (isLive(g) ? 'all' : 'top');
  const { late, early } = useMemo(() => {
    let h = 0, a = 0;
    const rows = inOrder(g.events ?? []).map((e): Row => { if (e.eventType.id === EV.goal) { if (e.competitorId === g.homeCompetitor.id) h++; else a++; } return { e, h, a }; });
    const seen = rows.filter((r) => top === 'all' || r.e.eventType.id === EV.goal || r.e.eventType.id === EV.red).reverse();
    return { late: seen.filter((r) => r.e.statusId !== FIRST_HALF), early: seen.filter((r) => r.e.statusId === FIRST_HALF) };
  }, [g, top]);
  if (g.sportId !== FOOTBALL || !g.events?.length) return null;
  const half = g.stages?.find((s) => s.id === HALF_TIME);
  return (
    <Box title="אירועי המשחק">
      <Tabs size={12.5} items={[{ k: 'top', t: 'מרכזיים' }, { k: 'all', t: 'הצג הכל' }]} value={top} onChange={setTop} />
      <Fold now={top}><Change view={top} at={top === 'top' ? 0 : 1} style={s.all}>
        <View style={s.line} />
        {isDone(g) ? <Break t={/פנדל|הארכה/.test(g.statusText) ? 'סיום' : 'סוף 90 דקות'} h={g.homeCompetitor.score} a={g.awayCompetitor.score} /> : null}
        {late.map((r) => <One key={`${r.e.order}-${r.e.gameTime}-${r.e.playerId}`} {...r} />)}
        {half && (late.length || isDone(g)) ? <Break t="מחצית" h={half.homeCompetitorScore} a={half.awayCompetitorScore} /> : null}
        {early.map((r) => <One key={`${r.e.order}-${r.e.gameTime}-${r.e.playerId}`} {...r} />)}
        <View style={s.watch}><Watch /></View>
      </Change></Fold>
    </Box>
  );
}
/** The score after a goal; the side that scored stands out. */
const After = ({ h, a, by, end }: { h: number; a: number; by: 0 | 1; end?: boolean }) => <View style={[s.after, end && { justifyContent: 'flex-end' }]}><T size={11} lh={15} w={by ? 400 : 700}>{h}</T><T size={11} lh={15}>-</T><T size={11} lh={15} w={by ? 700 : 400}>{a}</T></View>;
const Break = ({ t, h, a }: { t: string; h?: number; a?: number }) => <View style={s.brk}><T size={12} lh={16} color={C.dim}>{t}</T><View style={s.after}>{[points(h), '-', points(a)].map((v, i) => <T key={i} size={12} lh={16} color={C.dim}>{v}</T>)}</View></View>;

function One({ e, h, a }: Row) {
  const { g, member, open } = useMatch();
  const away = e.competitorId !== g.homeCompetitor.id, p = member(e.playerId), other = member(e.extraPlayers?.[0]), kind = e.eventType.id;
  const align = { textAlign: away ? START : END } as const, full = (m?: typeof p) => m?.name ?? short(m);
  const note = kind === EV.goal ? [isOwn(e) ? 'שער עצמי' : /פנדל/.test(e.eventType.subTypeName ?? '') ? 'פנדל' : '', full(other)].filter(Boolean).join(', ') : kind === EV.woodwork ? 'קורה' : kind === EV.yellow || kind === EV.red || kind === EV.sub ? '' : /[א-ת]/.test(e.eventType.name) ? e.eventType.name : '';
  const time = minute(e);
  // A goal that was taken back is named by what happened, the player under it.
  const ruled = e.eventType.name === 'השער נפסל', why = (kind === EV.yellow || kind === EV.red) && /[א-ת]/.test(e.eventType.subTypeName ?? '') ? e.eventType.subTypeName : '';
  const words = (
    <View style={s.words}>
      <T size={12.5} lh={17} color={kind === EV.sub ? C.green : C.text} style={align}>{ruled ? e.eventType.name : full(p)}</T>
      {kind === EV.sub ? <T size={11} lh={15} color={C.dim} style={align}>{full(other)}</T> : ruled || why || note ? <T size={11} lh={15} color={C.dim} style={align}>{ruled ? full(p) : why || note}</T> : null}
      {kind === EV.goal ? <After h={h} a={a} by={away ? 1 : 0} end={!away} /> : null}
    </View>
  );
  const icon = <View style={[s.icon, kind === EV.sub && s.pair]}>{kind === EV.sub ? <Swap /> : kind === EV.woodwork ? <Woodwork size={15} /> : kind === EV.goal || kind === EV.yellow || kind === EV.red || ruled ? <Mark e={e} size={15} /> : null}</View>;
  return (
    <Press onPress={() => open(e.playerId)} label={`${time}, ${short(p)}`} style={s.ev}>
      {away ? <View style={s.side} /> : <View style={s.side}>{words}{icon}</View>}
      <View style={s.time}><T size={time.includes('+') ? 10.5 : 11.5} lh={17} w={600}>{time}</T></View>
      {away ? <View style={s.side}>{icon}{words}</View> : <View style={s.side} />}
    </Press>
  );
}
const s = StyleSheet.create({
  all: { paddingTop: 16, paddingBottom: 9 }, line: { position: 'absolute', top: 24, bottom: 24, start: '50%', width: 1, backgroundColor: '#5b666b' },
  ev: { flexDirection: 'row', alignItems: 'flex-start', minHeight: 44, paddingBottom: 6 }, side: { flex: 1, flexDirection: 'row' },
  words: { flex: 1, paddingHorizontal: 8 }, icon: { width: 38, height: 17, alignItems: 'center', justifyContent: 'center' }, pair: { height: 32 }, after: { flexDirection: 'row', gap: 3 },
  time: { width: 42, alignItems: 'center', backgroundColor: C.card },
  brk: { alignSelf: 'center', flexDirection: 'row', alignItems: 'center', gap: 5, height: 25, marginBottom: 28, backgroundColor: '#000', borderWidth: 1, borderColor: '#8a9296', borderRadius: 13, paddingHorizontal: 8 },
  watch: { alignSelf: 'center', backgroundColor: C.card, paddingTop: 3 },
});
