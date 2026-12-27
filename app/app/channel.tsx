import { useState, useEffect } from 'react';
import { AppState, View, useWindowDimensions } from 'react-native';
import { useIsFocused, useLocalSearchParams, router } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { CHANNELS } from '../src/data/channels';
import { channelSources, retryDelay } from '../src/streaming/channels';
import { PageHead, goBack, Press } from '../src/ui/kit';
import { T } from '../src/ui/T';
import { State } from '../src/ui/State';
import { Player } from '../src/video/Player';
import { useSize } from '../src/video/size';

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
  if (!c) return <State title="הערוץ לא נמצא" action={{label:'חזרה',onPress:goBack}} />;

  return <View style={{flex:1,backgroundColor:'#000',paddingTop:full ? 0 : top}}>
    {!full && <PageHead title={c.name} />}
    {source ? <View style={{height:full ? win.height : win.width * 9 / 16}}>
      {focused && active && <Player key={c.id + ':' + index + ':' + attempt}
        src={{live:{...source,name:c.name},close:goBack}}
        onError={() => setIndex(index+1)} />}
    </View> : <State mood="link" title="אין שידור זמין כרגע" note={delay ? 'ננסה שוב אוטומטית' : c.name}
      action={sources.length ? {label:'ניסיון חוזר',onPress:restart} : undefined} />}
    {!full && <Press label="אתר הערוץ" onPress={()=>router.push({pathname:'/web',params:{url:c.site,label:c.name}})} style={{padding:18}}>
      <T center>אתר הערוץ</T>
    </Press>}
  </View>;
}
