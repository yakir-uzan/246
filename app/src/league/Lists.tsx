import { useMemo, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { ask } from '../api/asks';
import { league } from '../api/league';
import { useLive } from '../api/useLive';
import { teamsOf, winners } from '../lib/league';
import { picks, usePicks } from '../store/picks';
import { openTeam } from '../ui/games';
import { Box, Crest, IconButton, More, Press } from '../ui/kit';
import { Star } from '../ui/Icon';
import { Gate } from '../ui/State';
import { T } from '../ui/T';
import { C, ltr } from '../ui/theme';

/** Every team of the competition, each with its star. */
export function Teams({ id, sport }: { id: number; sport: number }) {
  const live = useLive(ask.standings(id)), mine = usePicks(), list = useMemo(() => teamsOf(live.data ?? []), [live.data]);
  return <Gate live={live} empty={!list.length} mood="squad" title="אין רשימת קבוצות"><Box>{list.map((c, i) => {
    const on = mine.teams.some((t) => t.id === c.id);
    return <View key={c.id} style={[s.row, !i && s.first]}><Press role="link" onPress={() => openTeam(c.id)} label={c.name} style={s.team}><Crest id={c.id} size={32} /><T size={14} style={{ flex: 1 }} numberOfLines={1}>{c.name}</T></Press><IconButton label={on ? `הסרת ${c.name} מהקבוצות שלי` : `הוספת ${c.name} לקבוצות שלי`} selected={on} onPress={() => picks.team({ id: c.id, name: c.name, sport: c.sportId ?? sport, color: c.color })}><Star on={on} size={20} /></IconButton></View>;
  })}</Box></Gate>;
}
const SOME = 20;
/** Who won, year by year. */
export function History({ id }: { id: number }) {
  const live = useLive(league.history(id)), [all, setAll] = useState(false), list = useMemo(() => winners(live.data), [live.data]);
  return <Gate live={live} empty={!list.length} mood="stats" title="אין היסטוריה"><Box title="זוכה">
    {(all ? list : list.slice(0, SOME)).map((w, i) => <Press key={`${w.season}${i}`} role="link" onPress={() => openTeam(w.id)} label={`${w.season}, ${w.name}`} style={[s.row, s.won, !i && s.first]}><Crest id={w.id} size={36} /><View style={{ flex: 1, gap: 1 }}><T size={11.5} lh={16} w={600}>{ltr(w.season)}</T><T size={14} lh={19}>{w.name}</T>{w.note ? <T size={11} lh={15} color={C.dim}>{w.note}</T> : null}</View></Press>)}
    {!all && list.length > SOME ? <More t="הצג הכל" onPress={() => setAll(true)} /> : null}
  </Box></Gate>;
}
const s = StyleSheet.create({ row: { flexDirection: 'row', alignItems: 'center', minHeight: 54, borderTopWidth: 1, borderColor: C.line, paddingEnd: 4 }, first: { borderTopWidth: 0 }, team: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 54, paddingStart: 12 }, won: { minHeight: 70, gap: 12, paddingHorizontal: 12, paddingVertical: 8 } });
