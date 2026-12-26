import { useMemo, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import type { GameEvent } from '../api/types';
import { EV, FOOTBALL, inOrder, isDone, minute, points } from '../lib/game';
import { Box, Face, Press, Tabs } from '../ui/kit';
import { Swap, Woodwork } from '../ui/Icon';
import { T } from '../ui/T';
import { C, END, START } from '../ui/theme';
import { isOwn, Mark, short, useMatch } from './shared';

const FIRST_HALF = 6, HALF_TIME = 7;
type Row = { e: GameEvent; h: number; a: number };

/** Goals, cards and every substitution, newest at the top. */
export function Events() {
  const { g } = useMatch();
  const [top, setTop] = useState<'all' | 'top'>('all');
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
      <Tabs size={14.5} items={[{ k: 'all', t: 'הכל' }, { k: 'top', t: 'פופולריים' }]} value={top} onChange={setTop} />
      <View style={{ paddingVertical: 10 }}>
        <View style={s.line} />
        {isDone(g) ? <Break t="סיום" h={g.homeCompetitor.score} a={g.awayCompetitor.score} /> : null}
        {late.map((r) => <One key={`${r.e.order}-${r.e.gameTime}-${r.e.playerId}`} {...r} />)}
        {half && (late.length || isDone(g)) ? <Break t="מחצית" h={half.homeCompetitorScore} a={half.awayCompetitorScore} /> : null}
        {early.map((r) => <One key={`${r.e.order}-${r.e.gameTime}-${r.e.playerId}`} {...r} />)}
      </View>
    </Box>
  );
}
const Pair = ({ h, a, size = 13.5 }: { h?: number; a?: number; size?: number }) => <View style={{ flexDirection: 'row', gap: 3 }}>{[points(h), '-', points(a)].map((v, i) => <T key={i} size={size} w={600}>{v}</T>)}</View>;
const Break = ({ t, h, a }: { t: string; h?: number; a?: number }) => <View style={s.brk}><T size={12.5}>{t}</T><Pair h={h} a={a} size={12.5} /></View>;

function One({ e, h, a }: Row) {
  const { g, member, open } = useMatch();
  const away = e.competitorId !== g.homeCompetitor.id, p = member(e.playerId), other = member(e.extraPlayers?.[0]), kind = e.eventType.id;
  const align = { textAlign: away ? END : START } as const;
  const note = kind === EV.goal ? (isOwn(e) ? 'שער עצמי' : /פנדל/.test(e.eventType.subTypeName ?? '') ? 'פנדל' : short(other)) : kind === EV.woodwork ? 'קורה' : kind === EV.yellow || kind === EV.red || kind === EV.sub ? '' : /[א-ת]/.test(e.eventType.name) ? e.eventType.name : '';
  const time = minute(e);
  const body = ( // rtl-ok: the away side mirrors the home side
    <View style={[s.side, away && { flexDirection: 'row-reverse' }]}>
      {kind === EV.sub ? <View style={{ flexDirection: away ? 'row-reverse' : 'row' }}><View style={[s.under, away && { alignItems: 'flex-end' }]}><Face id={p?.athleteId} size={34} ring={C.green} rw={2} /></View><Face id={other?.athleteId} size={34} ring={C.red} rw={2} /></View> : <Face id={p?.athleteId} size={36} />}
      <View style={{ flex: 1 }}>
        {kind === EV.sub ? <><T size={13.5} color={C.in} style={align}>{short(p)}</T><T size={13.5} color={C.out} style={align}>{short(other)}</T></> : (
          <><View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 5, justifyContent: away ? 'flex-end' : 'flex-start' }}><T size={13.5}>{short(p)}</T>{kind === EV.goal ? <Pair h={h} a={a} /> : null}</View>{note ? <T size={12} color={C.dim} style={align}>{note}</T> : null}</>
        )}
      </View>
      {kind === EV.sub ? <Swap /> : kind === EV.woodwork ? <Woodwork /> : kind === EV.goal || kind === EV.yellow || kind === EV.red ? <Mark e={e} /> : null}
    </View>
  );
  return (
    <Press onPress={() => open(e.playerId)} label={`${time}, ${short(p)}`} style={s.ev}>
      {away ? <View style={{ flex: 1 }} /> : body}<View style={s.time}><T size={time.includes('+') ? 11.5 : 12.5} w={500} color={time.includes('+') ? C.red : C.text}>{time}</T></View>{away ? body : <View style={{ flex: 1 }} />}
    </Press>
  );
}
const s = StyleSheet.create({
  line: { position: 'absolute', top: 14, bottom: 14, start: '50%', width: 1, backgroundColor: '#4a5559' },
  ev: { flexDirection: 'row', alignItems: 'center', minHeight: 48, paddingVertical: 4, paddingHorizontal: 8 }, side: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: 7 },
  // Narrower than the face, so the next one tucks under it.
  under: { width: 21, zIndex: 1, alignItems: 'flex-start' },
  time: { width: 48, alignItems: 'center', backgroundColor: C.card, paddingVertical: 3 },
  brk: { alignSelf: 'center', flexDirection: 'row', gap: 7, marginVertical: 5, backgroundColor: '#000', borderWidth: 1, borderColor: '#4a5559', borderRadius: 12, paddingHorizontal: 14, paddingVertical: 3 },
});
