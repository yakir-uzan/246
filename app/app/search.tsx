import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { FlatList, ScrollView, StyleSheet, TextInput, View } from 'react-native';
import { KeyboardAvoidingView } from 'react-native-keyboard-controller';
import { useLocalSearchParams } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { find } from '../src/api/find';
import { POPULAR, type Found } from '../src/data/popular';
import type { SearchAnswer } from '../src/api/types';
import { picks, usePicks } from '../src/store/picks';
import { goBack, Crest, Face, IconButton, LeagueMark, Press } from '../src/ui/kit';
import { State } from '../src/ui/State';
import { openLeague, openPlayer, openTeam } from '../src/ui/games';
import { Back, Ball, Basket, Close, Search, Star } from '../src/ui/Icon';
import { T } from '../src/ui/T';
import { C, INPUT_START, R, START } from '../src/ui/theme';

type Row = { k: string; head: string } | { k: string; hit: Found; sub?: string; first: boolean; last: boolean } | { k: string; recent: Found[] };
const ok = (sport?: number) => sport === 1 || sport === 2;
const SportMark = ({ sport }: { sport?: number }) => (sport === 2 ? <Basket size={16} color={C.dim} /> : <Ball size={16} color={C.dim} />);
const Mark = ({ of: x, size }: { of: Found; size: number }) => (x.kind === 'team' ? <Crest id={x.id} size={size} /> : x.kind === 'league' ? <LeagueMark id={x.id} size={size} /> : <Face id={x.id} size={size} rw={0} />);

const part = (head: string, l: (Found & { sub?: string })[]): Row[] => (l.length ? [{ k: head, head }, ...l.map((hit, i): Row => ({ k: `${hit.kind}${hit.id}`, hit, sub: hit.sub, first: !i, last: i === l.length - 1 }))] : []);
const START_ROWS = POPULAR.flatMap((x) => part(x.title, x.items));
function rowsOf(a: SearchAnswer | undefined): Row[] {
  if (!a) return [];
  return [
    ...part('קבוצות', (a.competitors ?? []).filter((c) => ok(c.sportId)).slice(0, 12).map((c) => ({ kind: 'team', id: c.id, name: c.name, sport: c.sportId ?? 1, color: c.color }))),
    ...part('תחרויות', (a.competitions ?? []).filter((c) => ok(c.sportId)).slice(0, 8).map((c) => ({ kind: 'league', id: c.id, name: c.name, sport: c.sportId ?? 1 }))),
    ...part('שחקנים', (a.athletes ?? []).filter((x) => ok(x.sportId)).slice(0, 15).map((x) => ({ kind: 'player', id: x.id, name: x.name, sport: x.sportId ?? 1, sub: x.clubName }))),
  ];
}

const RECENT = 'search-recent-1';
/** What was opened from the search lately, the last one first; kept on the phone. */
function useRecent() {
  const [list, setList] = useState<Found[]>([]);
  useEffect(() => { void AsyncStorage.getItem(RECENT).then((t) => { if (t) setList(JSON.parse(t) as Found[]); }).catch(() => {}); }, []);
  const save = useCallback((l: Found[]) => { setList(l); void AsyncStorage.setItem(RECENT, JSON.stringify(l)).catch(() => {}); }, []);
  const add = useCallback((x: Found) => save([x, ...list.filter((y) => y.kind !== x.kind || y.id !== x.id)].slice(0, 10)), [list, save]);
  return { list, add, clear: useCallback(() => save([]), [save]) };
}

