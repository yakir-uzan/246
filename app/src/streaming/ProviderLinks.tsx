import { useMemo, useState } from 'react';
import { openBrowserAsync } from 'expo-web-browser';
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
  const q = ask.schedules(), schedules = useLive(q);
  const data = ageOf(q.key) < q.fresh * 2 ? schedules.data : undefined;
  const links = useMemo(() => data ? eventLinks(game, data) : [], [game, data]);
  const check = data && links.length ? ask.events(game, data) : null;
  const checked = useLive(check);
  const choices = check && ageOf(check.key) <= 2 * check.every
    ? links.filter(link => checked.data?.some(item => item.url === link.url)) : [];
  const [selected, select] = useState(''), [error, setError] = useState(false);
  const current = choices.find(link => link.url === selected) ?? choices[0];
  const busy = schedules.busy || checked.busy;
  const open = async () => {
    if (!current) return;
    setError(false);
    try {
      if (Platform.OS === 'web') window.open(current.url, '_blank', 'noopener,noreferrer');
      else await openBrowserAsync(current.url, { dismissButtonStyle: 'close', showTitle: true, toolbarColor: C.card });
    } catch {
      setError(true);
      select(choices.find(option => option.url !== current.url)?.url ?? '');
    }
  };
  return <>
    <View style={[s.box, {height: Math.min(width * 9 / 16, height * 0.55)}]}>
      {current ? <>
        <View style={s.live}><T size={11} w={700}>שידור חי</T></View>
        <Press role="link" label={'פתיחת המשחק באתר ' + current.name} style={s.play} onPress={() => void open()}>
          <Play size={30} color="#000" />
        </Press>
        <View style={s.caption}>
          <T center w={600}>פתיחת המשחק באתר {current.name}</T>
          <T center color={C.dim} size={11}>{error ? 'הפתיחה נכשלה. נסו שוב או בחרו אתר אחר' : 'אתר חיצוני · ייתכנו פרסומות והפניות'}</T>
        </View>
      </> : busy ? <State compact mood="search" title="מחפשים את המשחק באתרי השידור" />
        : <State compact mood="link" title={links.length ? 'לא ניתן לאמת את עמוד המשחק' : 'לא נמצא עמוד שידור ישיר'}
            note="אפשר לבדוק את הלוחות והפוסטים למטה" action={{ label: 'בדיקה חוזרת', onPress: () => { void schedules.refresh(); if (check) void checked.refresh(); } }} />}
    </View>
    {choices.length > 1 && current ? <Pills items={choices.map(link => ({k:link.url,t:link.name}))} value={current.url}
      onChange={url => { select(url); setError(false); }} /> : null}
    <ScheduleButton game={game} data={data} failed={schedules.failed} />
  </>;
}

const s = StyleSheet.create({
  box: { backgroundColor: '#05080a', alignItems: 'center', justifyContent: 'center' },
  live: { position: 'absolute', top: 11, end: 12, backgroundColor: C.red, borderRadius: 7, paddingHorizontal: 9, paddingVertical: 3 },
  play: { width: 66, height: 66, borderRadius: 33, backgroundColor: '#fff', alignItems: 'center', justifyContent: 'center' },
  caption: { position: 'absolute', bottom: 10, gap: 2 },
});
