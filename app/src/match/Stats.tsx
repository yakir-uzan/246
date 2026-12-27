import { useMemo, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import Svg, { Circle, G, Path, Rect } from 'react-native-svg';
import { ask } from '../api/asks';
import { useLive } from '../api/useLive';
import type { TeamStat } from '../api/types';
import { inkOn, isLive, isPre } from '../lib/game';
import { Box, Face, More, Press } from '../ui/kit';
import { Gate } from '../ui/State';
import { Ball } from '../ui/Icon';
import { T } from '../ui/T';
import { C, LTR, ltr } from '../ui/theme';
import { useMatch } from './shared';

function useStatCats() {
  const { g } = useMatch();
  const live = useLive(ask.gameStats(g));
  const cats = useMemo(() => {
    const by = new Map<number, { name: string; cat: string; order: number; h?: TeamStat; a?: TeamStat }>();
    for (const x of live.data ?? []) {
      const r = by.get(x.id) ?? { name: x.name, cat: x.categoryName ?? 'נתונים עיקריים', order: x.categoryOrder ?? 0 };
      if (x.competitorId === g.homeCompetitor.id) r.h ??= x; else if (x.competitorId === g.awayCompetitor.id) r.a ??= x;
      by.set(x.id, r);
    }
    const rows = [...by.values()].filter((r) => r.h && r.a).sort((x, y) => x.order - y.order);
    return [...new Set(rows.map((r) => r.cat))].map((c) => ({ c, rows: rows.filter((r) => r.cat === c) }));
  }, [live.data, g.homeCompetitor.id, g.awayCompetitor.id]);
  return { live, cats };
}
type Row = { name: string; h?: TeamStat; a?: TeamStat };
function StatRow({ r, first }: { r: Row; first: boolean }) {
  const { colors } = useMatch(), lead = r.h?.markedTeam || r.a?.markedTeam;
  return <View style={[s.row, first && { borderTopWidth: 0 }]}><Value v={r.h?.value} bg={lead === 1 ? colors[0] : undefined} /><T size={12} lh={15} color="#dfe2e3" center style={{ flex: 1 }}>{r.name}</T><Value v={r.a?.value} bg={lead === 2 ? colors[1] : undefined} end /></View>;
}
/** The first three numbers, on the details page. */
export function StatsPeek({ more }: { more: () => void }) {
  const { cats } = useStatCats();
  const all = cats.flatMap((c) => c.rows), first = [...all.filter((r) => r.h?.isMajor), ...all.filter((r) => !r.h?.isMajor)].slice(0, 3);
  return cats.length ? <Box title="סטטיסטיקות">{first.map((r, i) => <StatRow key={r.name} r={r} first={!i} />)}<More onPress={more} /></Box> : null;
}
export function Stats() {
  const { g } = useMatch(), { live, cats } = useStatCats();
  return (
    <><Shots />
      <Gate live={live} empty={!cats.length} mood={isPre(g) ? 'soon' : 'stats'} title={isPre(g) ? 'הסטטיסטיקות יופיעו כשהמשחק יתחיל' : 'אין סטטיסטיקות למשחק הזה'}>
        {cats.map(({ c, rows }) => <Box key={c} title={c}>{rows.map((r, i) => <StatRow key={r.name} r={r} first={!i} />)}</Box>)}
      </Gate></>
  );
}
const Value = ({ v = '-', bg, end }: { v?: string; bg?: string; end?: boolean }) => <View style={{ width: 96, alignItems: end ? 'flex-end' : 'flex-start' }}><View style={[s.val, bg ? { backgroundColor: bg } : null]}><T size={12} w={500} color={bg ? inkOn(bg) : C.text} numberOfLines={1}>{ltr(v)}</T></View></View>;

/** Every shot on one pitch: the home team attacks up the left side, exactly as in the data. Tapping shows who and how. */
function Shots() {
  const { g, colors, member, open } = useMatch();
  const [on, setOn] = useState<number | null>(null);
  const shots = (g.chartEvents?.events ?? []).filter((e) => e.line !== undefined && e.side !== undefined);
  if (!shots.length) return null;
  const x = on === null ? undefined : shots[on], p = member(x?.playerId);
  return (
    <Box title="מפת בעיטות">
      <View style={[{ aspectRatio: 1.55 }, LTR]}>
        <Svg width="100%" height="100%" viewBox="0 0 310 200"><Path fill="#328a41" d="M0 0h310v200H0z" />{[1, 3, 5, 7, 9].map((i) => <Rect key={i} fill="#2b7a37" x={i * 31} width={31} height={200} />)}<G fill="none" stroke="#ffffffb0" strokeWidth={1.3}><Path d="M9 8h292v184H9zM155 8v184M9 48h47v104H9M301 48h-47v104h47M9 76h16v48H9M301 76h-16v48h16" /><Circle cx={155} cy={100} r={26} /></G></Svg>
        {shots.map((e, i) => {
          const home = e.competitorNum === 1, line = e.line ?? 0, sd = e.side ?? 0, c = home ? colors[0] : colors[1];
          // rtl-ok: positions on a physical shot map
          return <Press key={i} label={`${member(e.playerId)?.name ?? ''}, ${e.outcome?.name ?? ''}`} selected={on === i} onPress={() => setOn(i)} style={[s.hit, { left: `${3 + 0.94 * (home ? sd : 100 - sd)}%`, top: `${4 + 0.92 * (home ? 100 - line : line)}%`, zIndex: on === i ? 3 : e.outcome?.id === 0 ? 2 : 1, transform: [{ scale: on === i ? 1.45 : 1 }] }]}>
            {e.outcome?.id === 0 ? <View style={[s.goal, { borderColor: c }]}><Ball size={16} /></View> : <View style={[s.dot, { borderColor: c }]} />}</Press>;
        })}
      </View>
      {x ? <Press onPress={() => open(x.playerId)} style={s.who}><Face id={p?.athleteId} /><View style={{ flex: 1 }}><T>{p?.name}</T><T size={11} color={C.dim}>{[x.outcome?.name, x.bodyPart, x.xg ? `שערים צפויים ${ltr(x.xg)}` : ''].filter(Boolean).join(' · ')}</T></View><T w={600}>{ltr(x.time.replace(/ /g, '').replace(/׳/g, "'"))}</T></Press>
        : <View style={[s.who, { justifyContent: 'center' }]}><T size={11} color={C.dim}>לחיצה על בעיטה מציגה פרטים</T></View>}
    </Box>
  );
}
const s = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', minHeight: 46, paddingHorizontal: 10, paddingVertical: 6, borderTopWidth: 1, borderColor: C.line }, val: { borderRadius: 13, paddingHorizontal: 9, paddingVertical: 3 },
  hit: { position: 'absolute', width: 30, height: 30, marginLeft: -15, marginTop: -15, alignItems: 'center', justifyContent: 'center' }, dot: { width: 13, height: 13, borderRadius: 7, backgroundColor: '#dfe5e0', borderWidth: 2.5 }, goal: { borderWidth: 2, borderRadius: 11 }, // rtl-ok: positions on a physical shot map
  who: { flexDirection: 'row', alignItems: 'center', gap: 10, minHeight: 58, paddingHorizontal: 12 },
});
