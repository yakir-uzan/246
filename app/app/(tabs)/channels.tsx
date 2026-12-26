import { useCallback, useState } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';
import { router } from 'expo-router';
import type { GamesAnswer } from '../../src/api/types';
import { CHANNELS, gameChannels } from '../../src/data/channels';
import { isDone, isLive } from '../../src/lib/game';
import { GameRow, openGame } from '../../src/ui/games';
import { Card, ChannelLogo, Press } from '../../src/ui/kit';
import { Calendar } from '../../src/ui/Calendar';
import { DayButton, LiveSwitch } from '../../src/ui/DayTools';
import { DayList } from '../../src/ui/DayList';
import { TopBar } from '../../src/ui/TopBar';
import { T } from '../../src/ui/T';
import { C } from '../../src/ui/theme';

/** Every Israeli sports channel and what it shows on the chosen day. */
export default function Channels() {
  /** The day the list opens on, and the day now at the top. */
  const [from, setFrom] = useState(() => ({ day: new Date(), n: 0 }));
  const [day, setDay] = useState(from.day);
  const [cal, setCal] = useState(false);
  const [live, setLive] = useState(false);
  const [one, setOne] = useState('');
  const build = useCallback((a: GamesAnswer) => {
    const games = (a.games ?? []).filter((g) => (!live || isLive(g)) && gameChannels(g).some((c) => !one || c.id === one));
    const l = CHANNELS.filter((c) => !one || c.id === one).map((c) => ({ k: c.id, c, games: games.filter((g) => gameChannels(g).some((x) => x.id === c.id)).sort((x, y) => Number(isDone(x)) - Number(isDone(y)) || Number(isLive(y)) - Number(isLive(x)) || x.startTime.localeCompare(y.startTime)) }));
    return { items: l.filter((x) => x.games.length), total: games.length };
  }, [live, one]);
  const open = (d: Date) => { setDay(d); setFrom((f) => ({ day: d, n: f.n + 1 })); };
  const none = live ? 'אין משחקים חיים עכשיו' : one ? 'אין משחקים בערוץ ביום הזה' : 'אין שידורים ביום הזה';
  return (
    <View style={{ flex: 1 }}>
      <TopBar actions={<><DayButton day={day} onPress={() => setCal(true)} /><LiveSwitch on={live} onChange={setLive} /></>} />
      <View><ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={s.row}>
        <Press label="כל הערוצים" selected={!one} onPress={() => setOne('')} style={[s.ring, { borderColor: one ? 'transparent' : C.blue }]}><View style={[s.channel, { backgroundColor: C.card }]}><T size={15} w={600}>הכל</T></View></Press>
        {CHANNELS.map((c) => (
        <Press key={c.id} label={c.name} selected={one === c.id} onPress={() => setOne(one === c.id ? '' : c.id)} style={[s.ring, { borderColor: one === c.id ? C.blue : 'transparent' }]}><View style={[s.channel, { backgroundColor: c.bg }]}><ChannelLogo c={c} w={72} /></View></Press>
      ))}</ScrollView></View>
      <DayList pad={12}
        key={`${live}${one}${from.n}`} day={from.day} single={live} tv build={build} none={none} onDay={setDay} onToday={() => open(new Date())}
        render={({ c, games }) => {
          const on = games.find(isLive);
          return (
            <Card style={s.card}>
              <Press label={on ? `${c.name}, למשחק שמשודר עכשיו` : `${c.name}, לוח השידורים`} onPress={() => (on ? openGame(on.id) : router.push({ pathname: '/web', params: { url: c.site, label: c.name } }))} style={[s.head, { backgroundColor: c.bg }]}>
                <ChannelLogo c={c} w={86} />{on ? <View style={s.on}><T size={10.5} w={600} lh={17}>חי</T></View> : null}
              </Press>
              {games.map((g, n) => <GameRow key={g.id} g={g} first={!n} plain />)}
            </Card>
          );
        }} />
      <Calendar open={cal} value={day} onClose={() => setCal(false)} onPick={(d) => { open(d); setCal(false); }} />
    </View>
  );
}
const s = StyleSheet.create({
  row: { gap: 4, paddingHorizontal: 6, paddingVertical: 12 }, ring: { padding: 2, borderRadius: 17, borderWidth: 2.5 }, channel: { width: 96, height: 50, borderRadius: 13, alignItems: 'center', justifyContent: 'center' },
  card: { marginTop: 0, marginBottom: 10 }, head: { minHeight: 46, alignItems: 'center', justifyContent: 'center' },
  on: { position: 'absolute', end: 12, height: 22, paddingHorizontal: 9, borderRadius: 11, backgroundColor: C.red, justifyContent: 'center' },
});
