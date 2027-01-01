import { watchSurface } from './surface';
import { channelEntry, channelMessage, selectChannel, stationPage } from './channels';
import type { LiveMediaProps } from './media';
import { type ComponentRef, useEffect, useRef, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { WebView } from 'react-native-webview';
import { navigation, observePlayer, providerSignal } from './session';

export function ProviderView({ url, channel, fill, paused, muted, onPicture, onSurface, onFailure }: LiveMediaProps) {
  const entry = channelEntry(url,channel);
  const station = stationPage(url, channel);
  const allowed = (target: string, top = true) => navigation(url, target, top) || (!!station && navigation(station, target, top));
  const script = channel ? selectChannel(url, channel, observePlayer + watchSurface) : observePlayer + watchSurface;
  const web = useRef<ComponentRef<typeof WebView>>(null);
  const [status, setStatus] = useState<'loading' | 'waiting' | 'surface' | 'playing'>('loading');
  const failed = useRef(false), visible = useRef(false), callback = useRef(onFailure);
  callback.current = onFailure;
  const fail = (permanent: boolean) => {
    if (failed.current) return;
    failed.current = true;
    callback.current(permanent);
  };
  // Once the embedded page is available, let it own its surface and controls.
  // An opaque frame (or native fullscreen) may play without a JS frame signal.
  // A missing signal is not a playback failure; explicit errors still fail over.
  const reveal = () => {
    if (visible.current || failed.current) return;
    visible.current = true;
    onSurface?.();
    setStatus(old => old === 'playing' ? old : 'surface');
  };
  useEffect(() => {
    if (status !== 'loading' && status !== 'waiting') return;
    // A live page can keep loading resources while its video is already playing.
    const probe = channel && status === 'loading' ? setInterval(() => {
      if (!visible.current && !failed.current) web.current?.injectJavaScript(script);
    }, 750) : undefined;
    const timer = setTimeout(() => { if (!channel && status === 'waiting') reveal(); else if (!visible.current) fail(false); }, status === 'waiting' ? 12000 : 18000);
    return () => { clearTimeout(timer); clearInterval(probe); };
  }, [status, channel, script]);

  useEffect(() => {
    if (status === 'playing') web.current?.injectJavaScript(
      `window.control246?.(${paused},${muted},${fill});true;`);
  }, [status, paused, muted, fill]);
  return <View style={StyleSheet.absoluteFill}>
    <WebView ref={web} source={{ uri: entry }} style={{flex: 1, backgroundColor: '#000'}}
      incognito sharedCookiesEnabled={false} thirdPartyCookiesEnabled={false} cacheEnabled={false}
      allowFileAccess={false} allowFileAccessFromFileURLs={false} allowUniversalAccessFromFileURLs={false}
      geolocationEnabled={false} mediaCapturePermissionGrantType="deny" mixedContentMode="never"
      javaScriptCanOpenWindowsAutomatically={false} setSupportMultipleWindows onOpenWindow={() => {}}
      allowsInlineMediaPlayback allowsFullscreenVideo={false} mediaPlaybackRequiresUserAction={false}
      allowsBackForwardNavigationGestures={false} nestedScrollEnabled
      originWhitelist={['*']} onShouldStartLoadWithRequest={r => allowed(r.url, r.isTopFrame)}
      onLoad={() => setStatus(old => old === 'loading' ? 'waiting' : old)}
      onError={() => fail(false)} onRenderProcessGone={() => fail(false)} onContentProcessDidTerminate={() => fail(false)}
      onHttpError={e => { if (e.nativeEvent.url === entry) fail(e.nativeEvent.statusCode < 500); }}
      injectedJavaScript={script} injectedJavaScriptForMainFrameOnly
      onMessage={e => {
        if (channel ? !channelMessage(url, channel, e.nativeEvent.url) : !allowed(e.nativeEvent.url)) return;
        if (e.nativeEvent.data === 'selected') return;
        switch (providerSignal(e.nativeEvent.data, visible.current, status === 'playing')) {
          case 'surface': reveal(); break;
          case 'picture':
            visible.current = true;
            onPicture(e.nativeEvent.data === 'playing-muted');
            setStatus('playing'); break;
          case 'failure': fail(false); break;
        }
      }} />
  </View>;
}
