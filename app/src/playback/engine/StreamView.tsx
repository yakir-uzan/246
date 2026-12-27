import { useEffect, useState } from 'react';
import { ActivityIndicator, AppState, Platform, Pressable, StyleSheet, View } from 'react-native';
import { useEvent } from 'expo';
import { useVideoPlayer, VideoView } from 'expo-video';
import { Full, Pause, Play, Small } from '../../ui/Icon';
import { IconButton, Press } from '../../ui/kit';
import { T } from '../../ui/T';
import { C, ltr, LTR } from '../../ui/theme';
import { Seek } from '../../video/Player';
import { setSize, useSize } from '../../video/size';
import type { EngineEvent, PlayerState, StreamSource } from '../types';

/** How long a source may load without a first frame before it counts as failed. */
export const FIRST_FRAME_MS = 20_000;
const clock = (t: number) => { const s = Math.max(0, Math.floor(t)); return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`; };

/**
 * The app's own engine for a licensed direct stream. One media session from the first frame to the last:
 * turning the phone or going full screen only changes the size of the view around it.
 */
export function StreamView({ source, state, onEvent }: { source: StreamSource; state: PlayerState; onEvent: (e: EngineEvent) => void }) {
  const player = useVideoPlayer({ uri: source.url, headers: source.headers, contentType: source.format }, (p) => { p.timeUpdateEventInterval = 1; p.play(); });
  const [foreground, setForeground] = useState(AppState.currentState === 'active');
  useEffect(() => { const sub = AppState.addEventListener('change', value => setForeground(value === 'active')); return () => sub.remove(); }, []);
  const size = useSize(), [shown, setShown] = useState(true), [drag, setDrag] = useState<number | null>(null);
  const time = useEvent(player, 'timeUpdate', { currentTime: 0, currentLiveTimestamp: null, currentOffsetFromLive: null, bufferedPosition: 0 });

  useEffect(() => {
    onEvent({ e: 'load' });
    const subs = [
      player.addListener('statusChange', ({ status, error }) => {
        if (status === 'loading') onEvent({ e: 'stall' });
        else if (status === 'readyToPlay') onEvent({ e: 'resume' });
        else if (status === 'error') onEvent({ e: 'error', error: error?.message ?? 'error', fatal: true });
      }),
      player.addListener('playingChange', ({ isPlaying }) => onEvent(isPlaying ? { e: 'play' } : { e: 'pause' })),
      player.addListener('playToEnd', () => onEvent({ e: 'end' })),
    ];
    // An error that came before we listened still counts.
    if (player.status === 'error') onEvent({ e: 'error', error: 'error', fatal: true });
    // Once the view is there, start: on the web a start asked before it was mounted is lost.
    else player.play();
    return () => subs.forEach((x) => x.remove());
    // onEvent is stable for the life of one source (PlaybackView keys this view by source).
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [player]);
  // On the web the library can miss the first frame when the page loads quickly; there, a picture whose time
  // really runs stands for it. On the phone only the engine's own first-frame report counts.
  useEffect(() => {
    if (Platform.OS === 'web' && state.s === 'loading' && time.currentTime > 0.5 && player.status === 'readyToPlay') onEvent({ e: 'first-frame' });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [time.currentTime]);
  // No picture at all for this long is a real failure, even if the engine never says so.
  useEffect(() => {
    if (state.s !== 'loading' || !foreground) return;
    const t = setTimeout(() => onEvent({ e: 'error', error: 'no picture', fatal: true }), FIRST_FRAME_MS);
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [state.s, foreground]);
  useEffect(() => { if (!shown || state.s !== 'playing' || drag !== null) return; const t = setTimeout(() => setShown(false), 3200); return () => clearTimeout(t); }, [shown, state.s, drag]);

  const busy = state.s === 'loading' || state.s === 'buffering', on = state.s === 'playing' || state.s === 'buffering';
  const big = size === 'full', all = player.duration, at = drag ?? time.currentTime;
  return (
    <View style={StyleSheet.absoluteFill}>
      <VideoView player={player} style={StyleSheet.absoluteFill} contentFit="contain" nativeControls={false} surfaceType="textureView" onFirstFrameRender={() => onEvent({ e: 'first-frame' })} />
      {busy ? <View pointerEvents="none" style={s.center}><ActivityIndicator color="#fff" size="large" /></View> : null}
      <Pressable accessible={!shown} accessibilityRole="button" accessibilityLabel="הצגת הכפתורים" onPress={() => setShown(!shown)} style={StyleSheet.absoluteFill}>
        {shown ? <View style={s.over} pointerEvents="box-none">
          <View style={s.center} pointerEvents="box-none">
            {busy ? null : <Press label={on ? 'השהיה' : 'ניגון'} onPress={() => (on ? player.pause() : player.play())} style={s.big}>{on ? <Pause size={28} color="#000" /> : <Play size={28} color="#000" />}</Press>}
          </View>
          <View style={[s.foot, LTR]}>
            <IconButton label={big ? 'הקטנה' : 'הגדלה למסך מלא'} onPress={() => setSize(big ? 'in' : 'full')}>{big ? <Small size={22} /> : <Full size={22} />}</IconButton>
            {source.live || !(all > 0) ? <View style={s.liveRow}><View style={s.dot} /><T size={12} w={700}>שידור חי</T></View> : <>
              <T size={12}>{ltr(clock(at))}</T>
              <Seek at={at} all={all} onDrag={setDrag} onDone={(t) => { setDrag(null); player.currentTime = t; }} />
              <T size={12}>{ltr(clock(all))}</T>
            </>}
          </View>
        </View> : null}
      </Pressable>
    </View>
  );
}
const s = StyleSheet.create({
  center: { position: 'absolute', top: 0, bottom: 0, left: 0, right: 0, alignItems: 'center', justifyContent: 'center' },
  over: { flex: 1, backgroundColor: '#00000059', justifyContent: 'flex-end' },
  big: { width: 60, height: 60, borderRadius: 30, backgroundColor: '#fff', alignItems: 'center', justifyContent: 'center' },
  foot: { flexDirection: 'row', alignItems: 'center', gap: 9, paddingEnd: 12 },
  liveRow: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: 6 }, dot: { width: 7, height: 7, borderRadius: 4, backgroundColor: C.red },
});
