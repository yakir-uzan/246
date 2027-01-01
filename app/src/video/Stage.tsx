import { PlaybackView, type Fate } from '../playback/engine/PlaybackView';
import { useServerPlan } from '../playback/useServerPlan';
import { useSources } from '../playback/useSources';
import { useRetry } from '../playback/useRetry';
import { sayFault, type Fault } from '../playback/fault';
import { outcome } from '../trace/server';
import { begin as beginTrace, end as endTrace, follow, log, session, ticket, useWish, type Followed } from '../trace/trace';
import { setWatching } from '../lib/autoUpdate';
import { appendBackups, matchPlan } from '../playback/matchPlan';
import { fresh, join, type Plan } from '../playback/select';
import type { PlaybackSource } from '../playback/types';
import { useBroadcastCandidates } from '../streaming/useBroadcast';
import { ScheduleButton } from '../streaming/ScheduleButton';
import { officialSource } from '../streaming/official';
import { useEffect, useRef, useState } from 'react';
import { Platform, StyleSheet, useWindowDimensions, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { ask } from '../api/asks';
import { Pic } from '../ui/Pic';
import { router, useIsFocused } from 'expo-router';
import Svg, { Defs, RadialGradient, Rect, Stop } from 'react-native-svg';
import type { Game } from '../api/types';
import { useLive } from '../api/useLive';
import { listedChannel } from '../streaming/channels';
import { gameChannels } from '../data/channels';
import { until } from '../lib/day';
import { isDone, isLive, isPre } from '../lib/game';
import { ChannelChip, IconButton, Pills, Press } from '../ui/kit';
import { State } from '../ui/State';
import { Close, Play } from '../ui/Icon';
import { T } from '../ui/T';
import { C } from '../ui/theme';
import type { Film } from './film';
import { FilmTools } from './FilmTools';
import { Player } from './Player';
import { showVideoLogo } from './liveLogo';
import { setSize, useSize, useSizeGuard } from './size';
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
  const playing = focused && ((!off && !!turn) || broadcastActive);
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
  useEffect(() => { setWatching(playing); return () => setWatching(false); }, [playing]);
  // The recap keeps its own player and its own rules; here it is only written down.
  const name = `${g.homeCompetitor.name} - ${g.awayCompetitor.name}`, trace = useRef<Followed | null>(null);
  const who = (f: Film) => 'site' in f.play ? { provider: 'official-site', adapter: 'site-page', mode: 'SITE' } : { provider: 'official-embed', adapter: 'youtube-embed', mode: 'EMBED' };
  const shown = !live && playing && !!turn && !pause, run = turn ? `${turn.film.page} ${turn.tries}` : '';
  useEffect(() => {
    if (!shown || !turn) return;
    trace.current ??= follow(g.id, name);
    trace.current.opened(who(turn.film), turn.tries);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [shown, run]);
  const watching = !live && playing && !!turn;
  useEffect(() => { if (watching) return () => { trace.current?.done('the recap was closed'); trace.current = null; }; }, [watching, g.id]);
  const play = (f: Film) => { clearTimeout(later.current); setPause(false); setBlocked(false); setTurn(begin(f)); };
  const stopped = (gone: boolean, code?: Fault, said?: string) => {
    const next = turn && after(turn, films, gone), t = trace.current;
    t?.failed(code, said);
    if (!next) t?.gaveUp('no film is left to try');
    else if (next.wait) t?.again(next.turn.tries, next.wait);
    else t?.changed(who(next.turn.film));
    if (!next) { setTurn(null); setBlocked(true); return; }
    setTurn(next.turn); setPause(next.wait > 0);
    if (next.wait) later.current = setTimeout(() => setPause(false), next.wait);
  };
  const start = () => {
    if (live) { if (v && Platform.OS !== 'web') play(v); else void video.refresh(); return; }
    if (v) { if (blocked || Platform.OS === 'web') router.push({ pathname: '/web', params: { url: v.page, label: v.owner, watch: String(g.id), match: name } }); else play(v); }
  };
  const old = Date.now() - new Date(g.startTime).getTime() > 2 * 864e5;
  const wait = off ? <State compact showLogo={showVideoLogo(live)} mood="empty" title={g.statusText} />
    : isPre(g) ? <State compact showLogo={showVideoLogo(live)} mood="soon" title={until(g.startTime)} note={c ? `ב${c.name}` : undefined} />
    : video.data === undefined ? (video.failed ? <State compact showLogo={showVideoLogo(live)} down onRetry={() => void video.refresh()} /> : <State compact showLogo={showVideoLogo(live)} mood="search" title={done ? 'מחפשים את התקציר' : 'מחפשים את השידור'} />)
    : done ? (old ? <State compact showLogo={showVideoLogo(live)} mood="empty" title="אין תקציר למשחק הזה" /> : <State compact showLogo={showVideoLogo(live)} mood="recap" title="התקציר בדרך" note="הוא יופיע כאן כשיעלה" />)
    : <State compact showLogo={showVideoLogo(live)} mood="link" title={c ? `משודר ב${c.name}` : 'מחכים לשידור'} note={c ? 'אם ייפתח שידור חופשי הוא יעלה כאן' : 'כשייפתח שידור רשמי הוא יעלה כאן'} />;
  const retryOfficial = () => { setBlocked(false); void video.refresh(); };
  // A broadcast that is being watched stays open also when the game is marked as ended or stopped; the person closes it.
  if ((live && !off) || broadcastActive) return <LiveStage key={g.id} g={g} live={live && !off} onPlaying={setBroadcastActive}
    film={live ? video.data : null} officialBusy={video.busy} officialFailed={video.failed} onRetryOfficial={retryOfficial} />;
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
        : <Player key={`${turn.film.page} ${turn.tries}`} src={turn.film.play} liveMatch={live} image={turn.film.image} onError={stopped}
          onSee={(x) => { if (typeof x === 'string') return; if (x.pic) trace.current?.picture(true); trace.current?.stand({ at: x.t, on: x.on, wait: x.wait, ad: x.ad }); }}
          onReport={(r) => { if (r.s === 1) trace.current?.picture(false, 'the official player does not show its picture to the app'); trace.current?.stand({ at: r.t, on: r.s === 1, wait: r.s === 3 }, false); }} />}
    </View>
    {done && v && 'site' in v.play && size === 'in' ? <FilmTools film={v} name={name} /> : null}
    {live && v && films.length > 1 && size === 'in' ? <Pills items={films.map((f) => ({ k: f.page, t: f.owner }))} value={v.page} onChange={(k) => { const f = films.find((x) => x.page === k); if (f) play(f); }} /> : null}
  </>);
}
function LiveStage({ g, live, film, onPlaying, officialBusy, officialFailed, onRetryOfficial }: { g: Game; /** The game still runs. */ live: boolean; film?: Film | null; onPlaying?: (on: boolean) => void; officialBusy: boolean; officialFailed: boolean; onRetryOfficial: () => void }) {
  const content = {kind: 'game' as const, id: String(g.id)};
  const [attempt, setAttempt] = useState(0);
  const [active, setActive] = useState<{ plan: Plan; allowed: Plan; manual?: boolean } | null>(null);
  /** Why the picture stopped. The place stays open with the reason until the person decides. */
  const [broke, setBroke] = useState<{ why: Fault; final: boolean } | null>(null);
  const focused = useIsFocused(), {debug} = useWish();
  // The licensed providers: the few inside the app, and those the server knows. The sources that failed here are asked for last.
  const bad = useRef(new Set<string>()), inApp = useSources(content, undefined, undefined, attempt);
  const server = useServerPlan(g, { on: live && focused, idle: !active && !broke, attempt, avoid: bad.current });
  const registered = inApp && server ? join(fresh(server.plan, bad.current), inApp) : inApp ?? server?.plan;
  const existing = useBroadcastCandidates(g);
  const allowed = matchPlan(content, film, registered), plan = matchPlan(content, film, registered, existing.choices);
  // Automatic retry rounds keep their original restricted list.
  useEffect(() => {
    if (!active?.manual || !focused) return;
    const next = appendBackups(active.plan, plan);
    const trusted = appendBackups(active.allowed, allowed, active.plan.sources[0]?.content);
    if (next !== active.plan || trusted !== active.allowed)
      setActive(current => current === active ? { ...active, plan: next, allowed: trusted } : current);
  }, [active, focused, plan, allowed]);
  const {data} = existing;
  const size = useSize(), pad = useSafeAreaInsets(), win = useWindowDimensions();
  const listed = gameChannels(g), station = listedChannel(live, listed), c = station ?? listed[0];
  const openStation = () => {
    if (!station) return;
    again.cancel();
    router.push({ pathname: '/channel', params: { id: station.id } });
  };
  const official = officialSource(g);
  const busy = existing.busy || officialBusy || !inApp || !server || film === undefined && !officialFailed;
  // Coming back by itself is only for official and licensed sources, asked again each time.
  const last = useRef<Fault>('UNKNOWN'), watched = useRef(0);
  const again = useRetry({
    allowed, open: focused,
    refresh: () => { setAttempt(n => n + 1); onRetryOfficial(); },
    play: p => { log('WARN', 'retry_round', { reason: 'all sources failed; asking them again' }); setBroke(null); setActive({ plan: p, allowed: p }); },
    giveUp: () => failed('no round is left'),
  });
  const failed = (reason: string) => log('ERROR', 'view_failed', { code: last.current, reason, data: { watchedMs: watched.current } });
  const showing = !!active || !!broke;
  useSizeGuard(showing);
  const open = useRef(false);
  open.current = showing;
  const closed = (reason: string) => { if (!open.current) return; open.current = false; log('INFO', 'view_closed', { status: 'WEBVIEW_CLOSED', reason, data: { watchedMs: watched.current } }); endTrace(); };
  const stop = (reason = 'the person closed it') => { closed(reason); again.cancel(); setActive(null); setBroke(null); setSize('in'); };
  useEffect(() => { onPlaying?.(showing && focused); }, [showing, focused, onPlaying]);
  useEffect(() => { if (!focused) stop('another screen was opened'); }, [focused]);
  useEffect(() => () => { closed('the match screen was closed'); onPlaying?.(false); }, [onPlaying]);
  const status = g.statusText ?? '';
  useEffect(() => { if (open.current) log('INFO', 'match_state', { status: live ? 'LIVE' : 'OVER', message: status }); }, [live, status]);
  const found = () => {
    const outside = plan.sources.length - allowed.sources.length;
    log(plan.sources.length ? 'INFO' : 'WARN', 'discovery', {
      status: plan.sources.length ? 'STREAM_FOUND' : officialFailed ? 'DISCOVERY_FAILED' : 'STREAM_NOT_AVAILABLE',
      ...(plan.sources.length ? {} : { reason: officialFailed ? 'the search for an official broadcast did not answer' : plan.empty === 'unauthorized' ? 'a provider asks for a sign-in' : 'no source has this match' }),
      data: { official: allowed.sources.length, external: outside, scheduleFailed: existing.failed },
    });
    // What each provider answered is in the server's own lines, under the same id.
    if (server) log(server.reach === 'down' ? 'WARN' : 'INFO', 'server_search', { status: server.reach === 'on' ? server.status ?? 'NOT_ASKED' : server.reach === 'down' ? 'SERVER_AWAY' : 'NOT_SIGNED_IN', ms: server.ms, data: { asked: server.asked ?? 0, found: server.plan.sources.length } });
  };
  const name = `${g.homeCompetitor.name} - ${g.awayCompetitor.name}`;
  const fate = (s: PlaybackSource, f: Fate) => {
    if (!s.server) return;
    if (f.result === 'failed') bad.current.add(s.server.id); else if (f.result === 'verified') bad.current.delete(s.server.id);
    void outcome(s.server.id, f, ticket(g.id), session);
  };
  // A search that found nothing is written once, with its reason.
  const looked = useRef(false), nothing = live && focused && !busy && !showing && !plan.sources.length;
  useEffect(() => { if (!nothing || looked.current) return; looked.current = true; beginTrace(g.id, name); found(); endTrace(); }, [nothing]);
  const refresh = () => { again.cancel(); setAttempt(n => n + 1); onRetryOfficial(); existing.refresh(); };
  const retry = () => { looked.current = false; refresh(); };
  // Later lookups can append backups but never replace this selection.
  const play = () => { again.cancel(); setBroke(null); beginTrace(g.id, name); log('INFO', 'play_pressed'); found(); watched.current = 0; setActive({ plan: fresh(plan, bad.current), allowed, manual: true }); };
  const replay = () => {
    refresh();
    if (plan.sources.length) { endTrace(); play(); return; }
    stop('nothing left to play');
  };
  const gaveUp = (why: Fault, final: boolean) => {
    last.current = why;
    setActive(null); setBroke({ why, final });
    if (final || !live) { again.cancel(); failed(final ? 'every source refused for good' : 'it broke after the match was over'); } else again.failed();
  };
  // A broadcast that may not be shown here still has a page of its own, opened inside the app.
  const seen = { watch: String(g.id), match: name };
  const page = film?.page ? { url: film.page, label: film.owner, ...seen } : official ? { url: official.url, label: official.name, ...seen } : null;
  const way = !live ? { label: 'סגירה', onPress: () => stop() }
    : broke?.final && page ? { label: 'לדף השידור', onPress: () => { stop('moved to the page of the broadcaster'); router.push({ pathname: '/web', params: page }); } }
    : { label: 'לנסות שוב', onPress: replay };
  return <>
    <View style={[s.box, { height: size === 'in' ? win.width * 9 / 16 : win.height }]}>
      {broke ? again.waiting ? <State compact mood="search" title="מתחברים מחדש" note={sayFault(broke.why)} />
        : <State compact showLogo={false} mood="broken" title={live ? sayFault(broke.why) : 'המשחק הסתיים'} note={live ? undefined : sayFault(broke.why)} action={way} />
      : plan.sources.length ? <>
        <Press label="שידור חי" onPress={play} style={s.play}><Play size={30} color="#000" /></Press>
        <View style={s.low}><T size={12}>שידור חי</T></View>
      </> : station ? <>
        <Press label={`צפייה בערוץ ${station.name}`} onPress={openStation} style={s.play}><Play size={30} color="#000" /></Press>
        <View style={s.low}>
          <T size={12}>{`לפי הלוח · ${station.name}`}</T>
          {!busy ? <Press label="בדיקה חוזרת" onPress={retry} slop={8}><T size={12} color={C.blue}>בדיקה חוזרת</T></Press> : null}
        </View>
      </> : busy ? <State compact mood="search" title="מחפשים את השידור" />
        : <State compact showLogo={false} mood="link" title={plan.empty === 'unauthorized' ? 'נדרשת התחברות לספק' : officialFailed ? 'בדיקת השידור לא הצליחה' : 'לא נמצא שידור למשחק'} note={official ? 'אפשר לבדוק זמינות אצל המשדר הרשמי למטה' : 'התאמה בלוח אינה אישור לווידאו'}
            action={{ label: 'בדיקה חוזרת', onPress: retry }} />}
      <View pointerEvents="box-none" style={s.top}>
        {station && !showing ? <Press label={`פתיחת ערוץ ${station.name}`} onPress={openStation} slop={8}><ChannelChip c={station} h={26} /></Press>
          : c ? <ChannelChip c={c} h={26} /> : <View />}
        {live && !broke ? <View style={s.live}><View style={s.dot} /><T size={11} w={700}>שידור חי</T></View> : null}
      </View>
      {broke ? <View style={[s.close, { top: size === 'in' ? 8 : pad.top + 8 }]}><IconButton label="סגירת השידור" onPress={() => stop()}><Close size={22} /></IconButton></View> : null}
      {focused && active ? <PlaybackView plan={active.plan} allowed={active.allowed} watched={watched} onClose={() => stop()} onState={again.watch} onFate={fate} onGaveUp={gaveUp} /> : null}
    </View>
    {size === 'in' && official ? <Press label={official.label} role="link" onPress={() => router.push({ pathname: '/web', params: { url: official.url, label: official.name, ...seen } })} style={s.official}>
      <T size={14} color={C.blue} w={600}>{official.label}</T><T size={11} color={C.dim}>{official.note}</T>
    </Press> : null}
    {size === 'in' && debug ? <Press label="אבחון השידור" onPress={() => router.push('/debug')} style={s.official}><T size={14} color={C.blue} w={600}>אבחון השידור</T></Press> : null}
    {size === 'in' ? <ScheduleButton game={g} data={data} failed={existing.failed} busy={existing.busy} onRetry={retry} /> : null}
  </>;
}
const s = StyleSheet.create({
  official: { padding: 12, minHeight: 44, gap: 4, backgroundColor: C.card },
  box: { width: '100%', backgroundColor: '#05080a', overflow: 'hidden' },
  close: { position: 'absolute', end: 8 },
  top: { position: 'absolute', top: 11, start: 12, end: 12, flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  low: { position: 'absolute', bottom: 10, start: 12, end: 12, flexDirection: 'row', justifyContent: 'space-between', gap: 12 },
  live: { flexDirection: 'row', alignItems: 'center', gap: 6, backgroundColor: C.red, borderRadius: 7, paddingHorizontal: 9, paddingVertical: 3 }, dot: { width: 7, height: 7, borderRadius: 4, backgroundColor: '#fff' },
  play: { position: 'absolute', top: '50%', start: '50%', marginTop: -33, marginStart: -33, width: 66, height: 66, borderRadius: 33, backgroundColor: '#fff', alignItems: 'center', justifyContent: 'center' },
});
