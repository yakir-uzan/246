import { useEffect } from 'react';
import { StyleSheet, View } from 'react-native';
import { router } from 'expo-router';
import { WebView } from 'react-native-webview';
import { lie } from './orientation';

/** YouTube asks an app to introduce itself with its own id as the page address. */
const ME = 'https://com.uystudio.app246';
const page = (id: string) => `<!doctype html><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="referrer" content="strict-origin-when-cross-origin"><style>html,body,#p{margin:0;width:100%;height:100%;background:#000;overflow:hidden;border:0}</style><div id="p"></div>
<script>var say=function(m){window.ReactNativeWebView.postMessage(m)};document.addEventListener('fullscreenchange',function(){say(document.fullscreenElement?'full':'small')});
function onYouTubeIframeAPIReady(){new YT.Player('p',{videoId:'${id}',width:'100%',height:'100%',playerVars:{playsinline:1,autoplay:1,rel:0,hl:'he',origin:'${ME}'},events:{onReady:function(e){e.target.playVideo();say('ready')},onError:function(e){say('error')}}})}</script><script src="https://www.youtube.com/iframe_api"></script>`;

export const watchPage = (id: string, label: string) => router.push({ pathname: '/web', params: { url: `https://m.youtube.com/watch?v=${id}`, label } });

/** The official player inside the match screen. */
export function Tube({ id, onError }: { id: string; onError: () => void }) {
  useEffect(() => () => lie(false), []);
  return (
    <View style={StyleSheet.absoluteFill}>
      <WebView source={{ html: page(id), baseUrl: ME }} originWhitelist={['https://*', 'about:*']} style={{ flex: 1, backgroundColor: '#000' }} allowsFullscreenVideo allowsInlineMediaPlayback mediaPlaybackRequiresUserAction={false}
        javaScriptEnabled domStorageEnabled setSupportMultipleWindows={false} scrollEnabled={false} onError={onError}
        onShouldStartLoadWithRequest={(r) => r.isTopFrame === false || r.url.startsWith(ME) || r.url.startsWith('about:')}
        onMessage={(e) => { const m = e.nativeEvent.data; if (m === 'error') onError(); else if (m === 'full') lie(true); else if (m === 'small') lie(false); }} />
    </View>
  );
}
