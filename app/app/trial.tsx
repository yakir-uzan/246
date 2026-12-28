import { useEffect, useRef, useState } from 'react';
import { useWindowDimensions, View } from 'react-native';
import { Redirect, router, useIsFocused } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { PlaybackView } from '../src/playback/engine/PlaybackView';
import { sayFault, type Fault } from '../src/playback/fault';
import { TRIAL, TRIALS } from '../src/playback/trial';
import { begin, end, log } from '../src/trace/trace';
import { setWatching } from '../src/lib/autoUpdate';
import { Play } from '../src/ui/Icon';
import { PageHead, Pills, Press } from '../src/ui/kit';
import { State } from '../src/ui/State';
import { T } from '../src/ui/T';
import { C } from '../src/ui/theme';
import { setSize, useSize, useSizeGuard } from '../src/video/size';

/** A real public broadcast through the same player a match uses, so it can be tried at any hour. Test environment only. */
export default function Trial() {
  return TRIAL ? <Screen /> : <Redirect href="/" />;
}
function Screen() {
  const { top } = useSafeAreaInsets(), win = useWindowDimensions(), size = useSize(), focused = useIsFocused();
  const [id, setId] = useState('direct'), [run, setRun] = useState(0), [on, setOn] = useState(false), [broke, setBroke] = useState<Fault | null>(null);
  const watched = useRef(0), open = useRef(false), t = TRIALS.find((x) => x.id === id) ?? TRIALS[0]!;
  useSizeGuard(on);
  useEffect(() => { setWatching(on); return () => setWatching(false); }, [on]);
  const play = () => { begin(`trial-${t.id}`, `בדיקת ניגון, ${t.name}`); log('INFO', 'play_pressed'); log('INFO', 'discovery', { status: 'STREAM_FOUND' }); watched.current = 0; open.current = true; setBroke(null); setRun((n) => n + 1); setOn(true); };
  const stop = (reason: string) => {
    if (open.current) { open.current = false; log('INFO', 'view_closed', { reason, data: { watchedMs: watched.current } }); end(); }
    setOn(false); setBroke(null); setSize('in');
  };
  const gaveUp = (why: Fault) => { open.current = false; log('ERROR', 'view_failed', { code: why, reason: 'the reconnections did not help', data: { watchedMs: watched.current } }); end(); setOn(false); setBroke(why); };
  const leave = useRef(stop); leave.current = stop;
  useEffect(() => { if (!focused) leave.current('another screen was opened'); }, [focused]);
  useEffect(() => () => leave.current('the screen was closed'), []);
  const full = size !== 'in';
  return (
    <View style={{ flex: 1, backgroundColor: C.bg, paddingTop: full ? 0 : top }}>
      {full ? null : <PageHead title="בדיקת ניגון" />}
      {full ? null : <Pills items={TRIALS.map((x) => ({ k: x.id, t: x.name }))} value={id} onChange={(k) => { stop('another source was chosen'); setId(k); }} />}
      <View style={{ width: '100%', overflow: 'hidden', height: full ? win.height : (win.width * 9) / 16, backgroundColor: '#000', justifyContent: 'center', alignItems: 'center' }}>
        {on ? <PlaybackView key={run} plan={t.plan} allowed={t.plan} watched={watched} onClose={() => stop('the person closed it')} onGaveUp={gaveUp} />
          : broke ? <State compact showLogo={false} mood="broken" title={sayFault(broke)} action={{ label: 'לנסות שוב', onPress: play }} />
          : <Press label="שידור חי" onPress={play} style={{ width: 66, height: 66, borderRadius: 33, backgroundColor: '#fff', alignItems: 'center', justifyContent: 'center' }}><Play size={30} color="#000" /></Press>}
      </View>
      {full ? null : <Press label="אבחון השידורים" onPress={() => router.push('/debug')} style={{ minHeight: 48, justifyContent: 'center', alignItems: 'center' }}><T size={14} color={C.blue} w={600}>אבחון השידורים</T></Press>}
    </View>
  );
}
