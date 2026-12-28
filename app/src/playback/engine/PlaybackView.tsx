import { useEffect, useMemo, useReducer, useRef, useState } from 'react';
import { AppState, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { isOnline, onNet } from '../../lib/net';
import { log } from '../../trace/trace';
import { Close } from '../../ui/Icon';
import { IconButton } from '../../ui/kit';
import { State } from '../../ui/State';
import { Player } from '../../video/Player';
import { useSize } from '../../video/size';
import type { Tube } from '../../video/bridge';
import { isFinal, sayFault, worthTelling, type Fault } from '../fault';
import { look, WELL } from '../health';
import { START, step, unavailable, type Machine } from '../machine';
import { choose, expired, keyOf, type Plan } from '../select';
import type { EngineEvent, PlaybackSource } from '../types';
import { PageView } from './PageView';
import { StreamView, type Look } from './StreamView';

type Act = { t: 'event'; ev: EngineEvent } | { t: 'reset'; to: Machine };
const reduce = (m: Machine, a: Act) => a.t === 'reset' ? a.to : step(m, a.ev);
/** Waits before the same source is opened again in its place. Then the next source has its turn. */
const AGAIN = [1500, 4000], OFFLINE_MS = 60_000, STEADY_MS = 30_000;
const mode = (s: PlaybackSource) => s.kind === 'stream' ? 'NATIVE' : s.kind === 'page' && !s.frame ? 'WEBVIEW' : 'EMBED';
const adapter = (s: PlaybackSource) => s.kind === 'stream' ? `native-${s.format}` : s.kind === 'embed' ? `${s.player}-embed` : s.frame ? 'frame-embed' : 'provider-page';
/** What became of a source: a first picture, a picture that held, or a failure it did not come back from. */
export type Fate = { result: 'started' | 'verified' | 'failed'; code?: Fault; startMs?: number; watchedMs?: number };

/**
 * Plays a plan prepared outside it. It knows no provider: it plays the first source, and moves to the next one only
 * when the running one really failed. The screen around it owns full screen, so it survives a reconnection.
 */
export function PlaybackView({ plan, allowed, onState, onGaveUp, onFate, onClose, watched }: {
  plan: Plan; /** Official and licensed sources only: these alone are opened again after a break. */ allowed: Plan;
  onState?: (m: Machine) => void; /** Nothing is left to try. `final`: every source refused for good. */ onGaveUp: (why: Fault, final: boolean) => void; /** Told about each source, for the marks its provider gets. */ onFate?: (s: PlaybackSource, f: Fate) => void; onClose: () => void;
  /** How long a real picture ran, over all the sources; kept by the screen around. */ watched: { current: number };
}) {
  const size = useSize(), pad = useSafeAreaInsets();
  const [at, setAt] = useState(0), [tries, setTries] = useState(0), [broken, setBroken] = useState<Fault | null>(null);
  const [m, act] = useReducer(reduce, START);
  const source = plan.sources[at], run = `${at} ${tries}`;
  // What is known stays as it was when the play began, also when a refresh changes the list outside.
  const [known] = useState(() => new Set(allowed.sources.map(keyOf)));
  const who = (s: PlaybackSource) => ({ provider: known.has(keyOf(s)) ? s.provider : 'external', adapter: adapter(s), mode: mode(s) });
  const now = useRef({ run, m, onState, onGaveUp, onFate });
  now.current = { run, m, onState, onGaveUp, onFate };
  const base = useRef(0), faults = useRef<Fault[]>([]), health = useRef(WELL), told = useRef(0), opened = useRef(Date.now()), held = useRef<EngineEvent | null>(null);
  const seen = () => watched.current, began = useRef(0);
  const fate = (f: Fate) => { if (source) now.current.onFate?.(source, f); };

  const onEvent = useMemo(() => (ev: EngineEvent) => {
    if (now.current.run !== run) return;
    // While the app is in the back nobody sees a failure, and the way back may repair it.
    if (ev.e === 'error' && AppState.currentState !== 'active') { held.current = ev; log('WARN', 'fault_held', { code: ev.code, message: ev.error, reason: 'the app is in the back' }); return; }
    if (ev.e === 'first-frame' && !now.current.m.framed) { const ms = Date.now() - opened.current; log('INFO', 'first_frame', { status: 'PLAYBACK_STARTED', ms }); fate({ result: 'started', startMs: ms }); }
    if (ev.e === 'shown') log('INFO', 'picture_unverifiable', { status: 'PLAYBACK_UNVERIFIABLE', ms: Date.now() - opened.current, reason: 'the page is open; what plays inside it is not known to the app yet' });
    act({ t: 'event', ev });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [run]);
  useEffect(() => {
    const sub = AppState.addEventListener('change', (s) => { const ev = held.current; if (s !== 'active' || !ev) return; held.current = null; onEvent(ev); });
    return () => sub.remove();
  }, [onEvent]);

  const onLook = (l: Look, embed = false) => {
    const { h, say } = look(health.current, { now: Date.now(), framed: now.current.m.framed, ...l });
    watched.current += h.total - health.current.total;
    health.current = h;
    for (const x of say) {
      if (x.k === 'verified') fate({ result: 'verified', watchedMs: seen() });
      if (x.k === 'verified') log('INFO', embed ? 'picture_unverifiable' : 'playback_verified', embed
        ? { status: 'PLAYBACK_UNVERIFIABLE', reason: 'the provider\'s player says its time runs; its picture cannot be checked from the app', data: { watchedMs: seen() } }
        : { status: 'PLAYBACK_VERIFIED', data: { watchedMs: seen() } });
      else if (x.k === 'waiting') log('WARN', 'buffering', { status: 'BUFFERING', attempt: h.waits, data: { watchedMs: seen() } });
      else if (x.k === 'back') log('INFO', 'buffering_over', { ms: x.ms });
      // An advertisement inside the official player also stops its clock, so there it is only written down.
      else if (embed && x.fault === 'PLAYBACK_STALLED') log('WARN', 'no_progress', { code: x.fault, reason: 'the clock of the provider\'s player stands; it may be an advertisement' });
      else onEvent({ e: 'error', error: 'the picture did not move on', code: x.fault, fatal: true });
    }
    // After a good while the breaks before it no longer count.
    if (h.ran >= STEADY_MS) base.current = tries;
    if (seen() - told.current >= 60_000) { told.current = seen(); log('INFO', 'still_playing', { data: { watchedMs: seen() } }); }
  };
  const tube = useRef(-2);
  const onTube = (r: Tube) => {
    const wanted = r.s === 1 || r.s === 3, moved = health.current.last !== undefined && health.current.last.at !== r.t;
    if (r.s === 1 && moved) onEvent({ e: 'first-frame' });
    if (r.s !== tube.current) {
      tube.current = r.s;
      if (r.s === 1) onEvent({ e: 'play' }); else if (r.s === 2) onEvent({ e: 'pause' }); else if (r.s === 3) onEvent({ e: 'stall' });
      log('DEBUG', 'embed_state', { status: String(r.s), data: { muted: r.m } });
    }
    onLook({ at: r.t, wanted, waiting: r.s === 3 }, true);
  };

  useEffect(() => { now.current.onState?.(m); }, [m]);
  useEffect(() => { log('INFO', 'player_state', { status: m.state.s.toUpperCase() }); }, [m.state.s]);
  useEffect(() => {
    if (!source || broken) return;
    opened.current = Date.now(); health.current = WELL; tube.current = -2; held.current = null; if (tries === 0) began.current = seen();
    log('INFO', 'source_opened', { ...who(source), attempt: tries - base.current });
    if (source.kind !== 'stream') log('INFO', 'audio', { status: 'UNVERIFIABLE', reason: 'the provider\'s player does not tell whether it is heard' });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [run, !source, !broken]);
  useEffect(() => {
    if (m.state.s !== 'failed' || !source) return;
    const code: Fault = isOnline() ? m.state.code ?? 'UNKNOWN' : 'NETWORK_LOST', done = tries - base.current;
    log('ERROR', 'source_failed', { ...who(source), code, message: m.state.error, ms: Date.now() - opened.current, data: { watchedMs: seen(), framed: m.framed, waits: health.current.waits } });
    const wait = AGAIN[done];
    if (known.has(keyOf(source)) && !expired(source) && m.framed && !isFinal(code) && wait !== undefined) {
      setBroken(code);
      log('WARN', 'reconnect', { ...who(source), code, attempt: done + 1, ms: wait });
      let gone = false;
      const go = () => { if (gone) return; gone = true; setBroken(null); setTries(tries + 1); act({ t: 'reset', to: START }); };
      const t = setTimeout(go, isOnline() ? wait : OFFLINE_MS), off = isOnline() ? undefined : onNet(() => { if (isOnline()) go(); });
      return () => { gone = true; clearTimeout(t); off?.(); };
    }
    faults.current.push(code);
    fate({ result: 'failed', code, watchedMs: seen() - began.current });
    const next = choose(plan.sources, at, m), to = next === null ? undefined : plan.sources[next];
    if (next === null || !to) {
      act({ t: 'reset', to: unavailable('all-failed') });
      now.current.onGaveUp(worthTelling(faults.current), faults.current.every(isFinal));
      return;
    }
    log('WARN', 'source_changed', { ...who(to), code });
    base.current = 0; setTries(0); setAt(next); act({ t: 'reset', to: START });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [m]);

  if (!source || m.state.s === 'unavailable') return null;
  return (
    <View style={s.box}>
      {broken ? <State compact showLogo={false} mood="search" title="מתחברים מחדש" note={sayFault(broken)} />
        : source.kind === 'stream'
          ? <StreamView key={`${keyOf(source)} ${tries}`} source={source} state={m.state} onEvent={onEvent} onLook={onLook} onAudio={(a) => log(a.status === 'AUDIO_MISSING' ? 'WARN' : 'INFO', 'audio', { status: a.status, data: { muted: a.muted } })} />
          : source.kind === 'page' ? <PageView key={`${keyOf(source)} ${tries}`} source={source} onEvent={onEvent} onLook={(l) => onLook(l, true)} />
          : <Player key={`${keyOf(source)} ${tries}`} liveMatch keepSize src={{ youtube: source.id }} onReport={onTube}
              onError={(gone, code, said) => onEvent({ e: 'error', error: said ?? 'embed', code: code ?? (gone ? 'EMBED_REFUSED' : 'UNKNOWN'), fatal: true })} />}
      <View style={[s.close, { top: size === 'in' ? 8 : pad.top + 8 }]}><IconButton label="סגירת השידור" onPress={onClose}><Close size={22} /></IconButton></View>
    </View>
  );
}
const s = StyleSheet.create({ box: { position: 'absolute', top: 0, bottom: 0, left: 0, right: 0, backgroundColor: '#000', justifyContent: 'center' }, close: { position: 'absolute', end: 8 } });
