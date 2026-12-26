import { useMemo, useState } from 'react';
import { FlatList, RefreshControl, ScrollView, StyleSheet, View } from 'react-native';
import { useDay } from '../../src/api/useDay';
import { CHANNELS, gameChannels } from '../../src/data/channels';
import { isDone, isLive } from '../../src/lib/game';
import { GameRow } from '../../src/ui/games';
import { Card, ChannelLogo, Press } from '../../src/ui/kit';
import { State } from '../../src/ui/State';
import { Calendar } from '../../src/ui/Calendar';
import { DayButton, DayLine, LiveSwitch } from '../../src/ui/DayTools';
import { TopBar } from '../../src/ui/TopBar';
import { C } from '../../src/ui/theme';

/** Every Israeli sports channel and what it shows on the chosen day. */
export default function Channels() {
  const [day, setDay] = useState(() => new Date());
  const [cal, setCal] = useState(false);
  const [live, setLive] = useState(false);
  const [one, setOne] = useState('');
  const [pulling, setPulling] = useState(false);
  const data = useDay(day);
  const { list, total } = useMemo(() => {
    const games = (data.data?.games ?? []).filter((g) => (!live || isLive(g)) && gameChannels(g).some((c) => !one || c.id === one));
    const l = CHANNELS.filter((c) => !one || c.id === one).map((c) => ({ c, games: games.filter((g) => gameChannels(g).some((x) => x.id === c.id)).sort((x, y) => Number(isDone(x)) - Number(isDone(y)) || Number(isLive(y)) - Number(isLive(x)) || x.startTime.localeCompare(y.startTime)) }));
    return { list: l.filter((x) => x.games.length), total: games.length };
  }, [data.data, live, one]);
  const none = live ? 'אין משחקים חיים עכשיו' : one ? 'אין משחקים בערוץ ביום הזה' : 'אין שידורים ביום הזה';
  return (
    <View style={{ flex: 1 }}>
      <TopBar actions={<><DayButton day={day} onPress={() => setCal(true)} /><LiveSwitch on={live} onChange={setLive} /></>} />
      <FlatList
        data={list} keyExtractor={(x) => x.c.id} contentContainerStyle={{ paddingBottom: 20, flexGrow: 1 }}
        refreshControl={<RefreshControl refreshing={pulling} tintColor={C.blue} colors={[C.blue]} progressBackgroundColor={C.card} onRefresh={() => { setPulling(true); void data.refresh().finally(() => setPulling(false)); }} />}
        ListHeaderComponent={<>
          <DayLine day={day} total={total} />
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={s.row}>{CHANNELS.map((c) => (
            <Press key={c.id} label={c.name} selected={one === c.id} onPress={() => setOne(one === c.id ? '' : c.id)} style={[s.ring, { borderColor: one === c.id ? C.blue : 'transparent' }]}><View style={[s.channel, { backgroundColor: c.bg }]}><ChannelLogo c={c} w={72} /></View></Press>
          ))}</ScrollView>
        </>}
        ListEmptyComponent={data.tvReady ? <State title={none} /> : data.failed || data.tvFailed ? <State down onRetry={() => { void data.refresh(); void data.refreshTv(); }} /> : <State busy />}
        renderItem={({ item: { c, games } }) => <Card style={s.card}><View style={[s.head, { backgroundColor: c.bg }]}><ChannelLogo c={c} w={86} /></View>{games.map((g, n) => <GameRow key={g.id} g={g} first={!n} plain />)}</Card>} />
      <Calendar open={cal} value={day} onClose={() => setCal(false)} onPick={(d) => { setDay(d); setCal(false); }} />
    </View>
  );
}
const s = StyleSheet.create({
  row: { gap: 4, paddingHorizontal: 6, paddingVertical: 12 }, ring: { padding: 2, borderRadius: 17, borderWidth: 2.5 }, channel: { width: 96, height: 50, borderRadius: 13, alignItems: 'center', justifyContent: 'center' },
  card: { marginTop: 0, marginBottom: 10 }, head: { minHeight: 46, alignItems: 'center', justifyContent: 'center' },
});
