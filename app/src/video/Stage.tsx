import { useEffect, useRef, useState } from 'react';
import { Platform, StyleSheet, useWindowDimensions, View } from 'react-native';
import { ScheduleButton, openSchedule } from '../streaming/ScheduleButton';
import { broadcastQuery, listing } from '../streaming/schedules';
import { mergeFilms } from '../streaming/mergeFilms';
import { ageOf } from '../api/store';
import { ask } from '../api/asks';
import { Pic } from '../ui/Pic';
import { router } from 'expo-router';
import Svg, { Defs, RadialGradient, Rect, Stop } from 'react-native-svg';
import type { Game } from '../api/types';
import { useLive } from '../api/useLive';
import { gameChannels } from '../data/channels';
import { until } from '../lib/day';
import { isDone, isLive, isPre } from '../lib/game';
import { ChannelChip, Pills, Press } from '../ui/kit';
import { State } from '../ui/State';
import { Play } from '../ui/Icon';
import { T } from '../ui/T';
import { C } from '../ui/theme';
import type { Film } from './film';
import { Player } from './Player';
import { useSize } from './size';
import { after, begin, type Turn } from './turns';

/** The two team colours meeting on black. */
export function Glow({ home, away, x = '78%' }: { home: string; away: string; x?: string }) {
  return (
    <Svg style={StyleSheet.absoluteFill} width="100%" height="100%" preserveAspectRatio="none">
      <Defs>{[['h', home, '100%'], ['a', away, '0%']].map(([id, c, cx]) => <RadialGradient key={id} id={`g${id}`} cx={cx} cy="55%" rx={x} ry="100%" fx={cx} fy="55%"><Stop offset="0" stopColor={c} stopOpacity="0.62" /><Stop offset="0.75" stopColor={c} stopOpacity="0" /></RadialGradient>)}</Defs>
      <Rect width="100%" height="100%" fill="url(#gh)" /><Rect width="100%" height="100%" fill="url(#ga)" />
    </Svg>
  );
}
/** One place for the picture: the broadcast while the game runs, the recap once it has ended. */
export function Stage({ g }: { g: Game }) {
  const live = isLive(g), done = isDone(g), c = gameChannels(g)[0];
  const off = /נדחה|בוטל|הופסק/.test(g.statusText ?? '');
  const video = useLive(isPre(g) || off ? null : ask.film(g));
  const check = live && !off;
  const q = ask.schedules();
  const schedules = useLive(check ? q : null);
  const data = check && ageOf(q.key) < q.fresh ? schedules.data : undefined;
  const event = data?.map(s => listing(g, s)).find(url => url && /^https:\/\/(?:en\.sportplus\.watch|in\.sportplus\.tv|vipleague\.li|livetv\.sx)\//.test(url));
  const query = data && broadcastQuery(g, data);
  const extra = useLive(query ? ask.scheduledFilm(g, query) : null);
  // The film that plays stays, also when a newer answer no longer has it.
  const [turn, setTurn] = useState<Turn<Film> | null>(null), [pause, setPause] = useState(false), [blocked, setBlocked] = useState(false), later = useRef<ReturnType<typeof setTimeout>>(undefined);
  const films = mergeFilms(video.data, query ? extra.data : null), v = turn?.film ?? films[0];
  const size = useSize(), win = useWindowDimensions();
  const [, tick] = useState(0), pre = isPre(g);
  useEffect(() => { if (!pre) return; const t = setInterval(() => tick((n) => n + 1), 20_000); return () => clearInterval(t); }, [pre]);
  useEffect(() => { setTurn(null); setPause(false); setBlocked(false); return () => clearTimeout(later.current); }, [g.id, done]);
  const play = (f: Film) => { clearTimeout(later.current); setPause(false); setBlocked(false); setTurn(begin(f)); };
  const stopped = (gone: boolean) => {
    const next = turn && after(turn, films, gone);
    if (!next) { setTurn(null); setBlocked(true); return; }
    setTurn(next.turn); setPause(next.wait > 0);
    if (next.wait) later.current = setTimeout(() => setPause(false), next.wait);
  };
  const start = () => {
    if (v) { if (blocked || Platform.OS === 'web') router.push({ pathname: '/web', params: { url: v.page, label: v.owner } }); else play(v); }
    else if (live && c) router.push({ pathname: '/web', params: { url: c.site, label: c.name } });
  };
  const site = live && c ? { label: `לאתר של ${c.name}`, onPress: start } : undefined;
  const old = Date.now() - new Date(g.startTime).getTime() > 2 * 864e5;
  const wait = off ? <State compact mood="empty" title={g.statusText} />
    : isPre(g) ? <State compact mood="soon" title={until(g.startTime)} note={c ? `ב${c.name}` : undefined} />
    : event ? <State compact mood="link" title="נמצא עמוד למשחק" note="הצפייה באתר חיצוני" action={{ label: 'פתיחה ב־' + event.split('/')[2], onPress: () => openSchedule(event.split('/')[2]!, event) }} />
    : video.data === undefined ? (video.failed ? <State compact down onRetry={() => void video.refresh()} /> : <State compact mood="search" title={done ? 'מחפשים את התקציר' : 'מחפשים את השידור'} />)
    : done ? (old ? <State compact mood="empty" title="אין תקציר למשחק הזה" /> : <State compact mood="recap" title="התקציר בדרך" note="הוא יופיע כאן כשיעלה" />)
    : site ? <State compact mood="live" title="השידור באתר של הערוץ" action={site} /> : <State compact mood="link" title="מחכים לשידור" note="נמשיך לחפש בזמן המשחק" />;
  return (<>
    <View style={[s.box, { height: size === 'in' ? (win.width * 9) / 16 : win.height }]}>
      {v ? (
        <>
          <Pic url={v.image} style={StyleSheet.absoluteFill} fit="cover" fade={200} /><View style={[StyleSheet.absoluteFill, { backgroundColor: '#00000059' }]} />
          <Press label={done ? 'תקציר המשחק' : 'שידור חי'} onPress={start} style={s.play}><Play size={30} color="#000" /></Press>
          <View style={s.low}><T size={12}>{blocked ? 'הווידאו נפתח בדף שלו' : done ? 'תקציר המשחק' : 'שידור חי'}</T><T size={10.5} color="#ffffffb0" numberOfLines={1} style={{ flexShrink: 1 }}>{v.owner}</T></View>
        </>
      ) : wait}
      <View pointerEvents="none" style={s.top}>{c ? <ChannelChip c={c} h={26} /> : <View />}{live ? <View style={s.live}><View style={s.dot} /><T size={11} w={700}>שידור חי</T></View> : null}</View>
      {!turn ? null : pause ? <View style={[StyleSheet.absoluteFill, { backgroundColor: '#000', justifyContent: 'center' }]}><State compact mood="search" title="מתחברים מחדש" /></View>
        : <Player key={`${turn.film.page} ${turn.tries}`} src={turn.film.play} image={turn.film.image} onError={stopped} />}
    </View>
    {live && v && films.length > 1 && size === 'in' ? <Pills items={films.map((f) => ({ k: f.page, t: f.owner }))} value={v.page} onChange={(k) => { const f = films.find((x) => x.page === k); if (f) play(f); }} /> : null}
    {check && size === 'in' ? <ScheduleButton game={g} data={data} failed={schedules.failed} /> : null}
  </>);
}
const s = StyleSheet.create({
  box: { width: '100%', backgroundColor: '#05080a', overflow: 'hidden' },
  top: { position: 'absolute', top: 11, start: 12, end: 12, flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  low: { position: 'absolute', bottom: 10, start: 12, end: 12, flexDirection: 'row', justifyContent: 'space-between', gap: 12 },
  live: { flexDirection: 'row', alignItems: 'center', gap: 6, backgroundColor: C.red, borderRadius: 7, paddingHorizontal: 9, paddingVertical: 3 }, dot: { width: 7, height: 7, borderRadius: 4, backgroundColor: '#fff' },
  play: { position: 'absolute', top: '50%', start: '50%', marginTop: -33, marginStart: -33, width: 66, height: 66, borderRadius: 33, backgroundColor: '#fff', alignItems: 'center', justifyContent: 'center' },
});
