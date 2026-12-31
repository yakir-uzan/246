import { useEffect, useMemo, useRef, useState } from 'react';
import { Share, StyleSheet, View } from 'react-native';
import { useLocalSearchParams } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { ask } from '../../src/api/asks';
import { near } from '../../src/api/fill';
import { useLive } from '../../src/api/useLive';
import type { Competitor, Game } from '../../src/api/types';
import { FOOTBALL, isLive, isPre, pairColors, shortDay, stateText, teamHex } from '../../src/lib/game';
import { remind } from '../../src/lib/remind';
import { BoxScore } from '../../src/match/BoxScore';
import { LiveClock } from '../../src/ui/LiveClock';
import { Details } from '../../src/match/Details';
import { Lineups } from '../../src/match/Lineups';
import { Meetings } from '../../src/match/Meetings';
import { PlayerSheet } from '../../src/match/PlayerSheet';
import { makeCtx, MatchCtx } from '../../src/match/shared';
import { Stats } from '../../src/match/Stats';
import { picks, usePicks } from '../../src/store/picks';
import { openLeague, openTeam, said, Score } from '../../src/ui/games';
import { Box, Crest, IconButton, PageHead, Pills, Press, Tabs } from '../../src/ui/kit';
import { State } from '../../src/ui/State';
import { Bell, BellFull, Share as ShareIcon } from '../../src/ui/Icon';
import { LeagueTable } from '../../src/ui/Standings';
import { TabScroll } from '../../src/ui/TabScroll';
import { T } from '../../src/ui/T';
import { C, ltr } from '../../src/ui/theme';
import { useSize } from '../../src/video/size';
import { GameNews } from '../../src/match/GameNews';
import { Tips } from '../../src/match/Cards';
import { Glow, Stage } from '../../src/video/Stage';

type Tab = 'info' | 'line' | 'box' | 'stats' | 'table' | 'h2h';

