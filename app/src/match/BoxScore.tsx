import { useState } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';
import type { LineupMember } from '../api/types';
import { Box, Face, Press, Segment } from '../ui/kit';
import { Swap } from '../ui/motion';
import { State } from '../ui/State';
import { T } from '../ui/T';
import { C, ltr } from '../ui/theme';
import { short, useMatch } from './shared';

const COLS = [['נקודות', 'נק׳'], ['ריבאונדים', 'רב׳'], ['אסיסטים', 'אס׳'], ['דקות', 'דק׳'], ['סלי שדה', 'שדה'], ['שלשות', '3'], ['עונשין', 'עונ׳'], ['חטיפות', 'חט׳'], ['חסימות', 'חס׳'], ['איבודים', 'אי׳'], ['פלוס/מינוס', '+/-']] as const;
const val = (m: LineupMember, k: string) => m.stats?.find((x) => x.name === k)?.value;
const secs = (m: LineupMember) => { const [a = 0, b = 0] = (val(m, 'דקות') ?? '0').replace(/'/g, '').split(':').map(Number); return a * 60 + b; };
/** Basketball: every player who played, points first; the numbers slide sideways and the names stay. */
export function BoxScore() {
  const { g, member, open } = useMatch();
  const [side, setSide] = useState(0);
  const c = side ? g.awayCompetitor : g.homeCompetitor;
  const list = (c.lineups?.members ?? []).filter((m) => secs(m) > 0).sort((a, b) => Number(val(b, 'נקודות') ?? 0) - Number(val(a, 'נקודות') ?? 0));
  return (
    <>
      <Segment items={[g.homeCompetitor.name, g.awayCompetitor.name]} value={side} onChange={setSide} />
      <Swap view={side} at={side}>{list.length ? <Box><View style={{ flexDirection: 'row' }}>
        <View style={{ width: 150 }}><View style={s.h}><T size={11} color={C.dim} style={{ paddingStart: 12 }}>שחקן</T></View>{list.map((m) => <Press key={m.id} onPress={() => open(m.id)} style={s.n}><Face id={member(m.id)?.athleteId} size={30} /><T size={11} lh={14} numberOfLines={2} style={{ flex: 1 }}>{short(member(m.id))}</T></Press>)}</View>
        <ScrollView horizontal showsHorizontalScrollIndicator={false}><View><View style={[s.h, { flexDirection: 'row' }]}>{COLS.map(([k, t]) => <T key={k} size={11} color={C.dim} center style={s.c}>{t}</T>)}</View>
          {list.map((m) => <View key={m.id} style={s.r}>{COLS.map(([k], i) => <T key={k} size={12} w={i ? 400 : 700} center style={s.c}>{ltr(k === 'דקות' ? (val(m, k) ?? '0').split(':')[0] ?? '0' : val(m, k) ?? '0')}</T>)}</View>)}</View></ScrollView>
      </View></Box> : <State mood="soon" title="נתוני השחקנים יופיעו כשהמשחק יתחיל" />}</Swap>
    </>
  );
}
const s = StyleSheet.create({ h: { height: 34, alignItems: 'center', flexDirection: 'row' }, n: { height: 48, flexDirection: 'row', alignItems: 'center', gap: 8, paddingStart: 10, borderTopWidth: 1, borderColor: C.line }, r: { height: 48, flexDirection: 'row', alignItems: 'center', borderTopWidth: 1, borderColor: C.line }, c: { width: 48 } });
