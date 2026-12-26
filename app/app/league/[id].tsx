import { useState } from 'react';
import { View } from 'react-native';
import { useLocalSearchParams } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { api } from '../../src/api/client';
import { useLive } from '../../src/api/useLive';
import { picks, usePicks } from '../../src/store/picks';
import { Days, useSchedule } from '../../src/ui/Days';
import { Box, IconButton, LeagueMark, PageHead } from '../../src/ui/kit';
import { Gate, State } from '../../src/ui/State';
import { Star } from '../../src/ui/Icon';
import { Leaders } from '../../src/ui/Leaders';
import { Page } from '../../src/ui/Page';
import { LeagueTable } from '../../src/ui/Standings';

type Tab = 'games' | 'table' | 'stats';
export default function LeagueScreen() {
  const id = Number(useLocalSearchParams<{ id: string }>().id), { top } = useSafeAreaInsets(), mine = usePicks();
  const live = useLive(id > 0 ? `league-${id}` : null, () => api.league(id), { fresh: 3_600_000 }), games = useSchedule('competitions', id);
  const [tab, setTab] = useState<Tab>('games');
  const c = live.data;
  if (!c) return <View style={{ flex: 1, paddingTop: top }}><PageHead title="ליגה" />{live.failed || c === null ? <State down onRetry={() => void live.refresh()} /> : <State busy />}</View>;
  const on = mine.leagues.some((l) => l.id === id);
  const tabs: { k: Tab; t: string }[] = [{ k: 'games', t: 'משחקים' }, ...(c.hasStandings ? [{ k: 'table' as const, t: 'טבלה' }] : []), ...(c.hasStats ? [{ k: 'stats' as const, t: 'סטטיסטיקה' }] : [])];
  return (
    <Page color={c.color} sport={c.sportId} name={c.name} tall={48} picture={(small) => <LeagueMark id={id} size={small ? 26 : 48} />} tabs={tabs} tab={tab} onTab={setTab} view={tab} days={tab === 'games'}
      actions={<IconButton label={on ? 'הסרה מהתחרויות שלי' : 'הוספה לתחרויות שלי'} selected={on} onPress={() => picks.league({ id, name: c.name, sport: c.sportId, color: c.color })}><Star on={on} size={23} /></IconButton>}>
      {tab === 'games' ? <Days all={games} /> : tab === 'table' ? <Box><LeagueTable id={id} sport={c.sportId} /></Box> : <Top id={id} />}
    </Page>
  );
}
function Top({ id }: { id: number }) {
  const live = useLive(`lstats-${id}`, () => api.leagueStats(id), { fresh: 600_000 });
  return <Gate live={live} empty={!live.data?.stats?.athletesStats?.tables?.length} mood="stats" title="אין סטטיסטיקות"><Leaders a={live.data ?? {}} /></Gate>;
}
