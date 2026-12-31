import { useCallback, useEffect, useMemo, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { router } from 'expo-router';
import type { GamesAnswer } from '../../src/api/types';
import { CHANNELS, gameChannels } from '../../src/data/channels';
import { addDays, dayKey } from '../../src/lib/day';
import { arranged } from '../../src/lib/order';
import { isDone, isLive } from '../../src/lib/game';
import { picks, usePicks } from '../../src/store/picks';
import { GameRow } from '../../src/ui/games';
import { Card, ChannelLogo, Press } from '../../src/ui/kit';
import { Calendar } from '../../src/ui/Calendar';
import { DayButton, LiveSwitch } from '../../src/ui/DayTools';
import { DayList } from '../../src/ui/DayList';
import { Strip } from '../../src/ui/Strip';
import { useRoof } from '../../src/ui/roof';
import { TopBar } from '../../src/ui/TopBar';
import { T } from '../../src/ui/T';
import { C } from '../../src/ui/theme';

/** Every Israeli sports channel and what it shows on the chosen day. */
const watchChannel = (id: string) => router.push({ pathname: '/channel', params: { id } });

export default function Channels() {
  /** The day the list opens on, and the day now at the top. */
  const [from, setFrom] = useState(() => ({ day: new Date(), n: 0 }));
  const [today, setToday] = useState(() => addDays(new Date(), 0));
  useEffect(() => {
    const midnight = new Date(today.getFullYear(), today.getMonth(), today.getDate()+1);
    const timer = setTimeout(() => {
      const d = addDays(new Date(), 0);
      setToday(d);
      setDay(d);
      setFrom(f => ({day:d,n:f.n+1}));
    }, Math.max(0, midnight.getTime()-Date.now()));
    return () => clearTimeout(timer);
  }, [today]);
  const [day, setDay] = useState(from.day);
  const [cal, setCal] = useState(false);
  const [live, setLive] = useState(false);
  const [one, setOne] = useState(''), roof = useRoof();
  const kept = usePicks().order?.channels, channels = useMemo(() => arranged(CHANNELS, kept, (c) => c.id), [kept]);
  const build = useCallback((a: GamesAnswer) => {
    const games = (a.games ?? []).filter((g) => (!live || isLive(g)) && gameChannels(g).some((c) => !one || c.id === one));
    const l = channels.filter((c) => !one || c.id === one).map((c) => ({ k: c.id, c, games: games.filter((g) => gameChannels(g).some((x) => x.id === c.id)).sort((x, y) => Number(isDone(x)) - Number(isDone(y)) || Number(isLive(y)) - Number(isLive(x)) || x.startTime.localeCompare(y.startTime)) }));
    return { items: l.filter((x) => x.games.length), total: games.length };
  }, [live, one, channels]);
  const open = (d: Date) => { if (addDays(d, 0) < addDays(new Date(), 0)) return; roof.show(); setToday(addDays(new Date(), 0)); setDay(d); setFrom((f) => ({ day: d, n: f.n + 1 })); };
  const none = live ? 'אין משחקים חיים עכשיו' : one ? 'אין משחקים בערוץ ביום הזה' : 'אין שידורים ביום הזה';
  return (
    <View style={{ flex: 1 }}>
      <TopBar away={roof.away} actions={<><DayButton day={day} open={cal} onPress={() => setCal((x) => !x)} /><LiveSwitch on={live} onChange={setLive} /></>} />
      <View style={{ flex: 1 }}><Strip scroll keys={['', ...channels.map((c) => c.id)]} value={one} gap={4} row={s.row} mark={s.ring} pin={1} onOrder={(l) => picks.order({ channels: l.slice(1) })} render={(k) => {
        const c = channels.find((x) => x.id === k);
        return <Press label={c?.name ?? 'כל הערוצים'} selected={one === k} onPress={() => { setOne(k); if (c) watchChannel(c.id); }} style={s.hit}><View style={[s.channel, { backgroundColor: c?.bg ?? C.card }]}>{c ? <ChannelLogo c={c} w={72} /> : <T size={15} w={600}>הכל</T>}</View></Press>;
      }} />
      <DayList minDay={today} onMove={roof.onScroll} pad={12}
        key={`${live}${one}${from.n}`} day={from.day} single={live} tv build={build} none={none} onDay={setDay} onToday={() => open(new Date())}
        render={({ c, games }) => {
          const on = games.find(isLive);
          return (
            <Card style={s.card}>
              <Press label={`צפייה בשידור חי של ${c.name}`} onPress={() => watchChannel(c.id)} style={[s.head, { backgroundColor: c.bg }]}>
                <ChannelLogo c={c} w={86} />{on ? <View style={s.on}><T size={10.5} w={600} lh={17}>חי</T></View> : null}
              </Press>
              {games.map((g, n) => <GameRow key={g.id} g={g} first={!n} plain />)}
            </Card>
          );
        }} />
      <Calendar key={dayKey(today)} minDay={today} open={cal} value={day} onClose={() => setCal(false)} onPick={(d) => { open(d); setCal(false); }} /></View>
    </View>
  );
}
const s = StyleSheet.create({
  row: { gap: 4, paddingHorizontal: 6, paddingVertical: 12 }, ring: { top: 12, bottom: 12, borderRadius: 17, borderWidth: 2.5, borderColor: C.blue }, hit: { padding: 4.5 }, channel: { width: 96, height: 50, borderRadius: 13, alignItems: 'center', justifyContent: 'center' },
  card: { marginTop: 0, marginBottom: 10 }, head: { minHeight: 46, alignItems: 'center', justifyContent: 'center' },
  on: { position: 'absolute', end: 12, height: 22, paddingHorizontal: 9, borderRadius: 11, backgroundColor: C.red, justifyContent: 'center' },
});