export default function MatchScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const n = Number(id), { top } = useSafeAreaInsets(), mine = usePicks(), big = useSize() !== 'in';
  const live = useLive(Number.isInteger(n) && n > 0 ? ask.game(n) : null);
  const [tab, setTab] = useState<Tab>('info'), [who, setWho] = useState<number | null>(null);
  const [main, setMain] = useState<'game' | 'news' | 'tips'>('game'), [playing, setPlaying] = useState(false);
  // One empty answer in the middle does not take the whole screen, and the broadcast in it, away.
  const kept = useRef<Game | null>(null);
  if (live.data) kept.current = live.data;
  const g = live.data ?? (kept.current?.id === n ? kept.current : live.data);
  useEffect(() => { if (g) void near.game(g); }, [g?.id]);
  const ctx = useMemo(() => (g ? makeCtx(g, pairColors(g.homeCompetitor.color, g.awayCompetitor.color), (p) => setWho(p ?? null)) : null), [g]);
  if (!g || !ctx) return <View style={{ flex: 1, paddingTop: top }}><PageHead title="משחק" />{live.failed || g === null ? <State down onRetry={() => void live.refresh()} /> : <State busy />}</View>;
  const ft = g.sportId === FOOTBALL, has = (g.homeCompetitor.lineups?.members?.length ?? 0) > 0, starred = mine.games.includes(g.id);
  const tabs: { k: Tab; t: string; dot?: boolean }[] = [{ k: 'info', t: 'פרטים' }, ...(has ? [ft ? { k: 'line' as const, t: 'הרכבים' } : { k: 'box' as const, t: 'בוקס סקור' }] : []), ...(isPre(g) ? [] : [{ k: 'stats' as const, t: 'סטטיסטיקה' }]), ...(g.hasStandings ? [{ k: 'table' as const, t: 'טבלה', dot: isLive(g) }] : []), { k: 'h2h', t: 'ראש בראש' }];
  const now = tabs.some((t) => t.k === tab) ? tab : 'info', mains = [{ k: 'game' as const, t: 'משחק' }, ...(g.hasNews ? [{ k: 'news' as const, t: 'חדשות' }] : []), ...(g.hasTopTrends || g.hasTrends ? [{ k: 'tips' as const, t: 'המלצות' }] : [])];
  const page = mains.some((x) => x.k === main) ? main : 'game', other = page !== 'game';
  const order = [...tabs.map((t) => t.k as string), ...mains.slice(1).map((x) => x.k as string)], go = (k: string) => { const t = tabs.find((x) => x.k === k); if (t) { setMain('game'); setTab(t.k); } else setMain(k as typeof main); };
  const pages = mains.length > 1 ? <Tabs size={15.5} items={mains} value={page} onChange={setMain} /> : null;
  const acts = <View style={{ flexDirection: 'row' }}><IconButton label="שיתוף" onPress={() => { void Share.share({ message: said(g) }).catch(() => {}); }}><ShareIcon size={23} sw={1.9} /></IconButton><IconButton label={starred ? 'הסרה מהמשחקים שלי' : 'הוספה למשחקים שלי'} selected={starred} onPress={() => { picks.game(g.id); void remind(g, !starred); }}>{starred ? <BellFull size={24} /> : <Bell size={24} sw={1.9} />}</IconButton></View>;
  return (
    <MatchCtx.Provider value={ctx}>
      <TabScroll full={big} stick={playing} tab={other ? page : now} keys={order} onTab={go} at={other ? tabs.length + mains.findIndex((x) => x.k === page) : tabs.findIndex((x) => x.k === now)}
          mini={playing ? undefined : <View><Glow home={teamHex(g.homeCompetitor.color)} away={teamHex(g.awayCompetitor.color)} x="42%" strength={0.4} />
            <PageHead title="" right={acts} center={<View style={s.mini}><Crest id={g.homeCompetitor.id} size={24} /><Score g={g} size={17} w={600} /><Crest id={g.awayCompetitor.id} size={24} /></View>} />{pages}</View>}
          head={<View><Glow home={teamHex(g.homeCompetitor.color)} away={teamHex(g.awayCompetitor.color)} x="42%" strength={0.4} />
            <PageHead onTitle={() => openLeague(g.competitionId)} title={(g.competitionDisplayName ?? '').replace(` - ${g.stageName}`, '')} sub={g.stageName ?? (g.roundNum ? `${g.roundName ?? 'מחזור'} ${g.roundNum}` : ' ')} right={acts} />
            <View style={s.head}><Side c={g.homeCompetitor} /><View style={s.mid}>{isLive(g) ? <LiveClock g={g} at={ask.game(n).key} /> : <T size={11.5} lh={16} color={C.dim}>{ltr(shortDay(g.startTime))}</T>}<Score g={g} size={27} w={600} />{isLive(g) ? null : <T size={11} color={C.dim}>{stateText(g) || 'טרם החל'}</T>}</View><Side c={g.awayCompetitor} /></View>
            {pages}
          </View>} bar={<><Stage key={g.id} g={g} onPlaying={setPlaying} />{big || other ? null : <Pills items={tabs} value={now} onChange={setTab} />}</>}>
        {page === 'tips' ? <Tips /> : page === 'news' ? <GameNews /> : now === 'info' ? <Details go={setTab} /> : now === 'line' ? <Lineups /> : now === 'box' ? <BoxScore /> : now === 'stats' ? <Stats /> : now === 'h2h' ? <Meetings />
              : <Box><Press onPress={() => openLeague(g.competitionId)} style={s.toLeague}><T w={500}>{g.competitionDisplayName}</T><T size={11} color={C.blue}>לדף הליגה</T></Press><LeagueTable id={g.competitionId} mark={[g.homeCompetitor.id, g.awayCompetitor.id]} game={g} /></Box>}
      </TabScroll>
      <PlayerSheet id={who} onClose={() => setWho(null)} />
    </MatchCtx.Provider>
  );
}
const Side = ({ c }: { c: Competitor }) => <Press onPress={() => openTeam(c.id)} label={c.name} style={{ flex: 1, alignItems: 'center', gap: 6 }}><Crest id={c.id} size={51} /><T size={13} lh={17} center>{c.name}</T></Press>;
const s = StyleSheet.create({
  head: { flexDirection: 'row', alignItems: 'flex-start', paddingBottom: 14, paddingTop: 8 }, mid: { width: 111, alignItems: 'center', gap: 6.5, marginTop: -6 },
  mini: { flexDirection: 'row', alignItems: 'center', gap: 14 },
  toLeague: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', minHeight: 46, paddingHorizontal: 12, borderBottomWidth: 1, borderColor: C.line },
});
