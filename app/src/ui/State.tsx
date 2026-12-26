import { useEffect, useRef, useState, type ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';
import { useIsFocused } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Animated, { FadeIn, FadeInDown, FadeOutDown } from 'react-native-reanimated';
import { onNet, isOnline, useOnline } from '../lib/net';
import { Press } from './kit';
import { Morph, type Mood } from './Morph';
import { T } from './T';
import { C } from './theme';

/** Screens that already say there is no connection; the pill stays quiet then. */
let told = 0;
const watchers = new Set<() => void>();
const tell = (n: number) => { told += n; watchers.forEach((f) => f()); };

type Props = {
  /** Still loading. */ busy?: boolean; /** The data did not arrive; tries again by itself when the connection returns. */ down?: boolean;
  mood?: Mood; title?: string; note?: string; onRetry?: () => void; /** Another way out of this state. */ action?: { label: string; onPress: () => void }; /** Inside the picture's place. */ compact?: boolean;
};
/** Everything that is not content - loading, waiting, empty, no connection - speaks in the digits of the logo. */
export function State({ busy, down, mood, title, note, onRetry, action, compact }: Props) {
  const online = useOnline(), [slow, setSlow] = useState(false), retry = useRef(onRetry);
  retry.current = onRetry;
  useEffect(() => { if (!busy) return; const t = setTimeout(() => setSlow(true), 5000); return () => { clearTimeout(t); setSlow(false); }; }, [busy]);
  useEffect(() => { if (!down) return; tell(1); const off = onNet(() => { if (isOnline()) retry.current?.(); }); return () => { off(); tell(-1); }; }, [down]);
  const off = !online && (down || busy);
  const m: Mood | undefined = off ? 'offline' : down ? 'broken' : busy ? undefined : mood ?? 'empty';
  const head = off ? 'אין קליטה' : down ? 'הנתונים לא הגיעו' : busy ? (slow ? 'הקליטה איטית, עוד רגע' : title) : title;
  const sub = off ? 'זה ייטען לבד כשהיא תחזור' : down || busy ? undefined : note;
  const act = action ?? (onRetry && !busy ? { label: 'לנסות שוב', onPress: onRetry } : undefined);
  return (
    <Animated.View entering={FadeIn.delay(busy ? 150 : 0).duration(220)} accessible={!act} accessibilityRole={busy ? 'progressbar' : undefined} accessibilityLabel={act ? undefined : [head ?? 'טוען', sub].filter(Boolean).join(', ')} accessibilityLiveRegion="polite" style={compact ? s.compact : s.state}>
      <Morph mood={m} width={compact ? 118 : 138} front={useIsFocused()} />
      {head ? <View style={s.words}><T size={compact ? 15 : 16.5} w={500} center>{head}</T>{sub ? <T size={13} color={C.dim} center>{sub}</T> : null}</View> : null}
      {act ? <Press onPress={act.onPress} style={s.act}><T w={500}>{act.label}</T></Press> : null}
    </Animated.View>
  );
}
/** Loading, failure, empty, or the content - the same way on every screen. */
export function Gate({ live, empty, title, mood, children }: { live: { data: unknown; failed: boolean; refresh: () => Promise<void> }; empty?: boolean; title?: string; mood?: Mood; children: ReactNode }) {
  if (live.data === undefined || live.data === null) return live.failed || live.data === null ? <State down onRetry={() => void live.refresh()} /> : <State busy />;
  return empty ? <State title={title ?? 'אין נתונים'} mood={mood} /> : <>{children}</>;
}
/** Over every screen: the connection went away while older content is still shown, and then came back. */
export function SignalPill() {
  const online = useOnline(), { bottom } = useSafeAreaInsets(), [quiet, setQuiet] = useState(told > 0), [back, setBack] = useState(false), was = useRef(online);
  useEffect(() => { const f = () => setQuiet(told > 0); watchers.add(f); return () => { watchers.delete(f); }; }, []);
  useEffect(() => {
    const returned = online && !was.current;
    was.current = online;
    if (!returned) { setBack(false); return; }
    setBack(true);
    const t = setTimeout(() => setBack(false), 2200);
    return () => clearTimeout(t);
  }, [online]);
  if (online ? !back : quiet) return null;
  return (
    <Animated.View key={online ? 'back' : 'off'} pointerEvents="none" entering={FadeInDown.duration(240)} exiting={FadeOutDown.duration(200)} accessibilityLiveRegion="polite" style={[s.pill, { bottom: bottom + 74 }]}>
      <Morph mood={online ? undefined : 'offline'} width={46} /><T size={13.5} w={500}>{online ? 'הקליטה חזרה' : 'אין קליטה, מוצג המידע האחרון'}</T>
    </Animated.View>
  );
}
const s = StyleSheet.create({
  state: { flexGrow: 1, minHeight: 300, justifyContent: 'center', alignItems: 'center', gap: 20, paddingVertical: 40, paddingHorizontal: 24 },
  compact: { ...StyleSheet.absoluteFill as object, justifyContent: 'center', alignItems: 'center', gap: 12, paddingTop: 22, paddingHorizontal: 24 },
  words: { gap: 4, alignItems: 'center' }, act: { minHeight: 44, paddingHorizontal: 22, borderRadius: 22, backgroundColor: C.inset, justifyContent: 'center' },
  pill: { position: 'absolute', alignSelf: 'center', flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 44, paddingHorizontal: 18, borderRadius: 22, backgroundColor: C.inset, borderWidth: 1, borderColor: '#3a484f' },
});
