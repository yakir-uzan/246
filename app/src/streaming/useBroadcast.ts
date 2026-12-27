import { useEffect, useMemo, useRef, useState } from 'react';
import { useIsFocused } from 'expo-router';
import { setSize } from '../video/size';
import { advance, watch, type Viewing } from './session';
import { Platform } from 'react-native';
import { ask } from '../api/asks';
import { ageOf } from '../api/store';
import type { Game } from '../api/types';
import { useLive } from '../api/useLive';
import { gameChannels } from '../data/channels';
import { channelSources } from './channels';
import { eventLinks, type EventLink } from './events';

export function useBroadcast(game: Game) {
  // Resolve the preferred feed independently of slow or unavailable directory sites.
  const fast = useLive(ask.nextbet);
  const primary = ageOf(ask.nextbet.key) < 2 * ask.nextbet.fresh ? fast.data : undefined;
  const direct = useMemo(() => primary ? eventLinks(game, [primary])[0] : undefined, [game, primary]);
  const probe = primary && direct ? ask.nextbetEvents(game, primary, direct.url) : null;
  const verified = useLive(probe);
  const q = ask.schedules(), schedules = useLive(q);
  const data = ageOf(q.key) < q.fresh * 2 ? schedules.data : undefined;
  const rest = useMemo(() => data?.filter(s => s.page !== '1nextbet7.tv' &&
    (!direct || !s.entries.some(e => e.feed === direct.url))), [data, direct]);
  const links = useMemo(() => rest ? eventLinks(game, rest) : [], [game, rest]);
  const check = rest && links.length ? ask.events(game, rest) : null;
  const checked = useLive(check);
  const choices = check && ageOf(check.key) <= 2 * check.every
    ? links.filter(link => checked.data?.some(item => item.url === link.url)) : [];
  if (direct && probe && ageOf(probe.key) < 2 * probe.every && verified.data?.some(item => item.url === direct.url))
    choices.unshift(direct);
  // Keep verified feeds first. A matching page title alone does not guarantee video.
  const stations: EventLink[] = gameChannels(game).flatMap(c =>
    channelSources(c.id).map(source => ({ ...source, name: c.name })));
  for (const station of stations.reverse()) {
    if (!choices.some(item => item.url === station.url)) {
      const page = choices.findIndex(item => !item.hls);
      choices.splice(page < 0 ? choices.length : page, 0, station);
    }
  }
  const available = useRef(choices);
  available.current = choices;
  const [selected, select] = useState(''), [error, setError] = useState(false);
  const [session, setSession] = useState<Viewing | null>(null);
  const [waiting, setWaiting] = useState(false);
  const [retrying, setRetrying] = useState(false);
  const focused = useIsFocused();
  useEffect(() => {
    if (!focused) { setSession(null); setWaiting(false); setRetrying(false); setSize('in'); }
  }, [focused]);
  useEffect(() => {
    if (!retrying) return;
    const timer = setTimeout(() => setRetrying(false), 2000);
    return () => clearTimeout(timer);
  }, [retrying]);
  const current = session?.source ?? choices.find(link => link.url === selected) ?? choices[0];
  const busy = fast.busy || verified.busy || schedules.busy || checked.busy;
  const stop = () => { setSession(null); setWaiting(false); setRetrying(false); setSize('in'); };
  // A fast feed can fail before the directory finishes. Keep the original play intent.
  useEffect(() => {
    if (!waiting || !focused) return;
    const timer = setTimeout(() => {
      const next = session ? advance(session, available.current, true) : null;
      setWaiting(false);
      if (next) setSession(next);
      else { setSession(null); setSize('in'); setError(true); }
    }, 10000);
    return () => clearTimeout(timer);
  }, [waiting, focused, session]);
  useEffect(() => {
    if (!waiting || !focused || !session) return;
    const next = advance(session, choices, true);
    if (next) { setWaiting(false); setSession(next); }
  }, [waiting, focused, session, choices]);
  const open = () => {
    if (!current) return;
    setError(false);
    if (Platform.OS === 'web' && !current.hls) window.open(current.url, '_blank', 'noopener,noreferrer');
    else setSession(watch(current));
  };
  const fail = (permanent: boolean) => {
    if (!session) return;
    const alternate = choices.some(item => item.url !== session.source.url && !session.tried.includes(item.url));
    const next = advance(session, choices, permanent || alternate);
    if (!next && Platform.OS !== 'web') { setWaiting(true); refresh(); return; }
    if (!next) { stop(); setError(true); return; }
    setSession(next);
    setRetrying(next.attempt > 0);
  };
  const switchTo = (url: string) => {
    const next = choices.find(link => link.url === url);
    if (!next) return;
    setWaiting(false); select(url); setError(false); setRetrying(false);
    if (session) setSession(watch(next));
  };
  const refresh = () => {
    void fast.refresh();
    if (probe) void verified.refresh();
    void schedules.refresh();
    if (check) void checked.refresh();
  };
  return { current, choices, error, busy, data, failed: schedules.failed, refresh,
    session: focused ? session : null, waiting, retrying, open, stop, fail, switchTo };
}
