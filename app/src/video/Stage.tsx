import { PlaybackView } from '../playback/engine/PlaybackView';
import { useSources } from '../playback/useSources';
import { useRetry } from '../playback/useRetry';
import { matchPlan } from '../playback/matchPlan';
import type { Plan } from '../playback/select';
import { useBroadcastCandidates } from '../streaming/useBroadcast';
import { ScheduleButton } from '../streaming/ScheduleButton';
import { officialSource } from '../streaming/official';
import { useEffect, useRef, useState } from 'react';
import { Platform, StyleSheet, useWindowDimensions, View } from 'react-native';
import { ask } from '../api/asks';
import { Pic } from '../ui/Pic';
import { router, useIsFocused } from 'expo-router';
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
import { showVideoLogo } from './liveLogo';
import { setSize, useSize } from './size';
import { after, begin, type Turn } from './turns';

/** The two team colours meeting on black. */
export function Glow({ home, away, x = '78%', strength = 0.62 }: { home: string; away: string; x?: string; strength?: number }) {
  return (
    <Svg style={StyleSheet.absoluteFill} width="100%" height="100%" preserveAspectRatio="none">
      <Defs>{[['h', home, '100%'], ['a', away, '0%']].map(([id, c, cx]) => <RadialGradient key={id} id={`g${id}`} cx={cx} cy="55%" rx={x} ry="100%" fx={cx} fy="55%"><Stop offset="0" stopColor={c} stopOpacity={strength} /><Stop offset="0.75" stopColor={c} stopOpacity="0" /></RadialGradient>)}</Defs>
      <Rect width="100%" height="100%" fill="url(#gh)" /><Rect width="100%" height="100%" fill="url(#ga)" />
    </Svg>
  );
}
/** One place for the picture: the broadcast while the game runs, the recap once it has ended. Official sources only. */
export function Stage({ g, onPlaying }: { g: Game; onPlaying?: (on: boolean) => void }) {
  const live = isLive(g), done = isDone(g), c = gameChannels(g)[0];
  const off = /נדחה|בוטל|הופסק/.test(g.statusText ?? '');
  const video = useLive(isPre(g) || off ? null : ask.film(g));
  // The film that plays stays, also when a newer answer no longer has it.
  const [turn, setTurn] = useState<Turn<Film> | null>(null), [pause, setPause] = useState(false), [blocked, setBlocked] = useState(false), later = useRef<ReturnType<typeof setTimeout>>(undefined);
  const films = video.data ? [video.data, ...(video.data.more ?? [])] : [], v = turn?.film ?? films[0];
  const size = useSize(), win = useWindowDimensions();
  const [, tick] = useState(0), pre = isPre(g);
  useEffect(() => { if (!pre) return; const t = setInterval(() => tick((n) => n + 1), 20_000); return () => clearInterval(t); }, [pre]);
  useEffect(() => { setTurn(null); setPause(false); setBlocked(false); return () => clearTimeout(later.current); }, [g.id, done]);
  const [broadcastActive, setBroadcastActive] = useState(false);
  const focused = useIsFocused();
  const playing = focused && !off && (!!turn || (live && broadcastActive));
  const previousFilm = useRef<string | undefined>(undefined);
  useEffect(() => {
    if (!focused || off) { clearTimeout(later.current); setTurn(null); setPause(false); setBlocked(false); }
  }, [focused, off]);
  useEffect(() => {
    if (films[0]?.page !== previousFilm.current) {
      previousFilm.current = films[0]?.page;
      setBlocked(false);
    }
  }, [films[0]?.page]);
  useEffect(() => { onPlaying?.(playing); }, [playing, onPlaying]);
  const play = (f: Film) => { clearTimeout(later.current); setPause(false); setBlocked(false); setTurn(begin(f)); };
  const stopped = (gone: boolean) => {
    const next = turn && after(turn, films, gone);
    if (!next) { setTurn(null); setBlocked(true); return; }
    setTurn(next.turn); setPause(next.wait > 0);
    if (next.wait) later.current = setTimeout(() => setPause(false), next.wait);
  };
  const start = () => {
    if (live) { if (v && Platform.OS !== 'web') play(v); else void video.refresh(); return; }
    if (v) { if (blocked || Platform.OS === 'web') router.push({ pathname: '/web', params: { url: v.page, label: v.owner } }); else play(v); }
  };
  const old = Date.now() - new Date(g.startTime).getTime() > 2 * 864e5;
  const wait = off ? <State compact showLogo={showVideoLogo(live)} mood="empty" title={g.statusText} />
    : isPre(g) ? <State compact showLogo={showVideoLogo(live)} mood="soon" title={until(g.startTime)} note={c ? `ב${c.name}` : undefined} />
    : video.data === undefined ? (video.failed ? <State compact showLogo={showVideoLogo(live)} down onRetry={() => void video.refresh()} /> : <State compact showLogo={showVideoLogo(live)} mood="search" title={done ? 'מחפשים את התקציר' : 'מחפשים את השידור'} />)
    : done ? (old ? <State compact showLogo={showVideoLogo(live)} mood="empty" title="אין תקציר למשחק הזה" /> : <State compact showLogo={showVideoLogo(live)} mood="recap" title="התקציר בדרך" note="הוא יופיע כאן כשיעלה" />)
    : <State compact showLogo={showVideoLogo(live)} mood="link" title={c ? `משודר ב${c.name}` : 'מחכים לשידור'} note={c ? 'אם ייפתח שידור חופשי הוא יעלה כאן' : 'כשייפתח שידור רשמי הוא יעלה כאן'} />;
  const retryOfficial = () => { setBlocked(false); void video.refresh(); };
  if (live && !off) return <LiveStage key={g.id} g={g} onPlaying={setBroadcastActive}
    film={video.data} officialBusy={video.busy} officialFailed={video.failed} onRetryOfficial={retryOfficial} />;
  return (<>
    <View style={[s.box, { height: size === 'in' ? (win.width * 9) / 16 : win.height }]}>
      {v ? (
        <>
          <Pic url={v.image} style={StyleSheet.absoluteFill} fit="cover" fade={200} /><View style={[StyleSheet.absoluteFill, { backgroundColor: '#00000059' }]} />
          <Press label={done ? 'תקציר המשחק' : 'שידור רשמי'} onPress={start} style={s.play}><Play size={30} color="#000" /></Press>
          <View style={s.low}><T size={12}>{blocked ? 'הווידאו נפתח בדף שלו' : done ? 'תקציר המשחק' : 'שידור רשמי'}</T><T size={10.5} color="#ffffffb0" numberOfLines={1} style={{ flexShrink: 1 }}>{v.owner}</T></View>
        </>
      ) : wait}
      <View pointerEvents="none" style={s.top}>{c ? <ChannelChip c={c} h={26} /> : <View />}{live ? <View style={s.live}><View style={s.dot} /><T size={11} w={700}>שידור חי</T></View> : null}</View>
      {!playing || !turn ? null : pause ? <View style={[StyleSheet.absoluteFill, { backgroundColor: '#000', justifyContent: 'center' }]}><State compact showLogo={showVideoLogo(live)} mood="search" title="מתחברים מחדש" /></View>
        : <Player key={`${turn.film.page} ${turn.tries}`} src={turn.film.play} liveMatch={live} image={turn.film.image} onError={stopped} />}
    </View>
    {live && v && films.length > 1 && size === 'in' ? <Pills items={films.map((f) => ({ k: f.page, t: f.owner }))} value={v.page} onChange={(k) => { const f = films.find((x) => x.page === k); if (f) play(f); }} /> : null}
  </>);
}
function LiveStage({ g, film, onPlaying, officialBusy, officialFailed, onRetryOfficial }: { g: Game; film?: Film | null; onPlaying?: (on: boolean) => void; officialBusy: boolean; officialFailed: boolean; onRetryOfficial: () => void }) {
  const content = {kind: 'game' as const, id: String(g.id)};
  const [attempt, setAttempt] = useState(0);
  const registered = useSources(content, undefined, undefined, attempt);
  const existing = useBroadcastCandidates(g);
  const plan = matchPlan(content, film, registered, existing.choices);
  const [active, setActive] = useState<Plan | null>(null);
  const [ended, setEnded] = useState(false);
  const focused = useIsFocused();
  const {data} = existing;
  const size = useSize(), win = useWindowDimensions(), c = gameChannels(g)[0];
  const official = officialSource(g);
  const busy = existing.busy || officialBusy || registered === undefined || film === undefined && !officialFailed;
  // Coming back by itself is only for official and licensed sources, asked again each time.
  const again = useRetry({
    allowed: matchPlan(content, film, registered), open: focused,
    refresh: () => { setAttempt(n => n + 1); onRetryOfficial(); },
    play: p => { setEnded(false); setActive(p); }, giveUp: () => setEnded(true),
  });
  const stop = () => { again.cancel(); setActive(null); setSize('in'); };
  useEffect(() => { onPlaying?.(!!active && focused); }, [active, focused, onPlaying]);
  useEffect(() => { if (!focused) { setActive(null); setSize('in'); } }, [focused]);
  useEffect(() => () => onPlaying?.(false), [onPlaying]);
  const retry = () => { again.cancel(); setEnded(false); setAttempt(n => n + 1); onRetryOfficial(); existing.refresh(); };
  // Snapshot the selected plan for this play attempt; refreshes and score updates cannot replace it.
  const open = () => { again.cancel(); setEnded(false); setActive(plan); };
  return <>
    <View style={[s.box, { height: size === 'in' ? win.width * 9 / 16 : win.height }]}>
      {again.waiting ? <State compact showLogo={false} mood="search" title="מתחברים מחדש" action={{ label: 'עצירה', onPress: stop }} />
      : plan.sources.length ? <>
        <Press label="שידור חי" onPress={open} style={s.play}><Play size={30} color="#000" /></Press>
        <View style={s.low}><T size={12}>{ended ? 'השידור לא זמין כרגע, נסו שוב' : 'שידור חי'}</T></View>
      </> : busy ? <State compact showLogo={false} mood="search" title="מחפשים את השידור" />
        : <State compact showLogo={false} mood="link" title={plan.empty === 'unauthorized' ? 'נדרשת התחברות לספק' : officialFailed ? 'בדיקת השידור לא הצליחה' : 'לא נמצא שידור למשחק'} note={official ? 'אפשר לבדוק זמינות אצל המשדר הרשמי למטה' : 'התאמה בלוח אינה אישור לווידאו'}
            action={{ label: 'בדיקה חוזרת', onPress: retry }} />}
      <View pointerEvents="none" style={s.top}>
        {c ? <ChannelChip c={c} h={26} /> : <View />}
        <View style={s.live}><View style={s.dot} /><T size={11} w={700}>שידור חי</T></View>
      </View>
      {focused && active ? <PlaybackView plan={active} onClose={stop} onState={m => {
        again.watch(m);
        if (m.state.s === 'unavailable') { setActive(null); setSize('in'); again.failed(); }
      }} /> : null}
    </View>
    {size === 'in' && official ? <Press label={official.label} role="link" onPress={() => router.push({ pathname: '/web', params: { url: official.url, label: official.name } })} style={s.official}>
      <T size={14} color={C.blue} w={600}>{official.label}</T><T size={11} color={C.dim}>{official.note}</T>
    </Press> : null}
    {size === 'in' ? <ScheduleButton game={g} data={data} failed={existing.failed} busy={existing.busy} onRetry={retry} /> : null}
  </>;
}
const s = StyleSheet.create({
  official: { padding: 12, minHeight: 44, gap: 4, backgroundColor: C.card },
  box: { width: '100%', backgroundColor: '#05080a', overflow: 'hidden' },
  top: { position: 'absolute', top: 11, start: 12, end: 12, flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  low: { position: 'absolute', bottom: 10, start: 12, end: 12, flexDirection: 'row', justifyContent: 'space-between', gap: 12 },
  live: { flexDirection: 'row', alignItems: 'center', gap: 6, backgroundColor: C.red, borderRadius: 7, paddingHorizontal: 9, paddingVertical: 3 }, dot: { width: 7, height: 7, borderRadius: 4, backgroundColor: '#fff' },
  play: { position: 'absolute', top: '50%', start: '50%', marginTop: -33, marginStart: -33, width: 66, height: 66, borderRadius: 33, backgroundColor: '#fff', alignItems: 'center', justifyContent: 'center' },
});
