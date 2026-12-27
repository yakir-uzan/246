import type { LiveMediaProps } from './media';
import { useEffect, useRef, useState } from 'react';
import { AppState, StyleSheet } from 'react-native';
import { useVideoPlayer, VideoView } from 'expo-video';
import { playbackWatchdog } from './watchdog';

export function FeedView({ url, fill, paused, muted, onPicture, onFailure }: LiveMediaProps) {
  const picture = useRef(onPicture);
  picture.current = onPicture;
  const held = useRef(paused);
  held.current = paused;
  const failure = useRef(onFailure);
  failure.current = onFailure;
  const rendered = useRef(false);
  const [active, setActive] = useState(AppState.currentState !== 'background' && AppState.currentState !== 'inactive');
  const foreground = useRef(active);
  useEffect(() => {
    const listener = AppState.addEventListener('change', state => {
      foreground.current = state === 'active';
      setActive(foreground.current);
    });
    return () => listener.remove();
  }, []);
  const player = useVideoPlayer({ uri: url, contentType: 'hls' });
  useEffect(() => { player.muted = muted; }, [player, muted]);
  useEffect(() => {
    if (paused || !active) player.pause();
    else player.play();
  }, [player, paused, active]);
  useEffect(() => {
    let done = false;
    const check = playbackWatchdog();
    function fail() {
      if (done) return;
      done = true;
      failure.current(false);
    }
    const ended = player.addListener('playToEnd', () => { if (foreground.current && !held.current) fail(); });
    const timer = setInterval(() => {
      if (check({ now: Date.now(), time: player.currentTime,
        active: foreground.current, paused: held.current,
        rendered: rendered.current, error: player.status === 'error' })) fail();
    }, 500);
    return () => { done = true; clearInterval(timer); ended.remove(); };
  }, [player]);
  return <VideoView style={StyleSheet.absoluteFill} player={player} nativeControls={false} onFirstFrameRender={() => { if (!rendered.current) { rendered.current = true; picture.current(player.muted); } }} contentFit={fill ? 'cover' : 'contain'} />;
}
