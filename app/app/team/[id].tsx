import { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { useLocalSearchParams } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { api } from '../../src/api/client';
import { useLive } from '../../src/api/useLive';
import { shortDay, teamHex } from '../../src/lib/game';
import { picks, usePicks } from '../../src/store/picks';
import { GameList } from '../../src/ui/GameList';
import { openPlayer } from '../../src/ui/games';
import { Box, Crest, Face, Hero, IconButton, PageHead, Pills, Press } from '../../src/ui/kit';
import { Gate, State } from '../../src/ui/State';
import { Star } from '../../src/ui/Icon';
import { Leaders } from '../../src/ui/Leaders';
import { LeagueTable } from '../../src/ui/Standings';
import { TabScroll } from '../../src/ui/TabScroll';
import { T } from '../../src/ui/T';
import { C, ltr } from '../../src/ui/theme';

type Tab = 'next' | 'last' | 'table' | 'squad' | 'stats' | 'moves';
const TABS: { k: Tab; t: string }[] = [{ k: 'next', t: 'משחקים' }, { k: 'last', t: 'תוצאות' }, { k: 'table', t: 'טבלה' }, { k: 'squad', t: 'סגל' }, { k: 'stats', t: 'סטטיסטיקות' }, { k: 'moves', t: 'העברות' }];

export default function TeamScreen() {
  const id = Number(useLocalSearchParams<{ id: string }>().id), { top } = useSafeAreaInsets(), mine = usePicks();
  const live = useLive(id > 0 ? `team-${id}` : null, () => api.team(id), { fresh: 3_600_000 });
  const [tab, setTab] = useState<Tab>('next');
  const c = live.data;
  if (!c) return <View style={{ flex: 1, paddingTop: top }}><PageHead title="קבוצה" />{live.failed || c === null ? <State down onRetry={() => void live.refresh()} /> : <State busy />}</View>;
  const on = mine.teams.some((t) => t.id === id);
  return (
    <TabScroll tab={tab} roof={`${teamHex(c.color)}aa`} head={<Hero color={teamHex(c.color)} title="" right={<IconButton label={on ? 'הסרה מהקבוצות שלי' : 'הוספה לקבוצות שלי'} selected={on} onPress={() => picks.team({ id, name: c.name, sport: c.sportId ?? 1, color: c.color })}><Star on={on} size={24} /></IconButton>}><Crest id={id} size={84} /><T size={22} w={600} center>{c.name}</T></Hero>} bar={<Pills items={TABS} value={tab} onChange={setTab} />}>
      {tab === 'next' ? <Next id={id} /> : tab === 'last' ? <Last id={id} /> : tab === 'table' ? (c.mainCompetitionId ? <Box><LeagueTable id={c.mainCompetitionId} sport={c.sportId ?? 1} mark={[id]} /></Box> : <State mood="stats" title="אין טבלה" />) : tab === 'squad' ? <Squad id={id} /> : tab === 'stats' ? <TeamStats id={id} /> : <Moves id={id} />}
    </TabScroll>
  );
}
const Next = ({ id }: { id: number }) => <GameList live={useLive(`fix-${id}`, () => api.fixtures(id), { every: 60_000 })} empty="אין משחקים קרובים" more="nextPage" />;
const Last = ({ id }: { id: number }) => <GameList live={useLive(`res-${id}`, () => api.results(id), { fresh: 60_000 })} empty="אין תוצאות" newest more="previousPage" />;
function TeamStats({ id }: { id: number }) {
  const live = useLive(`tstats-${id}`, () => api.teamStats(id), { fresh: 600_000 });
  return <Gate live={live} empty={!live.data?.stats?.athletesStats?.tables?.length} mood="stats" title="אין סטטיסטיקות"><Leaders a={live.data ?? {}} teams={false} /></Gate>;
}
function Squad({ id }: { id: number }) {
  const live = useLive(`squad-${id}`, () => api.squad(id), { fresh: 3_600_000 });
  const q = live.data?.squads?.[0], list = q?.athletes ?? [];
  const order = [...(q?.positions ?? [])].sort((a, b) => Number(!!a.isStaff) - Number(!!b.isStaff) || a.id - b.id);
  return <Gate live={live} empty={!list.length} mood="squad" title="הסגל לא זמין">{order.map((p) => {
    const l = list.filter((a) => a.position?.id === p.id);
    return l.length ? <Box key={p.id} title={p.title ?? p.name}>{l.map((a, i) => <Press key={a.id} onPress={() => openPlayer(a.id)} style={[s.row, !i && { borderTopWidth: 0 }]}><Face id={a.id} size={40} /><View style={{ flex: 1 }}><T>{a.name}</T><T size={12.5} color={C.dim}>{[a.formationPosition?.name, a.age ? `גיל ${a.age}` : ''].filter(Boolean).join(' · ')}</T></View>{a.jerseyNum && a.jerseyNum > 0 ? <T size={16} w={600} color={C.dim}>{a.jerseyNum}</T> : null}</Press>)}</Box> : null;
  })}</Gate>;
}
function Moves({ id }: { id: number }) {
  const live = useLive(`moves-${id}`, () => api.transfers(id), { fresh: 3_600_000 });
  const a = live.data, who = new Map((a?.athletes ?? []).map((x) => [x.id, x])), clubs = new Map((a?.competitors ?? []).map((x) => [x.id, x.name]));
  const l = (a?.transfers ?? []).filter((t) => who.has(t.athleteId));
  return <Gate live={live} empty={!l.length} title="אין העברות"><Box>{l.map((t, i) => {
    const other = t.target === id ? t.origin : t.target;
    return <Press key={t.id} onPress={() => openPlayer(t.athleteId)} style={[s.row, !i && { borderTopWidth: 0 }]}><Face id={t.athleteId} size={40} /><View style={{ flex: 1 }}><T>{who.get(t.athleteId)?.name}</T><T size={12.5} color={C.dim}>{[other === id ? '' : `${t.target === id ? 'הגיע מ' : 'עבר ל'}${clubs.get(other) ?? ''}`, t.statusName, ltr(shortDay(t.time))].filter(Boolean).join(' · ')}</T></View>{t.price ? <T size={13} style={{ maxWidth: 100 }}>{/^[\d€$£.]/.test(t.price) ? ltr(t.price) : t.price}</T> : null}</Press>;
  })}</Box></Gate>;
}
const s = StyleSheet.create({ row: { flexDirection: 'row', alignItems: 'center', gap: 11, minHeight: 58, paddingHorizontal: 12, borderTopWidth: 1.5, borderColor: C.line } });
