import { useEffect, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { useLocalSearchParams } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { ask } from '../../src/api/asks';
import { near } from '../../src/api/fill';
import { useLive } from '../../src/api/useLive';
import { shortDay } from '../../src/lib/game';
import { picks, usePicks } from '../../src/store/picks';
import { Days, PICK_H, PickCompetition, useSchedule } from '../../src/ui/Days';
import { openPlayer } from '../../src/ui/games';
import { Box, Crest, Face, IconButton, PageHead, Pills, PILLS_H, Press } from '../../src/ui/kit';
import { Gate, State } from '../../src/ui/State';
import { Bell, BellFull, Star } from '../../src/ui/Icon';
import { Leaders } from '../../src/ui/Leaders';
import { Page } from '../../src/ui/Page';
import { LeagueTable, useTableLive } from '../../src/ui/Standings';
import { T } from '../../src/ui/T';
import { C, ltr } from '../../src/ui/theme';

type Tab = 'info' | 'squad' | 'moves';
type Part = 'games' | 'table' | 'stats';
const TABS: { k: Tab; t: string }[] = [{ k: 'info', t: 'פרטים' }, { k: 'squad', t: 'סגל' }, { k: 'moves', t: 'העברות' }];

export default function TeamScreen() {
  const id = Number(useLocalSearchParams<{ id: string }>().id), { top } = useSafeAreaInsets(), mine = usePicks();
  const live = useLive(id > 0 ? ask.team(id) : null), games = useSchedule('competitors', id);
  const [tab, setTab] = useState<Tab>('info'), [part, setPart] = useState<Part>('games'), [only, setOnly] = useState<number>();
  const c = live.data, now = useTableLive(c?.mainCompetitionId ?? null);
  useEffect(() => { if (id > 0) void near.team(id); }, [id]);
  if (!c) return <View style={{ flex: 1, paddingTop: top }}><PageHead title="קבוצה" />{live.failed || c === null ? <State down onRetry={() => void live.refresh()} /> : <State busy />}</View>;
  const me = { id, name: c.name, sport: c.sportId ?? 1, color: c.color }, on = mine.teams.some((t) => t.id === id), rings = mine.favs.includes(id);
  const parts: { k: Part; t: string; dot?: boolean }[] = [{ k: 'games', t: 'משחקים' }, ...(c.mainCompetitionId ? [{ k: 'table' as const, t: 'טבלה', dot: now }] : []), { k: 'stats', t: "סטט' אישית" }];
  const way = [...parts.map((p) => p.k as string), 'squad', 'moves'], go = (k: string) => { const p = parts.find((x) => x.k === k); if (p) { setTab('info'); setPart(p.k); } else setTab(k as Tab); };
  const inGames = tab === 'info' && part === 'games';
  return (
    <Page color={c.color} sport={c.sportId} name={c.name} tall={48} picture={(small) => <Crest id={id} size={small ? 26 : 48} />} tabs={TABS} tab={tab} onTab={setTab} view={`${tab}${part}${only ?? ''}`} way={{ keys: way, at: tab === 'info' ? part : tab, go }} days={inGames}
      actions={<><IconButton label={on ? 'הסרה מהקבוצות שלי' : 'הוספה לקבוצות שלי'} selected={on} onPress={() => picks.team(me)}><Star on={on} size={23} /></IconButton><IconButton label={rings ? 'הסרה מהמועדפים' : 'הוספה למועדפים, עם התראות'} selected={rings} onPress={() => picks.fav(me)}>{rings ? <BellFull size={22} /> : <Bell size={22} />}</IconButton></>}
      barH={tab === 'info' ? PILLS_H + (inGames ? PICK_H : 0) : 0} bar={tab === 'info' ? <><Pills items={parts} value={part} onChange={setPart} />{inGames ? <PickCompetition all={games} value={only} onChange={setOnly} /> : null}</> : null}>
      {tab === 'squad' ? <Squad id={id} /> : tab === 'moves' ? <Moves id={id} /> : part === 'games' ? <Days key={only ?? 0} all={games} only={only} /> : part === 'table' && c.mainCompetitionId ? <Box><LeagueTable id={c.mainCompetitionId} mark={[id]} /></Box> : <TeamStats id={id} />}
    </Page>
  );
}
function TeamStats({ id }: { id: number }) {
  const live = useLive(ask.teamStats(id));
  return <Gate live={live} empty={!live.data?.stats?.athletesStats?.tables?.length} mood="stats" title="אין סטטיסטיקות"><Leaders a={live.data ?? {}} ofTeam /></Gate>;
}
function Squad({ id }: { id: number }) {
  const live = useLive(ask.squad(id));
  const q = live.data?.squads?.[0], list = q?.athletes ?? [];
  const order = [...(q?.positions ?? [])].sort((a, b) => Number(!!a.isStaff) - Number(!!b.isStaff) || a.id - b.id);
  return <Gate live={live} empty={!list.length} mood="squad" title="הסגל לא זמין">{order.map((p) => {
    const l = list.filter((a) => a.position?.id === p.id);
    return l.length ? <Box key={p.id} title={p.title ?? p.name}>{l.map((a, i) => <Press key={a.id} onPress={() => openPlayer(a.id)} style={[s.row, !i && { borderTopWidth: 0 }]}><Face id={a.id} size={40} /><View style={{ flex: 1 }}><T>{a.name}</T><T size={11} color={C.dim}>{[a.formationPosition?.name, a.age ? `גיל ${a.age}` : ''].filter(Boolean).join(' · ')}</T></View>{a.jerseyNum && a.jerseyNum > 0 ? <T size={14} color={C.dim}>{a.jerseyNum}</T> : null}</Press>)}</Box> : null;
  })}</Gate>;
}
function Moves({ id }: { id: number }) {
  const live = useLive(ask.moves(id));
  const a = live.data, who = new Map((a?.athletes ?? []).map((x) => [x.id, x])), clubs = new Map((a?.competitors ?? []).map((x) => [x.id, x.name]));
  const l = (a?.transfers ?? []).filter((t) => who.has(t.athleteId));
  return <Gate live={live} empty={!l.length} title="אין העברות"><Box>{l.map((t, i) => {
    const other = t.target === id ? t.origin : t.target;
    return <Press key={t.id} onPress={() => openPlayer(t.athleteId)} style={[s.row, !i && { borderTopWidth: 0 }]}><Face id={t.athleteId} size={40} /><View style={{ flex: 1 }}><T>{who.get(t.athleteId)?.name}</T><T size={11} color={C.dim}>{[other === id ? '' : `${t.target === id ? 'הגיע מ' : 'עבר ל'}${clubs.get(other) ?? ''}`, t.statusName, ltr(shortDay(t.time))].filter(Boolean).join(' · ')}</T></View>{t.price ? <T size={11} style={{ maxWidth: 100 }}>{/^[\d€$£.]/.test(t.price) ? ltr(t.price) : t.price}</T> : null}</Press>;
  })}</Box></Gate>;
}
const s = StyleSheet.create({ row: { flexDirection: 'row', alignItems: 'center', gap: 11, minHeight: 58, paddingHorizontal: 12, borderTopWidth: 1, borderColor: C.line } });