export default function SearchScreen() {
  const { top, bottom } = useSafeAreaInsets();
  const mine = usePicks();
  const [text, setText] = useState(useLocalSearchParams<{ q?: string }>().q ?? '');
  const [state, setState] = useState<{ q: string; data?: SearchAnswer; failed?: boolean; busy: boolean }>({ q: '', busy: false });
  const seq = useRef(0);
  const q = text.trim();

  const run = useCallback((query: string) => {
    const id = ++seq.current;
    setState({ q: query, busy: true });
    find(query).then(
      (data) => { if (id === seq.current) setState({ q: query, data, busy: false }); },
      () => { if (id === seq.current) setState({ q: query, failed: true, busy: false }); },
    );
  }, []);

  useEffect(() => {
    if (q.length < 2) { seq.current++; setState({ q: '', busy: false }); return; }
    const t = setTimeout(() => run(q), 300);
    return () => clearTimeout(t);
  }, [q, run]);

  const recent = useRecent(), idle = q.length < 2;
  const rows = useMemo((): Row[] => (idle ? [...(recent.list.length ? [{ k: 'recent', recent: recent.list }] : []), ...START_ROWS] : rowsOf(state.data)), [idle, recent.list, state.data]);
  const open = ({ kind, id, name, sport, color }: Found) => { recent.add({ kind, id, name, sport, color }); (kind === 'team' ? openTeam : kind === 'league' ? openLeague : openPlayer)(id); };
  const kept = (x: Found) => (x.kind === 'team' ? mine.teams : x.kind === 'league' ? mine.leagues : mine.players).some((y) => y.id === x.id);
  const keep = ({ kind, ...x }: Found) => (kind === 'team' ? picks.team : kind === 'league' ? picks.league : picks.player)({ id: x.id, name: x.name, sport: x.sport, color: x.color });

  const render = ({ item }: { item: Row }) => {
    if ('head' in item) return <View style={[s.cardHead, s.top]}><T size={12.5} accessibilityRole="header">{item.head}</T></View>;
    if ('recent' in item) return (
      <View style={[s.top, s.bottom, s.recent]}>
        <View style={s.recentHead}><T size={12.5} accessibilityRole="header">חיפושים אחרונים</T><Press onPress={recent.clear} slop={12} label="מחיקת החיפושים האחרונים"><T size={12.5} color={C.blue}>מחק הכל</T></Press></View>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} keyboardShouldPersistTaps="handled" contentContainerStyle={s.recentRow}>{item.recent.map((x) => <Press key={`${x.kind}${x.id}`} onPress={() => open(x)} label={x.name} style={s.recentOne}><Mark of={x} size={40} /><T size={11} lh={14} center numberOfLines={2}>{x.name}</T></Press>)}</ScrollView>
      </View>
    );
    const x = item.hit, on = kept(x);
    return <Press onPress={() => open(x)} label={x.name} style={[s.row, item.last && s.bottom]}><Mark of={x} size={34} /><View style={{ flex: 1 }}><T size={14} style={{ textAlign: START }} numberOfLines={1}>{x.name}</T>{item.sub ? <T size={11} color={C.dim} style={{ textAlign: START }} numberOfLines={1}>{item.sub}</T> : null}</View><SportMark sport={x.sport} /><IconButton label={on ? `הסרת ${x.name} מהבחירות שלי` : `הוספת ${x.name} לבחירות שלי`} selected={on} onPress={() => keep(x)}><Star on={on} size={24} /></IconButton></Press>;
  };

  return (
    <KeyboardAvoidingView behavior="padding" style={[s.screen, { paddingTop: top }]}>
      <View style={s.bar}>
        <View style={s.field}>
          <Search size={20} color={C.dim} sw={2.2} />
          <TextInput
            value={text} onChangeText={setText} autoFocus returnKeyType="search" autoCorrect={false} autoCapitalize="none" maxLength={40}
            placeholder="שחקן, קבוצה או ליגה" placeholderTextColor={C.dim} selectionColor={C.blue} accessibilityLabel="חיפוש"
            style={s.input}
          />
          {text ? <IconButton label="ניקוי" onPress={() => setText('')}><Close size={18} color={C.dim} sw={2.2} /></IconButton> : null}
        </View>
        <IconButton label="חזרה" onPress={goBack}><Back size={24} sw={2.2} /></IconButton>
      </View>
      {!idle && state.busy && !state.data ? <State busy /> : !idle && state.failed ? <State down onRetry={() => run(state.q)} />
        : !idle && state.q && state.data && rows.length === 0 ? <State mood="search" title="לא מצאנו כלום" /> : (
          <FlatList data={rows} keyExtractor={(r) => r.k} renderItem={render} keyboardShouldPersistTaps="handled" keyboardDismissMode="on-drag"
            contentContainerStyle={{ paddingBottom: bottom + 80 }} />
        )}
    </KeyboardAvoidingView>
  );
}

const s = StyleSheet.create({
  screen: { flex: 1, backgroundColor: C.bg },
  bar: { flexDirection: 'row', alignItems: 'center', height: 58, paddingHorizontal: 2, gap: 2, backgroundColor: C.card },
  field: { flex: 1, height: 44, borderRadius: 22, backgroundColor: C.inset, flexDirection: 'row', alignItems: 'center', paddingStart: 14, gap: 8, marginStart: 8 },
  input: { flex: 1, height: 44, color: C.text, fontFamily: 'App-Regular', fontSize: 14, textAlign: INPUT_START, padding: 0 },
  top: { marginTop: 14, borderTopStartRadius: R.card, borderTopEndRadius: R.card }, bottom: { borderBottomStartRadius: R.card, borderBottomEndRadius: R.card },
  cardHead: { height: 36, justifyContent: 'center', paddingHorizontal: 12, marginHorizontal: 8, backgroundColor: C.card },
  row: { flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 54, paddingStart: 12, paddingEnd: 4, marginHorizontal: 8, backgroundColor: C.card, borderTopWidth: 1, borderColor: C.line },
  recent: { marginHorizontal: 8, backgroundColor: C.card, paddingBottom: 12 }, recentHead: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', height: 40, paddingHorizontal: 12 },
  recentRow: { paddingHorizontal: 6 }, recentOne: { width: 76, alignItems: 'center', gap: 6, paddingHorizontal: 4 },
});
