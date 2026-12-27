import { ScheduleButton } from './ScheduleButton';
import { useEffect, useState } from 'react';
import { Platform, ScrollView, StyleSheet, useWindowDimensions, View } from 'react-native';
import { router, useIsFocused } from 'expo-router';
import { useVideoPlayer, VideoView } from 'expo-video';
import { ask } from '../api/asks';
import { ageOf } from '../api/store';
import type { Game } from '../api/types';
import { useLive } from '../api/useLive';
import { gameChannels } from '../data/channels';
import { isLive } from '../lib/game';
import { Press } from '../ui/kit';
import { State } from '../ui/State';
import { T } from '../ui/T';
import { C } from '../ui/theme';
import { Player } from '../video/Player';
import { Stage } from '../video/Stage';
import { useSize } from '../video/size';
import { delays, eligible, keyOf, recover, safe, select, type Session, type Source } from './core';
import { providers } from './registry';

function Direct({ source, fail }: { source: Exclude<Source, { kind: 'youtube' }>; fail: () => void }) {
  const player = useVideoPlayer({ uri: source.url, contentType: source.kind }, p => p.play());
  useEffect(() => {
    const status = player.addListener('statusChange', e => { if (e.status === 'error') fail(); });
    const ended = player.addListener('playToEnd', fail);
    if (player.status === 'error') fail();
    return () => { status.remove(); ended.remove(); };
  }, [player, fail]);
  return <VideoView player={player} style={StyleSheet.absoluteFill} nativeControls allowsPictureInPicture />;
}

function Playback({ source, fail }: { source: Source; fail: () => void }) {
  if (source.kind !== 'youtube') return <Direct source={source} fail={fail} />;
  if (Platform.OS === 'web') return <iframe title={source.label} width="100%" height="100%" allowFullScreen
    allow="autoplay; picture-in-picture" onError={fail} src={`https://www.youtube.com/embed/${source.id}?autoplay=1`} />;
  return <Player src={{ youtube: source.id }} onError={fail} />;
}

export function LiveStage({ g }: { g: Game }) {
  const { width, height } = useWindowDimensions();
  if (/נדחה|בוטל|הופסק|postponed|cancelled|abandoned/i.test(g.statusText))
    return <View style={{ height: Math.min(width * 9 / 16, height * 0.55) }}><State compact mood="empty" title={g.statusText} /></View>;
  if (!isLive(g)) return <Stage g={g} />;
  if (!eligible(g)) return <View style={{ height: Math.min(width * 9 / 16, height * 0.55) }}><State compact mood="link" title="אין כרגע שידור מאומת" /></View>;
  return <Broadcast key={ask.streams(g).key} game={g} />;
}

function Broadcast({ game }: { game: Game }) {
  const query = ask.streams(game);
  const { data, failed, refresh } = useLive(query);
  const focused = useIsFocused(), size = useSize(), win = useWindowDimensions();
  const [session, setSession] = useState<Session | null>(null);
  const [fault, setFault] = useState(false);
  const [spent, setSpent] = useState(false);
  const hosts = providers.filter(p => p.enabled && p.sports.includes(game.sportId)).flatMap(p => p.hosts);
  const options = ageOf(query.key) <= query.fresh * 2 ? data?.filter(s => safe(s, hosts) && (s.kind !== 'dash' || Platform.OS === 'android')) ?? [] : [];
  const channels = gameChannels(game);
  const choose = (source: Source) => { setSpent(false); setFault(false); setSession(select(source)); };
  const current = session?.current ?? options[0];
  const fail = () => setFault(true);
  useEffect(() => {
    if (!fault || !session || !focused) return;
    const timer = setTimeout(() => {
      const next = recover(session, options);
      setSession(next);
      setSpent(!next);
      setFault(false);
    }, delays[session.attempt] ?? 0);
    return () => clearTimeout(timer);
  }, [fault, session, focused, data]);

  const channel = channels[0];
  const waiting = data === undefined;
  const retry = () => { setSpent(false); void refresh(); };
  return <View style={{ backgroundColor: C.bg }}>
    <View style={{ height: size === 'in' ? Math.min(win.width * 9 / 16, win.height * 0.55) : win.height, justifyContent: 'center' }}>
      {fault ? <State compact mood="search" title="מנסים להתחבר מחדש" />
        : session && focused ? <Playback key={keyOf(session.current)} source={session.current} fail={fail} />
        : spent || (failed && !current) ? <State compact mood="broken" onRetry={retry} title="השידור לא זמין כרגע" />
        : current ? <State compact mood="live" title={current.label} action={{ label: 'צפייה בשידור חי', onPress: () => choose(current) }} />
        : waiting ? <State compact mood="search" title="מחפשים שידור חי" />
        : <State compact mood="link" title="אין כרגע שידור זמין באפליקציה"
            note={channel ? channels.map(c => c.name).join(' · ') : undefined}
            action={channel ? { label: 'לאתר של ' + channel.name, onPress: () => router.push({ pathname: '/web', params: { url: channel.site, label: channel.name } }) } : undefined} />}
    </View>
    {size === 'in' ? <ScrollView horizontal contentContainerStyle={styles.row}>
      <T size={12} color={C.red} w={700}>שידור חי</T>
      <ScheduleButton game={game} />
      {session?.tried.length ? <T size={12}>עברנו למקור חלופי</T> : null}
      {options.map((s, i) => {
        const active = current && keyOf(current) === keyOf(s);
        const label = [`מקור ${i + 1}`, s.label, s.quality, s.language].filter(Boolean).join(' · ');
        return <Press key={keyOf(s)} label={label} selected={active} onPress={() => choose(s)}
          style={[styles.choice, active && { backgroundColor: C.mark }]}><T size={13}>{label}</T></Press>;
      })}
    </ScrollView> : null}
  </View>;
}

const styles = StyleSheet.create({
  row: { alignItems: 'center', gap: 8, paddingHorizontal: 12, minHeight: 48 },
  choice: { borderRadius: 16, backgroundColor: C.card, paddingHorizontal: 12, minHeight: 44, justifyContent: 'center' },
});
