import { useCallback, useEffect, useRef, useState, type ComponentRef } from 'react';
import { Animated, PanResponder, Platform, Pressable, StyleSheet, View } from 'react-native';
import { Image } from 'expo-image';
import { StatusBar } from 'expo-status-bar';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { WebView } from 'react-native-webview';
import { Back10, Full, Levels, Next10, Pause, Play, Rotate, Small, Sound, SoundOff } from '../ui/Icon';
import { IconButton, Press } from '../ui/kit';
import { Morph } from '../ui/Morph';
import { T } from '../ui/T';
import { C, ltr, LTR } from '../ui/theme';
import { heard, ME, SITE_JS, youtubePage, type Quality, type Tick } from './bridge';
import { setSize, useSize, useSizeGuard } from './size';

/** site: the player of an Israeli site, driven by our buttons. youtube: an official live broadcast, with YouTube's own buttons as its rules ask. */
export type Source = { site: string } | { youtube: string };
const RATES = [0.5, 1, 1.25, 1.5, 2];
export const clock = (s: number) => { const n = Math.max(0, Math.floor(s)); return `${Math.floor(n / 60)}:${String(n % 60).padStart(2, '0')}`; };
const host = (u: string) => /^https:\/\/([^/?#]+)/.exec(u)?.[1];
const FIRST: Tick = { k: 'tick', t: 0, d: 0, on: false, ad: false, wait: true, pic: false };

export function Player({ src, image, onError }: { src: Source; image?: string; onError: () => void }) {
  const web = useRef<ComponentRef<typeof WebView>>(null), size = useSize(), pad = useSafeAreaInsets();
  const [now, setNow] = useState<Tick>(FIRST), [shown, setShown] = useState(true), [rate, setRate] = useState(1), [mute, setMute] = useState(false), [drag, setDrag] = useState<number | null>(null);
  const [touch, setTouch] = useState(0), own = 'site' in src;
  const [quality, setQuality] = useState<Quality | null>(null), [menu, setMenu] = useState<'rate' | 'quality' | null>(null), [wide, setWide] = useState(true);
  // The site's page builds itself behind our picture, and is seen only when a film or an advertisement is already moving.
  const [seen, setSeen] = useState(!own), [covered, setCovered] = useState(own), veil = useRef(new Animated.Value(1)).current;
  // Never kept behind the picture for good, whatever the site does.
  useEffect(() => { const t = setTimeout(() => setSeen(true), 12_000); return () => clearTimeout(t); }, []);
  useEffect(() => { if (!seen) return; const a = Animated.timing(veil, { toValue: 0, duration: 220, useNativeDriver: Platform.OS !== 'web' }); a.start(({ finished }) => { if (finished) setCovered(false); }); return () => a.stop(); }, [seen, veil]);
  useSizeGuard();
  const tell = useCallback((c: string, x: number | boolean = 0) => { web.current?.injectJavaScript(`window.app246&&window.app246('${c}',${x});true;`); setTouch((n) => n + 1); }, []);
  // Lying down, the picture fills the whole screen; the button beside the time line shows all of it.
  const fill = size === 'side' && wide;
  useEffect(() => { if (own) web.current?.injectJavaScript(`window.app246&&window.app246('wide',${fill});true;`); }, [fill, own, seen]);
  // The buttons leave by themselves while the picture runs.
  useEffect(() => { if (!shown || !now.on || drag !== null || menu) return; const t = setTimeout(() => setShown(false), 3200); return () => clearTimeout(t); }, [shown, now.on, touch, drag, menu]);
  const at = drag ?? now.t, edge = size === 'in' ? { top: 0, bottom: 0, side: 0 } : { top: pad.top, bottom: pad.bottom, side: Math.max(pad.left, pad.right) };
  const site = own ? host(src.site) : undefined;
  const turn = <IconButton label={size === 'side' ? 'החזרה לאורך' : 'סיבוב לרוחב'} onPress={() => { setWide(true); setSize(size === 'side' ? 'in' : 'side'); setTouch((n) => n + 1); }}><Rotate size={24} /></IconButton>;
  const small = size === 'side' ? own && wide : size === 'full';
  const grow = <Press label={size === 'side' ? (wide ? 'הצגת כל התמונה' : 'מילוי המסך') : small ? 'הקטנה' : 'הגדלה למסך מלא'} onPress={() => { if (size === 'side') { if (own) setWide(!wide); else setSize('in'); } else setSize(size === 'in' ? 'full' : 'in'); setTouch((n) => n + 1); }} style={s.tool}>{small ? <Small size={22} /> : <Full size={22} />}</Press>;
  const options = menu === 'rate' ? RATES.map((r) => ({ t: `${r}x`, on: r === rate, go: () => { tell('rate', r); setRate(r); } })) : menu === 'quality' ? (quality?.list ?? []).map((t, i) => ({ t, on: i === quality?.at, go: () => tell('quality', i) })) : [];
  return (
    <View style={[StyleSheet.absoluteFill, { backgroundColor: '#000' }]}>
      <StatusBar style="light" hidden={size !== 'in'} />
      <WebView ref={web} source={own ? { uri: src.site } : { html: youtubePage(src.youtube), baseUrl: ME }} originWhitelist={['https://*', 'about:*']} style={{ flex: 1, backgroundColor: '#000' }}
        allowsInlineMediaPlayback mediaPlaybackRequiresUserAction={false} javaScriptEnabled domStorageEnabled setSupportMultipleWindows={false} scrollEnabled={false}
        injectedJavaScript={own ? SITE_JS : undefined} onError={onError}
        // The page may not take the picture's place to another address; frames inside it are the player's own.
        onShouldStartLoadWithRequest={(r) => r.isTopFrame === false || r.url.startsWith('about:') || (own ? host(r.url) === site : r.url.startsWith(ME))}
        onMessage={(e) => { const m = heard(e.nativeEvent.data); if (m?.k === 'error') onError(); else if (m?.k === 'quality') setQuality(m); else if (m) { setNow(m); if (m.pic) setSeen(true); } }} />
      {covered ? <Animated.View style={[StyleSheet.absoluteFill, s.veil, { opacity: veil }]}><Image source={image} style={StyleSheet.absoluteFill} contentFit="cover" /><View style={[StyleSheet.absoluteFill, { backgroundColor: '#00000073' }]} /><Morph width={92} /></Animated.View> : null}
      {covered || !own || now.ad ? <View style={[s.corner, { top: edge.top, end: edge.side }]}>{turn}{grow}</View> : (
        // While the buttons are shown a screen reader meets them one by one, not as a single surface.
        <Pressable accessible={!shown} accessibilityRole="button" accessibilityLabel="הצגת הכפתורים" onPress={() => { if (menu) setMenu(null); else setShown(!shown); }} style={StyleSheet.absoluteFill}>
          {shown ? (
            <View style={[s.over, { paddingTop: edge.top, paddingBottom: edge.bottom, paddingHorizontal: edge.side }]}>
              <View style={s.row}>
                <IconButton label={mute ? 'הפעלת הקול' : 'השתקה'} onPress={() => { tell('mute', !mute); setMute(!mute); }}>{mute ? <SoundOff size={23} /> : <Sound size={23} />}</IconButton>
                <View style={{ flex: 1 }} />{turn}
              </View>
              <View style={[s.mid, LTR]}>
                <IconButton label="עשר שניות אחורה" onPress={() => tell('seek', now.t - 10)}><Back10 size={32} /></IconButton>
                {now.wait ? <View style={s.big}><Morph width={56} /></View> : <Press label={now.on ? 'השהיה' : 'ניגון'} onPress={() => tell(now.on ? 'pause' : 'play')} style={[s.big, s.white]}>{now.on ? <Pause size={28} color="#000" /> : <Play size={28} color="#000" />}</Press>}
                <IconButton label="עשר שניות קדימה" onPress={() => tell('seek', now.t + 10)}><Next10 size={32} /></IconButton>
              </View>
              <View>
                {menu ? <View style={s.menu}>{options.map((o) => <Press key={o.t} label={o.t} selected={o.on} onPress={() => { o.go(); setMenu(null); }} style={s.pick}><View style={[s.pill, o.on && { backgroundColor: '#fff' }]}><T size={13} w={600} color={o.on ? '#000' : '#fff'}>{/[א-ת]/.test(o.t) ? o.t : ltr(o.t)}</T></View></Press>)}</View> : null}
                <View style={[s.foot, LTR]}>
                  <T size={12}>{ltr(clock(at))}</T><Seek at={at} all={now.d} onDrag={setDrag} onDone={(t) => { setDrag(null); setNow({ ...now, t }); tell('seek', t); }} /><T size={12}>{ltr(clock(now.d))}</T>
                  <View style={s.tools}>
                    <Press label={`מהירות ${rate}`} selected={menu === 'rate'} onPress={() => setMenu(menu === 'rate' ? null : 'rate')} style={s.tool}><T size={14} w={700}>{ltr(`${rate}x`)}</T></Press>
                    {quality ? <Press label={`איכות ${quality.list[quality.at] ?? ''}`} selected={menu === 'quality'} onPress={() => setMenu(menu === 'quality' ? null : 'quality')} style={s.tool}><Levels size={23} /></Press> : null}
                    {grow}
                  </View>
                </View>
              </View>
            </View>
          ) : null}
        </Pressable>
      )}
    </View>
  );
}

/** The time line. It runs from left to right, like the film. */
function Seek({ at, all, onDrag, onDone }: { at: number; all: number; onDrag: (t: number) => void; onDone: (t: number) => void }) {
  const wide = useRef(1), from = useRef(0), cb = useRef({ all, onDrag, onDone });
  cb.current = { all, onDrag, onDone };
  const time = (x: number) => (Math.min(wide.current, Math.max(0, x)) / wide.current) * cb.current.all;
  const pan = useRef(PanResponder.create({
    onStartShouldSetPanResponder: () => true, onMoveShouldSetPanResponder: () => true, onPanResponderTerminationRequest: () => false,
    onPanResponderGrant: (e) => { from.current = e.nativeEvent.locationX; cb.current.onDrag(time(from.current)); },
    onPanResponderMove: (_, g) => cb.current.onDrag(time(from.current + g.dx)),
    onPanResponderRelease: (_, g) => cb.current.onDone(time(from.current + g.dx)), onPanResponderTerminate: (_, g) => cb.current.onDone(time(from.current + g.dx)),
  })).current;
  const done = all ? Math.min(1, at / all) : 0;
  return (
    <View {...pan.panHandlers} onLayout={(e) => { wide.current = Math.max(1, e.nativeEvent.layout.width); }} accessible accessibilityRole="adjustable" accessibilityLabel="מיקום בסרטון" accessibilityValue={{ min: 0, max: Math.round(all), now: Math.round(at) }}
      accessibilityActions={[{ name: 'increment' }, { name: 'decrement' }]} onAccessibilityAction={(e) => onDone(at + (e.nativeEvent.actionName === 'increment' ? 10 : -10))} style={s.seek}>
      <View pointerEvents="none" style={s.rail}><View style={[s.fill, { width: `${done * 100}%` }]} /></View>
      <View pointerEvents="none" style={[s.knobWrap, { width: `${done * 100}%` }]}><View style={s.knob} /></View>
    </View>
  );
}
const s = StyleSheet.create({
  veil: { backgroundColor: '#000', alignItems: 'center', justifyContent: 'center' }, tools: { flexDirection: 'row', marginStart: -3 }, tool: { minWidth: 40, height: 44, alignItems: 'center', justifyContent: 'center' },
  menu: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'center', paddingHorizontal: 8 }, pick: { minHeight: 44, minWidth: 44, justifyContent: 'center', alignItems: 'center', paddingHorizontal: 3 }, pill: { borderRadius: 15, paddingHorizontal: 12, paddingVertical: 5, backgroundColor: '#000000b3' },
  corner: { position: 'absolute', flexDirection: 'row', backgroundColor: '#00000099', borderBottomStartRadius: 12 },
  over: { flex: 1, backgroundColor: '#00000080', justifyContent: 'space-between' }, row: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 4 },
  mid: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 26 },
  big: { width: 60, height: 60, borderRadius: 30, alignItems: 'center', justifyContent: 'center' }, white: { backgroundColor: '#fff' },
  foot: { flexDirection: 'row', alignItems: 'center', gap: 9, paddingStart: 12, paddingEnd: 4 }, seek: { flex: 1, height: 44, justifyContent: 'center' },
  rail: { height: 4, borderRadius: 2, backgroundColor: '#ffffff59', overflow: 'hidden' }, fill: { height: 4, backgroundColor: C.red },
  knobWrap: { position: 'absolute', height: 44, justifyContent: 'center', alignItems: 'flex-end' }, knob: { width: 14, height: 14, borderRadius: 7, backgroundColor: C.red, marginEnd: -7 },
});
