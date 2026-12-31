import { useEffect, useRef, useState } from 'react';
import { Morph } from '../../ui/Morph';
import { AppState, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { watchSurface } from '../../streaming/surface';
import { WebView } from 'react-native-webview';
import { Full, Small } from '../../ui/Icon';
import { IconButton } from '../../ui/kit';
import { ME } from '../../video/bridge';
import { setSize, useSize } from '../../video/size';
import type { EngineEvent, PageSource } from '../types';
import { framePage, mayGo, readLook, WATCH_JS, type PageLook } from './pageWatch';
import { FIRST_FRAME_MS, type Look } from './StreamView';

/**
 * A provider's own page or embedded player, inside the app. It stays as the provider made it, advertisements included.
 * Whatever can be read about its film is told; when nothing can, the page is only known to be open.
 */
export function PageView({ source, onEvent, onLook }: { source: PageSource; onEvent: (e: EngineEvent) => void; onLook: (l: Look) => void }) {
  const big = useSize() === 'full', pad = useSafeAreaInsets(), [ready, setReady] = useState(false);
  const [surface, setSurface] = useState(false);
  useEffect(() => {
    if (!ready || surface) return;
    const fallback = setTimeout(() => setSurface(true), 12000);
    return () => clearTimeout(fallback);
  }, [ready, surface]);
  const last = useRef<PageLook | null>(null), front = useRef(AppState.currentState === 'active');
  useEffect(() => { const sub = AppState.addEventListener('change', (v) => { front.current = v === 'active'; }); return () => sub.remove(); }, []);
  useEffect(() => { onEvent({ e: 'load' }); }, [onEvent]);
  useEffect(() => {
    if (ready) return;
    const t = setTimeout(() => onEvent({ e: 'error', error: 'the page did not load', code: 'NO_START', fatal: true }), FIRST_FRAME_MS);
    return () => clearTimeout(t);
  }, [ready, onEvent]);
  const broke = (code: 'WEBVIEW_ERROR' | 'PLAYER_CRASHED', error: string) => onEvent({ e: 'error', error, code, fatal: true });
  const heard = (l: PageLook) => {
    const was = last.current;
    last.current = l;
    if (l.pic && l.on && was && was.at !== l.at) onEvent({ e: 'first-frame' });
    if (was?.on !== l.on || was.wait !== l.wait) onEvent({ e: !l.on ? 'pause' : l.wait ? 'stall' : 'play' });
    onLook({ at: l.at, wanted: l.on && front.current, waiting: l.wait });
  };
  return (
    <View style={StyleSheet.absoluteFill}>
      <WebView source={source.frame ? { html: framePage(source.url), baseUrl: ME } : { uri: source.url }} originWhitelist={['https://*', 'about:*']} style={s.web}
        allowsInlineMediaPlayback allowsFullscreenVideo mediaPlaybackRequiresUserAction={false} javaScriptEnabled domStorageEnabled setSupportMultipleWindows={false} scrollEnabled={!source.frame}
        injectedJavaScript={WATCH_JS + watchSurface} injectedJavaScriptForMainFrameOnly={false} injectedJavaScriptBeforeContentLoaded={WATCH_JS} injectedJavaScriptBeforeContentLoadedForMainFrameOnly={false}
        onShouldStartLoadWithRequest={(r) => mayGo(source, r.url, r.isTopFrame !== false)}
        onLoad={() => { setReady(true); onEvent({ e: 'shown' }); }}
        onError={(e) => broke('WEBVIEW_ERROR', e.nativeEvent.description)}
        onHttpError={(e) => { if (!source.frame && e.nativeEvent.statusCode >= 400 && e.nativeEvent.url === source.url) broke('WEBVIEW_ERROR', `http ${e.nativeEvent.statusCode}`); }}
        onRenderProcessGone={() => broke('PLAYER_CRASHED', 'the page crashed')} onContentProcessDidTerminate={() => broke('PLAYER_CRASHED', 'the page crashed')}
        onMessage={(e) => { if (e.nativeEvent.data === 'surface') setSurface(true);
          const l = readLook(e.nativeEvent.data);
          if (l) { if (l.pic) setSurface(true); heard(l); } }} />
      {surface ? null : <View style={s.wait}><Morph width={92} /></View>}
      <View style={[s.corner, { bottom: big ? pad.bottom : 0 }]}><IconButton label={big ? 'הקטנה' : 'הגדלה למסך מלא'} onPress={() => setSize(big ? 'in' : 'full')}>{big ? <Small size={22} /> : <Full size={22} />}</IconButton></View>
    </View>
  );
}
const s = StyleSheet.create({
  web: { flex: 1, backgroundColor: '#000' }, corner: { position: 'absolute', end: 0, paddingHorizontal: 4 },
  wait: { backgroundColor: '#000', position: 'absolute', top: 0, bottom: 0, left: 0, right: 0, alignItems: 'center', justifyContent: 'center' },
});
