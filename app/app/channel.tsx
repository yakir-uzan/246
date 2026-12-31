import { useState, useEffect, useRef } from 'react';
import { AppState, StyleSheet, View, useWindowDimensions } from 'react-native';
import { useIsFocused, useLocalSearchParams, router } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { CHANNELS } from '../src/data/channels';
import { channelSources, retryDelay } from '../src/streaming/channels';
import { PageHead, goBack, Press } from '../src/ui/kit';
import { T } from '../src/ui/T';
import { State } from '../src/ui/State';
import { Player } from '../src/video/Player';
import { useSize } from '../src/video/size';
import { follow, type Followed } from '../src/trace/trace';

export default function ChannelScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const c = CHANNELS.find(x => x.id === id);
  const [index, setIndex] = useState(0);
  const [attempt, retry] = useState(0);
  const full = useSize() === 'full', { top } = useSafeAreaInsets();
  const win = useWindowDimensions(), focused = useIsFocused();
  const [active, setActive] = useState(AppState.currentState !== 'background');
  const sources = channelSources(c?.id ?? ''), source = sources[index];
  const restart = () => { retry(n => n + 1); setIndex(0); };
  const delay = source ? null : retryDelay(sources.length, attempt);
  useEffect(() => {
    const listener = AppState.addEventListener('change', state => setActive(state === 'active'));
    return () => listener.remove();
  }, []);
  useEffect(() => {
    if (!focused || !active || delay === null) return;
    const timer = setTimeout(restart, delay);
    return () => clearTimeout(timer);
  }, [focused, active, delay, id]);
  // Only written down: which place in the list, whether something was seen, and that it stopped. Never an address.
  const trace = useRef<Followed | null>(null), name = c?.name ?? '';
  useEffect(() => {
    if (!focused || !name) return;
    trace.current = follow(`channel-${id}`, name);
    return () => { trace.current?.done('the channel was closed'); trace.current = null; };
  }, [focused, id, name]);
  useEffect(() => {
    if (!focused || !active || !name) return;
    if (source) trace.current?.opened({ provider: 'external', adapter: 'channel-page', mode: 'PAGE' }, index);
    else if (delay !== null) trace.current?.again(attempt + 1, delay);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [focused, active, index, attempt, name]);
  if (!c) return <State title="הערוץ לא נמצא" action={{label:'חזרה',onPress:goBack}} />;

  // One place for the picture and for every state, in the middle of the screen, so nothing jumps when the state changes.
  return <View style={{flex:1,backgroundColor:'#000'}}>
    <View style={s.middle}>
      {!full && <View style={s.under} />}
      <View style={{height:full ? win.height : win.width * 9 / 16}}>
        {source ? focused && active && <Player key={c.id + ':' + index + ':' + attempt}
          src={{live:{...source,name:c.name},close:goBack}}
          onSee={x => { if (x === 'picture') trace.current?.picture(true); else if (x === 'surface') trace.current?.picture(false, 'the page is shown; what plays inside it cannot be checked from the app'); }}
          onError={(_gone, code, said) => { trace.current?.failed(code, said); setIndex(index+1); }} />
          : <State compact mood="link" title="אין שידור זמין כרגע" note={delay ? 'ננסה שוב אוטומטית' : undefined}
            action={sources.length ? {label:'ניסיון חוזר',onPress:restart} : undefined} />}
      </View>
      {!full && <Press label="אתר הערוץ" onPress={()=>router.push({pathname:'/web',params:{url:c.site,label:c.name}})} style={s.under}>
        <T center>אתר הערוץ</T>
      </Press>}
    </View>
    {!full && <View style={{paddingTop:top}}><PageHead title={c.name} /></View>}
  </View>;
}
/** under: the row below the picture, and the same room above it, so the picture itself is in the middle. */
const s = StyleSheet.create({
  middle: { ...StyleSheet.absoluteFill as object, justifyContent: 'center' },
  under: { height: 60, justifyContent: 'center' },
});
