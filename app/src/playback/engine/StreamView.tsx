import { useEffect, useRef, useState } from 'react';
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

export type Look = { at: number; wanted: boolean; waiting: boolean };
export type Audio = { status: 'TRACK_PRESENT' | 'AUDIO_MISSING' | 'UNVERIFIABLE'; muted: boolean };
/** How long a source may load without a first frame before it counts as failed. */
export const FIRST_FRAME_MS = 20_000;
const clock = (t: number) => { const s = Math.max(0, Math.floor(t)); return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`; };

/**
 * The app's own engine for a licensed direct stream. One media session from the first frame to the last:
 * turning the phone or going full screen only changes the size of the view around it.
 */
export function StreamView({ source, state, onEvent, onLook, onAudio }: {
  source: StreamSource; state: PlayerState; onEvent: (e: EngineEvent) => void;
  /** How the player stands, once a second. */ onLook: (l: Look) => void;
  /** What is known about the sound: only whether the stream carries it. Whether it is heard cannot be known from here. */ onAudio: (a: Audio) => void;
}) {
  const view = useRef<VideoView>(null);
  const player = useVideoPlayer({ uri: source.url, headers: source.headers, contentType: source.format }, (p) => { p.timeUpdateEventInterval = 1; if (Platform.OS !== 'web') p.play(); });
  const [foreground, setForeground] = useState(AppState.currentState === 'active');
  // What the viewer asked for. The engine says "not playing" also while it waits for data, and that is not a pause.
  const wanted = useRef(true), front = useRef(foreground);
  const [needsTap, setNeedsTap] = useState(false);
  // Expo's web play() discards the promise. Media failures already arrive via statusChange.
  const start = () => {
    if (Platform.OS !== 'web') return player.play();
    const video: HTMLVideoElement | undefined = view.current?.nativeRef.current;
    if (!video) return;
    void video.play().then(() => setNeedsTap(false), (error: DOMException) => {
      if (video !== view.current?.nativeRef.current || !wanted.current || error.name === 'AbortError') return;
      if (error.name === 'NotAllowedError') {
        wanted.current = false;
        setNeedsTap(true);
        setShown(true);
      } else if (!video.error) {
        onEvent({ e: 'error', error: error.message, code: 'PLAYER_ERROR', fatal: true });
      }
    });
  };
  front.current = foreground;
  useEffect(() => {
    const sub = AppState.addEventListener('change', value => {
      setForeground(value === 'active');
      // The player library stops the film when the app goes to the back, and does not start it again by itself.
      if (value === 'active' && wanted.current && player.status !== 'error') start();
    });
    return () => sub.remove();
  }, [player]);
  const ask = (on: boolean) => { wanted.current = on; if (on) start(); else { player.pause(); onEvent({ e: 'pause' }); } };
  const size = useSize(), [shown, setShown] = useState(true), [drag, setDrag] = useState<number | null>(null);
  const time = useEvent(player, 'timeUpdate', { currentTime: 0, currentLiveTimestamp: null, currentOffsetFromLive: null, bufferedPosition: 0 });

  const looks = useRef(onLook), hears = useRef(onAudio);
  looks.current = onLook; hears.current = onAudio;
  useEffect(() => {
    const t = setInterval(() => looks.current({ at: player.currentTime, wanted: wanted.current && front.current, waiting: player.status === 'loading' }), 1000);
    return () => clearInterval(t);
  }, [player]);
  useEffect(() => {
    let settle: ReturnType<typeof setTimeout> | undefined, was = '';
    const sound = () => {
      const has = (player.availableAudioTracks ?? []).length > 0;
      // Browsers do not list the tracks, so there an empty list says nothing.
      const status = has ? 'TRACK_PRESENT' : Platform.OS === 'web' || player.status !== 'readyToPlay' ? 'UNVERIFIABLE' : 'AUDIO_MISSING';
      if (status === was) return;
      was = status; hears.current({ status, muted: player.muted });
    };
    onEvent({ e: 'load' });
    const subs = [
      player.addListener('statusChange', ({ status, error }) => {
        if (status === 'loading') onEvent({ e: 'stall' });
        else if (status === 'readyToPlay') { if (wanted.current) onEvent({ e: 'resume' }); sound(); }
        else if (status === 'error') onEvent({ e: 'error', error: error?.message ?? 'error', code: 'PLAYER_ERROR', fatal: true });
      }),
      player.addListener('playingChange', ({ isPlaying }) => {
        clearTimeout(settle);
        if (isPlaying) { wanted.current = true; onEvent({ e: 'play' }); return; }
        if (!wanted.current || !front.current) return;
        // Still ready and yet not running: the phone itself stopped it, for a call or because the headphones came out.
        settle = setTimeout(() => { if (wanted.current && front.current && !player.playing && player.status === 'readyToPlay') { wanted.current = false; onEvent({ e: 'pause' }); } }, 400);
      }),
      player.addListener('playToEnd', () => { clearTimeout(settle); onEvent(source.live ? { e: 'error', error: 'a live stream reported its end', code: 'STREAM_DISCONNECTED', fatal: true } : { e: 'end' }); }),
      player.addListener('availableAudioTracksChange', () => sound()),
    ];
    // An error that came before we listened still counts.
    if (player.status === 'error') onEvent({ e: 'error', error: 'error', code: 'PLAYER_ERROR', fatal: true });
    // Once the view is there, start: on the web a start asked before it was mounted is lost.
    else start();
    return () => { clearTimeout(settle); subs.forEach((x) => x.remove()); };
    // onEvent is stable for the life of one source (PlaybackView keys this view by source).
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [player]);
  // Web loadeddata also fires for audio-only files. A running clock alone is not a picture.
  const picture = () => {
    if (Platform.OS === 'web') {
      const video = view.current?.nativeRef.current;
      if (!(video?.videoWidth > 0 && video.videoHeight > 0 && video.readyState >= 2)) return;
    }
    onEvent({ e: 'first-frame' });
  };
  useEffect(() => {
    if (Platform.OS === 'web' && state.s === 'loading' && time.currentTime > 0.5) picture();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [time.currentTime]);
  // No picture at all for this long is a real failure, even if the engine never says so.
  useEffect(() => {
    if (state.s !== 'loading' || !foreground || needsTap) return;
    const t = setTimeout(() => onEvent({ e: 'error', error: 'no picture', code: player.currentTime > 1 ? 'VIDEO_MISSING' : 'NO_START', fatal: true }), FIRST_FRAME_MS);
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [state.s, foreground, needsTap]);
  useEffect(() => { if (needsTap || !shown || state.s !== 'playing' || drag !== null) return; const t = setTimeout(() => setShown(false), 3200); return () => clearTimeout(t); }, [shown, state.s, drag, needsTap]);

  const busy = !needsTap && (state.s === 'loading' || state.s === 'buffering'), on = !needsTap && (state.s === 'playing' || state.s === 'buffering');
  const big = size === 'full', all = player.duration, at = drag ?? time.currentTime;
  return (
    <View style={StyleSheet.absoluteFill}>
      <VideoView ref={view} player={player} style={s.video} contentFit="contain" nativeControls={false} surfaceType={Platform.OS === 'android' ? 'surfaceView' : 'textureView'} onFirstFrameRender={picture} />
      {busy ? <View pointerEvents="none" style={s.center}><ActivityIndicator color="#fff" size="large" /></View> : null}
      <Pressable accessibilityRole="button" accessibilityLabel={shown ? "הסתרת הכפתורים" : "הצגת הכפתורים"} onPress={() => setShown(!shown)} style={StyleSheet.absoluteFill} />
      {shown ? <View style={s.over} pointerEvents="box-none">
        <View style={s.center} pointerEvents="box-none">
          {busy ? null : <Press label={on ? 'השהיה' : 'ניגון'} onPress={() => ask(!on)} style={s.big}>{on ? <Pause size={28} color="#000" /> : <Play size={28} color="#000" />}</Press>}
        </View>
        <View style={s.foot}>
          <IconButton label={big ? 'הקטנה' : 'הגדלה למסך מלא'} onPress={() => setSize(big ? 'in' : 'full')}>{big ? <Small size={22} /> : <Full size={22} />}</IconButton>
          {source.live || !(all > 0) ? <View style={s.liveRow}><View style={s.dot} /><T size={12} w={700}>שידור חי</T></View> : <>
            <T size={12}>{ltr(clock(at))}</T>
            <Seek at={at} all={all} onDrag={setDrag} onDone={(t) => { setDrag(null); player.currentTime = t; }} />
            <T size={12}>{ltr(clock(all))}</T>
          </>}
        </View>
      </View> : null}
    </View>
  );
}
const s = StyleSheet.create({
  center: { position: 'absolute', top: 0, bottom: 0, left: 0, right: 0, alignItems: 'center', justifyContent: 'center' },
  video: { ...StyleSheet.absoluteFill, width: '100%', height: '100%' },
  over: { ...StyleSheet.absoluteFill, backgroundColor: '#00000059', justifyContent: 'flex-end' },
  big: { width: 60, height: 60, borderRadius: 30, backgroundColor: '#fff', alignItems: 'center', justifyContent: 'center' },
  foot: { ...LTR, flexDirection: Platform.OS === 'web' ? 'row-reverse' : 'row', alignItems: 'center', gap: 9, paddingEnd: 12 },
  liveRow: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: 6 }, dot: { width: 7, height: 7, borderRadius: 4, backgroundColor: C.red },
});
