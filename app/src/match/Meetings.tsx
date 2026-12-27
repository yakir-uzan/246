import { useState } from 'react';
import { View } from 'react-native';
import { ask } from '../api/asks';
import { useLive } from '../api/useLive';
import type { Game } from '../api/types';
import { isDone, points } from '../lib/game';
import { Box, Press, Segment } from '../ui/kit';
import { Gate } from '../ui/State';
import { Fold, Swap } from '../ui/motion';
import { GameRow } from '../ui/games';
import { T } from '../ui/T';
import { C } from '../ui/theme';
import { useMatch } from './shared';

const list = (l?: Game[]) => (l ?? []).filter(isDone);
/** Earlier meetings of the two teams, and how each has been playing. */
export function Meetings() {
  const { g } = useMatch();
  const live = useLive(ask.h2h(g.id));
  const [side, setSide] = useState(0), [all, setAll] = useState(false);
  const met = list(live.data?.h2hGames), recent = list((side ? live.data?.awayCompetitor : live.data?.homeCompetitor)?.recentGames);
  const wins = (id: number) => met.filter((m) => [m.homeCompetitor, m.awayCompetitor].some((c) => c.id === id && points(c.score) > points((c === m.homeCompetitor ? m.awayCompetitor : m.homeCompetitor).score))).length;
  const h = wins(g.homeCompetitor.id), a = wins(g.awayCompetitor.id);
  return (
    <Gate live={live} empty={!met.length && !recent.length} title="עוד לא נפגשו">
      {met.length ? <Box title="מפגשים קודמים">
        <View style={{ flexDirection: 'row', paddingVertical: 12 }}>{([[h, g.homeCompetitor.name], [met.length - h - a, 'תיקו'], [a, g.awayCompetitor.name]] as const).map(([n, t]) => <View key={t} style={{ flex: 1, alignItems: 'center', gap: 2 }}><T size={21} w={600}>{n}</T><T size={11} color={C.dim} center>{t}</T></View>)}</View>
        {met.slice(0, 5).map((m) => <GameRow key={m.id} g={m} dated />)}
        <Fold open={all}>{met.slice(5).map((m) => <GameRow key={m.id} g={m} dated />)}</Fold>
        {met.length > 5 ? <Press onPress={() => setAll(!all)} style={{ minHeight: 44, alignItems: 'center', justifyContent: 'center', borderTopWidth: 1, borderColor: C.line }}><T size={12} color={C.dim}>{all ? 'פחות' : 'כל המפגשים'}</T></Press> : null}
      </Box> : null}
      <Segment items={[g.homeCompetitor.name, g.awayCompetitor.name]} value={side} onChange={setSide} />
      <Swap view={side} at={side}><Box title="משחקים אחרונים">{recent.slice(0, 8).map((m) => <GameRow key={m.id} g={m} dated />)}</Box></Swap>
    </Gate>
  );
}
