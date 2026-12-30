import { useState, type ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';
import type { Competitor, LineupMember } from '../api/types';
import { EV, minute } from '../lib/game';
import { BallSign, Boot, CameOn, CardMark, WentOff, Wordmark } from '../ui/Icon';
import { Box, Face, Flag, Press, Segment } from '../ui/kit';
import { State } from '../ui/State';
import { Swap } from '../ui/motion';
import { T } from '../ui/T';
import { C, LTR, ltr } from '../ui/theme';
import { Pitch, PITCH, spot } from './Pitch';
import { rateColor, RULED, short, squad, useMatch } from './shared';

/** What is written on the white signs. */
const INK = '#151e22';
export function Rating({ r }: { r?: number }) { return r && r > 0 ? <View style={[s.rate, { backgroundColor: rateColor(r) }]}><T size={10} w={700} color="#000" lh={11}>{r.toFixed(1)}</T></View> : null; }

const DOT = 13;
/** One sign on a player's picture. More than one of the same is a number beside it. */
const Sign = ({ x, y, n = 1, size, children }: { /** From the middle of the picture, in its own radius. */ x: number; y: number; n?: number; size: number; children: ReactNode }) => (
  <View style={[s.sign, n > 1 && s.many, { top: size / 2 + (y * size) / 2 - DOT / 2 }, x < 0 ? { right: size / 2 - (x * size) / 2 - DOT / 2 } : { left: size / 2 + (x * size) / 2 - DOT / 2 }]}>{children}{n > 1 ? <T size={9} lh={11} color={INK}>{n}</T> : null}</View> // rtl-ok: places on a picture
);
/** The rating hangs below the picture, so the name under it starts lower. */
const under = (m: LineupMember, gap: number) => ({ marginTop: gap + (m.ranking ? 5 : 0) });
/** A player's picture with shirt number, goals, assists, cards, the change arrow and the rating. */
function Bubble({ m, dir, land }: { m: LineupMember; dir?: 'in' | 'out'; /** The country's flag stands in the number's place. */ land?: boolean }) {
  const { member, notes, assists } = useMatch(), size = 40;
  const p = member(m.id), n = p?.jerseyNumber, all = notes(m.id), goals = all.filter((e) => e.eventType.id === EV.goal && e.eventType.name !== RULED).length, helped = assists(m.id);
  const card = all.filter((e) => e.eventType.id === EV.red || e.eventType.id === EV.yellow).sort((a, b) => b.eventType.id - a.eventType.id)[0];
  return (
    <View style={[{ width: size, height: size }, LTR]}>
      <Face id={p?.athleteId} size={size} ring="#cccccc" rw={1} />
      {land && m.nationalId ? <Sign x={-0.84} y={-0.81} size={size}><Flag id={m.nationalId} size={11} /></Sign> : n !== undefined && n >= 0 ? <Sign x={-0.84} y={-0.81} size={size}><T size={8.5} lh={11} w={500} color={INK} style={s.no}>{n}</T></Sign> : null}
      {goals ? <Sign x={0.85} y={-0.81} n={goals} size={size}><BallSign size={10} /></Sign> : null}
      {helped ? <Sign x={0.85} y={goals ? -0.05 : -0.81} n={helped} size={size}><Boot size={10.5} color={INK} /></Sign> : null}
      {card ? <Sign x={0.85} y={0.73} size={size}><CardMark size={8.5} color={card.eventType.id === EV.yellow ? C.yellow : C.red} /></Sign> : null}
      {dir ? <Sign x={-0.86} y={dir === 'out' ? 0.3 : 0} size={size}>{dir === 'in' ? <CameOn size={9} color={C.green} /> : <WentOff size={9} color={C.red} />}</Sign> : null}
      {m.ranking ? <View style={s.rt}><Rating r={m.ranking} /></View> : null}
    </View>
  );
}
export function Lineups() {
  const { g } = useMatch();
  const [side, setSide] = useState(0);
  const team = side ? g.awayCompetitor : g.homeCompetitor;
  return <><Segment items={[g.homeCompetitor.name, g.awayCompetitor.name]} value={side} onChange={setSide} /><Swap view={side} at={side}><Team c={team} /></Swap></>;
}
function Team({ c }: { c: Competitor }) {
  const { member, open, swap } = useMatch(), [land, setLand] = useState(false);
  const start = squad(c, 1), bench = squad(c, 2), out = squad(c, 3), coach = squad(c, 4)[0];
  const came = bench.filter((m) => m.substitution).sort((a, b) => (a.substitution?.time ?? 0) - (b.substitution?.time ?? 0)), sat = bench.filter((m) => !m.substitution);
  const placed = start.filter((m) => m.yardFormation?.fieldLine !== undefined && m.yardFormation.fieldSide !== undefined);
  if (!start.length && !bench.length && !out.length) return <State mood="squad" title="ההרכב עוד לא פורסם" />;
  return (
    <>
      {c.lineups?.status === 'משוער' ? <T size={11} color={C.dim} center style={{ marginTop: 12 }}>הרכב משוער</T> : null}
      {placed.length ? (
        <View style={s.ground}><View style={[s.pitch, LTR]}><View style={s.field}><Pitch /></View>
          {placed.map((m) => {
            const at = spot(m.yardFormation?.fieldLine ?? 0, m.yardFormation?.fieldSide ?? 50);
            return <Press key={m.id} onPress={() => open(m.id)} label={short(member(m.id))} style={[s.p, { left: `${at.x * 100}%`, top: `${at.y * 100}%` }]}><Bubble m={m} land={land} dir={swap.has(m.id) ? 'out' : undefined} /><T size={10} lh={13} center numberOfLines={1} style={under(m, 2)}>{short(member(m.id))}</T></Press>; // rtl-ok: positions on a physical pitch
          })}
          <Press onPress={() => setLand(!land)} selected={land} label="לאום" slop={10} style={[s.land, land && { backgroundColor: '#fff' }]}><T size={12} lh={15} color={land ? '#2e7a3c' : C.text}>לאום</T></Press>
          <View pointerEvents="none" style={s.logo}><Wordmark width={34} /></View>
          {c.lineups?.formation ? <View style={s.form}><T size={13} lh={16} w={500}>{ltr(c.lineups.formation)}</T></View> : null}
        </View></View>
      ) : start.length ? <Box title="הרכב"><Grid list={start} /></Box> : null}
      {came.length ? <Box title="מחליפים" style={placed.length ? s.near : undefined}><View style={s.grid}>{came.map((m, i) => {
        const e = swap.get(m.id);
        return <Press key={m.id} onPress={() => open(m.id)} style={s.cell}>{i % 3 ? <View style={s.cut} /> : null}<View><Bubble m={m} dir="in" /><View style={s.min}><T size={10.5} lh={13}>{e ? minute(e) : ltr(`${m.substitution?.time}'`)}</T></View></View><T size={11} lh={14} color={C.in} center style={under(m, 6)}>{member(m.id)?.name}</T><T size={10.5} lh={13} color={C.out} center>{member(m.substitution?.playerId)?.name}</T></Press>;
      })}</View></Box> : null}
      {coach ? <Box title="מאמן"><Row m={coach} /></Box> : null}
      {sat.length ? <Box title="ספסל"><Grid list={sat} /></Box> : null}
      {out.length ? <Box title="שחקנים חסרים">{out.map((m) => <Row key={m.id} m={m} sub={m.injury?.reason ?? m.suspension?.reason ?? m.position?.name} />)}</Box> : null}
    </>
  );
}
function Grid({ list }: { list: LineupMember[] }) {
  const { member, open } = useMatch();
  return <View style={s.grid}>{list.map((m) => <Press key={m.id} onPress={() => open(m.id)} style={s.cell}><Bubble m={m} /><T size={11} lh={14} center style={under(m, 6)}>{member(m.id)?.name}</T><T size={10.5} lh={13} color={C.dim} center>{m.formation?.name ?? m.position?.name}</T></Press>)}</View>;
}
function Row({ m, sub }: { m: LineupMember; sub?: string }) {
  const { member, open } = useMatch();
  const p = member(m.id);
  return <Press onPress={() => open(m.id)} style={s.row}><Face id={p?.athleteId} /><View><T>{p?.name}</T>{sub ? <T size={11} color={C.dim}>{sub}</T> : null}</View></Press>;
}
const s = StyleSheet.create({
  // The far end of the pitch is lower than the heads of those who stand there.
  // Room above as the padding of a parent: a margin on a view with a set ratio is taken off its height twice on the phone.
  ground: { paddingTop: 64, paddingHorizontal: 8 }, pitch: { aspectRatio: PITCH.w / PITCH.h }, field: { ...StyleSheet.absoluteFill, borderBottomLeftRadius: 12, borderBottomRightRadius: 12, overflow: 'hidden' }, // rtl-ok: a physical pitch
  p: { position: 'absolute', width: 72, marginLeft: -36, marginTop: -20, alignItems: 'center' }, // rtl-ok: positions on a physical pitch
  sign: { position: 'absolute', minWidth: DOT, height: DOT, borderRadius: DOT / 2, flexDirection: 'row', gap: 1, backgroundColor: '#fff', borderWidth: StyleSheet.hairlineWidth, borderColor: '#cccccc', alignItems: 'center', justifyContent: 'center' },
  no: { letterSpacing: -0.4 },
  many: { paddingHorizontal: 2 },
  rate: { borderRadius: 8, paddingHorizontal: 6, paddingVertical: 2 }, rt: { position: 'absolute', bottom: -6, left: -20, right: -20, alignItems: 'center' }, // rtl-ok: under a picture, both sides alike
  land: { position: 'absolute', bottom: '3.4%', left: 8, width: 84, height: 24, borderRadius: 12, backgroundColor: '#ffffff66', alignItems: 'center', justifyContent: 'center' }, // rtl-ok: positions on a physical pitch
  logo: { position: 'absolute', bottom: '4.4%', start: 0, end: 0, alignItems: 'center', opacity: 0.45 },
  form: { position: 'absolute', bottom: '4%', right: 8, backgroundColor: '#00000021', borderRadius: 10, height: 20, justifyContent: 'center', paddingHorizontal: 8 }, // rtl-ok: positions on a physical pitch
  near: { marginTop: 15 }, cut: { position: 'absolute', start: 0, top: 12, bottom: 0, width: 1, backgroundColor: C.inset },
  grid: { flexDirection: 'row', flexWrap: 'wrap', paddingTop: 23, paddingBottom: 14, paddingStart: 8, rowGap: 16 }, cell: { width: '32.6%', alignItems: 'center', paddingHorizontal: 3 }, min: { position: 'absolute', top: 2, left: -38, width: 36, alignItems: 'center' }, // rtl-ok: positions on a physical pitch
  row: { flexDirection: 'row', alignItems: 'center', gap: 11, paddingHorizontal: 12, minHeight: 54, borderTopWidth: 1, borderColor: C.line, marginTop: -1.5 },
});
