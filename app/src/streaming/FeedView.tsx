import { useEffect, useRef } from 'react';
import { StyleSheet } from 'react-native';
import { useVideoPlayer, VideoView } from 'expo-video';

export function FeedView({ url, onFailure }: { url: string; onFailure: (permanent: boolean) => void }) {
  const failure = useRef(onFailure);
  failure.current = onFailure;
  const player = useVideoPlayer({ uri: url, contentType: 'hls' });
  useEffect(() => {
    let done = false, started = false, last = player.currentTime, changed = Date.now();
    function fail() {
      if (done) return;
      done = true;
      failure.current(false);
    }
    const ended = player.addListener('playToEnd', fail);
    const timer = setInterval(() => {
      if (player.status === 'error') return fail();
      const now = Date.now(), time = player.currentTime;
      if (player.playing && time > last) started = true;
      if (time !== last || (started && !player.playing && player.status === 'readyToPlay')) changed = now;
      last = time;
      if (now - changed >= (started ? 20000 : 12000)) fail();
    }, 500);
    player.play();
    return () => { done = true; clearInterval(timer); ended.remove(); };
  }, [player]);
  return <VideoView style={StyleSheet.absoluteFill} player={player} nativeControls contentFit="contain" />;
}
