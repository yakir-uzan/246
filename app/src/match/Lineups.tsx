import { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import Svg, { Ellipse, G, Path } from 'react-native-svg';
import type { Competitor, LineupMember } from '../api/types';
import { minute } from '../lib/game';
import { Box, Face, Press, Segment } from '../ui/kit';
import { State } from '../ui/State';
import { ArrowDown, ArrowUp } from '../ui/Icon';
import { Swap } from '../ui/motion';
import { T } from '../ui/T';
import { C, LTR, ltr } from '../ui/theme';
import { Mark, rateColor, short, squad, useMatch } from './shared';

/* The pitch, seen from behind the goal: narrow at the far end. */
const W = 390, H = 432, TOP = 26;
const halfAt = (v: number) => 150 + v * 78;
const at = (u: number, v: number) => `${(195 + u * halfAt(v)).toFixed(1)} ${(TOP + v * (H - TOP)).toFixed(1)}`;
const shape = (...a: [number, number][]) => `M${a.map(([u, v]) => at(u, v)).join('L')}Z`;
const GRASS = shape([-1.1, 0], [1.1, 0], [1.1, 1], [-1.1, 1]);
const BANDS = [1, 3, 5, 7, 9].map((i) => shape([-1.1, i / 10], [1.1, i / 10], [1.1, (i + 1) / 10], [-1.1, (i + 1) / 10]));
const LINES = [shape([-0.98, 0.03], [0.98, 0.03], [0.98, 0.95], [-0.98, 0.95]), shape([-0.5, 0.03], [0.5, 0.03], [0.5, 0.17], [-0.5, 0.17]), shape([-0.5, 0.95], [0.5, 0.95], [0.5, 0.78], [-0.5, 0.78]), shape([-0.22, 0.95], [0.22, 0.95], [0.22, 0.88], [-0.22, 0.88]), `M${at(-0.98, 0.47)}L${at(0.98, 0.47)}`];
const Pitch = () => (
  <Svg style={StyleSheet.absoluteFill} width="100%" height="100%" viewBox={`0 0 ${W} ${H}`} preserveAspectRatio="none">
    <Path d={GRASS} fill="#328a41" />{BANDS.map((d) => <Path key={d} d={d} fill="#2b7a37" />)}
    <G fill="none" stroke="#ffffff70" strokeWidth={1.5}>{LINES.map((d) => <Path key={d} d={d} />)}<Ellipse cx={195} cy={TOP + 0.47 * (H - TOP)} rx={52} ry={38} /></G>
  </Svg>
);
export function Rating({ r }: { r?: number }) { return r && r > 0 ? <View style={[s.rate, { backgroundColor: rateColor(r) }]}><T size={10} w={700} color="#000" lh={11}>{r.toFixed(1)}</T></View> : null; }

/** A player's face with shirt number, rating, goals, cards and the change arrow. */
function Bubble({ m, dir, size = 46 }: { m: LineupMember; dir?: 'in' | 'out'; size?: number }) {
  const { member, notes } = useMatch();
  const p = member(m.id), n = p?.jerseyNumber;
  return (
    <View style={{ width: size, height: size }}>
      <Face id={p?.athleteId} size={size} rw={0} />
      {n !== undefined && n >= 0 ? <View style={s.no}><T size={9.5} w={600} color="#000" lh={11}>{n}</T></View> : null}
      <View style={s.rt}><Rating r={m.ranking} /></View>
      <View style={s.marks}>{notes(m.id).map((e, i) => <Mark key={i} e={e} ring />)}</View>
      {dir ? <View style={s.arrow}>{dir === 'in' ? <ArrowUp size={11} color="#3f9a2e" sw={4} /> : <ArrowDown size={11} color="#e0364a" sw={4} />}</View> : null}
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
  const { member, open, swap } = useMatch();
  const start = squad(c, 1), bench = squad(c, 2), out = squad(c, 3), coach = squad(c, 4)[0];
  const came = bench.filter((m) => m.substitution).sort((a, b) => (a.substitution?.time ?? 0) - (b.substitution?.time ?? 0)), sat = bench.filter((m) => !m.substitution);
  const placed = start.filter((m) => m.yardFormation?.fieldLine !== undefined && m.yardFormation.fieldSide !== undefined);
  if (!start.length && !bench.length && !out.length) return <State mood="squad" title="ההרכב עוד לא פורסם" />;
  return (
    <>
      {c.lineups?.status === 'משוער' ? <T size={11} color={C.dim} center style={{ marginTop: 12 }}>הרכב משוער</T> : null}
      {placed.length ? (
        <View style={[s.pitch, LTR]}><Pitch />
          {placed.map((m) => {
            const v = 0.88 - (m.yardFormation?.fieldLine ?? 0) * 0.0083, half = (halfAt(v) / W) * 100;
            return <Press key={m.id} onPress={() => open(m.id)} label={short(member(m.id))} style={[s.p, { left: `${50 + (((m.yardFormation?.fieldSide ?? 50) - 50) / 50) * half * 0.76}%`, top: `${((TOP + v * (H - TOP)) / H) * 100}%` }]}><Bubble m={m} dir={swap.has(m.id) ? 'out' : undefined} /><T size={10.5} lh={12} center numberOfLines={2} style={s.name}>{short(member(m.id))}</T></Press>; // rtl-ok: positions on a physical pitch
          })}
          {c.lineups?.formation ? <View style={s.form}><T size={11}>{ltr(c.lineups.formation)}</T></View> : null}
        </View>
      ) : start.length ? <Box title="הרכב"><Grid list={start} /></Box> : null}
      {came.length ? <Box title="חילופים"><View style={s.grid}>{came.map((m) => {
        const e = swap.get(m.id);
        return <Press key={m.id} onPress={() => open(m.id)} style={s.cell}><View><Bubble m={m} dir="in" /><View style={s.min}><T size={10.5} lh={13}>{e ? minute(e) : ltr(`${m.substitution?.time}'`)}</T></View></View><T size={11} lh={14} color={C.in} center style={{ marginTop: 6 }}>{member(m.id)?.name}</T><T size={10.5} lh={13} color={C.out} center>{member(m.substitution?.playerId)?.name}</T></Press>;
      })}</View></Box> : null}
      {coach ? <Box title="מאמן"><Row m={coach} /></Box> : null}
      {sat.length ? <Box title="ספסל"><Grid list={sat} /></Box> : null}
      {out.length ? <Box title="שחקנים חסרים">{out.map((m) => <Row key={m.id} m={m} sub={m.injury?.reason ?? m.suspension?.reason ?? m.position?.name} />)}</Box> : null}
    </>
  );
}
function Grid({ list }: { list: LineupMember[] }) {
  const { member, open } = useMatch();
  return <View style={s.grid}>{list.map((m) => <Press key={m.id} onPress={() => open(m.id)} style={s.cell}><Bubble m={m} /><T size={11} lh={14} center style={{ marginTop: 6 }}>{member(m.id)?.name}</T><T size={10.5} lh={13} color={C.dim} center>{m.formation?.name ?? m.position?.name}</T></Press>)}</View>;
}
function Row({ m, sub }: { m: LineupMember; sub?: string }) {
  const { member, open } = useMatch();
  const p = member(m.id);
  return <Press onPress={() => open(m.id)} style={s.row}><Face id={p?.athleteId} /><View><T>{p?.name}</T>{sub ? <T size={11} color={C.dim}>{sub}</T> : null}</View></Press>;
}
const s = StyleSheet.create({
  pitch: { height: H, marginTop: 14 }, p: { position: 'absolute', width: 76, marginLeft: -38, marginTop: -36, alignItems: 'center', gap: 5 }, name: { textShadowColor: '#000', textShadowRadius: 3, textShadowOffset: { width: 0, height: 1 } }, // rtl-ok: positions on a physical pitch
  no: { position: 'absolute', top: -4, right: -6, minWidth: 18, height: 18, borderRadius: 9, backgroundColor: '#fff', alignItems: 'center', justifyContent: 'center', paddingHorizontal: 4 }, rt: { position: 'absolute', bottom: -5, right: -9 }, // rtl-ok: positions on a physical pitch
  rate: { borderRadius: 8, paddingHorizontal: 6, paddingVertical: 2 }, marks: { position: 'absolute', left: -9, bottom: -4, flexDirection: 'row', gap: 1 }, arrow: { position: 'absolute', top: 16, right: -12, width: 16, height: 16, borderRadius: 8, backgroundColor: '#fff', alignItems: 'center', justifyContent: 'center' }, // rtl-ok: positions on a physical pitch
  form: { position: 'absolute', bottom: 10, right: 10, backgroundColor: '#00000066', borderRadius: 11, paddingHorizontal: 11, paddingVertical: 3 }, // rtl-ok: positions on a physical pitch
  grid: { flexDirection: 'row', flexWrap: 'wrap', paddingVertical: 14, paddingHorizontal: 6, rowGap: 16 }, cell: { width: '33.33%', alignItems: 'center', paddingHorizontal: 3 }, min: { position: 'absolute', top: 0, left: -38, width: 36, alignItems: 'center' }, // rtl-ok: positions on a physical pitch
  row: { flexDirection: 'row', alignItems: 'center', gap: 11, paddingHorizontal: 12, minHeight: 54, borderTopWidth: 1, borderColor: C.line, marginTop: -1.5 },
});
