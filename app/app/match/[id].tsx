import { LiveStage } from '../../src/streaming/LiveStage';
import { useEffect, useMemo, useState } from 'react';
import { Share, StyleSheet, View } from 'react-native';
import { useLocalSearchParams } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { ask } from '../../src/api/asks';
import { near } from '../../src/api/fill';
import { useLive } from '../../src/api/useLive';
import type { Competitor, Game } from '../../src/api/types';
import { FOOTBALL, isDone, isLive, isPre, pairColors, shortDay, stateText, teamHex } from '../../src/lib/game';
import { remind } from '../../src/lib/remind';
import { BoxScore } from '../../src/match/BoxScore';
import { Details } from '../../src/match/Details';
import { Lineups } from '../../src/match/Lineups';
import { Meetings } from '../../src/match/Meetings';
import { PlayerSheet } from '../../src/match/PlayerSheet';
import { makeCtx, MatchCtx } from '../../src/match/shared';
import { Stats } from '../../src/match/Stats';
import { picks, usePicks } from '../../src/store/picks';
import { openLeague, openTeam, said, Score } from '../../src/ui/games';
import { Box, Crest, IconButton, PageHead, Pills, Press } from '../../src/ui/kit';
import { State } from '../../src/ui/State';
import { Share as ShareIcon, Star } from '../../src/ui/Icon';
import { LeagueTable } from '../../src/ui/Standings';
import { TabScroll } from '../../src/ui/TabScroll';
import { T } from '../../src/ui/T';
import { C, ltr } from '../../src/ui/theme';
import { useSize } from '../../src/video/size';
import { Glow, Stage } from '../../src/video/Stage';

type Tab = 'info' | 'line' | 'box' | 'stats' | 'table' | 'h2h';

export default function MatchScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const n = Number(id), { top } = useSafeAreaInsets(), mine = usePicks(), big = useSize() !== 'in';
  const live = useLive(Number.isInteger(n) && n > 0 ? ask.game(n) : null);
  const [tab, setTab] = useState<Tab>('info'), [who, setWho] = useState<number | null>(null);
  const g = live.data;
  useEffect(() => { if (g) void near.game(g); }, [g?.id]);
  const ctx = useMemo(() => (g ? makeCtx(g, pairColors(g.homeCompetitor.color, g.awayCompetitor.color), (p) => setWho(p ?? null)) : null), [g]);
  if (!g || !ctx) return <View style={{ flex: 1, paddingTop: top }}><PageHead title="משחק" />{live.failed || g === null ? <State down onRetry={() => void live.refresh()} /> : <State busy />}</View>;
  const ft = g.sportId === FOOTBALL, has = (g.homeCompetitor.lineups?.members?.length ?? 0) > 0, starred = mine.games.includes(g.id);
  const tabs: { k: Tab; t: string }[] = [{ k: 'info', t: 'פרטים' }, ...(has ? [ft ? { k: 'line' as const, t: 'הרכבים' } : { k: 'box' as const, t: 'בוקס סקור' }] : []), ...(isPre(g) ? [] : [{ k: 'stats' as const, t: 'סטטיסטיקות' }]), ...(g.hasStandings ? [{ k: 'table' as const, t: 'טבלה' }] : []), { k: 'h2h', t: 'מפגשים' }];
  const now = tabs.some((t) => t.k === tab) ? tab : 'info';
  return (
    <MatchCtx.Provider value={ctx}>
      <TabScroll full={big} tab={now} head={<View><Glow home={teamHex(g.homeCompetitor.color)} away={teamHex(g.awayCompetitor.color)} x="42%" />
            <PageHead onTitle={() => openLeague(g.competitionId)} title={(g.competitionDisplayName ?? '').replace(` - ${g.stageName}`, '')} sub={g.stageName ?? (g.roundNum ? `${g.roundName ?? 'מחזור'} ${g.roundNum}` : ' ')}
              right={<View style={{ flexDirection: 'row' }}><IconButton label="שיתוף" onPress={() => { void Share.share({ message: said(g) }).catch(() => {}); }}><ShareIcon size={23} sw={1.9} /></IconButton><IconButton label={starred ? 'הסרה מהמשחקים שלי' : 'הוספה למשחקים שלי'} selected={starred} onPress={() => { picks.game(g.id); void remind(g, !starred); }}><Star on={starred} size={23} /></IconButton></View>} />
            <View style={s.head}><Side c={g.homeCompetitor} /><View style={s.mid}><T size={11.5} lh={16} color={C.dim}>{ltr(shortDay(g.startTime))}</T><Score g={g} size={27} w={600} /><Status g={g} /></View><Side c={g.awayCompetitor} /></View>
          </View>} bar={<>{isDone(g) ? <Stage g={g} /> : <LiveStage key={g.id} g={g} />}{big ? null : <Pills items={tabs} value={now} onChange={setTab} />}</>}>
        {now === 'info' ? <Details /> : now === 'line' ? <Lineups /> : now === 'box' ? <BoxScore /> : now === 'stats' ? <Stats /> : now === 'h2h' ? <Meetings />
              : <Box><Press onPress={() => openLeague(g.competitionId)} style={s.toLeague}><T w={500}>{g.competitionDisplayName}</T><T size={11} color={C.blue}>לדף הליגה</T></Press><LeagueTable id={g.competitionId} sport={g.sportId} mark={[g.homeCompetitor.id, g.awayCompetitor.id]} /></Box>}
      </TabScroll>
      <PlayerSheet id={who} onClose={() => setWho(null)} />
    </MatchCtx.Provider>
  );
}
const Side = ({ c }: { c: Competitor }) => <Press onPress={() => openTeam(c.id)} label={c.name} style={{ flex: 1, alignItems: 'center', gap: 6 }}><Crest id={c.id} size={51} /><T size={13} lh={17} center>{c.name}</T></Press>;
const Status = ({ g }: { g: Game }) => <View style={{ flexDirection: 'row', alignItems: 'center', gap: 5 }}>{isLive(g) ? <View style={s.dot} /> : null}<T size={11} color={isLive(g) ? C.red : C.dim}>{stateText(g) || 'טרם החל'}</T></View>;
const s = StyleSheet.create({
  head: { flexDirection: 'row', alignItems: 'flex-start', paddingBottom: 14, paddingTop: 8 }, mid: { width: 111, alignItems: 'center', gap: 6.5, marginTop: -6 }, dot: { width: 7, height: 7, borderRadius: 4, backgroundColor: C.red },
  toLeague: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', minHeight: 46, paddingHorizontal: 12, borderBottomWidth: 1, borderColor: C.line },
});
