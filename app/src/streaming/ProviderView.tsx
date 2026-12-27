import { useEffect, useRef, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { WebView } from 'react-native-webview';
import { T } from '../ui/T';
import { navigation, observePlayer } from './session';

export function ProviderView({ url, onFailure }: { url: string; onFailure: (permanent: boolean) => void }) {
  const [status, setStatus] = useState<'loading' | 'waiting' | 'tap' | 'playing'>('loading');
  const failed = useRef(false), callback = useRef(onFailure);
  callback.current = onFailure;
  const fail = (permanent: boolean) => {
    if (failed.current) return;
    failed.current = true;
    callback.current(permanent);
  };
  useEffect(() => {
    if (status !== 'loading' && status !== 'waiting') return;
    const timer = setTimeout(() => {
      if (status === 'loading') fail(false);
      else setStatus('tap');
    }, status === 'loading' ? 18000 : 6000);
    return () => clearTimeout(timer);
  }, [status]);

  return <View style={StyleSheet.absoluteFill}>
    <WebView source={{ uri: url }} style={{flex: 1, backgroundColor: '#000'}}
      incognito sharedCookiesEnabled={false} thirdPartyCookiesEnabled={false} cacheEnabled={false}
      allowFileAccess={false} allowFileAccessFromFileURLs={false} allowUniversalAccessFromFileURLs={false}
      geolocationEnabled={false} mediaCapturePermissionGrantType="deny" mixedContentMode="never"
      javaScriptCanOpenWindowsAutomatically={false} setSupportMultipleWindows onOpenWindow={() => {}}
      allowsInlineMediaPlayback allowsFullscreenVideo mediaPlaybackRequiresUserAction={false}
      allowsBackForwardNavigationGestures={false} nestedScrollEnabled
      originWhitelist={['*']} onShouldStartLoadWithRequest={r => navigation(url, r.url, r.isTopFrame)}
      onLoad={() => setStatus(old => old === 'loading' ? 'waiting' : old)}
      onError={() => fail(false)} onRenderProcessGone={() => fail(false)} onContentProcessDidTerminate={() => fail(false)}
      onHttpError={e => { if (e.nativeEvent.url === url) fail(e.nativeEvent.statusCode < 500); }}
      injectedJavaScript={observePlayer} injectedJavaScriptForMainFrameOnly
      onMessage={e => {
        if (!navigation(url, e.nativeEvent.url)) return;
        switch (e.nativeEvent.data) {
          case 'playing': setStatus('playing'); break;
          case 'tap': setStatus('tap'); break;
          case 'media-error': case 'stalled': fail(false); break;
        }
      }} />
    {status === 'playing' ? null : <View pointerEvents="none" style={styles.notice}>
      <T center size={11}>{status === 'tap' ? 'אם השידור לא התחיל, לחצו על הפעלה באתר או בחרו מקור אחר' : 'מתחברים לאתר השידור…'}</T>
    </View>}
  </View>;
}
const styles = StyleSheet.create({
  notice: { position: 'absolute', top: 0, width: '100%', padding: 5, backgroundColor: '#000b' },
});
