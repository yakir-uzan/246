import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { FlatList, StyleSheet, TextInput, View } from 'react-native';
import { KeyboardAvoidingView } from 'react-native-keyboard-controller';
import { useLocalSearchParams } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { api } from '../src/api/client';
import type { Athlete, Competition, Competitor, SearchAnswer } from '../src/api/types';
import { picks, usePicks } from '../src/store/picks';
import { goBack, Crest, Face, IconButton, LeagueMark, Press } from '../src/ui/kit';
import { State } from '../src/ui/State';
import { openLeague, openPlayer, openTeam } from '../src/ui/games';
import { Right, Ball, Basket, Close, Search, Star } from '../src/ui/Icon';
import { T } from '../src/ui/T';
import { C, INPUT_START, R, START } from '../src/ui/theme';

type Row = { k: string; head: string } | { k: string; kind: 'team'; c: Competitor } | { k: string; kind: 'league'; c: Competition } | { k: string; kind: 'player'; a: Athlete };
const ok = (sport?: number) => sport === 1 || sport === 2;
const SportMark = ({ sport }: { sport?: number }) => (sport === 2 ? <Basket size={16} color={C.dim} /> : <Ball size={16} color={C.dim} />);

function rowsOf(a: SearchAnswer | undefined): Row[] {
  if (!a) return [];
  const teams = (a.competitors ?? []).filter((c) => ok(c.sportId)).slice(0, 12);
  const leagues = (a.competitions ?? []).filter((c) => ok(c.sportId)).slice(0, 8);
  const players = (a.athletes ?? []).filter((x) => ok(x.sportId)).slice(0, 15);
  return [
    ...(teams.length ? [{ k: 'ht', head: 'קבוצות' }, ...teams.map((c) => ({ k: `t${c.id}`, kind: 'team' as const, c }))] : []),
    ...(leagues.length ? [{ k: 'hl', head: 'תחרויות' }, ...leagues.map((c) => ({ k: `l${c.id}`, kind: 'league' as const, c }))] : []),
    ...(players.length ? [{ k: 'hp', head: 'שחקנים' }, ...players.map((x) => ({ k: `p${x.id}`, kind: 'player' as const, a: x }))] : []),
  ];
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
    api.search(query).then(
      (data) => { if (id === seq.current) setState({ q: query, data, busy: false }); },
      () => { if (id === seq.current) setState({ q: query, failed: true, busy: false }); },
    );
  }, []);

  useEffect(() => {
    if (q.length < 2) { seq.current++; setState({ q: '', busy: false }); return; }
    const t = setTimeout(() => run(q), 300);
    return () => clearTimeout(t);
  }, [q, run]);

  const rows = useMemo(() => rowsOf(state.data), [state.data]);
  const teamOn = (id: number) => mine.teams.some((t) => t.id === id);
  const leagueOn = (id: number) => mine.leagues.some((t) => t.id === id);

  const star = (on: boolean, name: string, onPress: () => void) => (
    <IconButton label={on ? `הסרת ${name} מהבחירות שלי` : `הוספת ${name} לבחירות שלי`} selected={on} onPress={onPress}><Star on={on} size={24} /></IconButton>
  );
  const render = ({ item }: { item: Row }) => {
    if ('head' in item) return <T size={12} color={C.dim} style={s.head}>{item.head}</T>;
    if (item.kind === 'team') {
      const c = item.c;
      return <Press onPress={() => openTeam(c.id)} label={c.name} style={s.row}><Crest id={c.id} size={34} /><T size={14} style={s.name} numberOfLines={1}>{c.name}</T><SportMark sport={c.sportId} />{star(teamOn(c.id), c.name, () => picks.team({ id: c.id, name: c.name, sport: c.sportId ?? 1, color: c.color }))}</Press>;
    }
    if (item.kind === 'league') {
      const c = item.c;
      return <Press onPress={() => openLeague(c.id)} label={c.name} style={s.row}><LeagueMark id={c.id} size={34} /><T size={14} style={s.name} numberOfLines={1}>{c.name}</T><SportMark sport={c.sportId} />{star(leagueOn(c.id), c.name, () => picks.league({ id: c.id, name: c.name, sport: c.sportId ?? 1 }))}</Press>;
    }
    const a = item.a;
    return <Press onPress={() => openPlayer(a.id)} label={a.name} style={s.row}><Face id={a.id} size={34} /><View style={{ flex: 1 }}><T size={14} style={{ textAlign: START }} numberOfLines={1}>{a.name}</T>{a.clubName ? <T size={11} color={C.dim} style={{ textAlign: START }} numberOfLines={1}>{a.clubName}</T> : null}</View><SportMark sport={a.sportId} />{star(mine.players.some((p) => p.id === a.id), a.name, () => picks.player({ id: a.id, name: a.name, sport: a.sportId ?? 1 }))}</Press>;
  };

  return (
    <KeyboardAvoidingView behavior="padding" style={[s.screen, { paddingTop: top }]}>
      <View style={s.bar}>
        <IconButton label="חזרה" onPress={goBack}><Right size={24} /></IconButton>
        <View style={s.field}>
          <Search size={20} color={C.dim} sw={2.2} />
          <TextInput
            value={text} onChangeText={setText} autoFocus returnKeyType="search" autoCorrect={false} autoCapitalize="none" maxLength={40}
            placeholder="שחקן, קבוצה או ליגה" placeholderTextColor={C.dim} selectionColor={C.blue} accessibilityLabel="חיפוש"
            style={s.input}
          />
          {text ? <IconButton label="ניקוי" onPress={() => setText('')}><Close size={18} color={C.dim} sw={2.2} /></IconButton> : null}
        </View>
      </View>
      {state.busy && !state.data ? <State busy /> : state.failed ? <State down onRetry={() => run(state.q)} />
        : state.q && state.data && rows.length === 0 ? <State mood="search" title="לא מצאנו כלום" /> : (
          <FlatList data={rows} keyExtractor={(r) => r.k} renderItem={render} keyboardShouldPersistTaps="handled" keyboardDismissMode="on-drag"
            contentContainerStyle={{ paddingBottom: bottom + 80 }} />
        )}
    </KeyboardAvoidingView>
  );
}

const s = StyleSheet.create({
  screen: { flex: 1, backgroundColor: C.bg },
  bar: { flexDirection: 'row', alignItems: 'center', height: 58, paddingHorizontal: 2, gap: 2, backgroundColor: C.card },
  field: { flex: 1, height: 44, borderRadius: 22, backgroundColor: C.inset, flexDirection: 'row', alignItems: 'center', paddingStart: 14, gap: 8, marginEnd: 8 },
  input: { flex: 1, height: 44, color: C.text, fontFamily: 'App-Regular', fontSize: 14, textAlign: INPUT_START, padding: 0 },
  head: { paddingHorizontal: 14, paddingTop: 16, paddingBottom: 6, textAlign: START },
  row: { flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 52, paddingStart: 14, paddingEnd: 4, marginHorizontal: 8, borderRadius: R.card },
  name: { flex: 1, textAlign: START },
});
