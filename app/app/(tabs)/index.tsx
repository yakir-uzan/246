import { useCallback, useMemo, useState } from 'react';
import { StyleSheet, TextInput, View } from 'react-native';
import { router } from 'expo-router';
import { useDay } from '../../src/api/useDay';
import type { GamesAnswer } from '../../src/api/types';
import { groups, keep, mySections, type Group, type Section } from '../../src/data/home';
import { hasLegion } from '../../src/data/legion';
import { sameDay } from '../../src/lib/game';
import type { Game } from '../../src/api/types';
import { usePicks } from '../../src/store/picks';
import { BigGame, GameRow } from '../../src/ui/games';
import { Card, IconButton, Press, Tabs } from '../../src/ui/kit';
import { Ball, Basket, FlagIL, Search, Tv } from '../../src/ui/Icon';
import { Calendar } from '../../src/ui/Calendar';
import { DayButton, LiveSwitch } from '../../src/ui/DayTools';
import { DayList } from '../../src/ui/DayList';
import { LeagueCard, LeagueHead } from '../../src/ui/LeagueCard';
import { Fold } from '../../src/ui/motion';
import { LegionLines } from '../../src/ui/LegionLines';
import { useRoof } from '../../src/ui/roof';
import { Swipe } from '../../src/ui/Swipe';
import { TopBar } from '../../src/ui/TopBar';
import { T } from '../../src/ui/T';
import { C, INPUT_START } from '../../src/ui/theme';

const TABS = ['my', 'all'] as const;
type Sport = 'all' | 'il' | '1' | '2';
type Item = { k: string; el: 'title'; s: Section } | { k: string; el: 'mine'; g: Group; s: Section } | { k: string; el: 'league'; g: Group; il?: boolean };

const SectionPill = ({ s: x }: { s: Section }) => <View style={s.pill}><T size={11} lh={15} w={500}>{x.title}{x.live ? <> - <T size={11} w={700} color="#ff1a1a">לייב</T></> : null}</T></View>;

