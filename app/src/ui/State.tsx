import { useEffect, useRef, useState, useSyncExternalStore, type ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';
import { useIsFocused } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Animated, { FadeIn } from 'react-native-reanimated';
import { AGAIN, forget, onExit, waiting } from '../lib/exit';
import { onNet, isOnline, useOnline } from '../lib/net';
import { Press } from './kit';
import { Morph, type Mood } from './Morph';
import { GO, MS, RISE, SOFT } from './motion';
import { T } from './T';
import { C } from './theme';

/** Screens that already say there is no connection; the pill stays quiet then. */
let told = 0;
const watchers = new Set<() => void>();
const tell = (n: number) => { told += n; watchers.forEach((f) => f()); };

type Props = {
  /** Still loading. */ busy?: boolean; /** The data did not arrive; tries again by itself when the connection returns. */ down?: boolean;
  mood?: Mood; title?: string; note?: string; onRetry?: () => void; /** Another way out of this state. */ action?: { label: string; onPress: () => void }; /** Inside the picture's place. */ compact?: boolean; /** Keep text/action visible without the animated logo. */ showLogo?: boolean;
};
/** Everything that is not content - loading, waiting, empty, no connection - speaks in the digits of the logo. */
export function State({ busy, down, mood, title, note, onRetry, action, compact, showLogo = true }: Props) {
  const focused = useIsFocused();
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
    <Animated.View entering={FadeIn.delay(busy ? 150 : 0).duration(MS.swap).easing(SOFT)} accessible={!act} accessibilityRole={busy ? 'progressbar' : undefined} accessibilityLabel={act ? undefined : [head ?? 'טוען', sub].filter(Boolean).join(', ')} accessibilityLiveRegion="polite" style={compact ? s.compact : s.state}>
      {showLogo ? <Morph mood={m} width={compact ? 118 : 138} front={focused} /> : null}
      {head ? <View style={s.words}><T size={compact ? 13 : 14.5} w={500} center>{head}</T>{sub ? <T size={11} color={C.dim} center>{sub}</T> : null}</View> : null}
      {act ? <Press onPress={act.onPress} style={s.act}><T w={500}>{act.label}</T></Press> : null}
    </Animated.View>
  );
}
/** Loading, failure, empty, or the content - the same way on every screen. */
export function Gate({ live, empty, title, mood, children }: { live: { data: unknown; failed: boolean; refresh: () => Promise<void> }; empty?: boolean; title?: string; mood?: Mood; children: ReactNode }) {
  if (live.data === undefined || live.data === null) return live.failed || live.data === null ? <State down onRetry={() => void live.refresh()} /> : <State busy />;
  return empty ? <State title={title ?? 'אין נתונים'} mood={mood} /> : <>{children}</>;
}
/** Over every screen, one line at a time: back was pressed once on the main screen; the connection went away while older content is still shown, and then came back. */
export function Pill() {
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
  const leaving = useSyncExternalStore(onExit, waiting, waiting);
  useEffect(() => { if (!leaving) return; const t = setTimeout(forget, AGAIN); return () => clearTimeout(t); }, [leaving]);
  if (!leaving && (online ? !back : quiet)) return null;
  return (
    <Animated.View key={leaving ? 'leave' : online ? 'back' : 'off'} pointerEvents="none" entering={RISE} exiting={GO} accessibilityLiveRegion="polite" style={[s.pill, { bottom: bottom + 74 }]}>
      {leaving ? null : <Morph mood={online ? undefined : 'offline'} width={46} />}<T size={12} w={500}>{leaving ? 'לחיצה נוספת תסגור את האפליקציה' : online ? 'הקליטה חזרה' : 'אין קליטה, מוצג המידע האחרון'}</T>
    </Animated.View>
  );
}
const s = StyleSheet.create({
  state: { flexGrow: 1, minHeight: 300, justifyContent: 'center', alignItems: 'center', gap: 20, paddingVertical: 40, paddingHorizontal: 24 },
  compact: { ...StyleSheet.absoluteFill as object, justifyContent: 'center', alignItems: 'center', gap: 12, paddingTop: 22, paddingHorizontal: 24 },
  words: { gap: 4, alignItems: 'center' }, act: { minHeight: 44, paddingHorizontal: 22, borderRadius: 22, backgroundColor: C.inset, justifyContent: 'center' },
  pill: { position: 'absolute', alignSelf: 'center', flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 44, paddingHorizontal: 18, borderRadius: 22, backgroundColor: C.inset, borderWidth: 1, borderColor: '#3a484f' },
});
