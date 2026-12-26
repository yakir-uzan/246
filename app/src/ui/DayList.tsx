import { useCallback, useEffect, useMemo, useRef, useState, type ReactElement } from 'react';
import { ActivityIndicator, FlatList, RefreshControl, StyleSheet, View } from 'react-native';
import { useDay, type Day } from '../api/useDay';
import type { GamesAnswer } from '../api/types';
import { addDays, dayKey } from '../lib/day';
import { reach } from '../lib/reach';
import { DayLine } from './DayTools';
import { Press } from './kit';
import { State } from './State';
import { T } from './T';
import { C } from './theme';

type Row<I> = { k: string; d: Date } & ({ el: 'line'; total: number } | { el: 'none'; main: boolean } | { el: 'item'; item: I });
type Props<I extends { k: string }> = {
  /** The day the list opens on. A new day, or another filter, needs a new key. */
  day: Date;
  /** Only this day, without the days around it (a search, live games). */
  single?: boolean;
  /** The day also waits for its channels. */
  tv?: boolean;
  build: (a: GamesAnswer) => { items: I[]; total: number };
  render: (i: I) => ReactElement;
  /** What an empty day says; the day it opens on may say more. */
  none: string; mainNone?: string; search?: boolean;
  /** The day now at the top of the screen. */
  onDay: (d: Date) => void;
};

/** Days one after another: up is yesterday and before it, down is tomorrow. A day joins the list only when it is loaded, and what is on the screen stays in place. */
export function DayList<I extends { k: string }>({ day, single, tv, build, render, none, mainNone, search, onDay }: Props<I>) {
  const [start] = useState(day);
  const [span, setSpan] = useState({ back: 0, on: 0 });
  const [got, setGot] = useState<Record<number, Day>>({});
  const [size, setSize] = useState({ box: 0, all: 0 });
  const [pulling, setPulling] = useState(false);
  const put = useCallback((n: number, d: Day) => setGot((g) => ({ ...g, [n]: d })), []);
  const ready = useCallback((n: number) => { const g = got[n]; return !!g?.data && (!tv || g.tvReady || g.tvFailed); }, [got, tv]);
  const bad = (n: number) => { const g = got[n]; return !!g && !ready(n) && g.failed; };
  const { from, to } = reach(span, ready);

  const rows = useMemo(() => {
    const out: Row<I>[] = [];
    for (let n = from; n <= to; n++) {
      const a = got[n]?.data;
      if (!a || !ready(n)) continue;
      const d = addDays(start, n), { items, total } = build(a);
      out.push({ k: `${n}`, d, el: 'line', total });
      if (items.length) out.push(...items.map((item): Row<I> => ({ k: `${n}/${item.k}`, d, el: 'item', item })));
      else out.push({ k: `${n}/none`, d, el: 'none', main: n === 0 });
    }
    return out;
  }, [got, from, to, ready, start, build]);

  // One more past day for each pull of the finger, never by itself: the list cannot run backwards on its own.
  const drag = useRef(false), wait = useRef(false);
  const older = useCallback(() => {
    if (!drag.current) { wait.current = true; return; }
    drag.current = wait.current = false;
    setSpan((x) => (-x.back === from ? { ...x, back: x.back + 1 } : x));
  }, [from]);
  const newer = useCallback(() => setSpan((x) => (x.on === to ? { ...x, on: x.on + 1 } : x)), [to]);
  // Yesterday goes above only when the screen is full below, so the opening day keeps its place at the top.
  const main = ready(0), full = size.box > 0 && size.all >= size.box;
  const mayBack = !single && main && (full || bad(span.on));
  useEffect(() => { if (mayBack) setSpan((x) => (x.back ? x : { ...x, back: 1 })); }, [mayBack]);

  const dayRef = useRef(onDay);
  dayRef.current = onDay;
  const seen = useRef(({ viewableItems }: { viewableItems: { item: Row<I> }[] }) => { const d = viewableItems[0]?.item.d; if (d) dayRef.current(d); }).current;
  const again = () => Promise.all(Object.values(got).map((g) => Promise.all([g.refresh(), g.tvFailed ? g.refreshTv() : null])));
  const above = -span.back < from;
  return (
    <View style={{ flex: 1 }}>
      {Array.from({ length: span.back + span.on + 1 }, (_, i) => i - span.back).map((n) => <Feed key={dayKey(addDays(start, n))} n={n} day={addDays(start, n)} put={put} />)}
      <FlatList
        data={rows} keyExtractor={(r) => r.k} contentContainerStyle={{ paddingBottom: 20, flexGrow: 1 }} initialNumToRender={8} windowSize={9} keyboardShouldPersistTaps="handled"
        maintainVisibleContentPosition={{ minIndexForVisible: 0 }}
        onLayout={(e) => { const box = e.nativeEvent.layout.height; setSize((x) => ({ ...x, box })); }} onContentSizeChange={(_, all) => setSize((x) => ({ ...x, all }))}
        onScrollBeginDrag={() => { drag.current = true; if (wait.current && mayBack) older(); }}
        onStartReached={mayBack ? older : undefined} onStartReachedThreshold={1} onEndReached={!single && main ? newer : undefined} onEndReachedThreshold={1}
        onViewableItemsChanged={seen} viewabilityConfig={VIEW}
        refreshControl={<RefreshControl refreshing={pulling} tintColor={C.blue} colors={[C.blue]} progressBackgroundColor={C.card} onRefresh={() => { setPulling(true); if (mayBack) { drag.current = true; older(); } void again().finally(() => setPulling(false)); }} />}
        ListEmptyComponent={bad(0) ? <State down onRetry={() => void again()} /> : <State busy />}
        ListFooterComponent={!single && main && span.on > to ? (bad(to + 1) ? <Retry onPress={() => void again()} /> : <ActivityIndicator color={C.blue} style={s.edge} />) : undefined}
        renderItem={({ item: r }) => (r.el === 'line' ? <View style={r.k === '0' ? undefined : s.gap}><DayLine day={r.d} total={r.total} /></View> : r.el === 'item' ? render(r.item) : r.main ? <State mood={search ? 'search' : 'empty'} title={mainNone ?? none} /> : <T size={14} color={C.dim} center style={s.none}>{none}</T>)} />
      {above && bad(from - 1) ? <View style={s.top}><Retry onPress={() => void again()} /></View> : null}
    </View>
  );
}
const VIEW = { itemVisiblePercentThreshold: 1, minimumViewTime: 80 };
const Retry = ({ onPress }: { onPress: () => void }) => <Press label="היום הבא לא נטען, ניסיון נוסף" onPress={onPress} style={s.retry}><T size={14} color={C.blue}>לא נטען. עוד ניסיון</T></Press>;
/** One day's games, kept fresh while the list is open. */
function Feed({ n, day, put }: { n: number; day: Date; put: (n: number, d: Day) => void }) {
  const d = useDay(day);
  const last = useRef(d);
  last.current = d;
  useEffect(() => put(n, last.current), [n, put, d.data, d.failed, d.tvReady, d.tvFailed, d.refresh, d.refreshTv]);
  return null;
}
const s = StyleSheet.create({
  gap: { marginTop: 14, marginBottom: 8 }, none: { paddingVertical: 22 }, edge: { height: 60 },
  top: { position: 'absolute', top: 6, start: 0, end: 0, alignItems: 'center' }, retry: { minHeight: 44, paddingHorizontal: 18, borderRadius: 22, backgroundColor: C.inset, alignSelf: 'center', alignItems: 'center', justifyContent: 'center' },
});
