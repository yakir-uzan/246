import type { LiveMediaProps } from './media';
import { useEffect, useRef } from 'react';
import { StyleSheet } from 'react-native';
import { useVideoPlayer, VideoView } from 'expo-video';

export function FeedView({ url, fill, paused, muted, onPicture, onFailure }: LiveMediaProps) {
  const picture = useRef(onPicture);
  picture.current = onPicture;
  const held = useRef(paused);
  held.current = paused;
  const failure = useRef(onFailure);
  failure.current = onFailure;
  const rendered = useRef(false);
  const player = useVideoPlayer({ uri: url, contentType: 'hls' });
  useEffect(() => { player.muted = muted; }, [player, muted]);
  useEffect(() => {
    if (paused) player.pause();
    else player.play();
  }, [player, paused]);
  useEffect(() => {
    let done = false, last = player.currentTime, changed = Date.now(), began = changed;
    function fail() {
      if (done) return;
      done = true;
      failure.current(false);
    }
    const ended = player.addListener('playToEnd', fail);
    const timer = setInterval(() => {
      if (player.status === 'error') return fail();
      const now = Date.now(), time = player.currentTime;
      if (!rendered.current && now - began >= 15000) return fail();
      if (time !== last || held.current) changed = now;
      last = time;
      if (now - changed >= (rendered.current ? 20000 : 15000)) fail();
    }, 500);
    return () => { done = true; clearInterval(timer); ended.remove(); };
  }, [player]);
  return <VideoView style={StyleSheet.absoluteFill} player={player} nativeControls={false} onFirstFrameRender={() => { if (!rendered.current) { rendered.current = true; picture.current(player.muted); } }} contentFit={fill ? 'cover' : 'contain'} />;
}
