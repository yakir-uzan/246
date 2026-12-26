import { useMemo, useState } from 'react';
import { FlatList, RefreshControl, StyleSheet, TextInput, View } from 'react-native';
import { router } from 'expo-router';
import { useDay } from '../../src/api/useDay';
import { groups, keep, mySections, type Group, type Section } from '../../src/data/home';
import { hasLegion } from '../../src/data/legion';
import { usePicks } from '../../src/store/picks';
import { BigGame, GameRow } from '../../src/ui/games';
import { Card, IconButton, LeagueMark, Press, Tabs } from '../../src/ui/kit';
import { State } from '../../src/ui/State';
import { Ball, Basket, FlagIL, Search } from '../../src/ui/Icon';
import { Calendar } from '../../src/ui/Calendar';
import { DayButton, DayLine, LiveSwitch } from '../../src/ui/DayTools';
import { LeagueCard } from '../../src/ui/LeagueCard';
import { LegionLines } from '../../src/ui/LegionLines';
import { TopBar } from '../../src/ui/TopBar';
import { T } from '../../src/ui/T';
import { C, INPUT_START } from '../../src/ui/theme';

type Sport = 'il' | '1' | '2';
type Item = { k: string; el: 'title'; s: Section } | { k: string; el: 'mine'; g: Group; big?: boolean } | { k: string; el: 'league'; g: Group; il?: boolean };

export default function Results() {
  const mine = usePicks();
  const [tab, setTab] = useState<'my' | 'all'>('my');
  const [sport, setSport] = useState<Sport>('1');
  const [day, setDay] = useState(() => new Date());
  const [cal, setCal] = useState(false);
  const [live, setLive] = useState(false);
  const [find, setFind] = useState(false);
  const [text, setText] = useState('');
  const [pulling, setPulling] = useState(false);
  const data = useDay(day);
  const order = useMemo(() => mine.leagues.map((l) => l.id), [mine.leagues]);

  const { items, total } = useMemo((): { items: Item[]; total: number } => {
    const a = data.data;
    if (!a) return { items: [], total: 0 };
    if (tab === 'my') {
      const list = mySections(a, mine, { live, text });
      return { items: list.flatMap((s): Item[] => [{ k: s.title, el: 'title', s }, ...s.groups.map((g): Item => ({ k: `${s.title}${g.c.id}`, el: 'mine', g, big: s.big }))]), total: list.reduce((n, s) => n + s.groups.reduce((m, g) => m + g.games.length, 0), 0) };
    }
    const games = (a.games ?? []).filter((g) => keep(g, { live, text }));
    const chosen = sport === 'il' ? games.filter(hasLegion) : games.filter((g) => String(g.sportId) === sport);
    return { items: groups(a, chosen, order).map((g): Item => ({ k: `${sport}${g.c.id}`, el: 'league', g, il: sport === 'il' })), total: chosen.length };
  }, [data.data, tab, sport, mine, live, text, order]);

  const closeFind = () => { setFind(false); setText(''); };
  const none = text ? 'לא נמצאו משחקים' : live ? 'אין משחקים חיים עכשיו' : tab === 'my' ? 'אין היום משחקים מהבחירות שלך' : 'אין משחקים ביום הזה';
  return (
    <View style={{ flex: 1 }}>
      <TopBar actions={<>
        <IconButton label="חיפוש" selected={find} onPress={() => (find ? closeFind() : setFind(true))}><Search color={find ? C.blue : '#fff'} sw={2.2} /></IconButton>
        <DayButton day={day} onPress={() => setCal(true)} />
        <LiveSwitch on={live} onChange={setLive} />
      </>}>
        {find ? <View style={s.find}><TextInput autoFocus value={text} onChangeText={setText} placeholder="קבוצה או ליגה" placeholderTextColor={C.dim} accessibilityLabel="חיפוש קבוצה או ליגה" returnKeyType="search" onSubmitEditing={() => { const q = text; closeFind(); router.push({ pathname: '/search', params: { q } }); }} style={s.input} /></View> : null}
        <Tabs items={[{ k: 'my', t: 'התוצאות שלי' }, { k: 'all', t: 'כל התוצאות' }]} value={tab} onChange={setTab} />
        {tab === 'all' ? <View style={s.sports}>{([['il', 'ליגיונרים', null], ['1', 'כדורגל', Ball], ['2', 'כדורסל', Basket]] as const).map(([k, t, I]) => (
          <Press key={k} role="tab" selected={sport === k} onPress={() => setSport(k)} style={s.sport}>{I ? <I size={22} color={sport === k ? C.text : C.dim} sw={1.7} /> : <FlagIL dim={sport !== k} />}<T size={12} color={sport === k ? C.text : C.dim}>{t}</T></Press>
        ))}</View> : null}
      </TopBar>
      <FlatList
        key={`${tab}${sport}`} data={items} keyExtractor={(i) => i.k} contentContainerStyle={{ paddingBottom: 20, flexGrow: 1 }} initialNumToRender={6} windowSize={7} keyboardShouldPersistTaps="handled"
        refreshControl={<RefreshControl refreshing={pulling} tintColor={C.blue} colors={[C.blue]} progressBackgroundColor={C.card} onRefresh={() => { setPulling(true); void data.refresh().finally(() => setPulling(false)); }} />}
        ListHeaderComponent={<DayLine day={day} total={total} />}
        ListEmptyComponent={data.data ? <State mood={text ? 'search' : 'empty'} title={none} /> : data.failed ? <State down onRetry={() => void data.refresh()} /> : <State busy />}
        renderItem={({ item: i }) => {
          if (i.el === 'title') return <View style={s.pill}><T size={13} w={500}>{i.s.title}{i.s.live ? <> - <T size={13} w={700} color="#ff3b3b">לייב</T></> : null}</T></View>;
          if (i.el === 'mine') return <Card style={s.group}><View style={s.lg}><LeagueMark id={i.g.c.id} /><T size={15} style={{ flex: 1 }}>{i.g.c.name}</T></View>{i.g.games.map((g) => (i.big ? <BigGame key={g.id} g={g} /> : <GameRow key={g.id} g={g} />))}</Card>;
          return <LeagueCard g={i.g} extra={i.il ? (g) => <LegionLines g={g} /> : undefined} />;
        }} />
      <Calendar open={cal} value={day} onClose={() => setCal(false)} onPick={(d) => { setDay(d); setCal(false); }} />
    </View>
  );
}
const s = StyleSheet.create({
  find: { paddingHorizontal: 12, paddingTop: 4, paddingBottom: 10 }, input: { height: 44, borderRadius: 22, backgroundColor: C.inset, color: C.text, fontFamily: 'GS-Regular', fontSize: 16, paddingHorizontal: 18, textAlign: INPUT_START },
  sports: { flexDirection: 'row', paddingVertical: 4 }, sport: { flex: 1, minHeight: 54, alignItems: 'center', justifyContent: 'center', gap: 4 },
  pill: { alignSelf: 'flex-start', backgroundColor: C.card, borderRadius: 14, paddingHorizontal: 10, paddingVertical: 6, marginTop: 20, marginBottom: 12, marginHorizontal: 8 },
  group: { marginTop: 0, marginBottom: 10 }, lg: { flexDirection: 'row', alignItems: 'center', gap: 10, minHeight: 40, paddingHorizontal: 9, paddingVertical: 5 },
});
