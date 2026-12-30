import { useEffect, useState } from 'react';
import { View } from 'react-native';
import { useLocalSearchParams } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { ask } from '../../src/api/asks';
import { near } from '../../src/api/fill';
import { useLive } from '../../src/api/useLive';
import { picks, usePicks } from '../../src/store/picks';
import { Days, useSchedule } from '../../src/ui/Days';
import { Box, IconButton, LeagueMark, PageHead } from '../../src/ui/kit';
import { Gate, State } from '../../src/ui/State';
import { Star } from '../../src/ui/Icon';
import { Leaders } from '../../src/ui/Leaders';
import { Page } from '../../src/ui/Page';
import { LeagueTable, useTableLive } from '../../src/ui/Standings';

type Tab = 'games' | 'table' | 'stats';
export default function LeagueScreen() {
  const id = Number(useLocalSearchParams<{ id: string }>().id), { top } = useSafeAreaInsets(), mine = usePicks();
  const live = useLive(id > 0 ? ask.league(id) : null), games = useSchedule('competitions', id);
  const [tab, setTab] = useState<Tab>('games');
  const c = live.data, now = useTableLive(c?.hasStandings ? id : null);
  useEffect(() => { if (id > 0) void near.league(id); }, [id]);
  if (!c) return <View style={{ flex: 1, paddingTop: top }}><PageHead title="ליגה" />{live.failed || c === null ? <State down onRetry={() => void live.refresh()} /> : <State busy />}</View>;
  const on = mine.leagues.some((l) => l.id === id);
  const tabs: { k: Tab; t: string; dot?: boolean }[] = [{ k: 'games', t: 'משחקים' }, ...(c.hasStandings ? [{ k: 'table' as const, t: 'טבלה', dot: now }] : []), ...(c.hasStats ? [{ k: 'stats' as const, t: 'סטטיסטיקה' }] : [])];
  return (
    <Page color={c.color} sport={c.sportId} name={c.name} tall={48} picture={(small) => <LeagueMark id={id} size={small ? 26 : 48} />} tabs={tabs} tab={tab} onTab={setTab} view={tab} days={tab === 'games'}
      actions={<IconButton label={on ? 'הסרה מהתחרויות שלי' : 'הוספה לתחרויות שלי'} selected={on} onPress={() => picks.league({ id, name: c.name, sport: c.sportId, color: c.color })}><Star on={on} size={23} /></IconButton>}>
      {tab === 'games' ? <Days all={games} /> : tab === 'table' ? <Box><LeagueTable id={id} /></Box> : <Top id={id} />}
    </Page>
  );
}
function Top({ id }: { id: number }) {
  const live = useLive(ask.leagueStats(id));
  return <Gate live={live} empty={!live.data?.stats?.athletesStats?.tables?.length} mood="stats" title="אין סטטיסטיקות"><Leaders a={live.data ?? {}} /></Gate>;
}
