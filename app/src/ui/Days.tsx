import { useEffect, useMemo, useRef, useState } from 'react';
import { Modal, Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { api } from '../api/client';
import type { Game, GamesAnswer } from '../api/types';
import { useLive } from '../api/useLive';
import { groups } from '../data/home';
import { addDays, dayName } from '../lib/day';
import { isPre } from '../lib/game';
import { GameRow } from './games';
import { Card, LeagueMark, Press } from './kit';
import { Down } from './Icon';
import { LeagueHead } from './LeagueCard';
import { usePage } from './Page';
import { State } from './State';
import { T } from './T';
import { C } from './theme';

type By = 'competitors' | 'competitions';
const dayAt = (iso: string) => addDays(new Date(iso), 0);
/** The results and the fixtures of one team or competition, as one list. */
export function useSchedule(by: By, id: number) {
  const past = useLive(`${by}-res-${id}`, () => api.results(id, by), { fresh: 60_000 }), next = useLive(`${by}-fix-${id}`, () => api.fixtures(id, by), { every: 60_000 });
  return { past, next, ready: (!!past.data || past.failed) && (!!next.data || next.failed), down: past.failed && next.failed && !past.data && !next.data };
}
export type Schedule = ReturnType<typeof useSchedule>;

/** Every game in its day, opened at today: what was is above, what comes is below. only: one competition of all. */
export function Days({ all, only }: { all: Schedule; only?: number }) {
  const page = usePage(), { past, next } = all;
  const [more, setMore] = useState<GamesAnswer[]>([]), [shown, setShown] = useState(false);
  const paths = useRef<{ older?: string; newer?: string }>({}), busy = useRef(false);
  const start = useRef(addDays(new Date(), 0)).current;

  const days = useMemo(() => {
    const parts = [past.data, next.data, ...more].filter((a): a is GamesAnswer => !!a), seen = new Map<number, Game>();
    // The later answer is the fresher one.
    for (const a of [...more, past.data, next.data]) for (const g of a?.games ?? []) if (!only || g.competitionId === only) seen.set(g.id, g);
    const whole: GamesAnswer = { competitions: parts.flatMap((a) => a.competitions ?? []), countries: parts.flatMap((a) => a.countries ?? []) };
    const by = new Map<number, Game[]>();
    for (const g of [...seen.values()].sort((a, b) => a.startTime.localeCompare(b.startTime))) { const t = dayAt(g.startTime).getTime(); by.set(t, [...(by.get(t) ?? []), g]); }
    return [...by].sort((a, b) => a[0] - b[0]).map(([t, l]) => ({ t, groups: groups(whole, l, []) }));
  }, [past.data, next.data, more, only]);
  const anchor = (days.find((d) => d.t >= start.getTime()) ?? days.at(-1))?.t;

  useEffect(() => {
    const go = async (way: 'older' | 'newer') => {
      const side = way === 'older' ? 'previousPage' : 'nextPage', path = paths.current[way] ?? (way === 'older' ? past.data ?? next.data : next.data ?? past.data)?.paging?.[side];
      if (busy.current || !path) return;
      busy.current = true;
      try {
        const a = await api.page(path);
        paths.current[way] = a.games?.length ? a.paging?.[side] ?? '' : '';
        if (a.games?.length) { if (way === 'older') page.above(); setMore((m) => [...m, a]); }
      } catch { /* the next scroll tries again */ } finally { setTimeout(() => { busy.current = false; }, 400); }
    };
    page.ends(shown ? { older: () => void go('older'), newer: () => void go('newer') } : null);
    return () => page.ends(null);
  }, [page, past.data, next.data, shown]);

  if (all.down) return <State down onRetry={() => { void past.refresh(); void next.refresh(); }} />;
  if (!all.ready) return <State busy />;
  if (!days.length) return <State title="אין משחקים" />;
  return <>{days.map((d) => (
    <View key={d.t} style={{ opacity: shown ? 1 : 0 }} onLayout={d.t === anchor && !shown ? (e) => { page.place(e.nativeEvent.layout.y); setShown(true); } : undefined}>
      <View style={s.chip}><T size={13} lh={17} color={C.blue}>{dayName(new Date(d.t))}</T></View>
      {d.groups.map((g) => <Card key={g.k} style={s.card}><View style={{ flexDirection: 'row' }}><LeagueHead g={g} /></View>{g.games.map((x) => <GameRow key={x.id} g={x} dated={isPre(x)} />)}</Card>)}
    </View>
  ))}</>;
}

export const PICK_H = 56;
/** Which competition's games to show; opens a short list. */
export function PickCompetition({ all, value, onChange }: { all: Schedule; value?: number; onChange: (id?: number) => void }) {
  const [open, setOpen] = useState(false);
  const list = useMemo(() => {
    const used = new Set([...(all.past.data?.games ?? []), ...(all.next.data?.games ?? [])].map((g) => g.competitionId));
    return [...new Map([...(all.past.data?.competitions ?? []), ...(all.next.data?.competitions ?? [])].map((c) => [c.id, c])).values()].filter((c) => used.has(c.id));
  }, [all.past.data, all.next.data]);
  const now = list.find((c) => c.id === value), choose = (id?: number) => { setOpen(false); onChange(id); };
  return (
    <>
      <Press onPress={() => setOpen(true)} label={`תחרות: ${now?.name ?? 'כל התחרויות'}`} style={s.pick}><T style={{ flex: 1 }} numberOfLines={1}>{now?.name ?? 'כל התחרויות'}</T><Down size={15} color={C.dim} /></Press>
      <Modal visible={open} transparent animationType="fade" statusBarTranslucent navigationBarTranslucent onRequestClose={() => setOpen(false)}>
        <Pressable style={s.back} onPress={() => setOpen(false)} accessibilityLabel="סגירה">
          <View style={s.menu}><ScrollView>
            {[undefined, ...list].map((c) => <Press key={c?.id ?? 0} selected={c?.id === value} onPress={() => choose(c?.id)} style={s.opt}>{c ? <LeagueMark id={c.id} size={24} /> : <View style={{ width: 24 }} />}<T size={14} color={c?.id === value ? C.blue : C.text} style={{ flex: 1 }}>{c?.name ?? 'כל התחרויות'}</T></Press>)}
          </ScrollView></View>
        </Pressable>
      </Modal>
    </>
  );
}
const s = StyleSheet.create({
  chip: { alignSelf: 'flex-start', marginTop: 20, marginBottom: 9, marginHorizontal: 8, height: 19, justifyContent: 'center', paddingHorizontal: 10, borderRadius: 9.5, backgroundColor: C.card },
  card: { marginTop: 0, marginBottom: 8 },
  pick: { flexDirection: 'row', alignItems: 'center', height: 40, marginHorizontal: 8, marginTop: 8, paddingHorizontal: 12, borderRadius: 10, backgroundColor: C.card },
  back: { flex: 1, backgroundColor: '#000000aa', justifyContent: 'center', padding: 24 }, menu: { maxHeight: '70%', borderRadius: 16, backgroundColor: C.inset, paddingVertical: 6 }, opt: { flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 50, paddingHorizontal: 16 },
});
