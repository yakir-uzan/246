import { selectChannel } from './channels';
import type { LiveMediaProps } from './media';
import { type ComponentRef, useEffect, useRef, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { WebView } from 'react-native-webview';
import { navigation, observePlayer } from './session';

export function ProviderView({ url, channel, fill, paused, muted, onPicture, onSurface, onFailure }: LiveMediaProps) {
  const web = useRef<ComponentRef<typeof WebView>>(null);
  const [selected, setSelected] = useState(false);
  const [status, setStatus] = useState<'loading' | 'waiting' | 'surface' | 'playing'>('loading');
  const failed = useRef(false), callback = useRef(onFailure);
  callback.current = onFailure;
  const fail = (permanent: boolean) => {
    if (failed.current) return;
    failed.current = true;
    callback.current(permanent);
  };
  // Do not let our cover hide an opaque player after the exact station tile
  // was selected, even when it reuses its old iframe. This is not playback
  // confirmation; provider controls remain accessible and errors still fail.
  const surface = useRef(onSurface);
  surface.current = onSurface;
  useEffect(() => {
    if (!selected || status === 'playing' || status === 'surface') return;
    const timer = setTimeout(() => { surface.current?.(); setStatus('surface'); }, 3000);
    return () => clearTimeout(timer);
  }, [selected, status]);
  useEffect(() => {
    if (status !== 'loading' && status !== 'waiting') return;
    const timer = setTimeout(() => {
      if (status === 'loading') fail(false);
      else fail(true);
    }, status === 'loading' ? 18000 : 12000);
    return () => clearTimeout(timer);
  }, [status]);

  useEffect(() => {
    if (status === 'playing') web.current?.injectJavaScript(
      `window.control246?.(${paused},${muted},${fill});true;`);
  }, [status, paused, muted, fill]);
  return <View style={StyleSheet.absoluteFill}>
    <WebView ref={web} source={{ uri: url }} style={{flex: 1, backgroundColor: '#000'}}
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
      injectedJavaScript={channel ? selectChannel(url, channel, observePlayer) : observePlayer} injectedJavaScriptForMainFrameOnly
      onMessage={e => {
        if (!navigation(url, e.nativeEvent.url)) return;
        switch (e.nativeEvent.data) {
          case 'selected': setSelected(true); break;
          case 'surface':
            if (status !== 'playing') { onSurface?.(); setStatus('surface'); }
            break;
          case 'playing': case 'playing-muted':
            onPicture(e.nativeEvent.data === 'playing-muted');
            setStatus('playing'); break;
          case 'tap': if (status !== 'playing') fail(true); break;
          case 'media-error': case 'stalled': fail(false); break;
        }
      }} />
  </View>;
}
