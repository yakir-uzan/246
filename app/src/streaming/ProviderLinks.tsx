import { FeedView } from './FeedView';
import { useEffect, useMemo, useState } from 'react';
import { useIsFocused } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useSize, setSize, useSizeGuard } from '../video/size';
import { advance, watch, type Viewing } from './session';
import { ProviderView } from './ProviderView';
import { Platform, StyleSheet, useWindowDimensions, View } from 'react-native';
import { ask } from '../api/asks';
import { ageOf } from '../api/store';
import type { Game } from '../api/types';
import { useLive } from '../api/useLive';
import { Play } from '../ui/Icon';
import { Pills, Press } from '../ui/kit';
import { State } from '../ui/State';
import { T } from '../ui/T';
import { C } from '../ui/theme';
import { eventLinks } from './events';
import { ScheduleButton } from './ScheduleButton';

export function ProviderLinks({ game }: { game: Game }) {
  const { width, height } = useWindowDimensions();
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
  const [selected, select] = useState(''), [error, setError] = useState(false);
  const [session, setSession] = useState<Viewing | null>(null);
  const [waiting, setWaiting] = useState(false);
  const [retrying, setRetrying] = useState(false);
  const focused = useIsFocused(), pad = useSafeAreaInsets(), big = useSize() !== 'in';
  useSizeGuard();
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
    if (!waiting) return;
    const timer = setTimeout(() => {
      setWaiting(false); setSession(null); setSize('in'); setError(true);
    }, 20000);
    return () => clearTimeout(timer);
  }, [waiting]);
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
    const next = advance(session, choices, permanent);
    if (!next && busy && Platform.OS !== 'web') { setWaiting(true); return; }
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
  return <>
    <View style={[s.box, {height: big ? height - 48 - pad.bottom : Math.min(width * 9 / 16, height * 0.55)}]}>
      {session && focused ? waiting ? <State compact mood="search" title="מחפשים מקור חלופי" />
        : retrying ? <State compact mood="search" title="מתחברים מחדש" />
        : session.source.hls ? <FeedView key={session.source.url} url={session.source.url} onFailure={fail} />
        : <ProviderView key={session.source.url} url={session.source.url} onFailure={fail} />
      : current ? <>
        <View style={s.live}><T size={11} w={700}>שידור חי</T></View>
        <Press label={'צפייה במשחק דרך ' + current.name} style={s.play} onPress={open}>
          <Play size={30} color="#000" />
        </Press>
        <View style={s.caption}>
          <T center w={600}>צפייה דרך {current.name}</T>
          <T center color={C.dim} size={11}>{error ? 'לא הצלחנו להפעיל אוטומטית את השידור' : 'אתר חיצוני · ייתכנו פרסומות והפניות'}</T>
        </View>
      </> : busy ? <State compact mood="search" title="מחפשים את המשחק באתרי השידור" />
        : <State compact mood="link" title={links.length ? 'לא ניתן לאמת את עמוד המשחק' : 'לא נמצא עמוד שידור ישיר'}
            note="אפשר לבדוק את הלוחות והפוסטים למטה" action={{ label: 'בדיקה חוזרת', onPress: () => { void fast.refresh(); if (probe) void verified.refresh(); void schedules.refresh(); if (check) void checked.refresh(); } }} />}
    </View>
    {session ? <View style={[s.controls, big && {paddingBottom: pad.bottom}]}>
      <Press style={s.control} onPress={stop} label="סגירת השידור"><T>סגירה</T></Press>
      <T size={11} color={C.dim}>{session.tried.length ? 'עברנו ל־' : ''}{session.source.name}</T>
      <Press style={s.control} onPress={() => setSize(big ? 'in' : 'side')} label={big ? 'הקטנה' : 'מסך מלא'}><T>{big ? 'הקטנה' : 'מסך מלא'}</T></Press>
    </View> : null}
    {!big && choices.length > 1 && current ? <Pills items={choices.map(link => ({k:link.url,t:link.name}))} value={current.url}
      onChange={switchTo} /> : null}
    {!big ? <ScheduleButton game={game} data={data} failed={schedules.failed} /> : null}
  </>;
}

const s = StyleSheet.create({
  controls: { flexDirection: 'row', justifyContent: 'space-around', alignItems: 'center', backgroundColor: C.card },
  control: { minHeight: 48, paddingHorizontal: 12, justifyContent: 'center' },
  box: { backgroundColor: '#05080a', alignItems: 'center', justifyContent: 'center' },
  live: { position: 'absolute', top: 11, end: 12, backgroundColor: C.red, borderRadius: 7, paddingHorizontal: 9, paddingVertical: 3 },
  play: { width: 66, height: 66, borderRadius: 33, backgroundColor: '#fff', alignItems: 'center', justifyContent: 'center' },
  caption: { position: 'absolute', bottom: 10, gap: 2 },
});
