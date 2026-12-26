import { useEffect, useState } from 'react';
import { Platform, StyleSheet, useWindowDimensions, View } from 'react-native';
import { Image } from 'expo-image';
import { router } from 'expo-router';
import Svg, { Defs, RadialGradient, Rect, Stop } from 'react-native-svg';
import type { Game } from '../api/types';
import { useLive } from '../api/useLive';
import { gameChannels } from '../data/channels';
import { until } from '../lib/day';
import { isDone, isLive, isPre } from '../lib/game';
import { ChannelChip, Press } from '../ui/kit';
import { State } from '../ui/State';
import { Play } from '../ui/Icon';
import { T } from '../ui/T';
import { C } from '../ui/theme';
import { filmOf } from './film';
import { Player } from './Player';
import { useSize } from './size';

/** The two team colours meeting on black. */
export function Glow({ home, away, x = '78%' }: { home: string; away: string; x?: string }) {
  return (
    <Svg style={StyleSheet.absoluteFill} width="100%" height="100%" preserveAspectRatio="none">
      <Defs>{[['h', home, '100%'], ['a', away, '0%']].map(([id, c, cx]) => <RadialGradient key={id} id={`g${id}`} cx={cx} cy="55%" rx={x} ry="100%" fx={cx} fy="55%"><Stop offset="0" stopColor={c} stopOpacity="0.62" /><Stop offset="0.75" stopColor={c} stopOpacity="0" /></RadialGradient>)}</Defs>
      <Rect width="100%" height="100%" fill="url(#gh)" /><Rect width="100%" height="100%" fill="url(#ga)" />
    </Svg>
  );
}
/** One place for the picture: the broadcast while the game runs, the recap once it has ended. Official sources only. */
export function Stage({ g }: { g: Game }) {
  const live = isLive(g), done = isDone(g), c = gameChannels(g)[0];
  const video = useLive(isPre(g) ? null : `video-${g.id}-${done ? 'recap' : 'live'}`, () => filmOf(g), { every: (v) => (v ? 0 : done ? 600_000 : 180_000), fresh: done ? 120_000 : 60_000 });
  const v = video.data;
  const [play, setPlay] = useState(false);
  const [blocked, setBlocked] = useState(false);
  const size = useSize(), win = useWindowDimensions();
  const [, tick] = useState(0), pre = isPre(g);
  useEffect(() => { if (!pre) return; const t = setInterval(() => tick((n) => n + 1), 20_000); return () => clearInterval(t); }, [pre]);
  useEffect(() => { setPlay(false); setBlocked(false); }, [v?.page]);
  const start = () => {
    if (v) { if (blocked || Platform.OS === 'web') router.push({ pathname: '/web', params: { url: v.page, label: v.owner } }); else setPlay(true); }
    else if (live && c) router.push({ pathname: '/web', params: { url: c.site, label: c.name } });
  };
  const site = live && c ? { label: `לאתר של ${c.name}`, onPress: start } : undefined;
  const old = Date.now() - new Date(g.startTime).getTime() > 2 * 864e5;
  const wait = isPre(g) ? <State compact mood="soon" title={until(g.startTime)} note={c ? `ב${c.name}` : undefined} />
    : video.data === undefined ? (video.failed ? <State compact down onRetry={() => void video.refresh()} /> : <State compact mood="search" title={done ? 'מחפשים את התקציר' : 'מחפשים את השידור'} />)
    : done ? (old ? <State compact mood="empty" title="אין תקציר למשחק הזה" /> : <State compact mood="recap" title="התקציר בדרך" note="הוא יופיע כאן כשיעלה" />)
    : site ? <State compact mood="live" title="השידור באתר של הערוץ" action={site} /> : <State compact mood="link" title="מחכים לשידור" note="כשייפתח שידור רשמי הוא יעלה כאן" />;
  return (
    <View style={[s.box, size === 'in' ? undefined : { aspectRatio: undefined, height: win.height }]}>
      {v ? (
        <>
          <Image source={v.image} style={StyleSheet.absoluteFill} contentFit="cover" transition={200} /><View style={[StyleSheet.absoluteFill, { backgroundColor: '#00000059' }]} />
          <Press label={done ? 'תקציר המשחק' : 'שידור רשמי'} onPress={start} style={s.play}><Play size={30} color="#000" /></Press>
          <View style={s.low}><T size={13.5}>{blocked ? 'הווידאו נפתח בדף שלו' : done ? 'תקציר המשחק' : 'שידור רשמי'}</T><T size={12} color="#ffffffb0" numberOfLines={1} style={{ flexShrink: 1 }}>{v.owner}</T></View>
        </>
      ) : wait}
      <View pointerEvents="none" style={s.top}>{c ? <ChannelChip c={c} h={26} /> : <View />}{live ? <View style={s.live}><View style={s.dot} /><T size={12.5} w={700}>שידור חי</T></View> : null}</View>
      {play && v ? <Player src={v.play} onError={() => { setPlay(false); setBlocked(true); }} /> : null}
    </View>
  );
}
const s = StyleSheet.create({
  box: { width: '100%', aspectRatio: 16 / 9, backgroundColor: '#05080a', overflow: 'hidden' },
  top: { position: 'absolute', top: 11, start: 12, end: 12, flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  low: { position: 'absolute', bottom: 10, start: 12, end: 12, flexDirection: 'row', justifyContent: 'space-between', gap: 12 },
  live: { flexDirection: 'row', alignItems: 'center', gap: 6, backgroundColor: C.red, borderRadius: 7, paddingHorizontal: 9, paddingVertical: 3 }, dot: { width: 7, height: 7, borderRadius: 4, backgroundColor: '#fff' },
  play: { position: 'absolute', top: '50%', start: '50%', marginTop: -33, marginStart: -33, width: 66, height: 66, borderRadius: 33, backgroundColor: '#fff', alignItems: 'center', justifyContent: 'center' },
});
