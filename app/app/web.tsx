import { useCallback, useEffect, useRef, useState, type ComponentRef } from 'react';
import { BackHandler, Share, StyleSheet, View } from 'react-native';
import { useLocalSearchParams } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { WebView } from 'react-native-webview';
import { goBack, IconButton, PageHead } from '../src/ui/kit';
import { State } from '../src/ui/State';
import { Share as ShareIcon } from '../src/ui/Icon';
import { C } from '../src/ui/theme';
import { follow, type Followed } from '../src/trace/trace';

const isHttps = (u: string) => u.startsWith('https://');

/** The in-app browser: every link opens here, https only. Back goes back inside the site first. */
export default function Web() {
  const { top, bottom } = useSafeAreaInsets();
  const { url, label, watch, match } = useLocalSearchParams<{ url?: string; label?: string; /** The match this page is opened to watch: then the visit is written in the log. */ watch?: string; match?: string }>();
  const start = typeof url === 'string' && isHttps(url) ? url : null;
  const ref = useRef<ComponentRef<typeof WebView>>(null);
  const at = useRef(start ?? '');
  const canBack = useRef(false);
  const [progress, setProgress] = useState(0.08);
  const [failed, setFailed] = useState(false);
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    const sub = BackHandler.addEventListener('hardwareBackPress', () => {
      if (!canBack.current) return false;
      ref.current?.goBack();
      return true;
    });
    return () => sub.remove();
  }, []);

  const trace = useRef<Followed | null>(null);
  useEffect(() => {
    if (!start || !watch) return;
    const t = follow(watch, match || 'page');
    trace.current = t;
    return () => { t.done('the page was closed'); trace.current = null; };
  }, [start, watch, match]);
  useEffect(() => { trace.current?.opened({ provider: 'official-page', adapter: 'in-app-page', mode: 'PAGE' }, attempt); }, [start, watch, match, attempt]);
  const broke = (code: string, message: string) => { trace.current?.failed(code, message); setFailed(true); };

  const retry = useCallback(() => { setFailed(false); setProgress(0.08); setAttempt((n) => n + 1); }, []);
  const title = typeof label === 'string' ? label : '';

  return (
    <View style={[s.screen, { paddingTop: top, paddingBottom: bottom }]}>
      <PageHead title={title} right={start ? <IconButton label="שיתוף" onPress={() => { void Share.share({ message: at.current }).catch(() => {}); }}><ShareIcon size={22} sw={1.9} /></IconButton> : undefined} />
      {!start ? (
        <State mood="link" title="הקישור לא עובד" action={{ label: 'חזרה', onPress: goBack }} />
      ) : (
        <View style={s.page}>
          <WebView
            key={attempt} ref={ref} source={{ uri: start }} style={s.web} originWhitelist={['https://*']} cacheEnabled
            allowsFullscreenVideo allowsInlineMediaPlayback mediaPlaybackRequiresUserAction={false} setSupportMultipleWindows={false}
            onShouldStartLoadWithRequest={(r) => isHttps(r.url)}
            onNavigationStateChange={(n) => { canBack.current = n.canGoBack; if (isHttps(n.url)) at.current = n.url; }}
            onLoadProgress={(e) => setProgress(e.nativeEvent.progress)} onLoadEnd={() => setProgress(1)}
            onLoad={() => trace.current?.picture(false, 'the page has loaded; what plays inside it cannot be checked from the app')}
            onError={(e) => broke('WEBVIEW_ERROR', e.nativeEvent.description)} onHttpError={(e) => { if (e.nativeEvent.statusCode >= 400 && e.nativeEvent.url === at.current) broke('WEBVIEW_ERROR', `http ${e.nativeEvent.statusCode}`); }}
            onRenderProcessGone={watch ? () => broke('PLAYER_CRASHED', 'the page crashed') : undefined}
          />
          {failed ? <View style={s.fail}><State down onRetry={retry} /></View> : null}
          {!failed && progress < 1 ? <View pointerEvents="none" style={[s.bar, { width: `${Math.max(progress, 0.08) * 100}%` }]} /> : null}
        </View>
      )}
    </View>
  );
}


const s = StyleSheet.create({
  screen: { flex: 1, backgroundColor: C.card },
  page: { flex: 1, backgroundColor: C.bg },
  web: { flex: 1, backgroundColor: C.bg },
  fail: { position: 'absolute', top: 0, bottom: 0, start: 0, end: 0, backgroundColor: C.bg, justifyContent: 'center' },
  bar: { position: 'absolute', top: 0, start: 0, height: 3, backgroundColor: C.blue },
});