export default function Results() {
  const mine = usePicks();
  const [tab, setTab] = useState<(typeof TABS)[number]>('my'), roof = useRoof();
  const [sport, setSport] = useState<Sport>('all');
  /** The day the list opens on, and the day now at the top. */
  const [from, setFrom] = useState(() => ({ day: new Date(), n: 0 }));
  const [day, setDay] = useState(from.day);
  const [cal, setCal] = useState(false);
  const [live, setLive] = useState(false);
  const [find, setFind] = useState(false);
  const [text, setText] = useState('');
  const order = useMemo(() => mine.leagues.map((l) => l.id), [mine.leagues]);

  /** The games under the chosen sport: the list and the count of live ones say the same. */
  const ofSport = useCallback((games: Game[]) => (sport === 'all' ? games : sport === 'il' ? games.filter(hasLegion) : games.filter((g) => String(g.sportId) === sport)), [sport]);

  const build = useCallback((a: GamesAnswer): { items: Item[]; total: number } => {
    if (tab === 'my') {
      const list = mySections(a, mine, { live, text });
      return { items: list.flatMap((s): Item[] => [{ k: s.title, el: 'title', s }, ...s.groups.map((g): Item => ({ k: `${s.title}${g.k}`, el: 'mine', g, s }))]), total: list.reduce((n, s) => n + s.groups.reduce((m, g) => m + g.games.length, 0), 0) };
    }
    const games = (a.games ?? []).filter((g) => keep(g, { live, text }));
    const chosen = ofSport(games);
    return { items: groups(a, chosen, order).map((g): Item => ({ k: `${sport}${g.k}`, el: 'league', g, il: sport === 'il' })), total: chosen.length };
  }, [tab, sport, ofSport, mine, live, text, order]);

  const open = (d: Date) => { roof.show(); setDay(d); setFrom((f) => ({ day: d, n: f.n + 1 })); };
  const today = useDay(new Date()).data;
  const playing = useMemo(() => (today ? (tab === 'my' ? mySections(today, mine, { live: true, text }).reduce((n, s) => n + s.groups.reduce((m, g) => m + g.games.length, 0), 0) : ofSport(today.games ?? []).filter((g) => keep(g, { live: true, text })).length) : 0), [today, tab, mine, ofSport, text]);
  const closeFind = () => { setFind(false); setText(''); };
  const none = text ? 'לא נמצאו משחקים' : live ? 'אין משחקים חיים עכשיו' : tab === 'my' ? 'אין משחקים מהבחירות שלך' : 'אין משחקים ביום הזה';
  return (
    <View style={{ flex: 1 }}>
      <TopBar away={roof.away && !find} actions={<>
        <IconButton label="חיפוש" selected={find} onPress={() => (find ? closeFind() : setFind(true))}><Search size={22} color={find ? C.blue : '#fff'} sw={2.3} /></IconButton>
        <DayButton day={day} open={cal} onPress={() => setCal((x) => !x)} />
        <LiveSwitch count={playing} on={live} onChange={(v) => { if (v && !sameDay(from.day, new Date())) open(new Date()); setLive(v); }} />
      </>}>
        <Fold open={find}><View style={s.find}><TextInput autoFocus value={text} onChangeText={setText} placeholder="קבוצה או ליגה" placeholderTextColor={C.dim} accessibilityLabel="חיפוש קבוצה או ליגה" returnKeyType="search" onSubmitEditing={() => { const q = text; closeFind(); router.push({ pathname: '/search', params: { q } }); }} style={s.input} /></View></Fold>
        <Tabs items={[{ k: 'my', t: 'התוצאות שלי' }, { k: 'all', t: 'כל התוצאות' }]} value={tab} onChange={(k) => { roof.show(); setTab(k); }} />
        <Fold open={tab === 'all'}><View style={s.sports}>{([['all', 'הכל', Tv], ['il', 'ליגיונרים', null], ['1', 'כדורגל', Ball], ['2', 'כדורסל', Basket]] as const).map(([k, t, I]) => (
          <Press key={k} role="tab" selected={sport === k} onPress={() => setSport(k)} style={s.sport}>{I ? <I size={17} color={sport === k ? C.text : C.dim} /> : <FlagIL size={19} dim={sport !== k} />}<T size={10} lh={13} color={sport === k ? C.text : C.dim}>{t}</T></Press>
        ))}</View></Fold>
      </TopBar>
      <View style={{ flex: 1 }}><Swipe keys={[...TABS]} value={tab} onChange={(k) => { roof.show(); setTab(k); }} style={{ flex: 1 }}><DayList onMove={roof.onScroll} pad={tab === 'all' ? 17 : 0}
        key={`${tab}${sport}${live}${!!text}${from.n}`} day={from.day} single={live || !!text} build={build} none={none} search={!!text} onDay={setDay} onToday={() => open(new Date())} label={(i) => (i.el === 'mine' ? <SectionPill s={i.s} /> : null)}
        render={(i) => {
          if (i.el === 'title') return <View style={s.title}><SectionPill s={i.s} /></View>;
          if (i.el === 'mine') return <Card style={s.group}><View style={{ flexDirection: 'row' }}><LeagueHead g={i.g} /></View>{i.g.games.map((g) => (i.s.big ? <BigGame key={g.id} g={g} /> : <GameRow key={g.id} g={g} />))}</Card>;
          return <LeagueCard g={i.g} extra={i.il ? (g) => <LegionLines g={g} /> : undefined} />;
        }} /></Swipe>
      <Calendar open={cal} value={day} onClose={() => setCal(false)} onPick={(d) => { open(d); setCal(false); }} /></View>
    </View>
  );
}
const s = StyleSheet.create({
  find: { paddingHorizontal: 12, paddingTop: 4, paddingBottom: 10 }, input: { height: 44, borderRadius: 22, backgroundColor: C.inset, color: C.text, fontFamily: 'App-Regular', fontSize: 14, paddingHorizontal: 18, textAlign: INPUT_START },
  sports: { flexDirection: 'row' }, sport: { flex: 1, height: 48, alignItems: 'center', justifyContent: 'center', gap: 3 },
  pill: { alignSelf: 'flex-start', backgroundColor: C.card, borderRadius: 12, height: 24, justifyContent: 'center', paddingHorizontal: 8, marginHorizontal: 8 }, title: { paddingTop: 24, paddingBottom: 16 },
  group: { marginTop: 0, marginBottom: 12 },
});
