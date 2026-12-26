import { useState } from 'react';
import { View } from 'react-native';
import { useLocalSearchParams } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { api } from '../../src/api/client';
import { useLive } from '../../src/api/useLive';
import { teamHex } from '../../src/lib/game';
import { picks, usePicks } from '../../src/store/picks';
import { GameList } from '../../src/ui/GameList';
import { Box, Hero, IconButton, LeagueMark, PageHead, Pills } from '../../src/ui/kit';
import { Gate, State } from '../../src/ui/State';
import { Star } from '../../src/ui/Icon';
import { Leaders } from '../../src/ui/Leaders';
import { LeagueTable } from '../../src/ui/Standings';
import { TabScroll } from '../../src/ui/TabScroll';
import { T } from '../../src/ui/T';

type Tab = 'games' | 'table' | 'stats';
export default function LeagueScreen() {
  const id = Number(useLocalSearchParams<{ id: string }>().id), { top } = useSafeAreaInsets(), mine = usePicks();
  const live = useLive(id > 0 ? `league-${id}` : null, () => api.league(id), { fresh: 3_600_000 });
  const [tab, setTab] = useState<Tab>('games');
  const c = live.data;
  if (!c) return <View style={{ flex: 1, paddingTop: top }}><PageHead title="ליגה" />{live.failed || c === null ? <State down onRetry={() => void live.refresh()} /> : <State busy />}</View>;
  const on = mine.leagues.some((l) => l.id === id);
  const tabs: { k: Tab; t: string }[] = [{ k: 'games', t: 'משחקים' }, ...(c.hasStandings ? [{ k: 'table' as const, t: 'טבלה' }] : []), ...(c.hasStats ? [{ k: 'stats' as const, t: 'סטטיסטיקות' }] : [])];
  return (
    <TabScroll tab={tab} roof={`${teamHex(c.color)}aa`} head={<Hero color={teamHex(c.color)} title="" right={<IconButton label={on ? 'הסרה מהתחרויות שלי' : 'הוספה לתחרויות שלי'} selected={on} onPress={() => picks.league({ id, name: c.name, sport: c.sportId, color: c.color })}><Star on={on} size={24} /></IconButton>}><LeagueMark id={id} size={76} /><T size={22} w={600} center>{c.name}</T></Hero>} bar={<Pills items={tabs} value={tab} onChange={setTab} />}>
      {tab === 'games' ? <Games id={id} /> : tab === 'table' ? <Box><LeagueTable id={id} sport={c.sportId} /></Box> : <Top id={id} />}
    </TabScroll>
  );
}
const Games = ({ id }: { id: number }) => <GameList live={useLive(`lg-${id}`, () => api.leagueGames(id), { every: 60_000 })} empty="אין משחקים קרובים" more="nextPage" />;
function Top({ id }: { id: number }) {
  const live = useLive(`lstats-${id}`, () => api.leagueStats(id), { fresh: 600_000 });
  return <Gate live={live} empty={!live.data?.stats?.athletesStats?.tables?.length} mood="stats" title="אין סטטיסטיקות"><Leaders a={live.data ?? {}} /></Gate>;
}
