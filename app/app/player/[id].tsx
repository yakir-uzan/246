import { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { useLocalSearchParams } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { api } from '../../src/api/client';
import { useLive } from '../../src/api/useLive';
import type { Athlete, AthleteAnswer, CareerTable } from '../../src/api/types';
import { shortDay, teamHex } from '../../src/lib/game';
import { openGame, openLeague, openTeam } from '../../src/ui/games';
import { Box, Crest, Face, Hero, LeagueMark, Line, PageHead, Pills, Press } from '../../src/ui/kit';
import { State } from '../../src/ui/State';
import { TabScroll } from '../../src/ui/TabScroll';
import { T } from '../../src/ui/T';
import { C, ltr } from '../../src/ui/theme';

type Tab = 'info' | 'stats' | 'games' | 'career' | 'moves' | 'cups';

export default function PlayerScreen() {
  const id = Number(useLocalSearchParams<{ id: string }>().id), { top } = useSafeAreaInsets();
  const live = useLive(id > 0 ? `player-${id}` : null, () => api.athlete(id), { fresh: 600_000 });
  const [tab, setTab] = useState<Tab>('info');
  const a = live.data?.athletes?.[0];
  if (!live.data || !a) return <View style={{ flex: 1, paddingTop: top }}><PageHead title="שחקן" />{live.data ? <State mood="squad" title="אין פרטים על השחקן" /> : live.failed ? <State down onRetry={() => void live.refresh()} /> : <State busy />}</View>;
  const club = live.data.competitors?.find((c) => c.id === a.clubId), trophies = (a.trophies?.categories ?? []).flatMap((c) => c.trophies);
  const tabs: { k: Tab; t: string }[] = [{ k: 'info', t: 'פרטים' }, ...(a.highlightStats?.length ? [{ k: 'stats' as const, t: 'סטטיסטיקות' }] : []), ...(a.lastMatches?.games?.length ? [{ k: 'games' as const, t: 'משחקים' }] : []), ...(a.careerStats?.seasons?.length ? [{ k: 'career' as const, t: 'קריירה' }] : []), ...(a.transfers?.length ? [{ k: 'moves' as const, t: 'העברות' }] : []), ...(trophies.length ? [{ k: 'cups' as const, t: 'תארים' }] : [])];
  return (
    <TabScroll tab={tab} roof={`${teamHex(club?.color)}aa`} head={<Hero color={teamHex(club?.color)} title="">
        <Face id={a.id} size={96} rw={3} ring="#ffffff" />
        <T size={19} w={600} center>{a.name}</T>
        <T color="#ffffffcc" center>{[a.formationPosition?.name ?? a.position?.name, a.jerseyNum && a.jerseyNum > 0 ? `מספר ${a.jerseyNum}` : ''].filter(Boolean).join(' · ')}</T>
        {club ? <Press onPress={() => openTeam(club.id)} style={s.club}><Crest id={club.id} size={24} /><T w={500}>{club.name}</T></Press> : null}
      </Hero>} bar={<Pills items={tabs} value={tab} onChange={setTab} />}>
      {tab === 'info' ? <Info a={a} /> : tab === 'stats' ? <Season a={a} /> : tab === 'games' ? <Last a={a} /> : tab === 'career' ? <Career a={a} /> : tab === 'moves' ? <Moves a={a} all={live.data} /> : <Cups a={a} />}
    </TabScroll>
  );
}
function Info({ a }: { a: Athlete }) {
  const [more, setMore] = useState(false);
  return (
    <>
      <Box title="פרטים אישיים">
        {a.nationalityName ? <Line label="לאום" value={a.nationalityName} /> : null}
        {(a.playerDetails ?? []).map((d) => (/\d+[/.]\d+/.test(d.title) ? <Line key={d.title} label="תאריך לידה" value={`${ltr(d.title)} (${d.value})`} /> : <Line key={d.title} label={d.title} value={d.value} />))}
        {a.contractUntil && !a.contractUntil.startsWith('0001') ? <Line label="חוזה עד" value={ltr(`${new Date(a.contractUntil).getMonth() + 1}/${new Date(a.contractUntil).getFullYear()}`)} /> : null}
        {a.nationalTeamStatsText ? <Line label="נבחרת" value={a.nationalTeamStatsText} onPress={a.nationalTeamId ? () => openTeam(a.nationalTeamId as number) : undefined} /> : null}
      </Box>
      {a.shortBio ? <Box title="על השחקן"><Press onPress={() => setMore(!more)} style={{ padding: 12 }}><T lh={18} numberOfLines={more ? undefined : 6}>{a.shortBio}</T></Press></Box> : null}
    </>
  );
}
function Season({ a }: { a: Athlete }) {
  return <>{(a.highlightStats ?? []).map((h) => (
    <Box key={`${h.competitionId}${h.name}`} title={h.name}><View style={s.grid}>{h.stats.map((x) => <View key={`${x.type}${x.name}`} style={s.cell}><T size={16.5} w={600}>{ltr(x.value)}</T><T size={10.5} lh={13} color={C.dim} center>{x.name}</T></View>)}</View></Box>
  ))}</>;
}
/* The answer names these by number only (football: checked against real goals, cards and minutes). */
const MATCH: Record<number, string> = { 229: 'דקות', 226: 'שערים', 232: 'בישולים', 1: 'צהוב', 0: 'ציון', 11: 'דקות', 92: 'נק׳', 25: 'ריב׳', 26: 'אס׳', 27: 'חט׳', 29: 'חס׳', 88: 'שדה', 17: 'שלוש' };
function Last({ a }: { a: Athlete }) {
  return <Box title="משחקים אחרונים">{(a.lastMatches?.games ?? []).map(({ game: g, played, relatedCompetitor, athleteStats }, i) => {
    const home = g.homeCompetitor.id === relatedCompetitor, us = home ? g.homeCompetitor : g.awayCompetitor, them = home ? g.awayCompetitor : g.homeCompetitor, x = us.score ?? 0, y = them.score ?? 0;
    return <Press key={g.id} onPress={() => openGame(g.id)} style={[s.match, !i && { borderTopWidth: 0 }]}>
      <View style={s.vs}><T size={11} color={C.dim} style={{ width: 40 }}>{ltr(shortDay(g.startTime))}</T><Crest id={them.id} size={26} /><View style={{ flex: 1 }}><T>{them.name}</T><T size={10.5} color={C.dim}>{g.competitionDisplayName}</T></View><View style={[s.res, { backgroundColor: x > y ? C.green : x < y ? C.red : '#5c676b' }]}><T size={11} w={700}>{ltr(`${x}-${y}`)}</T></View></View>
      {played ? <View style={s.stats}>{(athleteStats ?? []).filter((v) => v.value && v.type !== undefined && MATCH[v.type]).map((v) => <View key={v.type} style={{ alignItems: 'center', flex: 1 }}><T size={12} w={600}>{ltr(v.value)}</T><T size={10} color={C.dim} center numberOfLines={1}>{MATCH[v.type as number]}</T></View>)}</View> : <T size={11} color={C.dim} style={{ paddingStart: 40 }}>לא שיחק</T>}
    </Press>;
  })}</Box>;
}
function Career({ a }: { a: Athlete }) {
  return <>{(a.careerStats?.seasons ?? []).filter((q) => q.stats.tables?.some((t) => t.rows.length)).map((q) => <Box key={q.key} title={`עונת ${ltr(q.name)}`}>{(q.stats.tables ?? []).map((t, i) => <CareerRows key={i} t={t} title={q.stats.categories?.[i]?.name} legend={(q.stats.legend ?? []).map((l) => l.title)} />)}</Box>)}</>;
}
function CareerRows({ t, title, legend }: { t: CareerTable; title?: string; legend: string[] }) {
  if (!t.rows.length) return null;
  return (
    <View>
      {title ? <T size={11} w={500} style={{ paddingHorizontal: 12, paddingTop: 10 }}>{title}</T> : null}
      <View style={s.tr}><View style={{ flex: 1 }} />{t.columns.slice(0, 5).map((c, i) => <T key={c.num} size={10} lh={11} color={C.dim} center numberOfLines={2} style={s.num}>{c.name ?? legend[i] ?? ''}</T>)}</View>
      {t.rows.map((r) => <View key={`${r.entityId}${r.title}`} style={[s.tr, s.sep]}><T size={11} lh={14} style={{ flex: 1 }}>{r.title}</T>{t.columns.slice(0, 5).map((c, i) => <T key={c.num} size={12} center style={s.num}>{ltr((r.values.find((v) => v.columnNum === c.num) ?? r.values[i])?.value ?? '-')}</T>)}</View>)}
    </View>
  );
}
function Moves({ a, all }: { a: Athlete; all: AthleteAnswer }) {
  const names = new Map((all.competitors ?? []).map((c) => [c.id, c.name]));
  return <Box title="העברות">{(a.transfers ?? []).map((m, i) => <Press key={i} onPress={() => openTeam(m.competitorId)} style={[s.move, !i && { borderTopWidth: 0 }]}><Crest id={m.competitorId} size={32} /><View style={{ flex: 1 }}><T>{names.get(m.competitorId) ?? ''}</T><T size={11} color={C.dim}>{[ltr(`${new Date(m.date).getMonth() + 1}/${new Date(m.date).getFullYear()}`), m.transferTitle].filter(Boolean).join(' · ')}</T></View>{m.price ? <T w={600}>{ltr(m.price)}</T> : null}</Press>)}</Box>;
}
function Cups({ a }: { a: Athlete }) {
  return <>{(a.trophies?.categories ?? []).map((c) => <Box key={c.name} title={`תארים - ${c.name}`}>{c.trophies.map((t, i) => <Press key={`${t.competitionId}${t.name}`} role="link" onPress={() => openLeague(t.competitionId)} style={[s.move, !i && { borderTopWidth: 0 }]}><LeagueMark id={t.competitionId} size={32} /><View style={{ flex: 1 }}><T>{t.displayName ?? t.name}</T><T size={11} lh={14} color={C.dim}>{(t.stats?.rows ?? []).map((r) => [r.title, r.secondaryTitle ? ltr(r.secondaryTitle) : ''].filter(Boolean).join(' ')).join(', ')}</T></View><T size={15.5} w={600}>{t.count}</T></Press>)}</Box>)}</>;
}
const s = StyleSheet.create({
  club: { flexDirection: 'row', alignItems: 'center', gap: 8, minHeight: 44, paddingHorizontal: 16, borderRadius: 22, backgroundColor: '#ffffff1f' },
  grid: { flexDirection: 'row', flexWrap: 'wrap', paddingVertical: 12, rowGap: 16 }, cell: { width: '33.33%', alignItems: 'center', gap: 3, paddingHorizontal: 6 },
  match: { paddingHorizontal: 12, paddingVertical: 11, gap: 9, borderTopWidth: 1, borderColor: C.line }, vs: { flexDirection: 'row', alignItems: 'center', gap: 8 }, res: { borderRadius: 7, minWidth: 48, alignItems: 'center', paddingHorizontal: 8, paddingVertical: 3 }, stats: { flexDirection: 'row' },
  tr: { flexDirection: 'row', alignItems: 'center', gap: 4, minHeight: 40, paddingHorizontal: 12 }, sep: { borderTopWidth: 1, borderColor: C.line }, num: { width: 46 },
  move: { flexDirection: 'row', alignItems: 'center', gap: 11, minHeight: 58, paddingHorizontal: 12, paddingVertical: 8, borderTopWidth: 1, borderColor: C.line },
});
