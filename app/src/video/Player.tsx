import { FeedView } from '../streaming/FeedView';
import { ProviderView } from '../streaming/ProviderView';
import type { EventLink } from '../streaming/events';
import { useCallback, useEffect, useRef, useState, type ComponentRef } from 'react';
import { PanResponder, Pressable, StyleSheet, useWindowDimensions, View } from 'react-native';
import Animated, { useAnimatedStyle, useSharedValue, withTiming } from 'react-native-reanimated';
import { COME, GO, MS, RISE, SOFT, soft } from '../ui/motion';
import { Pic } from '../ui/Pic';
import { StatusBar } from 'expo-status-bar';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { WebView } from 'react-native-webview';
import { Close, Back10, Full, Hd, Next10, Pause, Play, Small, Sound, SoundOff } from '../ui/Icon';
import { IconButton, Press } from '../ui/kit';
import { Morph } from '../ui/Morph';
import { T } from '../ui/T';
import { C, ltr, LTR } from '../ui/theme';
import { embedFault, isFault, type Fault } from '../playback/fault';
import { heard, ME, SITE_JS, youtubePage, type Quality, type Tick, type Tube } from './bridge';
import { setSize, useSize, useSizeGuard } from './size';
import { showVideoLogo } from './liveLogo';

/** site: the player of an Israeli site, driven by our buttons. youtube: an official live broadcast, with YouTube's own buttons as its rules ask. */
export type Source = { site: string } | { youtube: string };
const RATES = [0.5, 1, 1.25, 1.5, 2];
export const clock = (s: number) => { const n = Math.max(0, Math.floor(s)); return `${Math.floor(n / 60)}:${String(n % 60).padStart(2, '0')}`; };
const host = (u: string) => /^https:\/\/([^/?#]+)/.exec(u)?.[1];
const FIRST: Tick = { k: 'tick', t: 0, d: 0, on: false, ad: false, wait: true, pic: false };

export function Player({ src, image, onError, onReport, onSee, keepSize = false, liveMatch = false }: { liveMatch?: boolean; /** How YouTube's player stands, once a second. */ onReport?: (r: Tube) => void; /** What this player shows, for the log only: the site's film as it runs, or that a channel's page or picture is there. */ onSee?: (x: Tick | 'surface' | 'picture') => void; /** The screen around it looks after full screen, so it outlives this player. */ keepSize?: boolean; src: Source | { live: EventLink; close: () => void }; image?: string; /** gone: no use in trying the same film again. */ onError: (gone: boolean, code?: Fault, said?: string) => void }) {
  const web = useRef<ComponentRef<typeof WebView>>(null), size = useSize(), pad = useSafeAreaInsets(), win = useWindowDimensions();
  const [now, setNow] = useState<Tick>(FIRST), [shown, setShown] = useState(false), [rate, setRate] = useState(1), [mute, setMute] = useState(false), [drag, setDrag] = useState<number | null>(null);
  const live = 'live' in src;
  const embedded = live && !src.live.hls;
  const Media = live && src.live.hls ? FeedView : ProviderView;
  const [touch, setTouch] = useState(0), own = live || 'site' in src;
  const [quality, setQuality] = useState<Quality | null>(null), [menu, setMenu] = useState<'rate' | 'quality' | null>(null);
  // The site's page builds itself behind our picture, and is seen only when a film or an advertisement is already moving.
  const [surfaceOnly, setSurfaceOnly] = useState(false);
  const [seen, setSeen] = useState(!own), [covered, setCovered] = useState(own), veil = useSharedValue(1);
  // Never kept behind the picture for good, whatever the site does.
  useEffect(() => { if (live) return; const t = setTimeout(() => setSeen(true), 12_000); return () => clearTimeout(t); }, [live]);
  // The cover lifts; the page turns the sound on in the same moment (bridge.ts).
  useEffect(() => {
    if (!seen || !own) return;
    veil.value = withTiming(0, { duration: MS.film, easing: SOFT });
    const t = setTimeout(() => setCovered(false), MS.film);
    return () => clearTimeout(t);
  }, [seen, own, veil]);
  const lift = useAnimatedStyle(() => ({ opacity: veil.value }));
  // A film that stands still, or has ended, shows its buttons by itself.
  const still = !covered && own && !now.on && !now.wait && !now.ad;
  useEffect(() => { if (still) setShown(true); }, [still]);
  useSizeGuard(!keepSize);
  const tell = useCallback((c: string, x: number | boolean = 0) => {
    if (live) {
      if (c === 'play' || c === 'pause') setNow(prev => ({...prev,on:c === 'play'}));
    } else {
      web.current?.injectJavaScript(`window.app246&&window.app246('${c}',${x});true;`);
    }
    setTouch((n) => n + 1);
  }, [live]);

  const fill = size === 'full' && win.width > win.height;
  useEffect(() => { if (own) web.current?.injectJavaScript(`window.app246&&window.app246('wide',${fill});true;`); }, [fill, own, seen]);
  // The buttons leave by themselves while the picture runs.
  useEffect(() => { if (!shown || !now.on || drag !== null || menu) return; const t = setTimeout(() => setShown(false), 3200); return () => clearTimeout(t); }, [shown, now.on, touch, drag, menu]);
  const at = drag ?? now.t, edge = size === 'in' ? { top: 0, bottom: 0, side: 0 } : { top: pad.top, bottom: pad.bottom, side: Math.max(pad.left, pad.right) };
  const site = 'site' in src ? host(src.site) : undefined;

  const big = size === 'full';
  const grow = <Press label={big ? 'הקטנה' : 'הגדלה למסך מלא'} onPress={() => { setSize(big ? 'in' : 'full'); setTouch((n) => n + 1); }} style={s.tool}>{big ? <Small size={22} /> : <Full size={22} />}</Press>;
  const options = menu === 'rate' ? RATES.map((r) => ({ t: `${r}x`, on: r === rate, go: () => { tell('rate', r); setRate(r); } })) : menu === 'quality' ? (quality?.list ?? []).map((t, i) => ({ t, on: i === quality?.at, go: () => tell('quality', i) })) : [];
  return (
    <Animated.View entering={COME} style={[StyleSheet.absoluteFill, { backgroundColor: '#000' }]}>
      <StatusBar style="light" hidden={size !== 'in'} />
      {live ? <Media channel={src.live.channel} url={src.live.url} fill={fill} paused={now.pic && !now.on} muted={mute}
        onFailure={onError} onSurface={() => { onSee?.('surface'); setSurfaceOnly(true); setSeen(true); }} onPicture={muted => {
          onSee?.('picture');
          setSurfaceOnly(embedded);
          setMute(muted);
          setNow({...FIRST, pic:true, wait:false, on:true});
          setSeen(true);
          setShown(true);
        }} /> :
      <WebView ref={web} source={'site' in src ? { uri: src.site } : { html: youtubePage(src.youtube), baseUrl: ME }} originWhitelist={['https://*', 'about:*']} style={{ flex: 1, backgroundColor: '#000' }}
        allowsInlineMediaPlayback mediaPlaybackRequiresUserAction={false} javaScriptEnabled domStorageEnabled setSupportMultipleWindows={false} scrollEnabled={false}
        injectedJavaScriptBeforeContentLoaded={own ? SITE_JS : undefined} injectedJavaScript={own ? SITE_JS : undefined}
        // The script silences the page, so it has to be there before the site starts anything. A second time it does nothing.
        onLoadProgress={() => { if (own && !seen) web.current?.injectJavaScript(SITE_JS); }} onError={(e) => onError(own, 'WEBVIEW_ERROR', e.nativeEvent.description)}
        {...(own ? null : { onRenderProcessGone: () => onError(false, 'PLAYER_CRASHED'), onContentProcessDidTerminate: () => onError(false, 'PLAYER_CRASHED') })}
        // The page may not take the picture's place to another address; frames inside it are the player's own.
        onShouldStartLoadWithRequest={(r) => r.isTopFrame === false || r.url.startsWith('about:') || (own ? host(r.url) === site : r.url.startsWith(ME))}
        onMessage={(e) => { const m = heard(e.nativeEvent.data); if (m?.k === 'error') onError(own || !!m.gone, isFault(m.why) ? m.why : m.code === undefined ? undefined : embedFault(m.code), m.code === undefined ? undefined : `youtube ${m.code}`); else if (m?.k === 'tube') onReport?.(m); else if (m?.k === 'quality') setQuality(m); else if (m) { setNow(m); onSee?.(m); if (m.pic) setSeen(true); } }} />}
      {covered && !live ? <Animated.View pointerEvents="none" style={[StyleSheet.absoluteFill, s.veil, lift]}><Pic url={image} style={StyleSheet.absoluteFill} fit="cover" /><View style={[StyleSheet.absoluteFill, { backgroundColor: '#00000073' }]} />{showVideoLogo(liveMatch) ? <Morph width={92} /> : <T center size={13}>מתחברים לשידור</T>}</Animated.View> : null}
      {covered && 'live' in src ? <View pointerEvents="box-none" style={s.loadingControls}>
        <T center size={12} color="#fff">מתחברים לשידור</T>
        <Press label="עצירת החיבור" onPress={src.close} style={s.tool}><T size={12} color={C.blue} w={700}>עצירה</T></Press>
      </View> : null}
      {/* Embedded providers retain their own controls. App controls are outside their picture. */}
      {embedded || covered || now.ad || !own || surfaceOnly ? (

        !embedded && !surfaceOnly && (!own || (big && !covered)) ? <View style={[s.corner, { bottom: edge.bottom, end: edge.side }]}>{grow}</View> : null
      ) : (
        // While the buttons are shown a screen reader meets them one by one, not as a single surface.
        <Pressable accessible={!shown} accessibilityRole="button" accessibilityLabel="הצגת הכפתורים" onPress={() => { if (menu) setMenu(null); else setShown(!shown); }} style={StyleSheet.absoluteFill}>
          <Animated.View pointerEvents={shown ? 'box-none' : 'none'} accessibilityElementsHidden={!shown} importantForAccessibility={shown ? 'auto' : 'no-hide-descendants'} style={[s.over, { opacity: shown ? 1 : 0 }, soft(['opacity']), { paddingTop: edge.top, paddingBottom: edge.bottom, paddingHorizontal: edge.side }]}>
            <View style={s.row}>
              <IconButton label={mute ? 'הפעלת הקול' : 'השתקה'} onPress={() => { tell('mute', !mute); setMute(!mute); }}>{mute ? <SoundOff size={23} /> : <Sound size={23} />}</IconButton>
              {live ? <IconButton label="סגירת השידור" onPress={src.close}><Close size={22} /></IconButton> : null}
              <View style={{ flex: 1 }} />
            </View>
            <View style={[s.mid, LTR]}>
              {live ? null : <IconButton label="עשר שניות אחורה" onPress={() => tell('seek', now.t - 10)}><Back10 size={32} /></IconButton>}
              {now.wait ? <View style={s.big}>{showVideoLogo(liveMatch) ? <Morph width={56} /> : <T center size={12}>מתחברים לשידור</T>}</View> : <Press label={now.on ? 'השהיה' : 'ניגון'} onPress={() => tell(now.on ? 'pause' : 'play')} style={[s.big, s.white]}><Animated.View key={now.on ? 'on' : 'off'} entering={COME}>{now.on ? <Pause size={28} color="#000" /> : <Play size={28} color="#000" />}</Animated.View></Press>}
              {live ? null : <IconButton label="עשר שניות קדימה" onPress={() => tell('seek', now.t + 10)}><Next10 size={32} /></IconButton>}
            </View>
            <View>
              {menu ? <Animated.View key={menu} entering={RISE} exiting={GO} style={s.menu}>{options.map((o) => <Press key={o.t} label={o.t} selected={o.on} onPress={() => { o.go(); setMenu(null); }} style={s.pick}><View style={[s.pill, o.on && { backgroundColor: '#fff' }]}><T size={13} w={600} color={o.on ? '#000' : '#fff'}>{/[א-ת]/.test(o.t) ? o.t : ltr(o.t)}</T></View></Press>)}</Animated.View> : null}
              <View style={[s.foot, LTR]}>
                {grow}{live ? <View style={[s.row, {flex:1,gap:6}]}><View style={s.liveDot} /><T size={12} w={700}>שידור חי</T><T numberOfLines={1} style={{flexShrink:1}} size={11}>{src.live.name}</T></View> : <><T size={12}>{ltr(clock(at))}</T><Seek at={at} all={now.d} onDrag={setDrag} onDone={(t) => { setDrag(null); setNow({ ...now, t }); tell('seek', t); }} /><T size={12}>{ltr(clock(now.d))}</T></>}
                <View style={s.tools}>
                  {live ? null : <Press label={`מהירות ${rate}`} selected={menu === 'rate'} onPress={() => setMenu(menu === 'rate' ? null : 'rate')} style={s.tool}><T size={14} w={700}>{ltr(`${rate}x`)}</T></Press>}
                  {quality && quality.list.length > 1 ? <Press label={`איכות ${quality.list[quality.at] ?? ''}`} selected={menu === 'quality'} onPress={() => setMenu(menu === 'quality' ? null : 'quality')} style={s.tool}><Hd size={25} /></Press> : null}

                </View>
              </View>
            </View>
          </Animated.View>
        </Pressable>
      )}
    </Animated.View>
  );
}

/** The time line. It runs from left to right, like the film. */
export function Seek({ at, all, onDrag, onDone }: { at: number; all: number; onDrag: (t: number) => void; onDone: (t: number) => void }) {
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
  liveDot: {width:7,height:7,borderRadius:4,backgroundColor:C.red},
  loadingControls: { position: 'absolute', bottom: 0, left: 0, right: 0, alignItems: 'center', backgroundColor: '#0008' },
  veil: { backgroundColor: '#000', alignItems: 'center', justifyContent: 'center' }, tools: { flexDirection: 'row', marginStart: -3 }, tool: { minWidth: 40, height: 44, alignItems: 'center', justifyContent: 'center' },
  menu: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'center', paddingHorizontal: 8 }, pick: { minHeight: 44, minWidth: 44, justifyContent: 'center', alignItems: 'center', paddingHorizontal: 3 }, pill: { borderRadius: 15, paddingHorizontal: 12, paddingVertical: 5, backgroundColor: '#000000b3' },
  corner: { position: 'absolute', paddingHorizontal: 4 },
  over: { flex: 1, backgroundColor: '#00000080', justifyContent: 'space-between' }, row: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 4 },
  mid: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 26 },
  big: { width: 60, height: 60, borderRadius: 30, alignItems: 'center', justifyContent: 'center' }, white: { backgroundColor: '#fff' },
  foot: { flexDirection: 'row', alignItems: 'center', gap: 9, paddingStart: 12, paddingEnd: 4 }, seek: { flex: 1, height: 44, justifyContent: 'center' },
  rail: { height: 4, borderRadius: 2, backgroundColor: '#ffffff59', overflow: 'hidden' }, fill: { height: 4, backgroundColor: C.red },
  knobWrap: { position: 'absolute', height: 44, justifyContent: 'center', alignItems: 'flex-end' }, knob: { width: 14, height: 14, borderRadius: 7, backgroundColor: C.red, marginEnd: -7 },
});
