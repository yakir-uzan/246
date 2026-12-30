import { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { useLocalSearchParams } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { ask } from '../../src/api/asks';
import { useLive } from '../../src/api/useLive';
import type { Athlete, AthleteAnswer, CareerTable, Competitor } from '../../src/api/types';
import { shortDay } from '../../src/lib/game';
import { picks, usePicks } from '../../src/store/picks';
import { GameRow, openGame, openLeague, openTeam } from '../../src/ui/games';
import { Box, Crest, Cut, Face, Flag, IconButton, LeagueMark, Line, PageHead, Press, Trio } from '../../src/ui/kit';
import { Cup, Star } from '../../src/ui/Icon';
import { Page } from '../../src/ui/Page';
import { State } from '../../src/ui/State';
import { Fold } from '../../src/ui/motion';
import { T } from '../../src/ui/T';
import { C, ltr } from '../../src/ui/theme';

type Tab = 'info' | 'stats';
const TABS: { k: Tab; t: string }[] = [{ k: 'info', t: 'פרופיל' }, { k: 'stats', t: 'סטטיסטיקה' }];

export default function PlayerScreen() {
  const id = Number(useLocalSearchParams<{ id: string }>().id), { top } = useSafeAreaInsets(), mine = usePicks();
  const live = useLive(id > 0 ? ask.player(id) : null);
  const [tab, setTab] = useState<Tab>('info');
  const a = live.data?.athletes?.[0];
  if (!live.data || !a) return <View style={{ flex: 1, paddingTop: top }}><PageHead title="שחקן" />{live.data ? <State mood="squad" title="אין פרטים על השחקן" /> : live.failed ? <State down onRetry={() => void live.refresh()} /> : <State busy />}</View>;
  const club = live.data.competitors?.find((c) => c.id === a.clubId), on = mine.players.some((p) => p.id === id);
  return (
    <Page color={club?.color} sport={a.sportId ?? club?.sportId} name={a.name} sub={a.formationPosition?.name ?? a.position?.name} tall={72} picture={(small) => <Face id={id} size={small ? 26 : 72} rw={0} />} tabs={TABS} tab={tab} onTab={setTab} view={tab}
      actions={<IconButton label={on ? 'הסרה מהשחקנים שלי' : 'הוספה לשחקנים שלי'} selected={on} onPress={() => picks.player({ id, name: a.name, sport: a.sportId ?? club?.sportId ?? 1, color: club?.color })}><Star on={on} size={23} /></IconButton>}>
      {tab === 'info' ? <><About a={a} club={club} /><LastGame a={a} /><Season a={a} onAll={() => setTab('stats')} /><Path a={a} all={live.data} /><Cups a={a} /><Bio text={a.shortBio} /></>
        : <><Seasons a={a} /><Last a={a} /><Career a={a} />{a.highlightStats?.length || a.lastMatches?.games?.length || a.careerStats?.seasons?.length ? null : <State mood="stats" title="אין סטטיסטיקות" />}</>}
    </Page>
  );
}
/** The country and the club, and under them the age, the height and the rest of the short facts. */
function About({ a, club }: { a: Athlete; club?: Competitor }) {
  const facts = (a.playerDetails ?? []).map((d) => (/\d+[/.]\d+/.test(d.title) ? { v: d.value, t: ltr(d.title) } : { v: ltr(d.value), t: d.title }));
  if (a.jerseyNum && a.jerseyNum > 0) facts.push({ v: ltr(a.jerseyNum), t: 'מספר' });
  if (a.contractUntil && !a.contractUntil.startsWith('0001')) facts.push({ v: ltr(monthOf(a.contractUntil)), t: 'חוזה עד' });
  const rows = Array.from({ length: Math.ceil(facts.length / 3) }, (_, i) => facts.slice(i * 3, i * 3 + 3));
  return (
    <Box title="פרטי שחקן" style={{ marginTop: 16 }}>
      <View style={s.two}>
        {a.nationalityName ? <Press onPress={a.nationalTeamId ? () => openTeam(a.nationalTeamId as number) : undefined} style={s.half}>{a.nationalityId ? <Flag id={a.nationalityId} /> : null}<T size={14.5} lh={20} center style={{ marginTop: 5 }}>{a.nationalityName}</T><T size={11} color={C.dim}>לאום</T></Press> : null}
        {club && a.nationalityName ? <Cut /> : null}
        {club ? <Press onPress={() => openTeam(club.id)} style={s.half}><Crest id={club.id} size={40} /><T size={14.5} lh={20} center numberOfLines={1} style={{ marginTop: 1 }}>{club.shortName ?? club.name}</T><T size={11} color={C.dim}>מועדון נוכחי</T></Press> : null}
      </View>
      {rows.map((r, i) => <View key={i} style={s.facts}>{r.map((f) => <View key={f.t} style={s.fact}><T size={14.5} lh={19} center>{f.v}</T><T size={11} color={C.dim} center>{f.t}</T></View>)}</View>)}
      {a.nationalTeamStatsText ? <Line label="נבחרת" value={a.nationalTeamStatsText} onPress={a.nationalTeamId ? () => openTeam(a.nationalTeamId as number) : undefined} /> : null}
    </Box>
  );
}
const monthOf = (iso: string) => { const d = new Date(iso); return `${d.getMonth() + 1}/${d.getFullYear()}`; };
function LastGame({ a }: { a: Athlete }) {
  const g = a.lastMatches?.games?.[0]?.game;
  return g ? <Box title={`משחק אחרון${g.competitionDisplayName ? ` - ${g.competitionDisplayName}` : ''}`} style={s.box}><GameRow g={g} first plain /></Box> : null;
}
function Season({ a, onAll }: { a: Athlete; onAll: () => void }) {
  const h = a.highlightStats?.[0];
  if (!h?.stats.length) return null;
  return (
    <Box title="סטטיסטיקות" style={s.box}>
      <Press role="link" onPress={() => openLeague(h.competitionId)} style={s.comp}><T size={14}>{h.name}</T><LeagueMark id={h.competitionId} size={20} /></Press>
      {[h.stats.slice(0, 3), h.stats.slice(3, 6)].filter((l) => l.length).map((l, i) => <Trio key={i} items={l.map((x) => ({ v: ltr(x.value), t: x.name }))} />)}
      <Press onPress={onAll} slop={8} style={s.more}><T size={11} color={C.dim}>כל הסטטיסטיקות</T></Press>
    </Box>
  );
}
/** From club to club, the current one on top. */
function Path({ a, all }: { a: Athlete; all: AthleteAnswer }) {
  const clubs = new Map((all.competitors ?? []).map((c) => [c.id, c])), l = a.transfers ?? [];
  if (!l.length) return null;
  return (
    <Box title="קריירה" style={s.box}><View style={{ paddingVertical: 8 }}>{l.map((m, i) => { const d = new Date(m.date), c = clubs.get(m.competitorId); return (
      <Press key={i} onPress={() => openTeam(m.competitorId)} style={s.step}>
        <View style={{ flex: 1 }}>{m.transferTitle || m.price ? <T size={11.5}>{[m.transferTitle, m.price ? ltr(m.price) : ''].filter(Boolean).join(' · ')}</T> : null}<T size={11} color={C.dim}>{ltr(`${d.getDate()}.${d.getMonth() + 1}.${d.getFullYear()}`)}</T></View>
        <View style={s.rail}>{i ? <View style={[s.wire, { top: 0, height: 20 }]} /> : null}{i < l.length - 1 ? <View style={[s.wire, { top: 28, bottom: 0 }]} /> : null}<View style={[s.dot, !i && { backgroundColor: C.blue }]} /></View>
        <View style={s.club}><Crest id={m.competitorId} size={22} /><T size={13} numberOfLines={1} style={{ flex: 1 }}>{c?.shortName ?? c?.name ?? ''}</T></View>
      </Press>); })}</View></Box>
  );
}
function Bio({ text }: { text?: string }) {
  const [more, setMore] = useState(false);
  return text ? <Box title="על השחקן" style={s.box}><Fold now={more}><Press onPress={() => setMore(!more)} style={{ padding: 12 }}><T lh={18} numberOfLines={more ? undefined : 6}>{text}</T></Press></Fold></Box> : null;
}
function Seasons({ a }: { a: Athlete }) {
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
const CUPS: Record<string, string> = { קבוצתי: 'תארים קבוצתיים', אישי: 'תארים אישיים' };
function Cups({ a }: { a: Athlete }) {
  return <>{(a.trophies?.categories ?? []).filter((c) => c.trophies.length).map((c) => (
    <Box key={c.name} title={CUPS[c.name] ?? c.name} style={s.box}>
      <View style={s.cups}>{c.trophies.map((t) => <Press key={`${t.competitionId}${t.name}`} role="link" onPress={() => openLeague(t.competitionId)} style={s.cup}><Cup size={42} color={C.yellow} sw={1.3} /><T size={11.5} lh={15} center>{t.displayName ?? t.name} ({t.count})</T><T size={11} lh={14} color={C.dim} center>{(t.stats?.rows ?? []).map((r) => r.secondaryTitle ?? '').filter(Boolean).slice(0, 4).map(ltr).join(', ')}</T></Press>)}</View>
    </Box>
  ))}</>;
}
const s = StyleSheet.create({
  box: { marginTop: 17 }, two: { flexDirection: 'row', paddingVertical: 14 }, half: { flex: 1, alignItems: 'center', justifyContent: 'flex-end', paddingHorizontal: 8 },
  facts: { flexDirection: 'row', marginHorizontal: 26, paddingTop: 8, paddingBottom: 10, borderTopWidth: 1, borderColor: '#2b383f' }, fact: { flex: 1, alignItems: 'center' },
  comp: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 10, minHeight: 44, paddingTop: 6 }, more: { height: 26, alignItems: 'center', justifyContent: 'center', borderTopWidth: 1, borderColor: C.line },
  step: { flexDirection: 'row', alignItems: 'center', minHeight: 48, paddingHorizontal: 14 }, rail: { width: 30, alignSelf: 'stretch', alignItems: 'center' }, dot: { marginTop: 20, width: 8, height: 8, borderRadius: 4, borderWidth: 1.5, borderColor: C.blue }, wire: { position: 'absolute', width: 1, backgroundColor: '#4a5a63' }, club: { flex: 1.3, flexDirection: 'row', alignItems: 'center', gap: 9 },
  cups: { flexDirection: 'row', flexWrap: 'wrap', paddingVertical: 16, rowGap: 18 }, cup: { width: '50%', alignItems: 'center', gap: 5, paddingHorizontal: 8 },
  grid: { flexDirection: 'row', flexWrap: 'wrap', paddingVertical: 12, rowGap: 16 }, cell: { width: '33.33%', alignItems: 'center', gap: 3, paddingHorizontal: 6 },
  match: { paddingHorizontal: 12, paddingVertical: 11, gap: 9, borderTopWidth: 1, borderColor: C.line }, vs: { flexDirection: 'row', alignItems: 'center', gap: 8 }, res: { borderRadius: 7, minWidth: 48, alignItems: 'center', paddingHorizontal: 8, paddingVertical: 3 }, stats: { flexDirection: 'row' },
  tr: { flexDirection: 'row', alignItems: 'center', gap: 4, minHeight: 40, paddingHorizontal: 12 }, sep: { borderTopWidth: 1, borderColor: C.line }, num: { width: 46 },
});
